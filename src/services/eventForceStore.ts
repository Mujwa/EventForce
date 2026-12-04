import { COUNTRIES, getCountryByIso, KENYA_COUNTIES } from '../data/geography';
import type {
  AttendanceRecord,
  AuditLog,
  CapacityPackType,
  CapacitySummary,
  CapacityTransaction,
  CommunicationCampaign,
  EventBudgetItem,
  EventRecord,
  EventRegistration,
  MobilisationTeam,
  Organisation,
  OrganisationMember,
  OtpChallenge,
  Participant,
  ParticipantInvitation,
  PaymentRecord,
  PlatformNotification,
  RoleSlug,
  SponsorRecord,
  VolunteerRecord,
} from '../types/domain';
import { normalizePhone } from './phone';
import { assertPermission, isWithinGeoScope } from './rbac';
import { createInitialSeedState, type EventForceState } from './seedData';

const STORAGE_KEY = 'eventforce_platform_state_v1';
const OFFLINE_QUEUE_KEY = 'eventforce_offline_attendance_queue_v1';

export interface OfflineAttendanceQueueItem {
  clientSyncId: string;
  organisationId: string;
  eventId: string;
  qrOrRef: string;
  scannedBy: string;
  queuedAt: string;
}

export interface BulkImportRowInput {
  rowNumber: number;
  fullName: string;
  callingCode?: string;
  phone: string;
  email?: string;
  country?: string;
  regionName?: string;
  countyName: string;
  constituencyName?: string;
  wardName?: string;
  nearestTown?: string;
}

export interface BulkImportRowPreview {
  rowNumber: number;
  fullName: string;
  phoneRaw: string;
  phoneE164: string;
  callingCode: string;
  phoneLocal: string;
  email?: string;
  countryIso: string;
  countryName: string;
  regionName: string;
  countyName: string;
  constituencyName: string;
  wardName: string;
  nearestTown: string;
  status: 'valid' | 'duplicate_in_file' | 'duplicate_existing' | 'invalid';
  issues: string[];
}

export interface BulkImportPreviewResult {
  rows: BulkImportRowPreview[];
  validCount: number;
  duplicateCount: number;
  invalidCount: number;
  availableSpaces: number;
  exceedsCapacityBy: number;
}

export interface PublicRegistrationInput {
  eventId: string;
  fullName: string;
  callingCode: string;
  phoneRaw: string;
  phoneVerified: boolean;
  email?: string;
  countryIso: string;
  regionName: string;
  countyName: string;
  constituencyName: string;
  wardName: string;
  nearestTown: string;
  consentAccepted: boolean;
  createPermanentAccount?: boolean;
  customResponses?: Record<string, string | boolean>;
  paymentGateway?: 'mpesa' | 'card';
  mpesaPhone?: string;
}

