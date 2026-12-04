import { describe, expect, it, beforeEach } from 'vitest';
import { KENYA_COUNTIES, getCountryByIso } from '../data/geography';
import { EventForceStore } from '../services/eventForceStore';
import { createInitialSeedState } from '../services/seedData';
import { normalizePhone } from '../services/phone';

describe('EventForce Platform Acceptance Criteria (Section 20)', () => {
  let store: EventForceStore;

  beforeEach(() => {
    store = new EventForceStore(createInitialSeedState());
  });

  it('1 & 6. New organisation registers and starts with exactly 10 participant spaces and 0 synthetic participant records', () => {
    const res = store.registerOrganisation({
      name: 'Turkana Community Initiative',
      type: 'civic',
      countryIso: 'KE',
      contactEmail: 'ops@turkanacommunity.ke',
      contactPhone: '0711223344',
      adminName: 'Josephat Ekiru',
      adminPhoneRaw: '0711223344',
    });

    expect(res.capacity.initialAllocation).toBe(10);
    expect(res.capacity.allocatedCapacity).toBe(10);
    expect(res.capacity.actualRegistered).toBe(0);
    expect(res.capacity.availableSpaces).toBe(10);
    expect(store.getOrganisationParticipants(res.adminMember, res.organisation.id)).toHaveLength(0);
  });

  it('7. Organiser can repeatedly add 10, 25, 50, 100, and custom spaces without arbitrary ceiling or synthetic records', () => {
    const { organisation, adminMember } = store.registerOrganisation({
      name: 'Nyanza Digital Network',
      type: 'ngo',
      countryIso: 'KE',
      contactEmail: 'info@nyanzadigital.org',
      contactPhone: '0722111222',
      adminName: 'Beatrice Oduor',
      adminPhoneRaw: '0722111222',
    });

    let cap = store.expandCapacity(adminMember, organisation.id, 10, 'pack_10');
    expect(cap.allocatedCapacity).toBe(20);

    cap = store.expandCapacity(adminMember, organisation.id, 25, 'pack_25');
    expect(cap.allocatedCapacity).toBe(45);

    cap = store.expandCapacity(adminMember, organisation.id, 50, 'pack_50');
    expect(cap.allocatedCapacity).toBe(95);

    cap = store.expandCapacity(adminMember, organisation.id, 100, 'pack_100');
    expect(cap.allocatedCapacity).toBe(195);

    cap = store.expandCapacity(adminMember, organisation.id, 5000, 'custom');
    expect(cap.allocatedCapacity).toBe(5195);

    // Must never auto-create participant records
    expect(cap.actualRegistered).toBe(0);
    expect(cap.availableSpaces).toBe(5195);
    expect(store.getOrganisationParticipants(adminMember, organisation.id)).toHaveLength(0);
  });

  it('2, 3, 4 & 5. Administrator creates event; participant registers via phone + OTP without permanent account; all 47 Kenya counties + international labels supported', () => {
    expect(KENYA_COUNTIES).toHaveLength(47);
    expect(getCountryByIso('US').labels.county).toBe('State');
    expect(getCountryByIso('KE').labels.county).toBe('County');

    const { organisation, adminMember } = store.registerOrganisation({
      name: 'Nakuru Civic Forum',
      type: 'civic',
      countryIso: 'KE',
      contactEmail: 'hello@nakurucivic.ke',
      contactPhone: '0700112233',
      adminName: 'Samuel Karanja',
      adminPhoneRaw: '0700112233',
    });

    const event = store.createEvent(adminMember, organisation.id, {
      title: 'Nakuru Townhall Assembly',
      description: 'Regional community consultation',
      category: 'County Townhall',
      startAt: '2026-12-20T09:00:00Z',
      endAt: '2026-12-20T16:00:00Z',
      venueName: 'Nakuru Athletics Club',
      countryIso: 'KE',
      regionName: 'Rift Valley',
      countyName: 'Nakuru',
      constituencyName: 'Nakuru Town East',
      wardName: 'Biashara',
      nearestTown: 'Nakuru City',
      targetParticipants: 100,
      paymentRequired: false,
      ticketPriceMajor: 0,
      requireEmail: false,
    });

    // Send & verify origin-bound OTP
    const challenge = store.sendOtp('0715998877', '+254', 'sms');
    expect(challenge.formattedSms).toContain(`@${store.getSystemConfig().defaultDomain} #${challenge.code}`);
    expect(store.verifyOtp(challenge.id, '000000').verified).toBe(false);
    const otpOk = store.verifyOtp(challenge.id, challenge.code);
    expect(otpOk.verified).toBe(true);

    const regRes = store.registerPublicParticipant({
      eventId: event.id,
      fullName: 'Daniel Kipchoge',
      callingCode: '+254',
      phoneRaw: '0715998877',
      phoneVerified: true,
      countryIso: 'KE',
      regionName: 'Rift Valley',
      countyName: 'Nakuru',
      constituencyName: 'Nakuru Town East',
      wardName: 'Biashara',
      nearestTown: 'Nakuru City',
      consentAccepted: true,
      createPermanentAccount: false,
    });

    expect(regRes.participant.hasPermanentAccount).toBe(false);
    expect(regRes.participant.phoneE164).toBe('+254715998877');
    expect(regRes.registration.status).toBe('confirmed');
    expect(regRes.registration.qrPayload).toContain(regRes.registration.registrationRef);
    expect(store.getCapacitySummary(organisation.id).availableSpaces).toBe(9);
  });

  it('8 & 9. Bulk participant import preview, duplicate phone detection, and capacity enforcement work', () => {
    const members = store.getAllMembersForLoginDemo();
    const org1Admin = members.find((m) => m.id === 'mem-org1-admin')!;

    const preview = store.previewBulkImport(org1Admin, 'org-civic-ke', 'evt-nairobi-summit', [
      { rowNumber: 2, fullName: 'Alice Mumbi', phone: '0799112233', countyName: 'Kiambu', constituencyName: 'Ruiru', wardName: 'Kahawa Sukari', nearestTown: 'Ruiru' },
      { rowNumber: 3, fullName: 'Duplicate In File', phone: '+254799112233', countyName: 'Kiambu' },
      { rowNumber: 4, fullName: 'Already Registered', phone: '0722451890', countyName: 'Nairobi' },
      { rowNumber: 5, fullName: '', phone: '123', countyName: '' },
    ]);

    expect(preview.validCount).toBe(1);
    expect(preview.duplicateCount).toBe(2);
    expect(preview.invalidCount).toBe(1);

    const commitRes = store.commitBulkImport(org1Admin, 'org-civic-ke', 'evt-nairobi-summit', preview.rows, true, 'whatsapp');
    expect(commitRes.importedCount).toBe(1);
    expect(commitRes.invitationsSent).toBe(1);
  });

  it('10, 11, 12, 13 & 14. Geographic stats, RBAC permissions, comms, QR/offline check-in, and strict multi-org isolation work', () => {
    const members = store.getAllMembersForLoginDemo();
    const org1Admin = members.find((m) => m.id === 'mem-org1-admin')!;
    const org1Volunteer = members.find((m) => m.id === 'mem-org1-vol')!;
    const org2Admin = members.find((m) => m.id === 'mem-org2-admin')!;

    // 14. Cross-organisation isolation enforced at store/backend layer
    expect(() => store.getOrganisationParticipants(org1Admin, 'org-pan-africa')).toThrow(/403 Forbidden/);
    expect(() => store.getOrganisationParticipants(org2Admin, 'org-civic-ke')).toThrow(/403 Forbidden/);
    expect(() => store.expandCapacity(org2Admin, 'org-civic-ke', 10, 'pack_10')).toThrow(/403 Forbidden/);

    // 11. Role permissions enforced at backend layer
    expect(() => store.expandCapacity(org1Volunteer, 'org-civic-ke', 10, 'pack_10')).toThrow(/403 Forbidden/);
    expect(() => store.getAuditLogs(org1Volunteer, 'org-civic-ke')).toThrow(/403 Forbidden/);

    // 10. Geographic stats accurate
    const geo = store.getGeographicStats(org1Admin, 'org-civic-ke');
    expect(geo.some((g) => g.countyName === 'Nairobi' && g.registered >= 1)).toBe(true);

    // 12. Communications campaign respects opt-in preferences
    const cmp = store.sendCampaign(org1Admin, 'org-civic-ke', {
      campaignName: 'Summit Gate Notice',
      channel: 'whatsapp',
      body: 'Gate B opens at 07:30 EAT.',
    });
    expect(cmp.recipientCount).toBeGreaterThan(0);
    expect(cmp.deliveredCount + cmp.optedOutCount).toBe(cmp.recipientCount);

    // 13. QR check-in + duplicate prevention + offline queue sync
    const checkIn = store.checkInParticipant(org1Volunteer, 'org-civic-ke', 'evt-nairobi-summit', 'EF-2026-L312B', 'qr_scan', false);
    expect(checkIn.status).toBe('checked_in');
    expect(() =>
      store.checkInParticipant(org1Volunteer, 'org-civic-ke', 'evt-nairobi-summit', 'EF-2026-L312B', 'qr_scan', false),
    ).toThrow(/Duplicate check-in blocked/);

    // Offline scan + sync
    const offlineScan = store.checkInParticipant(org1Volunteer, 'org-civic-ke', 'evt-nairobi-summit', 'EF-2026-R550K', 'qr_scan', true);
    expect(offlineScan.status).toBe('queued_offline');
    const syncRes = store.syncOfflineQueue(org1Volunteer, 'org-civic-ke');
    expect(syncRes.syncedCount).toBe(1);
    expect(syncRes.conflicts).toHaveLength(0);
  });

  it('Phone normalization handles local Kenyan 07xx/01xx and international formats', () => {
    expect(normalizePhone('0712 345 678', '+254').phoneE164).toBe('+254712345678');
    expect(normalizePhone('+256 772 440 210', '+256').phoneE164).toBe('+256772440210');
    expect(normalizePhone('12', '+254').valid).toBe(false);
  });
});
