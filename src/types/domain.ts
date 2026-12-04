export type RoleSlug =
  | 'platform_super_admin'
  | 'organisation_admin'
  | 'national_coordinator'
  | 'regional_coordinator'
  | 'county_coordinator'
  | 'constituency_coordinator'
  | 'ward_coordinator'
  | 'team_leader'
  | 'volunteer'
  | 'participant';

export type PermissionCode =
  | 'platform.manage'
  | 'organisation.manage'
  | 'events.read'
  | 'events.write'
  | 'capacity.read'
  | 'capacity.expand'
  | 'participants.read'
  | 'participants.write'
  | 'participants.import'
  | 'participants.export'
  | 'geography.read'
  | 'staff.manage'
  | 'volunteers.manage'
  | 'attendance.scan'
  | 'communications.send'
  | 'finance.read'
  | 'finance.write'
  | 'audit.read';

export interface CountryGeo {
  isoCode: string;
  name: string;
  callingCode: string;
  labels: {
    region: string;
    county: string;
    constituency: string;
    ward: string;
    town: string;
  };
  regions: RegionGeo[];
}

export interface RegionGeo {
  code: string;
  name: string;
}

export interface CountyGeo {
  code: string;
  name: string;
  countryIso: string;
  regionCode: string;
  regionName: string;
  lat: number;
  lng: number;
  targetDefault: number;
  constituencies: ConstituencyGeo[];
}

export interface ConstituencyGeo {
  code: string;
  name: string;
  wards: string[];
  towns: string[];
}

export interface Organisation {
  id: string;
  name: string;
  slug: string;
  type: 'civic' | 'corporate' | 'ngo' | 'faith' | 'education' | 'sports';
  countryIso: string;
  contactEmail: string;
  contactPhone: string;
  status: 'active' | 'pending' | 'suspended';
  fairUseTier: string;
  createdAt: string;
}

export interface OrganisationMember {
  id: string;
  organisationId: string;
  userId: string;
  fullName: string;
  email: string;
  phoneE164: string;
  role: RoleSlug;
  department?: string;
  employeeCode?: string;
  status: 'active' | 'invited' | 'suspended';
  geoScope?: {
    countryIso?: string;
    regionName?: string;
    countyName?: string;
    constituencyName?: string;
    wardName?: string;
  };
  mobilisationTarget?: number;
  createdAt: string;
}

export interface EventLocation {
  id: string;
  venueName: string;
  addressLine?: string;
  countryIso: string;
  regionName: string;
  countyName: string;
  constituencyName: string;
  wardName: string;
  nearestTown: string;
  isPrimary: boolean;
}

export interface EventProgrammeItem {
  id: string;
  time: string;
  title: string;
  speaker?: string;
  location?: string;
}

export interface EventCustomField {
  id: string;
  key: string;
  label: string;
  type: 'text' | 'select' | 'checkbox';
  required: boolean;
  options?: string[];
}

export interface EventAnnouncement {
  id: string;
  title: string;
  body: string;
  createdAt: string;
}

export interface EventRecord {
  id: string;
  organisationId: string;
  slug: string;
  title: string;
  description: string;
  category: string;
  bannerUrl: string;
  galleryUrls: string[];
  startAt: string;
  endAt: string;
  regOpensAt: string;
  regClosesAt: string;
  status: 'draft' | 'published' | 'ongoing' | 'completed' | 'cancelled';
  isPublic: boolean;
  requireEmail: boolean;
  allowSelfCancel: boolean;
  paymentRequired: boolean;
  ticketPriceMinor: number;
  currency: string;
  targetParticipants: number;
  locations: EventLocation[];
  programme: EventProgrammeItem[];
  customFields: EventCustomField[];
  announcements: EventAnnouncement[];
  assignedTeamNames: string[];
  createdAt: string;
}

export type CapacityPackType = 'initial' | 'pack_10' | 'pack_25' | 'pack_50' | 'pack_100' | 'custom';

export interface CapacityTransaction {
  id: string;
  organisationId: string;
  eventId?: string;
  addedSpaces: number;
  presetType: CapacityPackType;
  previousCapacity: number;
  newCapacity: number;
  reason: string;
  performedBy: string;
  createdAt: string;
}

export interface CapacitySummary {
  initialAllocation: number;
  allocatedCapacity: number;
  actualRegistered: number;
  confirmedCount: number;
  pendingCount: number;
  cancelledCount: number;
  availableSpaces: number;
}

export interface Participant {
  id: string;
  organisationId: string;
  hasPermanentAccount: boolean;
  fullName: string;
  callingCode: string;
  phoneLocal: string;
  phoneE164: string;
  phoneVerified: boolean;
  phoneVerifiedAt?: string;
  email?: string;
  countryIso: string;
  countryName: string;
  regionName: string;
  countyName: string;
  constituencyName: string;
  wardName: string;
  nearestTown: string;
  consentAccepted: boolean;
  consentAcceptedAt: string;
  optInSms: boolean;
  optInWhatsapp: boolean;
  optInEmail: boolean;
  source: 'public_web' | 'bulk_import' | 'organiser_manual' | 'invitation';
  createdAt: string;
}