function uid(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export class EventForceStore {
  private state: EventForceState;
  private otpChallenges: Map<string, OtpChallenge> = new Map();
  private offlineQueue: OfflineAttendanceQueueItem[] = [];
  private listeners: Set<() => void> = new Set();

  constructor(initialState?: EventForceState) {
    this.state = initialState ?? this.loadFromStorage();
    this.offlineQueue = this.loadOfflineQueueFromStorage();
  }

  private loadOfflineQueueFromStorage(): OfflineAttendanceQueueItem[] {
    if (typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function') {
      try {
        const raw = window.localStorage.getItem(OFFLINE_QUEUE_KEY);
        return raw ? (JSON.parse(raw) as OfflineAttendanceQueueItem[]) : [];
      } catch {
        return [];
      }
    }
    return [];
  }

  private loadFromStorage(): EventForceState {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          return JSON.parse(raw) as EventForceState;
        }
      } catch {
        // Ignore corrupted storage and reset cleanly
      }
    }
    const seeded = createInitialSeedState();
    this.saveToStorage(seeded);
    return seeded;
  }

  private saveToStorage(stateToSave: EventForceState = this.state): void {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(stateToSave));
      } catch {
        // Ignore storage quota errors in restricted environments
      }
    }
  }

  private emit(): void {
    this.saveToStorage();
    for (const listener of this.listeners) {
      listener();
    }
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  resetDemoData(): void {
    this.state = createInitialSeedState();
    this.otpChallenges.clear();
    this.offlineQueue = [];
    if (typeof window !== 'undefined' && typeof window.localStorage?.removeItem === 'function') {
      try {
        window.localStorage.removeItem(OFFLINE_QUEUE_KEY);
      } catch {
        // Ignore restricted storage environments
      }
    }
    this.emit();
  }

  private recordAudit(
    organisationId: string | null,
    actorName: string,
    actorRole: RoleSlug,
    action: string,
    entityType: string,
    entityId?: string,
    metadata: Record<string, unknown> = {},
  ): void {
    this.state.auditLogs.unshift({
      id: uid('aud'),
      organisationId,
      actorName,
      actorRole,
      action,
      entityType,
      entityId,
      metadata,
      createdAt: new Date().toISOString(),
    });
  }

  // ---------------------------------------------------------------------------
  // Public Website Queries (No private participant PII exposed!)
  // ---------------------------------------------------------------------------
  getPublicEvents(): Array<EventRecord & { organisationName: string; registeredCount: number; availableSpaces: number }> {
    return this.state.events
      .filter((e) => e.isPublic && ['published', 'ongoing', 'completed'].includes(e.status))
      .map((e) => {
        const org = this.state.organisations.find((o) => o.id === e.organisationId);
        const cap = this.getCapacitySummary(e.organisationId);
        const eventRegs = this.state.registrations.filter(
          (r) => r.eventId === e.id && r.status !== 'cancelled',
        ).length;
        return {
          ...e,
          organisationName: org?.name ?? 'EventForce Organiser',
          registeredCount: eventRegs,
          availableSpaces: cap.availableSpaces,
        };
      });
  }

  getPublicEventBySlug(slug: string): (EventRecord & { organisationName: string; registeredCount: number; availableSpaces: number }) | null {
    return this.getPublicEvents().find((e) => e.slug === slug || e.id === slug) ?? null;
  }

  getPublicPlatformStats() {
    return {
      organisationsCount: this.state.organisations.length,
      eventsCount: this.state.events.filter((e) => e.isPublic).length,
      countiesCovered: new Set(this.state.participants.map((p) => p.countyName)).size,
      totalConfirmedParticipants: this.state.registrations.filter((r) => r.status === 'confirmed').length,
    };
  }

  // ---------------------------------------------------------------------------
  // Capacity Management (Initial 10 + Unlimited Repeatable Additions)
  // ---------------------------------------------------------------------------
  getCapacitySummary(organisationId: string): CapacitySummary {
    const cap = this.state.capacityByOrg[organisationId] ?? { initialAllocation: 10, allocatedCapacity: 10 };
    const orgRegs = this.state.registrations.filter((r) => r.organisationId === organisationId);
    const confirmedCount = orgRegs.filter((r) => r.status === 'confirmed').length;
    const pendingCount = orgRegs.filter((r) => r.status === 'pending').length;
    const cancelledCount = orgRegs.filter((r) => r.status === 'cancelled').length;
    const actualRegistered = confirmedCount + pendingCount;
    const availableSpaces = Math.max(cap.allocatedCapacity - actualRegistered, 0);

    return {
      initialAllocation: cap.initialAllocation,
      allocatedCapacity: cap.allocatedCapacity,
      actualRegistered,
      confirmedCount,
      pendingCount,
      cancelledCount,
      availableSpaces,
    };
  }

  getCapacityTransactions(actor: OrganisationMember | null, organisationId: string): CapacityTransaction[] {
    assertPermission(actor, organisationId, 'capacity.read');
    return this.state.capacityTransactions.filter((tx) => tx.organisationId === organisationId);
  }

  expandCapacity(
    actor: OrganisationMember | null,
    organisationId: string,
    addedSpaces: number,
    presetType: CapacityPackType = 'custom',
    reason = 'Organiser capacity expansion',
    eventId?: string,
  ): CapacitySummary {
    assertPermission(actor, organisationId, 'capacity.expand');
    if (!Number.isInteger(addedSpaces) || addedSpaces <= 0) {
      throw new Error('Capacity expansion quantity must be a positive whole number.');
    }

    const current = this.state.capacityByOrg[organisationId] ?? { initialAllocation: 10, allocatedCapacity: 10 };
    const previousCapacity = current.allocatedCapacity;
    const newCapacity = previousCapacity + addedSpaces;

    this.state.capacityByOrg[organisationId] = {
      ...current,
      allocatedCapacity: newCapacity,
    };

    this.state.capacityTransactions.unshift({
      id: uid('captx'),
      organisationId,
      eventId,
      addedSpaces,
      presetType,
      previousCapacity,
      newCapacity,
      reason,
      performedBy: actor?.fullName ?? 'Organiser',
      createdAt: new Date().toISOString(),
    });

    this.recordAudit(organisationId, actor?.fullName ?? 'Organiser', actor?.role ?? 'organisation_admin', 'capacity.expanded', 'participant_capacity', organisationId, {
      addedSpaces,
      presetType,
      previousCapacity,
      newCapacity,
    });

    this.emit();
    return this.getCapacitySummary(organisationId);
  }

  // ---------------------------------------------------------------------------
  // Organisation Registration & Management
  // ---------------------------------------------------------------------------
  registerOrganisation(input: {
    name: string;
    type: Organisation['type'];
    countryIso: string;
    contactEmail: string;
    contactPhone: string;
    adminName: string;
    adminPhoneRaw: string;
  }): { organisation: Organisation; adminMember: OrganisationMember; capacity: CapacitySummary } {
    if (!input.name.trim() || !input.adminName.trim()) {
      throw new Error('Organisation name and administrator full name are required.');
    }

    const country = getCountryByIso(input.countryIso);
    const phoneCheck = normalizePhone(input.adminPhoneRaw || input.contactPhone, country.callingCode);
    if (!phoneCheck.valid) {
      throw new Error(phoneCheck.error ?? 'Invalid administrator phone number.');
    }

    const baseSlug = input.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
    const orgId = uid('org');

    const organisation: Organisation = {
      id: orgId,
      name: input.name.trim(),
      slug,
      type: input.type,
      countryIso: country.isoCode,
      contactEmail: input.contactEmail.trim(),
      contactPhone: phoneCheck.phoneE164,
      status: 'active',
      fairUseTier: 'Commercial Starter',
      createdAt: new Date().toISOString(),
    };

    const adminMember: OrganisationMember = {
      id: uid('mem'),
      organisationId: orgId,
      userId: uid('usr'),
      fullName: input.adminName.trim(),
      email: input.contactEmail.trim(),
      phoneE164: phoneCheck.phoneE164,
      role: 'organisation_admin',
      department: 'Executive Administration',
      employeeCode: 'ADM-001',
      status: 'active',
      createdAt: new Date().toISOString(),
    };

    this.state.organisations.push(organisation);
    this.state.members.push(adminMember);

    // Core requirement: every new organiser starts with exactly 10 participant spaces, 0 participant records
    this.state.capacityByOrg[orgId] = {
      initialAllocation: 10,
      allocatedCapacity: 10,
    };

    this.state.capacityTransactions.unshift({
      id: uid('captx'),
      organisationId: orgId,
      addedSpaces: 10,
      presetType: 'initial',
      previousCapacity: 0,
      newCapacity: 10,
      reason: 'Initial 10-participant capacity allocation on organisation registration',
      performedBy: 'System Provisioning',
      createdAt: new Date().toISOString(),
    });

    this.recordAudit(orgId, adminMember.fullName, 'organisation_admin', 'organisation.registered', 'organisations', orgId, {
      initialAllocation: 10,
    });

    this.emit();
    return {
      organisation,
      adminMember,
      capacity: this.getCapacitySummary(orgId),
    };
  }

  getOrganisationsForActor(actor: OrganisationMember | null): Organisation[] {
    if (!actor) return [];
    if (actor.role === 'platform_super_admin') return this.state.organisations;
    return this.state.organisations.filter((o) => o.id === actor.organisationId);
  }

  // ---------------------------------------------------------------------------
  // OTP Phone Verification (Origin-bound @domain #code format)
  // ---------------------------------------------------------------------------
  sendOtp(phoneRaw: string, callingCode = '+254', channel: 'sms' | 'whatsapp' = 'sms'): OtpChallenge {
    const normalized = normalizePhone(phoneRaw, callingCode);
    if (!normalized.valid) {
      throw new Error(normalized.error ?? 'Invalid phone number.');
    }

    const code = String(100000 + Math.floor(Math.random() * 900000));
    const domain = this.state.systemConfig.defaultDomain || 'eventforce.app';
    const challenge: OtpChallenge = {
      id: uid('otp'),
      phoneE164: normalized.phoneE164,
      code,
      channel,
      formattedSms: `Your EventForce verification code is ${code}.\n\n@${domain} #${code}`,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      verified: false,
    };

    this.otpChallenges.set(challenge.id, challenge);
    return challenge;
  }

  verifyOtp(challengeId: string, codeInput: string): { verified: boolean; phoneE164?: string; error?: string } {
    const challenge = this.otpChallenges.get(challengeId);
    if (!challenge) {
      return { verified: false, error: 'Verification session not found. Please request a new code.' };
    }
    if (Date.now() > new Date(challenge.expiresAt).getTime()) {
      return { verified: false, error: 'Verification code has expired. Please request a new code.' };
    }
    if (challenge.code !== codeInput.trim()) {
      return { verified: false, error: 'Incorrect 6-digit verification code.' };
    }
    challenge.verified = true;
    return { verified: true, phoneE164: challenge.phoneE164 };
  }

  // ---------------------------------------------------------------------------
  // Public Phone-First Participant Registration (No Account Required)
  // ---------------------------------------------------------------------------
  registerPublicParticipant(input: PublicRegistrationInput): {
    participant: Participant;
    registration: EventRegistration;
    event: EventRecord;
    payment?: PaymentRecord;
  } {
    const event = this.state.events.find((e) => e.id === input.eventId);
    if (!event) throw new Error('Event not found.');
    if (!event.isPublic || !['published', 'ongoing'].includes(event.status)) {
      throw new Error('This event is not currently accepting public registrations.');
    }
    if (!input.fullName.trim()) throw new Error('Full name is required.');
    if (!input.phoneVerified) throw new Error('Phone number must be verified via OTP before registration.');
    if (!input.consentAccepted) throw new Error('Consent and privacy acknowledgement is required.');
    if (event.requireEmail && !input.email?.trim()) {
      throw new Error('Email address is required for this event.');
    }

    const country = getCountryByIso(input.countryIso);
    const phoneCheck = normalizePhone(input.phoneRaw, input.callingCode || country.callingCode);
    if (!phoneCheck.valid) throw new Error(phoneCheck.error ?? 'Invalid phone number.');

    if (!input.countyName.trim() || !input.constituencyName.trim() || !input.wardName.trim() || !input.nearestTown.trim()) {
      throw new Error('All required geographical location fields must be completed.');
    }

    // Enforce capacity limit at backend/store layer
    const cap = this.getCapacitySummary(event.organisationId);
    if (cap.availableSpaces <= 0) {
      throw new Error(
        `Registration capacity (${cap.allocatedCapacity} spaces) is full for this organiser. The organiser must expand participant capacity to accept more registrations.`,
      );
    }

    // Check existing participant in same org by E.164 phone
    let participant = this.state.participants.find(
      (p) => p.organisationId === event.organisationId && p.phoneE164 === phoneCheck.phoneE164,
    );

    if (participant) {
      const existingActiveReg = this.state.registrations.find(
        (r) => r.eventId === event.id && r.participantId === participant!.id && r.status !== 'cancelled',
      );
      if (existingActiveReg) {
        throw new Error(
          `Duplicate registration detected: ${phoneCheck.phoneE164} is already registered for this event (Ref: ${existingActiveReg.registrationRef}).`,
        );
      }
      participant.fullName = input.fullName.trim();
      participant.phoneVerified = true;
      participant.phoneVerifiedAt = new Date().toISOString();
      if (input.email?.trim()) participant.email = input.email.trim();
      participant.countryIso = country.isoCode;
      participant.countryName = country.name;
      participant.regionName = input.regionName;
      participant.countyName = input.countyName;
      participant.constituencyName = input.constituencyName;
      participant.wardName = input.wardName;
      participant.nearestTown = input.nearestTown;
      if (input.createPermanentAccount) participant.hasPermanentAccount = true;
    } else {
      participant = {
        id: uid('part'),
        organisationId: event.organisationId,
        hasPermanentAccount: Boolean(input.createPermanentAccount),
        fullName: input.fullName.trim(),
        callingCode: phoneCheck.callingCode,
        phoneLocal: phoneCheck.phoneLocal,
        phoneE164: phoneCheck.phoneE164,
        phoneVerified: true,
        phoneVerifiedAt: new Date().toISOString(),
        email: input.email?.trim() || undefined,
        countryIso: country.isoCode,
        countryName: country.name,
        regionName: input.regionName,
        countyName: input.countyName,
        constituencyName: input.constituencyName,
        wardName: input.wardName,
        nearestTown: input.nearestTown,
        consentAccepted: true,
        consentAcceptedAt: new Date().toISOString(),
        optInSms: true,
        optInWhatsapp: true,
        optInEmail: Boolean(input.email?.trim()),
        source: 'public_web',
        createdAt: new Date().toISOString(),
      };
      this.state.participants.push(participant);
    }

    const regRef = `EF-2026-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    let payment: PaymentRecord | undefined;
    let paymentStatus: EventRegistration['paymentStatus'] = 'not_required';

    if (event.paymentRequired && event.ticketPriceMinor > 0) {
      const gateway = input.paymentGateway ?? 'mpesa';
      payment = {
        id: uid('pay'),
        organisationId: event.organisationId,
        eventId: event.id,
        payerName: participant.fullName,
        payerPhone: input.mpesaPhone || participant.phoneE164,
        gateway,
        amountMinor: event.ticketPriceMinor,
        currency: event.currency,
        providerReference: `${gateway.toUpperCase()}-${Math.random().toString(36).slice(2, 9).toUpperCase()}`,
        receiptNumber: `RCP-${Date.now().toString(36).toUpperCase()}`,
        status: 'completed',
        paidAt: new Date().toISOString(),
      };
      this.state.payments.unshift(payment);
      paymentStatus = 'paid';
    }

    const registration: EventRegistration = {
      id: uid('reg'),
      organisationId: event.organisationId,
      eventId: event.id,
      participantId: participant.id,
      registrationRef: regRef,
      qrPayload: `EVENTFORCE:${event.id}:${regRef}`,
      status: 'confirmed',
      paymentStatus,
      customResponses: input.customResponses ?? {},
      registeredAt: new Date().toISOString(),
    };
    if (payment) {
      payment.registrationId = registration.id;
    }

    this.state.registrations.unshift(registration);

    this.recordAudit(
      event.organisationId,
      participant.fullName,
      'participant',
      'registration.created',
      'event_registrations',
      registration.id,
      { eventId: event.id, registrationRef: regRef, countyName: participant.countyName },
    );

    this.emit();
    return { participant, registration, event, payment };
  }

  // ---------------------------------------------------------------------------
  // Participant Portal (Phone + OTP Self-Service)
  // ---------------------------------------------------------------------------
  getParticipantPortalData(phoneE164: string): {
    profiles: Participant[];
    registrations: Array<{
      registration: EventRegistration;
      event: EventRecord;
      organisationName: string;
      attendance?: AttendanceRecord;
    }>;
    invitations: ParticipantInvitation[];
    announcements: Array<{ eventTitle: string; title: string; body: string; createdAt: string }>;
  } {
    const profiles = this.state.participants.filter((p) => p.phoneE164 === phoneE164);
    const participantIds = new Set(profiles.map((p) => p.id));

    const registrations = this.state.registrations
      .filter((r) => participantIds.has(r.participantId))
      .map((registration) => {
        const event = this.state.events.find((e) => e.id === registration.eventId)!;
        const org = this.state.organisations.find((o) => o.id === registration.organisationId);
        const attendance = this.state.attendance.find((a) => a.registrationId === registration.id);
        return {
          registration,
          event,
          organisationName: org?.name ?? 'EventForce Organiser',
          attendance,
        };
      })
      .filter((item) => Boolean(item.event));

    const invitations = this.state.invitations.filter((inv) => inv.phoneE164 === phoneE164);
    const announcements = registrations.flatMap((r) =>
      r.event.announcements.map((a) => ({
        eventTitle: r.event.title,
        title: a.title,
        body: a.body,
        createdAt: a.createdAt,
      })),
    );

    return { profiles, registrations, invitations, announcements };
  }

  updateParticipantSelfProfile(
    phoneE164: string,
    updates: Partial<Pick<Participant, 'fullName' | 'email' | 'nearestTown' | 'optInSms' | 'optInWhatsapp' | 'optInEmail' | 'hasPermanentAccount'>>,
  ): void {
    const matches = this.state.participants.filter((p) => p.phoneE164 === phoneE164);
    if (matches.length === 0) throw new Error('Participant record not found.');
    for (const p of matches) {
      if (updates.fullName !== undefined) p.fullName = updates.fullName.trim();
      if (updates.email !== undefined) p.email = updates.email.trim() || undefined;
      if (updates.nearestTown !== undefined) p.nearestTown = updates.nearestTown.trim();
      if (updates.optInSms !== undefined) p.optInSms = updates.optInSms;
      if (updates.optInWhatsapp !== undefined) p.optInWhatsapp = updates.optInWhatsapp;
      if (updates.optInEmail !== undefined) p.optInEmail = updates.optInEmail;
      if (updates.hasPermanentAccount !== undefined) p.hasPermanentAccount = updates.hasPermanentAccount;
    }
    this.emit();
  }

  cancelParticipantRegistration(phoneE164: string, registrationId: string, reason = 'Participant withdrew'): void {
    const reg = this.state.registrations.find((r) => r.id === registrationId);
    if (!reg) throw new Error('Registration not found.');
    const participant = this.state.participants.find((p) => p.id === reg.participantId);
    if (!participant || participant.phoneE164 !== phoneE164) {
      throw new Error('403 Forbidden: You can only cancel your own registration.');
    }
    const event = this.state.events.find((e) => e.id === reg.eventId);
    if (event && !event.allowSelfCancel) {
      throw new Error('Self-cancellation is not permitted for this event.');
    }
    reg.status = 'cancelled';
    reg.cancelledAt = new Date().toISOString();
    reg.cancellationReason = reason;
    this.recordAudit(reg.organisationId, participant.fullName, 'participant', 'registration.cancelled', 'event_registrations', reg.id, { reason });
    this.emit();
  }

  // ---------------------------------------------------------------------------
  // Admin Portal: Events, Participants, Staff, Volunteers, Teams
  // ---------------------------------------------------------------------------
  getAllMembersForLoginDemo(): OrganisationMember[] {
    return this.state.members;
  }

  getOrganisationMembers(actor: OrganisationMember | null, orgId: string): OrganisationMember[] {
    assertPermission(actor, orgId, 'events.read');
    return this.state.members.filter((m) => m.organisationId === orgId);
  }

  addOrganisationMember(
    actor: OrganisationMember | null,
    orgId: string,
    input: {
      fullName: string;
      email: string;
      phoneRaw: string;
      role: RoleSlug;
      department?: string;
      countyName?: string;
      constituencyName?: string;
      wardName?: string;
      mobilisationTarget?: number;
    },
  ): OrganisationMember {
    assertPermission(actor, orgId, 'staff.manage');
    const org = this.state.organisations.find((o) => o.id === orgId);
    const country = getCountryByIso(org?.countryIso ?? 'KE');
    const phone = normalizePhone(input.phoneRaw, country.callingCode);
    if (!phone.valid) throw new Error(phone.error ?? 'Invalid staff phone number.');

    const member: OrganisationMember = {
      id: uid('mem'),
      organisationId: orgId,
      userId: uid('usr'),
      fullName: input.fullName.trim(),
      email: input.email.trim(),
      phoneE164: phone.phoneE164,
      role: input.role,
      department: input.department || 'Operations',
      employeeCode: `EF-${Math.floor(100 + Math.random() * 900)}`,
      status: 'active',
      geoScope: input.countyName
        ? {
            countryIso: country.isoCode,
            countyName: input.countyName,
            constituencyName: input.constituencyName,
            wardName: input.wardName,
          }
        : undefined,
      mobilisationTarget: input.mobilisationTarget,
      createdAt: new Date().toISOString(),
    };

    this.state.members.unshift(member);
    this.recordAudit(orgId, actor!.fullName, actor!.role, 'staff.assigned', 'organisation_members', member.id, {
      role: member.role,
      countyName: input.countyName,
    });
    this.emit();
    return member;
  }

  getOrganisationEvents(actor: OrganisationMember | null, orgId: string): EventRecord[] {
    assertPermission(actor, orgId, 'events.read');
    return this.state.events.filter((e) => e.organisationId === orgId);
  }

  createEvent(
    actor: OrganisationMember | null,
    orgId: string,
    input: {
      title: string;
      description: string;
      category: string;
      startAt: string;
      endAt: string;
      venueName: string;
      countryIso: string;
      regionName: string;
      countyName: string;
      constituencyName: string;
      wardName: string;
      nearestTown: string;
      targetParticipants: number;
      paymentRequired: boolean;
      ticketPriceMajor: number;
      requireEmail: boolean;
    },
  ): EventRecord {
    assertPermission(actor, orgId, 'events.write');
    if (!input.title.trim()) throw new Error('Event title is required.');

    const slugBase = input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const event: EventRecord = {
      id: uid('evt'),
      organisationId: orgId,
      slug: `${slugBase}-${Math.random().toString(36).slice(2, 6)}`,
      title: input.title.trim(),
      description: input.description.trim() || 'Community and organisational mobilisation event.',
      category: input.category || 'Regional Forum',
      bannerUrl: 'https://images.unsplash.com/photo-1540575467063-178a50c2df87?auto=format&fit=crop&w=1400&q=80',
      galleryUrls: [],
      startAt: input.startAt,
      endAt: input.endAt,
      regOpensAt: new Date().toISOString(),
      regClosesAt: input.startAt,
      status: 'published',
      isPublic: true,
      requireEmail: input.requireEmail,
      allowSelfCancel: true,
      paymentRequired: input.paymentRequired,
      ticketPriceMinor: input.paymentRequired ? Math.round(input.ticketPriceMajor * 100) : 0,
      currency: 'KES',
      targetParticipants: input.targetParticipants || 100,
      locations: [
        {
          id: uid('loc'),
          venueName: input.venueName.trim(),
          countryIso: input.countryIso,
          regionName: input.regionName,
          countyName: input.countyName,
          constituencyName: input.constituencyName,
          wardName: input.wardName,
          nearestTown: input.nearestTown,
          isPrimary: true,
        },
      ],
      programme: [
        { id: uid('prg'), time: '08:30 - 09:30', title: 'Delegate Check-in & QR Accreditation', location: input.venueName },
        { id: uid('prg'), time: '10:00 - 13:00', title: 'Main Mobilisation Session', location: input.venueName },
      ],
      customFields: [],
      announcements: [],
      assignedTeamNames: [],
      createdAt: new Date().toISOString(),
    };

    this.state.events.unshift(event);
    this.recordAudit(orgId, actor!.fullName, actor!.role, 'event.created', 'events', event.id, { title: event.title });
    this.emit();
    return event;
  }

  getOrganisationParticipants(actor: OrganisationMember | null, orgId: string): Array<{
    participant: Participant;
    registrations: EventRegistration[];
  }> {
    assertPermission(actor, orgId, 'participants.read');
    return this.state.participants
      .filter((p) => p.organisationId === orgId && isWithinGeoScope(actor, p))
      .map((participant) => ({
        participant,
        registrations: this.state.registrations.filter((r) => r.participantId === participant.id),
      }));
  }

  getOrganisationRegistrations(actor: OrganisationMember | null, orgId: string): Array<{
    registration: EventRegistration;
    participant: Participant;
    event: EventRecord;
    checkedIn: boolean;
  }> {
    assertPermission(actor, orgId, 'participants.read');
    const attSet = new Set(this.state.attendance.map((a) => a.registrationId));
    return this.state.registrations
      .filter((r) => r.organisationId === orgId)
      .map((registration) => {
        const participant = this.state.participants.find((p) => p.id === registration.participantId)!;
        const event = this.state.events.find((e) => e.id === registration.eventId)!;
        return { registration, participant, event, checkedIn: attSet.has(registration.id) };
      })
      .filter((item) => item.participant && item.event && isWithinGeoScope(actor, item.participant));
  }

  updateRegistrationStatus(
    actor: OrganisationMember | null,
    orgId: string,
    registrationId: string,
    status: EventRegistration['status'],
  ): void {
    assertPermission(actor, orgId, 'participants.write');
    const reg = this.state.registrations.find((r) => r.id === registrationId && r.organisationId === orgId);
    if (!reg) throw new Error('Registration not found in this organisation.');

    if (reg.status === 'cancelled' && status !== 'cancelled') {
      const cap = this.getCapacitySummary(orgId);
      if (cap.availableSpaces <= 0) {
        throw new Error('Cannot reactivate cancelled registration: allocated capacity is full.');
      }
    }

    reg.status = status;
    this.recordAudit(orgId, actor!.fullName, actor!.role, 'registration.status_updated', 'event_registrations', reg.id, { status });
    this.emit();
  }

  addParticipantManual(
    actor: OrganisationMember | null,
    orgId: string,
    input: {
      eventId: string;
      fullName: string;
      callingCode: string;
      phoneRaw: string;
      email?: string;
      countryIso: string;
      regionName: string;
      countyName: string;
      constituencyName: string;
      wardName: string;
      nearestTown: string;
      status?: 'confirmed' | 'pending';
    },
  ): EventRegistration {
    assertPermission(actor, orgId, 'participants.write');
    const cap = this.getCapacitySummary(orgId);
    if (cap.availableSpaces <= 0) {
      throw new Error(`Capacity limit (${cap.allocatedCapacity}) reached. Expand participant capacity first.`);
    }

    const country = getCountryByIso(input.countryIso);
    const phoneCheck = normalizePhone(input.phoneRaw, input.callingCode || country.callingCode);
    if (!phoneCheck.valid) throw new Error(phoneCheck.error ?? 'Invalid phone number.');

    let participant = this.state.participants.find(
      (p) => p.organisationId === orgId && p.phoneE164 === phoneCheck.phoneE164,
    );
    if (participant) {
      const dup = this.state.registrations.find(
        (r) => r.eventId === input.eventId && r.participantId === participant!.id && r.status !== 'cancelled',
      );
      if (dup) throw new Error(`Duplicate phone number ${phoneCheck.phoneE164} already registered for this event.`);
    } else {
      participant = {
        id: uid('part'),
        organisationId: orgId,
        hasPermanentAccount: false,
        fullName: input.fullName.trim(),
        callingCode: phoneCheck.callingCode,
        phoneLocal: phoneCheck.phoneLocal,
        phoneE164: phoneCheck.phoneE164,
        phoneVerified: false,
        email: input.email?.trim() || undefined,
        countryIso: country.isoCode,
        countryName: country.name,
        regionName: input.regionName,
        countyName: input.countyName,
        constituencyName: input.constituencyName,
        wardName: input.wardName,
        nearestTown: input.nearestTown,
        consentAccepted: true,
        consentAcceptedAt: new Date().toISOString(),
        optInSms: true,
        optInWhatsapp: true,
        optInEmail: Boolean(input.email),
        source: 'organiser_manual',
        createdAt: new Date().toISOString(),
      };
      this.state.participants.push(participant);
    }

    const ref = `EF-2026-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const reg: EventRegistration = {
      id: uid('reg'),
      organisationId: orgId,
      eventId: input.eventId,
      participantId: participant.id,
      registrationRef: ref,
      qrPayload: `EVENTFORCE:${input.eventId}:${ref}`,
      status: input.status ?? 'confirmed',
      paymentStatus: 'not_required',
      customResponses: {},
      registeredAt: new Date().toISOString(),
    };

    this.state.registrations.unshift(reg);
    this.recordAudit(orgId, actor!.fullName, actor!.role, 'participant.added_manual', 'event_registrations', reg.id, {
      phoneE164: participant.phoneE164,
    });
    this.emit();
    return reg;
  }

  // ---------------------------------------------------------------------------
  // Bulk Import Preview, Duplicate Detection, Save & Invitation Dispatch
  // ---------------------------------------------------------------------------
  previewBulkImport(
    actor: OrganisationMember | null,
    orgId: string,
    eventId: string,
    rawRows: BulkImportRowInput[],
  ): BulkImportPreviewResult {
    assertPermission(actor, orgId, 'participants.import');

    const existingEventPhones = new Set(
      this.state.registrations
        .filter((r) => r.eventId === eventId && r.status !== 'cancelled')
        .map((r) => this.state.participants.find((p) => p.id === r.participantId)?.phoneE164)
        .filter((x): x is string => Boolean(x)),
    );

    const seenInFile = new Set<string>();
    const rows: BulkImportRowPreview[] = rawRows.map((row) => {
      const issues: string[] = [];
      const countryMatch =
        COUNTRIES.find(
          (c) =>
            c.isoCode.toLowerCase() === (row.country ?? '').trim().toLowerCase() ||
            c.name.toLowerCase() === (row.country ?? '').trim().toLowerCase(),
        ) ?? COUNTRIES[0];

      const phoneCheck = normalizePhone(row.phone || '', row.callingCode || countryMatch.callingCode);
      if (!row.fullName?.trim()) issues.push('Missing full name');
      if (!phoneCheck.valid) issues.push(phoneCheck.error ?? 'Invalid phone number');
      if (!row.countyName?.trim()) issues.push(`Missing ${countryMatch.labels.county}`);

      const matchedKenyaCounty =
        countryMatch.isoCode === 'KE'
          ? KENYA_COUNTIES.find((c) => c.name.toLowerCase() === (row.countyName ?? '').trim().toLowerCase())
          : undefined;

      let status: BulkImportRowPreview['status'] = 'valid';
      if (issues.length > 0) {
        status = 'invalid';
      } else if (seenInFile.has(phoneCheck.phoneE164)) {
        status = 'duplicate_in_file';
        issues.push('Duplicate phone number within uploaded file');
      } else if (existingEventPhones.has(phoneCheck.phoneE164)) {
        status = 'duplicate_existing';
        issues.push('Phone number already registered for this event');
      }

      if (phoneCheck.valid) {
        seenInFile.add(phoneCheck.phoneE164);
      }

      return {
        rowNumber: row.rowNumber,
        fullName: (row.fullName ?? '').trim(),
        phoneRaw: row.phone ?? '',
        phoneE164: phoneCheck.phoneE164,
        callingCode: phoneCheck.callingCode,
        phoneLocal: phoneCheck.phoneLocal,
        email: row.email?.trim() || undefined,
        countryIso: countryMatch.isoCode,
        countryName: countryMatch.name,
        regionName: row.regionName?.trim() || matchedKenyaCounty?.regionName || countryMatch.regions[0]?.name || 'General',
        countyName: matchedKenyaCounty?.name || (row.countyName ?? '').trim(),
        constituencyName: row.constituencyName?.trim() || matchedKenyaCounty?.constituencies[0]?.name || 'Central',
        wardName: row.wardName?.trim() || matchedKenyaCounty?.constituencies[0]?.wards[0] || 'Central Ward',
        nearestTown: row.nearestTown?.trim() || matchedKenyaCounty?.constituencies[0]?.towns[0] || row.countyName?.trim() || 'Town Centre',
        status,
        issues,
      };
    });

    const validCount = rows.filter((r) => r.status === 'valid').length;
    const duplicateCount = rows.filter((r) => r.status === 'duplicate_in_file' || r.status === 'duplicate_existing').length;
    const invalidCount = rows.filter((r) => r.status === 'invalid').length;
    const cap = this.getCapacitySummary(orgId);

    return {
      rows,
      validCount,
      duplicateCount,
      invalidCount,
      availableSpaces: cap.availableSpaces,
      exceedsCapacityBy: Math.max(validCount - cap.availableSpaces, 0),
    };
  }

  commitBulkImport(
    actor: OrganisationMember | null,
    orgId: string,
    eventId: string,
    previewRows: BulkImportRowPreview[],
    sendInvitations = true,
    channel: 'sms' | 'whatsapp' = 'whatsapp',
  ): { importedCount: number; invitationsSent: number } {
    assertPermission(actor, orgId, 'participants.import');
    const validRows = previewRows.filter((r) => r.status === 'valid');
    if (validRows.length === 0) throw new Error('No valid non-duplicate rows to import.');

    const cap = this.getCapacitySummary(orgId);
    if (validRows.length > cap.availableSpaces) {
      throw new Error(
        `Cannot import ${validRows.length} participants: only ${cap.availableSpaces} spaces available. Expand capacity by at least ${validRows.length - cap.availableSpaces} spaces first.`,
      );
    }

    let importedCount = 0;
    let invitationsSent = 0;

    for (const row of validRows) {
      let participant = this.state.participants.find(
        (p) => p.organisationId === orgId && p.phoneE164 === row.phoneE164,
      );
      if (!participant) {
        participant = {
          id: uid('part'),
          organisationId: orgId,
          hasPermanentAccount: false,
          fullName: row.fullName,
          callingCode: row.callingCode,
          phoneLocal: row.phoneLocal,
          phoneE164: row.phoneE164,
          phoneVerified: false,
          email: row.email,
          countryIso: row.countryIso,
          countryName: row.countryName,
          regionName: row.regionName,
          countyName: row.countyName,
          constituencyName: row.constituencyName,
          wardName: row.wardName,
          nearestTown: row.nearestTown,
          consentAccepted: true,
          consentAcceptedAt: new Date().toISOString(),
          optInSms: true,
          optInWhatsapp: true,
          optInEmail: Boolean(row.email),
          source: 'bulk_import',
          createdAt: new Date().toISOString(),
        };
        this.state.participants.push(participant);
      }

      const ref = `EF-2026-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
      this.state.registrations.unshift({
        id: uid('reg'),
        organisationId: orgId,
        eventId,
        participantId: participant.id,
        registrationRef: ref,
        qrPayload: `EVENTFORCE:${eventId}:${ref}`,
        status: sendInvitations ? 'pending' : 'confirmed',
        paymentStatus: 'not_required',
        customResponses: {},
        registeredAt: new Date().toISOString(),
      });
      importedCount += 1;

      if (sendInvitations) {
        this.state.invitations.unshift({
          id: uid('inv'),
          organisationId: orgId,
          eventId,
          participantId: participant.id,
          fullName: participant.fullName,
          phoneE164: participant.phoneE164,
          channel,
          inviteToken: `INV-${ref}`,
          deliveryStatus: 'delivered',
          sentAt: new Date().toISOString(),
        });
        invitationsSent += 1;
      }
    }

    this.recordAudit(orgId, actor!.fullName, actor!.role, 'participants.bulk_imported', 'participants', eventId, {
      importedCount,
      invitationsSent,
      channel,
    });
    this.emit();
    return { importedCount, invitationsSent };
  }

  getOrganisationInvitations(actor: OrganisationMember | null, orgId: string): ParticipantInvitation[] {
    assertPermission(actor, orgId, 'participants.read');
    return this.state.invitations.filter((inv) => inv.organisationId === orgId);
  }

  // ---------------------------------------------------------------------------
  // Attendance & Offline-Capable Check-In / Check-Out
  // ---------------------------------------------------------------------------
  getOfflineQueue(orgId: string): OfflineAttendanceQueueItem[] {
    return this.offlineQueue.filter((i) => i.organisationId === orgId);
  }

  private saveOfflineQueue(items: OfflineAttendanceQueueItem[]): void {
    this.offlineQueue = items;
    if (typeof window !== 'undefined' && typeof window.localStorage?.setItem === 'function') {
      try {
        window.localStorage.setItem(OFFLINE_QUEUE_KEY, JSON.stringify(items));
      } catch {
        // Ignore restricted storage environments
      }
    }
  }

  checkInParticipant(
    actor: OrganisationMember | null,
    orgId: string,
    eventId: string,
    qrOrRef: string,
    method: AttendanceRecord['method'] = 'qr_scan',
    isOfflineMode = false,
  ): { status: 'checked_in' | 'queued_offline'; record?: AttendanceRecord; participantName?: string } {
    assertPermission(actor, orgId, 'attendance.scan');
    const token = qrOrRef.trim();
    if (!token) throw new Error('Enter or scan a valid QR payload or registration reference.');

    if (isOfflineMode) {
      const queue = this.getOfflineQueue(orgId);
      if (queue.some((q) => q.eventId === eventId && q.qrOrRef.toLowerCase() === token.toLowerCase())) {
        throw new Error(`Duplicate offline scan prevented for "${token}".`);
      }
      const nextQueue = [
        ...this.offlineQueue,
        {
          clientSyncId: uid('sync'),
          organisationId: orgId,
          eventId,
          qrOrRef: token,
          scannedBy: actor!.fullName,
          queuedAt: new Date().toISOString(),
        },
      ];
      this.saveOfflineQueue(nextQueue);
      this.emit();
      return { status: 'queued_offline' };
    }

    const reg = this.state.registrations.find(
      (r) =>
        r.organisationId === orgId &&
        r.eventId === eventId &&
        (r.qrPayload === token || r.registrationRef.toUpperCase() === token.toUpperCase()),
    );

    if (!reg) {
      throw new Error(`No registration found in this organisation for "${token}".`);
    }
    if (reg.status === 'cancelled') {
      throw new Error(`Registration ${reg.registrationRef} is cancelled and cannot check in.`);
    }

    const existing = this.state.attendance.find((a) => a.eventId === eventId && a.registrationId === reg.id);
    if (existing) {
      throw new Error(
        `Duplicate check-in blocked: ${reg.registrationRef} already checked in at ${new Date(existing.checkedInAt).toLocaleTimeString()}.`,
      );
    }

    const participant = this.state.participants.find((p) => p.id === reg.participantId);
    const record: AttendanceRecord = {
      id: uid('att'),
      organisationId: orgId,
      eventId,
      registrationId: reg.id,
      participantId: reg.participantId,
      checkedInAt: new Date().toISOString(),
      method,
      scannedBy: actor!.fullName,
      clientSyncId: uid('sync'),
      synced: true,
    };

    this.state.attendance.unshift(record);
    this.recordAudit(orgId, actor!.fullName, actor!.role, 'attendance.checked_in', 'attendance_records', record.id, {
      registrationRef: reg.registrationRef,
      method,
    });
    this.emit();
    return { status: 'checked_in', record, participantName: participant?.fullName };
  }

  syncOfflineQueue(
    actor: OrganisationMember | null,
    orgId: string,
  ): { syncedCount: number; conflicts: Array<{ qrOrRef: string; reason: string }> } {
    assertPermission(actor, orgId, 'attendance.scan');
    const orgItems = this.getOfflineQueue(orgId);
    let syncedCount = 0;
    const conflicts: Array<{ qrOrRef: string; reason: string }> = [];

    for (const item of orgItems) {
      try {
        this.checkInParticipant(actor, orgId, item.eventId, item.qrOrRef, 'offline_sync', false);
        syncedCount += 1;
      } catch (err) {
        conflicts.push({ qrOrRef: item.qrOrRef, reason: (err as Error).message });
      }
    }

    // Clear this organisation's offline queue after sync attempt
    this.saveOfflineQueue(this.offlineQueue.filter((i) => i.organisationId !== orgId));
    this.emit();
    return { syncedCount, conflicts };
  }

  checkOutParticipant(actor: OrganisationMember | null, orgId: string, attendanceId: string): void {
    assertPermission(actor, orgId, 'attendance.scan');
    const rec = this.state.attendance.find((a) => a.id === attendanceId && a.organisationId === orgId);
    if (!rec) throw new Error('Attendance record not found.');
    rec.checkedOutAt = new Date().toISOString();
    this.emit();
  }

  getOrganisationAttendance(actor: OrganisationMember | null, orgId: string): AttendanceRecord[] {
    assertPermission(actor, orgId, 'events.read');
    return this.state.attendance.filter((a) => a.organisationId === orgId);
  }

  // ---------------------------------------------------------------------------
  // Geographic Analytics, Teams, Volunteers
  // ---------------------------------------------------------------------------
  getGeographicStats(
    actor: OrganisationMember | null,
    orgId: string,
    filters?: { eventId?: string; countyName?: string; attendanceOnly?: boolean },
  ) {
    assertPermission(actor, orgId, 'geography.read');
    const attSet = new Set(this.state.attendance.map((a) => a.registrationId));

    const regs = this.state.registrations.filter((r) => {
      if (r.organisationId !== orgId || r.status === 'cancelled') return false;
      if (filters?.eventId && r.eventId !== filters.eventId) return false;
      if (filters?.attendanceOnly && !attSet.has(r.id)) return false;
      return true;
    });

    const byCounty = new Map<
      string,
      {
        countyName: string;
        regionName: string;
        countryName: string;
        target: number;
        registered: number;
        confirmed: number;
        checkedIn: number;
        constituencies: Set<string>;
        wards: Set<string>;
      }
    >();

    for (const r of regs) {
      const p = this.state.participants.find((part) => part.id === r.participantId);
      if (!p) continue;
      if (filters?.countyName && p.countyName !== filters.countyName) continue;

      const keCounty = KENYA_COUNTIES.find((c) => c.name === p.countyName);
      const existing = byCounty.get(p.countyName) ?? {
        countyName: p.countyName,
        regionName: p.regionName,
        countryName: p.countryName,
        target: keCounty?.targetDefault ?? 200,
        registered: 0,
        confirmed: 0,
        checkedIn: 0,
        constituencies: new Set<string>(),
        wards: new Set<string>(),
      };

      existing.registered += 1;
      if (r.status === 'confirmed') existing.confirmed += 1;
      if (attSet.has(r.id)) existing.checkedIn += 1;
      existing.constituencies.add(p.constituencyName);
      existing.wards.add(p.wardName);
      byCounty.set(p.countyName, existing);
    }

    return Array.from(byCounty.values()).map((row) => ({
      ...row,
      constituencyCount: row.constituencies.size,
      wardCount: row.wards.size,
      completionPct: Math.min(100, Math.round((row.registered / Math.max(row.target, 1)) * 100)),
    }));
  }

  getTeams(actor: OrganisationMember | null, orgId: string): MobilisationTeam[] {
    assertPermission(actor, orgId, 'events.read');
    return this.state.teams.filter((t) => t.organisationId === orgId);
  }

  addTeam(
    actor: OrganisationMember | null,
    orgId: string,
    input: Omit<MobilisationTeam, 'id' | 'organisationId'>,
  ): MobilisationTeam {
    assertPermission(actor, orgId, 'volunteers.manage');
    const team: MobilisationTeam = { id: uid('team'), organisationId: orgId, ...input };
    this.state.teams.unshift(team);
    this.emit();
    return team;
  }

  getVolunteers(actor: OrganisationMember | null, orgId: string): VolunteerRecord[] {
    assertPermission(actor, orgId, 'events.read');
    return this.state.volunteers.filter((v) => v.organisationId === orgId);
  }

  addVolunteer(
    actor: OrganisationMember | null,
    orgId: string,
    input: Omit<VolunteerRecord, 'id' | 'organisationId'>,
  ): VolunteerRecord {
    assertPermission(actor, orgId, 'volunteers.manage');
    const vol: VolunteerRecord = { id: uid('vol'), organisationId: orgId, ...input };
    this.state.volunteers.unshift(vol);
    this.emit();
    return vol;
  }

  // ---------------------------------------------------------------------------
  // Communications Centre
  // ---------------------------------------------------------------------------
  getCommunicationsData(actor: OrganisationMember | null, orgId: string) {
    assertPermission(actor, orgId, 'events.read');
    return {
      templates: this.state.templates.filter((t) => t.organisationId === orgId),
      campaigns: this.state.campaigns.filter((c) => c.organisationId === orgId),
      logs: this.state.notificationLogs.filter((l) => l.organisationId === orgId),
    };
  }

  sendCampaign(
    actor: OrganisationMember | null,
    orgId: string,
    input: {
      campaignName: string;
      channel: 'whatsapp' | 'sms' | 'email';
      eventId?: string;
      targetCounty?: string;
      body: string;
    },
  ): CommunicationCampaign {
    assertPermission(actor, orgId, 'communications.send');
    if (!input.campaignName.trim() || !input.body.trim()) {
      throw new Error('Campaign name and message body are required.');
    }

    const candidates = this.state.participants.filter((p) => {
      if (p.organisationId !== orgId) return false;
      if (input.targetCounty && p.countyName !== input.targetCounty) return false;
      if (input.eventId) {
        const reg = this.state.registrations.find(
          (r) => r.eventId === input.eventId && r.participantId === p.id && r.status !== 'cancelled',
        );
        if (!reg) return false;
      }
      return true;
    });

    let deliveredCount = 0;
    let optedOutCount = 0;
    const campaignId = uid('cmp');

    for (const p of candidates) {
      const optedIn =
        input.channel === 'whatsapp' ? p.optInWhatsapp : input.channel === 'sms' ? p.optInSms : p.optInEmail && Boolean(p.email);
      const address = input.channel === 'email' ? p.email ?? 'no-email' : p.phoneE164;

      if (optedIn && address !== 'no-email') {
        deliveredCount += 1;
        this.state.notificationLogs.unshift({
          id: uid('nlog'),
          organisationId: orgId,
          campaignId,
          participantId: p.id,
          channel: input.channel,
          recipientAddress: address,
          deliveryStatus: 'delivered',
          providerMessageId: `${input.channel}_${Math.random().toString(36).slice(2, 10)}`,
          createdAt: new Date().toISOString(),
        });
      } else {
        optedOutCount += 1;
        this.state.notificationLogs.unshift({
          id: uid('nlog'),
          organisationId: orgId,
          campaignId,
          participantId: p.id,
          channel: input.channel,
          recipientAddress: address,
          deliveryStatus: 'opted_out',
          providerMessageId: 'skipped_opt_out',
          createdAt: new Date().toISOString(),
        });
      }
    }

    const campaign: CommunicationCampaign = {
      id: campaignId,
      organisationId: orgId,
      eventId: input.eventId,
      channel: input.channel,
      campaignName: input.campaignName.trim(),
      body: input.body.trim(),
      targetCounty: input.targetCounty,
      recipientCount: candidates.length,
      deliveredCount,
      optedOutCount,
      status: 'sent',
      createdAt: new Date().toISOString(),
    };

    this.state.campaigns.unshift(campaign);
    this.recordAudit(orgId, actor!.fullName, actor!.role, 'communications.campaign_sent', 'messages', campaignId, {
      channel: input.channel,
      deliveredCount,
      optedOutCount,
    });
    this.emit();
    return campaign;
  }

  // ---------------------------------------------------------------------------
  // Finance, Ticketing & Sponsorship
  // ---------------------------------------------------------------------------
  getFinanceData(actor: OrganisationMember | null, orgId: string) {
    assertPermission(actor, orgId, 'finance.read');
    return {
      payments: this.state.payments.filter((p) => p.organisationId === orgId),
      budgets: this.state.budgets.filter((b) => b.organisationId === orgId),
      sponsors: this.state.sponsors.filter((s) => s.organisationId === orgId),
    };
  }

  addBudgetItem(
    actor: OrganisationMember | null,
    orgId: string,
    input: Omit<EventBudgetItem, 'id' | 'organisationId'>,
  ): EventBudgetItem {
    assertPermission(actor, orgId, 'finance.write');
    const item: EventBudgetItem = { id: uid('bdg'), organisationId: orgId, ...input };
    this.state.budgets.unshift(item);
    this.emit();
    return item;
  }

  addSponsor(
    actor: OrganisationMember | null,
    orgId: string,
    input: Omit<SponsorRecord, 'id' | 'organisationId'>,
  ): SponsorRecord {
    assertPermission(actor, orgId, 'finance.write');
    const sponsor: SponsorRecord = { id: uid('spn'), organisationId: orgId, ...input };
    this.state.sponsors.unshift(sponsor);
    this.emit();
    return sponsor;
  }

  recordManualPayment(
    actor: OrganisationMember | null,
    orgId: string,
    input: {
      eventId: string;
      payerName: string;
      payerPhone?: string;
      gateway: PaymentRecord['gateway'];
      amountMajor: number;
      currency: string;
    },
  ): PaymentRecord {
    assertPermission(actor, orgId, 'finance.write');
    const rec: PaymentRecord = {
      id: uid('pay'),
      organisationId: orgId,
      eventId: input.eventId,
      payerName: input.payerName.trim(),
      payerPhone: input.payerPhone,
      gateway: input.gateway,
      amountMinor: Math.round(input.amountMajor * 100),
      currency: input.currency || 'KES',
      providerReference: `${input.gateway.toUpperCase()}-${Math.random().toString(36).slice(2, 9).toUpperCase()}`,
      receiptNumber: `RCP-${Date.now().toString(36).toUpperCase()}`,
      status: 'completed',
      paidAt: new Date().toISOString(),
    };
    this.state.payments.unshift(rec);
    this.recordAudit(orgId, actor!.fullName, actor!.role, 'finance.payment_recorded', 'payment_records', rec.id, {
      amountMinor: rec.amountMinor,
      gateway: rec.gateway,
    });
    this.emit();
    return rec;
  }

  // ---------------------------------------------------------------------------
  // Notifications, Audit Logs & System Config
  // ---------------------------------------------------------------------------
  getNotifications(actor: OrganisationMember | null, orgId: string): PlatformNotification[] {
    assertPermission(actor, orgId, 'events.read');
    return this.state.notifications.filter((n) => n.organisationId === orgId);
  }

  markNotificationRead(actor: OrganisationMember | null, orgId: string, id: string): void {
    assertPermission(actor, orgId, 'events.read');
    const n = this.state.notifications.find((item) => item.id === id && item.organisationId === orgId);
    if (n) n.read = true;
    this.emit();
  }

  getAuditLogs(actor: OrganisationMember | null, orgId: string): AuditLog[] {
    assertPermission(actor, orgId, 'audit.read');
    return this.state.auditLogs.filter((l) => l.organisationId === orgId || (actor?.role === 'platform_super_admin' && l.organisationId === null));
  }

  getSystemConfig() {
    return this.state.systemConfig;
  }

  updateSystemConfig(actor: OrganisationMember | null, orgId: string, partial: Partial<EventForceState['systemConfig']>) {
    assertPermission(actor, orgId, 'organisation.manage');
    this.state.systemConfig = { ...this.state.systemConfig, ...partial };
    this.recordAudit(orgId, actor!.fullName, actor!.role, 'system.config_updated', 'system_config', 'global', partial);
    this.emit();
  }
}

export const eventForceStore = new EventForceStore();
