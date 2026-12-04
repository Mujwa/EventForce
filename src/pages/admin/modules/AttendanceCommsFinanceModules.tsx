import { type FormEvent, useState } from 'react';
import * as XLSX from 'xlsx';
import { BarChart3, CheckCircle2, CreditCard, Download, MessageSquare, QrCode, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import { eventForceStore } from '../../../services/eventForceStore';
import { hasPermission, ROLE_DEFINITIONS } from '../../../services/rbac';
import type { Organisation, OrganisationMember } from '../../../types/domain';

export function AttendanceManagementModule({ actor, org }: { actor: OrganisationMember; org: Organisation }) {
  const events = eventForceStore.getOrganisationEvents(actor, org.id);
  const regs = eventForceStore.getOrganisationRegistrations(actor, org.id);
  const attendance = eventForceStore.getOrganisationAttendance(actor, org.id);
  const offlineQueue = eventForceStore.getOfflineQueue(org.id);

  const [eventId, setEventId] = useState(events[0]?.id ?? '');
  const [qrInput, setQrInput] = useState('');
  const [offlineMode, setOfflineMode] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleCheckIn = (e: FormEvent) => {
    e.preventDefault();
    setMessage('');
    setError('');
    try {
      const res = eventForceStore.checkInParticipant(
        actor,
        org.id,
        eventId || events[0]?.id,
        qrInput,
        qrInput.startsWith('EVENTFORCE:') ? 'qr_scan' : 'manual_ref',
        offlineMode,
      );
      if (res.status === 'queued_offline') {
        setMessage(`Offline check-in queued locally for "${qrInput}". Sync when back online.`);
      } else {
        setMessage(`Checked in: ${res.participantName ?? qrInput}`);
      }
      setQrInput('');
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const handleSyncOffline = () => {
    setMessage('');
    setError('');
    const res = eventForceStore.syncOfflineQueue(actor, org.id);
    setMessage(`Synced ${res.syncedCount} offline check-in(s). Conflicts: ${res.conflicts.length}.`);
    if (res.conflicts.length > 0) {
      setError(res.conflicts.map((c) => `${c.qrOrRef}: ${c.reason}`).join(' | '));
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div>
          <h1 style={{ fontSize: '1.6rem', margin: 0 }}>Attendance & QR Check-In Desk</h1>
          <p className="ef-hint">Live QR scanning, duplicate check-in prevention, check-out, and offline-capable sync.</p>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className={`ef-btn ef-btn-sm ${offlineMode ? 'ef-btn-amber' : 'ef-btn-outline'}`}
            onClick={() => setOfflineMode((m) => !m)}
          >
            {offlineMode ? <WifiOff size={15} aria-hidden="true" /> : <Wifi size={15} aria-hidden="true" />}
            {offlineMode ? 'Offline Check-In Mode: ON' : 'Online Check-In Mode'}
          </button>
          {offlineQueue.length > 0 && (
            <button type="button" className="ef-btn ef-btn-primary ef-btn-sm" onClick={handleSyncOffline}>
              Sync {offlineQueue.length} Queued Scan(s)
            </button>
          )}
        </div>
      </div>

      <section className="ef-card">
        <form onSubmit={handleCheckIn} style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'end' }}>
          <div className="ef-form-group" style={{ flex: '1 1 220px', marginBlockEnd: 0 }}>
            <label htmlFor="att-event">Event</label>
            <select id="att-event" className="ef-select" value={eventId} onChange={(e) => setEventId(e.target.value)}>
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>{ev.title}</option>
              ))}
            </select>
          </div>
          <div className="ef-form-group" style={{ flex: '2 1 280px', marginBlockEnd: 0 }}>
            <label htmlFor="att-qr">Scan QR Payload or Enter Reference (e.g. EF-2026-L312B)</label>
            <input
              id="att-qr"
              className="ef-input ef-mono"
              value={qrInput}
              onChange={(e) => setQrInput(e.target.value)}
              placeholder="EVENTFORCE:evt-...:EF-2026-... or EF-2026-..."
              required
            />
          </div>
          <button type="submit" className="ef-btn ef-btn-primary">
            <QrCode size={17} aria-hidden="true" /> {offlineMode ? 'Queue Offline Scan' : 'Check In Participant'}
          </button>
        </form>

        {/* Quick-click helper pills from confirmed regs for rapid field/evaluator testing */}
        <div style={{ marginBlockStart: '0.75rem', display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
          <span className="ef-hint">Quick select un-scanned confirmed ref:</span>
          {regs
            .filter((r) => r.registration.status === 'confirmed' && !r.checkedIn)
            .slice(0, 4)
            .map((r) => (
              <button
                key={r.registration.id}
                type="button"
                className="ef-btn ef-btn-outline ef-btn-sm ef-mono"
                onClick={() => {
                  setEventId(r.event.id);
                  setQrInput(r.registration.qrPayload);
                }}
              >
                {r.registration.registrationRef}
              </button>
            ))}
        </div>

        {message && (
          <div role="status" style={{ marginBlockStart: '0.85rem', padding: '0.7rem', background: 'var(--ef-success-bg)', color: 'var(--ef-success)', borderRadius: 'var(--ef-radius-sm)', fontWeight: 600 }}>
            <CheckCircle2 size={15} style={{ verticalAlign: 'middle', marginInlineEnd: '0.35rem' }} aria-hidden="true" />
            {message}
          </div>
        )}
        {error && <p role="alert" className="ef-error-text" style={{ marginBlockStart: '0.75rem' }}>{error}</p>}
      </section>

      <div className="ef-table-wrapper">
        <table className="ef-table ef-table-responsive">
          <caption>Live Attendance Log ({attendance.length} checked in)</caption>
          <thead>
            <tr>
              <th scope="col">Reference</th>
              <th scope="col">Participant</th>
              <th scope="col">Method</th>
              <th scope="col">Checked In At</th>
              <th scope="col">Checked Out</th>
              <th scope="col">Action</th>
            </tr>
          </thead>
          <tbody>
            {attendance.map((att) => {
              const match = regs.find((r) => r.registration.id === att.registrationId);
              return (
                <tr key={att.id}>
                  <td data-label="Reference" className="ef-mono">{match?.registration.registrationRef ?? att.registrationId}</td>
                  <td data-label="Participant"><strong>{match?.participant.fullName ?? att.participantId}</strong></td>
                  <td data-label="Method"><span className="ef-badge ef-badge-green">{att.method}</span></td>
                  <td data-label="Checked In">{new Date(att.checkedInAt).toLocaleString()}</td>
                  <td data-label="Checked Out">{att.checkedOutAt ? new Date(att.checkedOutAt).toLocaleTimeString() : 'On Site'}</td>
                  <td data-label="Action">
                    {!att.checkedOutAt && (
                      <button
                        type="button"
                        className="ef-btn ef-btn-outline ef-btn-sm"
                        onClick={() => eventForceStore.checkOutParticipant(actor, org.id, att.id)}
                      >
                        Check Out
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function CommunicationsCentreModule({ actor, org }: { actor: OrganisationMember; org: Organisation }) {
  const events = eventForceStore.getOrganisationEvents(actor, org.id);
  const { templates, campaigns, logs } = eventForceStore.getCommunicationsData(actor, org.id);
  const canSend = hasPermission(actor, 'communications.send');

  const [campaignName, setCampaignName] = useState('');
  const [channel, setChannel] = useState<'whatsapp' | 'sms' | 'email'>('whatsapp');
  const [eventId, setEventId] = useState('');
  const [targetCounty, setTargetCounty] = useState('');
  const [body, setBody] = useState(templates[0]?.body ?? '');
  const [status, setStatus] = useState('');

  const handleSend = (e: FormEvent) => {
    e.preventDefault();
    const res = eventForceStore.sendCampaign(actor, org.id, {
      campaignName,
      channel,
      eventId: eventId || undefined,
      targetCounty: targetCounty || undefined,
      body,
    });
    setStatus(`Campaign "${res.campaignName}" sent via ${res.channel.toUpperCase()}: ${res.deliveredCount} delivered, ${res.optedOutCount} opted-out/skipped.`);
    setCampaignName('');
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>Communications Centre (WhatsApp, SMS & Email)</h1>

      {canSend && (
        <form onSubmit={handleSend} className="ef-card">
          <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.45rem', marginBlockEnd: '0.85rem' }}>
            <MessageSquare size={18} aria-hidden="true" /> Launch Targeted Campaign
          </h2>

          <div className="ef-grid-4">
            <div className="ef-form-group">
              <label htmlFor="cm-name">Campaign Name *</label>
              <input id="cm-name" className="ef-input" value={campaignName} onChange={(e) => setCampaignName(e.target.value)} placeholder="e.g. 24h Summit Reminder" required />
            </div>
            <div className="ef-form-group">
              <label htmlFor="cm-ch">Channel *</label>
              <select id="cm-ch" className="ef-select" value={channel} onChange={(e) => setChannel(e.target.value as 'whatsapp' | 'sms' | 'email')}>
                <option value="whatsapp">WhatsApp Business Cloud</option>
                <option value="sms">SMS Gateway</option>
                <option value="email">Email Notification</option>
              </select>
            </div>
            <div className="ef-form-group">
              <label htmlFor="cm-ev">Audience Event</label>
              <select id="cm-ev" className="ef-select" value={eventId} onChange={(e) => setEventId(e.target.value)}>
                <option value="">All Registered Participants</option>
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>{ev.title}</option>
                ))}
              </select>
            </div>
            <div className="ef-form-group">
              <label htmlFor="cm-cty">Target County (Optional)</label>
              <input id="cm-cty" className="ef-input" value={targetCounty} onChange={(e) => setTargetCounty(e.target.value)} placeholder="e.g. Nairobi" />
            </div>
          </div>

          <div className="ef-form-group">
            <label htmlFor="cm-tpl">Load Template</label>
            <select
              id="cm-tpl"
              className="ef-select"
              onChange={(e) => {
                const t = templates.find((item) => item.id === e.target.value);
                if (t) {
                  setChannel(t.channel);
                  setBody(t.body);
                }
              }}
            >
              <option value="">Select reusable template...</option>
              {templates.map((t) => (
                <option key={t.id} value={t.id}>{t.name} ({t.channel.toUpperCase()})</option>
              ))}
            </select>
          </div>

          <div className="ef-form-group">
            <label htmlFor="cm-body">Message Body *</label>
            <textarea id="cm-body" className="ef-textarea" value={body} onChange={(e) => setBody(e.target.value)} required />
          </div>

          {status && (
            <div role="status" style={{ padding: '0.7rem', background: 'var(--ef-success-bg)', color: 'var(--ef-success)', borderRadius: 'var(--ef-radius-sm)', marginBlockEnd: '0.75rem', fontWeight: 600 }}>
              {status}
            </div>
          )}

          <button type="submit" className="ef-btn ef-btn-primary">Send Campaign & Log Delivery</button>
        </form>
      )}

      <div className="ef-grid-2">
        <div className="ef-table-wrapper">
          <table className="ef-table ef-table-responsive">
            <caption>Campaign History ({campaigns.length})</caption>
            <thead>
              <tr>
                <th scope="col">Campaign</th>
                <th scope="col">Channel</th>
                <th scope="col">Delivered / Total</th>
                <th scope="col">Opted Out</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((c) => (
                <tr key={c.id}>
                  <td data-label="Campaign"><strong>{c.campaignName}</strong></td>
                  <td data-label="Channel">{c.channel.toUpperCase()}</td>
                  <td data-label="Delivered">{c.deliveredCount} / {c.recipientCount}</td>
                  <td data-label="Opted Out">{c.optedOutCount}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="ef-table-wrapper">
          <table className="ef-table ef-table-responsive">
            <caption>Delivery & Opt-In Logs ({logs.length})</caption>
            <thead>
              <tr>
                <th scope="col">Recipient</th>
                <th scope="col">Channel</th>
                <th scope="col">Status</th>
                <th scope="col">Provider Ref</th>
              </tr>
            </thead>
            <tbody>
              {logs.slice(0, 15).map((l) => (
                <tr key={l.id}>
                  <td data-label="Recipient" className="ef-mono">{l.recipientAddress}</td>
                  <td data-label="Channel">{l.channel}</td>
                  <td data-label="Status">
                    <span className={`ef-badge ${l.deliveryStatus === 'opted_out' ? 'ef-badge-amber' : 'ef-badge-green'}`}>
                      {l.deliveryStatus}
                    </span>
                  </td>
                  <td data-label="Provider Ref" className="ef-mono" style={{ fontSize: '0.75rem' }}>{l.providerMessageId}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export function FinanceAndPaymentsModule({
  actor,
  org,
  mode,
}: {
  actor: OrganisationMember;
  org: Organisation;
  mode: 'payments' | 'finance';
}) {
  const events = eventForceStore.getOrganisationEvents(actor, org.id);
  const { payments, budgets, sponsors } = eventForceStore.getFinanceData(actor, org.id);
  const canWrite = hasPermission(actor, 'finance.write');

  const totalPayments = payments.reduce((sum, p) => sum + p.amountMinor, 0) / 100;
  const totalBudgetPlanned = budgets.reduce((sum, b) => sum + b.plannedAmountMinor, 0) / 100;
  const totalBudgetActual = budgets.reduce((sum, b) => sum + b.actualAmountMinor, 0) / 100;
  const totalSponsorReceived = sponsors.reduce((sum, s) => sum + s.receivedAmountMinor, 0) / 100;

  const [payerName, setPayerName] = useState('');
  const [gateway, setGateway] = useState<'mpesa' | 'card'>('mpesa');
  const [amountMajor, setAmountMajor] = useState('500');

  const handleRecordPayment = (e: FormEvent) => {
    e.preventDefault();
    eventForceStore.recordManualPayment(actor, org.id, {
      eventId: events[0]?.id ?? '',
      payerName,
      gateway,
      amountMajor: Number(amountMajor),
      currency: 'KES',
    });
    setPayerName('');
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <h1 style={{ fontSize: '1.6rem', margin: 0 }}>
        {mode === 'payments' ? 'Ticketing & Payment Gateways (M-Pesa / Card)' : 'Finance, Budgets & Sponsorship Reconciliation'}
      </h1>

      <div className="ef-grid-4">
        <div className="ef-card">
          <div className="ef-hint">Ticket & Payment Collections</div>
          <div className="ef-stat-value">KES {totalPayments.toLocaleString()}</div>
        </div>
        <div className="ef-card">
          <div className="ef-hint">Sponsorship Received</div>
          <div className="ef-stat-value">KES {totalSponsorReceived.toLocaleString()}</div>
        </div>
        <div className="ef-card">
          <div className="ef-hint">Planned Budget</div>
          <div className="ef-stat-value">KES {totalBudgetPlanned.toLocaleString()}</div>
        </div>
        <div className="ef-card">
          <div className="ef-hint">Actual Spend</div>
          <div className="ef-stat-value">KES {totalBudgetActual.toLocaleString()}</div>
        </div>
      </div>

      {canWrite && (
        <form onSubmit={handleRecordPayment} className="ef-card" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.85rem', alignItems: 'end' }}>
          <div className="ef-form-group" style={{ flex: '1 1 200px', marginBlockEnd: 0 }}>
            <label htmlFor="pay-name">Payer Name *</label>
            <input id="pay-name" className="ef-input" value={payerName} onChange={(e) => setPayerName(e.target.value)} required />
          </div>
          <div className="ef-form-group" style={{ flex: '0 1 180px', marginBlockEnd: 0 }}>
            <label htmlFor="pay-gw">Gateway</label>
            <select id="pay-gw" className="ef-select" value={gateway} onChange={(e) => setGateway(e.target.value as 'mpesa' | 'card')}>
              <option value="mpesa">M-Pesa Daraja</option>
              <option value="card">Card Gateway</option>
            </select>
          </div>
          <div className="ef-form-group" style={{ flex: '0 1 160px', marginBlockEnd: 0 }}>
            <label htmlFor="pay-amt">Amount (KES)</label>
            <input id="pay-amt" type="number" min={10} className="ef-input" value={amountMajor} onChange={(e) => setAmountMajor(e.target.value)} required />
          </div>
          <button type="submit" className="ef-btn ef-btn-primary">
            <CreditCard size={16} aria-hidden="true" /> Record Payment & Receipt
          </button>
        </form>
      )}

      <div className="ef-table-wrapper">
        <table className="ef-table ef-table-responsive">
          <caption>Payment & Receipt Ledger ({payments.length})</caption>
          <thead>
            <tr>
              <th scope="col">Receipt</th>
              <th scope="col">Payer</th>
              <th scope="col">Gateway</th>
              <th scope="col">Provider Ref</th>
              <th scope="col">Amount</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {payments.map((p) => (
              <tr key={p.id}>
                <td data-label="Receipt" className="ef-mono">{p.receiptNumber}</td>
                <td data-label="Payer"><strong>{p.payerName}</strong></td>
                <td data-label="Gateway">{p.gateway.toUpperCase()}</td>
                <td data-label="Provider Ref" className="ef-mono">{p.providerReference}</td>
                <td data-label="Amount">{p.currency} {(p.amountMinor / 100).toLocaleString()}</td>
                <td data-label="Status"><span className="ef-badge ef-badge-green">{p.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {mode === 'finance' && (
        <div className="ef-grid-2">
          <div className="ef-table-wrapper">
            <table className="ef-table ef-table-responsive">
              <caption>Event Budgets & Expenses</caption>
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">Planned</th>
                  <th scope="col">Actual</th>
                </tr>
              </thead>
              <tbody>
                {budgets.map((b) => (
                  <tr key={b.id}>
                    <td data-label="Category"><strong>{b.category}</strong><div className="ef-hint">{b.description}</div></td>
                    <td data-label="Planned">{b.currency} {(b.plannedAmountMinor / 100).toLocaleString()}</td>
                    <td data-label="Actual">{b.currency} {(b.actualAmountMinor / 100).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="ef-table-wrapper">
            <table className="ef-table ef-table-responsive">
              <caption>Sponsors & Commitments</caption>
              <thead>
                <tr>
                  <th scope="col">Sponsor</th>
                  <th scope="col">Tier</th>
                  <th scope="col">Committed / Received</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {sponsors.map((s) => (
                  <tr key={s.id}>
                    <td data-label="Sponsor"><strong>{s.name}</strong></td>
                    <td data-label="Tier">{s.tier.toUpperCase()}</td>
                    <td data-label="Committed / Received">
                      {s.currency} {(s.committedAmountMinor / 100).toLocaleString()} / {(s.receivedAmountMinor / 100).toLocaleString()}
                    </td>
                    <td data-label="Status"><span className="ef-badge ef-badge-amber">{s.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export function ReportsAndAnalyticsModule({ actor, org }: { actor: OrganisationMember; org: Organisation }) {
  const cap = eventForceStore.getCapacitySummary(org.id);
  const geoStats = eventForceStore.getGeographicStats(actor, org.id);
  const attendance = eventForceStore.getOrganisationAttendance(actor, org.id);

  const exportFullReport = () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet([cap]), 'CapacitySummary');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(geoStats), 'GeographicPerformance');
    XLSX.writeFile(wb, `${org.slug}-mobilisation-report.xlsx`);
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ fontSize: '1.6rem', margin: 0 }}>Reports & Mobilisation Analytics</h1>
        <button type="button" className="ef-btn ef-btn-primary ef-btn-sm" onClick={exportFullReport}>
          <Download size={15} aria-hidden="true" /> Export Executive Workbook (.xlsx)
        </button>
      </div>

      <div className="ef-grid-3">
        <div className="ef-card">
          <BarChart3 size={22} color="var(--ef-forest-900)" aria-hidden="true" />
          <div className="ef-hint" style={{ marginBlockStart: '0.4rem' }}>Capacity Utilization</div>
          <div className="ef-stat-value">
            {Math.round((cap.actualRegistered / Math.max(cap.allocatedCapacity, 1)) * 100)}%
          </div>
          <div className="ef-hint">{cap.actualRegistered} of {cap.allocatedCapacity} allocated spaces</div>
        </div>
        <div className="ef-card">
          <div className="ef-hint">Attendance Conversion</div>
          <div className="ef-stat-value">
            {cap.confirmedCount > 0 ? Math.round((attendance.length / cap.confirmedCount) * 100) : 0}%
          </div>
          <div className="ef-hint">{attendance.length} checked-in vs {cap.confirmedCount} confirmed</div>
        </div>
        <div className="ef-card">
          <div className="ef-hint">Geographic Spread</div>
          <div className="ef-stat-value">{geoStats.length}</div>
          <div className="ef-hint">Active counties / districts mobilised</div>
        </div>
      </div>
    </div>
  );
}

export function SecurityAndAuditModule({ actor, org }: { actor: OrganisationMember; org: Organisation }) {
  const logs = eventForceStore.getAuditLogs(actor, org.id);
  const [isolationTestResult, setIsolationTestResult] = useState('');

  const runCrossOrgIsolationCheck = () => {
    const otherOrgId = org.id === 'org-civic-ke' ? 'org-pan-africa' : 'org-civic-ke';
    try {
      eventForceStore.getOrganisationParticipants(actor, otherOrgId);
      setIsolationTestResult(
        actor.role === 'platform_super_admin'
          ? 'Platform Super Admin is authorized across tenants. Switch to an Organisation Admin role to verify tenant denial.'
          : 'UNEXPECTED: Cross-org read succeeded!',
      );
    } catch (err) {
      setIsolationTestResult(`VERIFIED BLOCKED: ${(err as Error).message}`);
    }
  };

  return (
    <div style={{ display: 'grid', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem' }}>
        <h1 style={{ fontSize: '1.6rem', margin: 0 }}>Security, RBAC & Immutable Audit Logs</h1>
        <button type="button" className="ef-btn ef-btn-amber ef-btn-sm" onClick={runCrossOrgIsolationCheck}>
          <ShieldCheck size={15} aria-hidden="true" /> Run Cross-Org Isolation Self-Test
        </button>
      </div>

      {isolationTestResult && (
        <div role="status" className="ef-card" style={{ background: 'var(--ef-forest-50)', borderColor: 'var(--ef-forest-800)', fontWeight: 600 }}>
          {isolationTestResult}
        </div>
      )}

      <div className="ef-table-wrapper">
        <table className="ef-table ef-table-responsive">
          <caption>10-Tier Role-Based Access Control Matrix</caption>
          <thead>
            <tr>
              <th scope="col">Tier</th>
              <th scope="col">Role</th>
              <th scope="col">Backend Enforced Permissions</th>
            </tr>
          </thead>
          <tbody>
            {Object.values(ROLE_DEFINITIONS).map((r) => (
              <tr key={r.slug}>
                <td data-label="Tier">Level {r.level}</td>
                <td data-label="Role"><strong>{r.name}</strong></td>
                <td data-label="Permissions" className="ef-mono" style={{ fontSize: '0.75rem' }}>
                  {r.permissions.length > 0 ? r.permissions.join(', ') : 'Self-service participant portal only'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ef-table-wrapper">
        <table className="ef-table ef-table-responsive">
          <caption>Security & Activity Audit Trail ({logs.length})</caption>
          <thead>
            <tr>
              <th scope="col">Timestamp</th>
              <th scope="col">Actor</th>
              <th scope="col">Role</th>
              <th scope="col">Action</th>
              <th scope="col">Entity</th>
              <th scope="col">Metadata</th>
            </tr>
          </thead>
          <tbody>
            {logs.map((l) => (
              <tr key={l.id}>
                <td data-label="Timestamp">{new Date(l.createdAt).toLocaleString()}</td>
                <td data-label="Actor"><strong>{l.actorName}</strong></td>
                <td data-label="Role">{l.actorRole}</td>
                <td data-label="Action" className="ef-mono">{l.action}</td>
                <td data-label="Entity">{l.entityType}</td>
                <td data-label="Metadata" className="ef-mono" style={{ fontSize: '0.72rem' }}>{JSON.stringify(l.metadata)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