export interface EventRegistration {
  id: string;
  organisationId: string;
  eventId: string;
  participantId: string;
  registrationRef: string;
  qrPayload: string;
  status: 'confirmed' | 'pending' | 'cancelled';
  paymentStatus: 'not_required' | 'pending' | 'paid' | 'refunded' | 'failed';
  customResponses: Record<string, string | boolean>;
  registeredAt: string;
  cancelledAt?: string;
  cancellationReason?: string;
}

export interface ParticipantInvitation {
  id: string;
  organisationId: string;
  eventId: string;
  participantId?: string;
  fullName: string;
  phoneE164: string;
  channel: 'sms' | 'whatsapp' | 'email' | 'link';
  inviteToken: string;
  deliveryStatus: 'queued' | 'sent' | 'delivered' | 'failed' | 'accepted' | 'declined';
  sentAt: string;
}

export interface MobilisationTeam {
  id: string;
  organisationId: string;
  eventId?: string;
  name: string;
  leaderName: string;
  countyName: string;
  constituencyName?: string;
  wardName?: string;
  targetCount: number;
  memberCount: number;
}

export interface VolunteerRecord {
  id: string;
  organisationId: string;
  teamId?: string;
  eventId?: string;
  fullName: string;
  phoneE164: string;
  roleAssignment: string;
  countyName: string;
  status: 'active' | 'standby' | 'completed';
  hoursLogged: number;
}

export interface AttendanceRecord {
  id: string;
  organisationId: string;
  eventId: string;
  registrationId: string;
  participantId: string;
  checkedInAt: string;
  checkedOutAt?: string;
  method: 'qr_scan' | 'manual_ref' | 'offline_sync';
  scannedBy: string;
  clientSyncId: string;
  synced: boolean;
}

export interface MessageTemplate {
  id: string;
  organisationId: string;
  name: string;
  channel: 'whatsapp' | 'sms' | 'email';
  category: 'confirmation' | 'invitation' | 'reminder' | 'announcement' | 'team' | 'followup';
  subject?: string;
  body: string;
}

export interface CommunicationCampaign {
  id: string;
  organisationId: string;
  eventId?: string;
  channel: 'whatsapp' | 'sms' | 'email';
  campaignName: string;
  body: string;
  targetCounty?: string;
  recipientCount: number;
  deliveredCount: number;
  optedOutCount: number;
  status: 'sent' | 'queued';
  createdAt: string;
}

export interface NotificationLog {
  id: string;
  organisationId: string;
  campaignId: string;
  participantId?: string;
  channel: 'whatsapp' | 'sms' | 'email';
  recipientAddress: string;
  deliveryStatus: 'delivered' | 'sent' | 'read' | 'failed' | 'opted_out';
  providerMessageId: string;
  createdAt: string;
}

export interface PaymentRecord {
  id: string;
  organisationId: string;
  eventId: string;
  registrationId?: string;
  payerName: string;
  payerPhone?: string;
  gateway: 'mpesa' | 'card' | 'bank_transfer' | 'cash';
  amountMinor: number;
  currency: string;
  providerReference: string;
  receiptNumber: string;
  status: 'completed' | 'pending' | 'failed' | 'refunded';
  paidAt: string;
}

export interface EventBudgetItem {
  id: string;
  organisationId: string;
  eventId: string;
  category: string;
  description: string;
  plannedAmountMinor: number;
  actualAmountMinor: number;
  currency: string;
}

export interface SponsorRecord {
  id: string;
  organisationId: string;
  eventId?: string;
  name: string;
  tier: 'platinum' | 'gold' | 'silver' | 'community';
  committedAmountMinor: number;
  receivedAmountMinor: number;
  currency: string;
  contactName: string;
  contactEmail: string;
  status: 'pledged' | 'committed' | 'paid';
}

export interface AuditLog {
  id: string;
  organisationId: string | null;
  actorName: string;
  actorRole: RoleSlug;
  action: string;
  entityType: string;
  entityId?: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface OtpChallenge {
  id: string;
  phoneE164: string;
  code: string;
  channel: 'sms' | 'whatsapp';
  formattedSms: string;
  expiresAt: string;
  verified: boolean;
}

export interface PlatformNotification {
  id: string;
  organisationId: string;
  severity: 'info' | 'warning' | 'success';
  title: string;
  detail: string;
  read: boolean;
  createdAt: string;
}

export interface SystemConfig {
  defaultDomain: string;
  whatsappProvider: 'Meta Cloud API v21.0' | 'Sandbox';
  smsProvider: 'Africa\'s Talking / Twilio' | 'Sandbox';
  mpesaEnvironment: 'Daraja Production' | 'Daraja Sandbox';
  cardGateway: 'Stripe / Paystack' | 'Sandbox';
  rateLimitPerMinute: number;
  fairUseWarningThresholdPct: number;
}
