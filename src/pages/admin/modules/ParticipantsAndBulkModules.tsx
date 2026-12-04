import { type ChangeEvent, type FormEvent, useState } from 'react';
import * as XLSX from 'xlsx';
import { CheckCircle2, Download, FileSpreadsheet, Send, UserPlus } from 'lucide-react';
import { type BulkImportPreviewResult, type BulkImportRowInput, eventForceStore } from '../../../services/eventForceStore';
import { hasPermission } from '../../../services/rbac';
import { LocationSelector, type LocationValue } from '../../../components/LocationSelector';
import type { Organisation, OrganisationMember } from '../../../types/domain';

export function ParticipantsAndRegistrationsModule({
  actor,
  org,
  mode,
}: {
  actor: OrganisationMember;
  org: Organisation;
  mode: 'participants' | 'registrations';
}) {
  const rows = eventForceStore.getOrganisationRegistrations(actor, org.id);
  const events = eventForceStore.getOrganisationEvents(actor, org.id);
  const canWrite = hasPermission(actor, 'participants.write');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [showAdd, setShowAdd] = useState(false);

  const [eventId, setEventId] = useState(events[0]?.id ?? '');
  const [fullName, setFullName] = useState('');
  const [phoneRaw, setPhoneRaw] = useState('');
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState<LocationValue>({
    countryIso: 'KE',
    regionName: 'Nairobi',
    countyName: 'Nairobi',
    constituencyName: 'Westlands',
    wardName: 'Parklands/Highridge',
    nearestTown: 'Westlands',
  });
  const [error, setError] = useState('');

  const filtered = rows.filter((item) => {
    const matchesStatus = statusFilter === 'all' || item.registration.status === statusFilter;
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      item.participant.fullName.toLowerCase().includes(q) ||
      item.participant.phoneE164.includes(q) ||
      item.participant.countyName.toLowerCase().includes(q) ||
      item.registration.registrationRef.toLowerCase().includes(q);
    return matchesStatus && matchesQ;
  });

  const handleExportXlsx = () => {
    const exportData = filtered.map((item) => ({
      Reference: item.registration.registrationRef,
      FullName: item.participant.fullName,
      Phone: item.participant.phoneE164,
      Verified: item.participant.phoneVerified ? 'Yes' : 'No',
      Email: item.participant.email ?? '',
      Country: item.participant.countryName,
      Region: item.participant.regionName,
      County: item.participant.countyName,
      Constituency: item.participant.constituencyName,
      Ward: item.participant.wardName,
      NearestTown: item.participant.nearestTown,
      Event: item.event.title,
      Status: item.registration.status,
      CheckedIn: item.checkedIn ? 'Yes' : 'No',
    }));
    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Participants');
    XLSX.writeFile(wb, `${org.slug}-participants.xlsx`);
  };

  const handleManualAdd = (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      eventForceStore.addParticipantManual(actor, org.id, {
        eventId: eventId || events[0]?.id,
        fullName,
        callingCode: location.countryIso === 'KE' ? '+254' : '+256',
        phoneRaw,
        email,
        countryIso: location.countryIso,
        regionName: location.regionName,
        countyName: location.countyName,
        constituencyName: location.constituencyName,
        wardName: location.wardName,
        nearestTown: location.nearestTown,
      });
      setFullName('');
      setPhoneRaw('');
      setEmail('');
      setShowAdd(false);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ fontSize: '1.6rem', margin: 0 }}>
          {mode === 'participants' ? 'Participant Database' : 'Registration Management'}
        </h1>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="ef-btn ef-btn-outline ef-btn-sm" onClick={handleExportXlsx}>
            <Download size={15} aria-hidden="true" /> Export Excel (.xlsx)
          </button>
          {canWrite && (
            <button type="button" className="ef-btn ef-btn-primary ef-btn-sm" onClick={() => setShowAdd((s) => !s)}>
              <UserPlus size={15} aria-hidden="true" /> {showAdd ? 'Close' : 'Add Participant'}
            </button>
          )}
        </div>
      </div>

      {showAdd && canWrite && (
        <form onSubmit={handleManualAdd} className="ef-card">
          <h2 style={{ fontSize: '1.15rem', marginBlockEnd: '0.85rem' }}>Add Individual Participant</h2>
          <div className="ef-grid-3">
            <div className="ef-form-group">
              <label htmlFor="mp-event">Event *</label>
              <select id="mp-event" className="ef-select" value={eventId} onChange={(e) => setEventId(e.target.value)} required>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>{ev.title}</option>
                ))}
              </select>
            </div>
            <div className="ef-form-group">
              <label htmlFor="mp-name">Full Name *</label>
              <input id="mp-name" className="ef-input" value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </div>
            <div className="ef-form-group">
              <label htmlFor="mp-phone">Phone Number *</label>
              <input id="mp-phone" type="tel" className="ef-input" value={phoneRaw} onChange={(e) => setPhoneRaw(e.target.value)} placeholder="0712345678" required />
            </div>
          </div>
          <LocationSelector value={location} onChange={setLocation} />
          <div className="ef-form-group" style={{ maxInlineSize: '360px' }}>
            <label htmlFor="mp-email">Email (Optional)</label>
            <input id="mp-email" type="email" className="ef-input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          {error && <p role="alert" className="ef-error-text">{error}</p>}
          <button type="submit" className="ef-btn ef-btn-primary">Save Participant & Registration</button>
        </form>
      )}

      <div className="ef-card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'end' }}>
        <div className="ef-form-group" style={{ flex: '1 1 240px', marginBlockEnd: 0 }}>
          <label htmlFor="p-search">Search name, phone, county, or ref</label>
          <input id="p-search" type="search" className="ef-input" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="ef-form-group" style={{ flex: '0 1 190px', marginBlockEnd: 0 }}>
          <label htmlFor="p-status">Status</label>
          <select id="p-status" className="ef-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="all">All Statuses</option>
            <option value="confirmed">Confirmed</option>
            <option value="pending">Pending</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      <div className="ef-table-wrapper">
        <table className="ef-table ef-table-responsive">
          <caption>Showing {filtered.length} participant registration(s)</caption>
          <thead>
            <tr>
              <th scope="col">Ref</th>
              <th scope="col">Participant</th>
              <th scope="col">Phone</th>
              <th scope="col">Location</th>
              <th scope="col">Event</th>
              <th scope="col">Status</th>
              {canWrite && <th scope="col">Actions</th>}
            </tr>
          </thead>
          <tbody>
            {filtered.map(({ registration, participant, event, checkedIn }) => (
              <tr key={registration.id}>
                <td data-label="Ref" className="ef-mono">{registration.registrationRef}</td>
                <td data-label="Participant">
                  <strong>{participant.fullName}</strong>
                  {participant.email && <div className="ef-hint">{participant.email}</div>}
                </td>
                <td data-label="Phone" className="ef-mono">
                  {participant.phoneE164}{' '}
                  {participant.phoneVerified && <span className="ef-badge ef-badge-green">OTP</span>}
                </td>
                <td data-label="Location">
                  {participant.countyName} → {participant.constituencyName} → {participant.wardName} ({participant.nearestTown})
                </td>
                <td data-label="Event">{event.title}</td>
                <td data-label="Status">
                  <span className={`ef-badge ${registration.status === 'confirmed' ? 'ef-badge-green' : registration.status === 'cancelled' ? 'ef-badge-danger' : 'ef-badge-amber'}`}>
                    {registration.status}
                  </span>
                  {checkedIn && <span className="ef-badge ef-badge-green" style={{ marginInlineStart: '0.25rem' }}>Checked In</span>}
                </td>
                {canWrite && (
                  <td data-label="Actions">
                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      {registration.status !== 'confirmed' && (
                        <button
                          type="button"
                          className="ef-btn ef-btn-outline ef-btn-sm"
                          onClick={() => eventForceStore.updateRegistrationStatus(actor, org.id, registration.id, 'confirmed')}
                        >
                          Confirm
                        </button>
                      )}
                      {registration.status !== 'cancelled' && (
                        <button
                          type="button"
                          className="ef-btn ef-btn-outline ef-btn-sm"
                          onClick={() => eventForceStore.updateRegistrationStatus(actor, org.id, registration.id, 'cancelled')}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function BulkImportsModule({ actor, org }: { actor: OrganisationMember; org: Organisation }) {
  const events = eventForceStore.getOrganisationEvents(actor, org.id);
  const invitations = eventForceStore.getOrganisationInvitations(actor, org.id);
  const [eventId, setEventId] = useState(events[0]?.id ?? '');
  const [preview, setPreview] = useState<BulkImportPreviewResult | null>(null);
  const [sendInvites, setSendInvites] = useState(true);
  const [channel, setChannel] = useState<'whatsapp' | 'sms'>('whatsapp');
  const [resultMsg, setResultMsg] = useState('');
  const [error, setError] = useState('');

  const handleDownloadSample = () => {
    const sample = [
      {
        FullName: 'Esther Wanjiru Kamau',
        CallingCode: '+254',
        Phone: '0712889900',
        Country: 'Kenya',
        Region: 'Central',
        County: 'Kiambu',
        Constituency: 'Thika Town',
        Ward: 'Township',
        NearestTown: 'Thika',
        Email: 'esther.kamau@example.ke',
      },
      {
        FullName: 'Samuel Kiprono Korir',
        CallingCode: '+254',
        Phone: '0723445566',
        Country: 'Kenya',
        Region: 'Rift Valley',
        County: 'Uasin Gishu',
        Constituency: 'Kapseret',
        Ward: 'Langas',
        NearestTown: 'Eldoret',
        Email: '',
      },
      {
        FullName: 'Duplicate Row Example',
        CallingCode: '+254',
        Phone: '0712889900',
        Country: 'Kenya',
        Region: 'Central',
        County: 'Kiambu',
        Constituency: 'Thika Town',
        Ward: 'Township',
        NearestTown: 'Thika',
        Email: '',
      },
    ];
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Participants');
    XLSX.writeFile(wb, 'eventforce-bulk-import-template.xlsx');
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    setError('');
    setResultMsg('');
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const json = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

      const mapped: BulkImportRowInput[] = json.map((raw, idx) => ({
        rowNumber: idx + 2,
        fullName: String(raw.FullName ?? raw.full_name ?? raw.Name ?? ''),
        callingCode: String(raw.CallingCode ?? raw.calling_code ?? '+254'),
        phone: String(raw.Phone ?? raw.phone ?? raw.PhoneNumber ?? ''),
        email: String(raw.Email ?? raw.email ?? ''),
        country: String(raw.Country ?? raw.country ?? 'Kenya'),
        regionName: String(raw.Region ?? raw.region ?? ''),
        countyName: String(raw.County ?? raw.county ?? ''),
        constituencyName: String(raw.Constituency ?? raw.constituency ?? ''),
        wardName: String(raw.Ward ?? raw.ward ?? ''),
        nearestTown: String(raw.NearestTown ?? raw.nearest_town ?? raw.Town ?? ''),
      }));

      setPreview(eventForceStore.previewBulkImport(actor, org.id, eventId || events[0]?.id, mapped));
    } catch (err) {
      setError(`Failed to parse spreadsheet: ${(err as Error).message}`);
    }
  };

  const handleLoadBuiltInSamplePreview = () => {
    setError('');
    setResultMsg('');
    const sampleRows: BulkImportRowInput[] = [
      { rowNumber: 2, fullName: 'Esther Wanjiru Kamau', callingCode: '+254', phone: '0712889900', country: 'Kenya', countyName: 'Kiambu', constituencyName: 'Thika Town', wardName: 'Township', nearestTown: 'Thika' },
      { rowNumber: 3, fullName: 'Samuel Kiprono Korir', callingCode: '+254', phone: '0723445566', country: 'Kenya', countyName: 'Uasin Gishu', constituencyName: 'Kapseret', wardName: 'Langas', nearestTown: 'Eldoret' },
      { rowNumber: 4, fullName: 'Duplicate In File Test', callingCode: '+254', phone: '0712889900', country: 'Kenya', countyName: 'Kiambu', constituencyName: 'Thika Town', wardName: 'Township', nearestTown: 'Thika' },
      { rowNumber: 5, fullName: 'Already Registered Test', callingCode: '+254', phone: '0722451890', country: 'Kenya', countyName: 'Nairobi', constituencyName: 'Westlands', wardName: 'Parklands/Highridge', nearestTown: 'Westlands' },
    ];
    setPreview(eventForceStore.previewBulkImport(actor, org.id, eventId || events[0]?.id, sampleRows));
  };

  const handleCommit = () => {
    if (!preview) return;
    setError('');
    try {
      const res = eventForceStore.commitBulkImport(actor, org.id, eventId || events[0]?.id, preview.rows, sendInvites, channel);
      setResultMsg(`Imported ${res.importedCount} valid participant(s) and dispatched ${res.invitationsSent} ${channel.toUpperCase()} invitation(s).`);
      setPreview(null);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', margin: 0 }}>Bulk Participant Mobilisation (Excel / CSV)</h1>
          <p className="ef-hint">Upload .xlsx or .csv lists, preview & detect duplicate phone numbers before saving, and send tracked invitations.</p>
        </div>
        <button type="button" className="ef-btn ef-btn-outline ef-btn-sm" onClick={handleDownloadSample}>
          <Download size={15} aria-hidden="true" /> Download Excel Template
        </button>
      </div>

      <section className="ef-card">
        <div className="ef-grid-3" style={{ alignItems: 'end' }}>
          <div className="ef-form-group" style={{ marginBlockEnd: 0 }}>
            <label htmlFor="bulk-event">Target Event *</label>
            <select id="bulk-event" className="ef-select" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.title}</option>
              ))}
            </select>
          </div>
          <div className="ef-form-group" style={{ marginBlockEnd: 0 }}>
            <label htmlFor="bulk-file">Upload Excel (.xlsx) or CSV (.csv)</label>
            <input id="bulk-file" type="file" accept=".xlsx,.xls,.csv" className="ef-input" onChange={handleFileChange} />
          </div>
          <button type="button" className="ef-btn ef-btn-amber" onClick={handleLoadBuiltInSamplePreview}>
            <FileSpreadsheet size={16} aria-hidden="true" /> Preview Sample Batch
          </button>
        </div>

        {resultMsg && (
          <div role="status" style={{ marginBlockStart: '1rem', padding: '0.75rem', background: 'var(--ef-success-bg)', color: 'var(--ef-success)', borderRadius: 'var(--ef-radius-sm)', fontWeight: 600 }}>
            <CheckCircle2 size={16} style={{ verticalAlign: 'middle', marginInlineEnd: '0.4rem' }} aria-hidden="true" />
            {resultMsg}
          </div>
        )}
        {error && <p role="alert" className="ef-error-text" style={{ marginBlockStart: '0.75rem' }}>{error}</p>}
      </section>

      {preview && (
        <section className="ef-card" style={{ display: 'grid', gap: '1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
            <h2 style={{ fontSize: '1.15rem', margin: 0 }}>Validation & Duplicate Detection Preview</h2>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span className="ef-badge ef-badge-green">Valid: {preview.validCount}</span>
              <span className="ef-badge ef-badge-amber">Duplicates Blocked: {preview.duplicateCount}</span>
              <span className="ef-badge ef-badge-danger">Invalid: {preview.invalidCount}</span>
              <span className="ef-badge ef-badge-neutral">Available Spaces: {preview.availableSpaces}</span>
            </div>
          </div>

          {preview.exceedsCapacityBy > 0 && (
            <div role="alert" style={{ padding: '0.75rem', background: 'var(--ef-danger-bg)', color: 'var(--ef-danger)', borderRadius: 'var(--ef-radius-sm)', fontWeight: 600 }}>
              Batch exceeds available capacity by {preview.exceedsCapacityBy} space(s). Expand capacity first in Participant Capacity Management.
            </div>
          )}

          <div className="ef-table-wrapper">
            <table className="ef-table ef-table-responsive">
              <caption>Preview rows before saving to database</caption>
              <thead>
                <tr>
                  <th scope="col">Row</th>
                  <th scope="col">Full Name</th>
                  <th scope="col">Normalized E.164</th>
                  <th scope="col">County / Ward</th>
                  <th scope="col">Validation Status</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((r) => (
                  <tr key={r.rowNumber}>
                    <td data-label="Row">{r.rowNumber}</td>
                    <td data-label="Full Name">{r.fullName || '—'}</td>
                    <td data-label="Normalized E.164" className="ef-mono">{r.phoneE164 || r.phoneRaw}</td>
                    <td data-label="County / Ward">{r.countyName} · {r.wardName}</td>
                    <td data-label="Status">
                      <span className={`ef-badge ${r.status === 'valid' ? 'ef-badge-green' : r.status === 'invalid' ? 'ef-badge-danger' : 'ef-badge-amber'}`}>
                        {r.status}
                      </span>
                      {r.issues.length > 0 && <div className="ef-hint">{r.issues.join('; ')}</div>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <label className="ef-checkbox-row">
                <input type="checkbox" checked={sendInvites} onChange={(e) => setSendInvites(e.target.checked)} />
                <span>Send event invitations to imported participants</span>
              </label>
              {sendInvites && (
                <select className="ef-select" style={{ inlineSize: 'auto', minBlockSize: '38px' }} value={channel} onChange={(e) => setChannel(e.target.value as 'whatsapp' | 'sms')}>
                  <option value="whatsapp">WhatsApp Cloud</option>
                  <option value="sms">SMS Gateway</option>
                </select>
              )}
            </div>
            <button type="button" className="ef-btn ef-btn-primary" disabled={preview.validCount === 0 || preview.exceedsCapacityBy > 0} onClick={handleCommit}>
              <Send size={16} aria-hidden="true" /> Save {preview.validCount} Valid Participant(s)
            </button>
          </div>
        </section>
      )}

      <div className="ef-table-wrapper">
        <table className="ef-table ef-table-responsive">
          <caption>Invitation Delivery & Confirmation Tracking ({invitations.length})</caption>
          <thead>
            <tr>
              <th scope="col">Participant</th>
              <th scope="col">Phone</th>
              <th scope="col">Channel</th>
              <th scope="col">Token</th>
              <th scope="col">Delivery Status</th>
              <th scope="col">Sent At</th>
            </tr>
          </thead>
          <tbody>
            {invitations.map((inv) => (
              <tr key={inv.id}>
                <td data-label="Participant"><strong>{inv.fullName}</strong></td>
                <td data-label="Phone" className="ef-mono">{inv.phoneE164}</td>
                <td data-label="Channel">{inv.channel.toUpperCase()}</td>
                <td data-label="Token" className="ef-mono">{inv.inviteToken}</td>
                <td data-label="Status"><span className="ef-badge ef-badge-green">{inv.deliveryStatus}</span></td>
                <td data-label="Sent At">{new Date(inv.sentAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
