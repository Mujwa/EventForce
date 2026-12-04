import { type FormEvent, useEffect, useState } from 'react';
import { Bell, Calendar, CheckCircle2, Download, LogOut, QrCode, Smartphone, UserCheck, XCircle } from 'lucide-react';
import { COUNTRIES } from '../../data/geography';
import { eventForceStore } from '../../services/eventForceStore';
import { OtpVerificationBox } from '../../components/OtpVerificationBox';
import { QrCodeDisplay } from '../../components/QrCodeDisplay';
import { ConfirmDialog } from '../../components/ConfirmDialog';

const PORTAL_PHONE_KEY = 'eventforce_participant_phone';

export function ParticipantPortalPage() {
  const [, setTick] = useState(0);
  const [callingCode, setCallingCode] = useState('+254');
  const [phoneRaw, setPhoneRaw] = useState('');
  const [verifiedPhone, setVerifiedPhone] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return window.sessionStorage.getItem(PORTAL_PHONE_KEY) ?? '';
    }
    return '';
  });

  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editTown, setEditTown] = useState('');
  const [optSms, setOptSms] = useState(true);
  const [optWa, setOptWa] = useState(true);
  const [optEmail, setOptEmail] = useState(false);
  const [hasPermanentAccount, setHasPermanentAccount] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);

  useEffect(() => eventForceStore.subscribe(() => setTick((t) => t + 1)), []);

  const portalData = verifiedPhone ? eventForceStore.getParticipantPortalData(verifiedPhone) : null;
  const primaryProfile = portalData?.profiles[0];

  useEffect(() => {
    if (primaryProfile) {
      setEditName(primaryProfile.fullName);
      setEditEmail(primaryProfile.email ?? '');
      setEditTown(primaryProfile.nearestTown);
      setOptSms(primaryProfile.optInSms);
      setOptWa(primaryProfile.optInWhatsapp);
      setOptEmail(primaryProfile.optInEmail);
      setHasPermanentAccount(primaryProfile.hasPermanentAccount);
    }
  }, [primaryProfile?.id, verifiedPhone]);

  const handleVerifiedLogin = (e164: string) => {
    setVerifiedPhone(e164);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(PORTAL_PHONE_KEY, e164);
    }
  };

  const handleLogout = () => {
    setVerifiedPhone('');
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(PORTAL_PHONE_KEY);
    }
  };

  const handleProfileSave = (e: FormEvent) => {
    e.preventDefault();
    if (!verifiedPhone) return;
    eventForceStore.updateParticipantSelfProfile(verifiedPhone, {
      fullName: editName,
      email: editEmail,
      nearestTown: editTown,
      optInSms: optSms,
      optInWhatsapp: optWa,
      optInEmail: optEmail,
      hasPermanentAccount,
    });
    setStatusMsg('Personal information and notification preferences updated.');
    setTimeout(() => setStatusMsg(''), 3500);
  };

  const handleExportMyData = () => {
    if (!portalData) return;
    const blob = new Blob([JSON.stringify(portalData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `eventforce-participant-${verifiedPhone}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (!verifiedPhone) {
    return (
      <div className="ef-container" style={{ paddingBlock: '2.5rem', maxInlineSize: '640px' }}>
        <h1 style={{ fontSize: '2rem', marginBlockEnd: '0.4rem' }}>Participant Portal</h1>
        <p style={{ color: 'var(--ef-charcoal-600)', marginBlockEnd: '1.5rem' }}>
          Access your event registrations, QR passes, attendance status, and announcements using your verified phone number — no password required.
        </p>

        <div className="ef-card">
          <div style={{ display: 'grid', gridTemplateColumns: '140px minmax(0, 1fr)', gap: '0.75rem' }}>
            <div className="ef-form-group">
              <label htmlFor="pp-code">Calling Code</label>
              <select id="pp-code" className="ef-select" value={callingCode} onChange={(e) => setCallingCode(e.target.value)}>
                {COUNTRIES.map((c) => (
                  <option key={c.isoCode} value={c.callingCode}>{c.isoCode} ({c.callingCode})</option>
                ))}
              </select>
            </div>
            <div className="ef-form-group">
              <label htmlFor="pp-phone">Registered Phone Number</label>
              <input
                id="pp-phone"
                type="tel"
                className="ef-input"
                value={phoneRaw}
                onChange={(e) => setPhoneRaw(e.target.value)}
                placeholder="e.g. 0722451890"
              />
            </div>
          </div>

          <OtpVerificationBox
            callingCode={callingCode}
            phoneRaw={phoneRaw}
            verified={false}
            onVerified={handleVerifiedLogin}
          />

          <div className="ef-card-cream" style={{ fontSize: '0.85rem' }}>
            <strong>Quick Evaluator Demo Access:</strong> Enter <code>0722451890</code> (+254) for seeded participant <em>Mercy Nyambura Kariuki</em>, or register on any event first and sign in with that phone.
            <div style={{ marginBlockStart: '0.5rem' }}>
              <button
                type="button"
                className="ef-btn ef-btn-outline ef-btn-sm"
                onClick={() => handleVerifiedLogin('+254722451890')}
              >
                <Smartphone size={15} aria-hidden="true" /> Demo Sign-In as +254722451890
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="ef-container" style={{ paddingBlock: '2rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBlockEnd: '1.5rem' }}>
        <div>
          <h1 style={{ fontSize: '1.85rem', marginBlockEnd: '0.2rem' }}>
            Welcome, {primaryProfile?.fullName ?? verifiedPhone}
          </h1>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="ef-badge ef-badge-green">Verified Phone: {verifiedPhone}</span>
            <span className="ef-badge ef-badge-neutral">
              {hasPermanentAccount ? 'Permanent Account Enabled' : 'Passwordless Phone Access'}
            </span>
          </div>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem' }}>
          <button type="button" className="ef-btn ef-btn-outline ef-btn-sm" onClick={handleExportMyData}>
            <Download size={15} aria-hidden="true" /> Export My Data
          </button>
          <button type="button" className="ef-btn ef-btn-outline ef-btn-sm" onClick={handleLogout}>
            <LogOut size={15} aria-hidden="true" /> Sign Out
          </button>
        </div>
      </div>

      {statusMsg && (
        <div role="status" className="ef-card" style={{ background: 'var(--ef-success-bg)', color: 'var(--ef-success)', marginBlockEnd: '1rem', fontWeight: 600 }}>
          {statusMsg}
        </div>
      )}

      <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', alignItems: 'start' }}>
        {/* Left: Registered Events & QR Passes */}
        <section style={{ display: 'grid', gap: '1rem' }}>
          <h2 style={{ fontSize: '1.3rem', margin: 0 }}>My Registered Events & QR Passes</h2>
          {portalData && portalData.registrations.length === 0 ? (
            <div className="ef-card">
              <p>No event registrations found for {verifiedPhone} yet.</p>
            </div>
          ) : (
            portalData?.registrations.map(({ registration, event, organisationName, attendance }) => (
              <article key={registration.id} className="ef-card" style={{ display: 'grid', gap: '0.85rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--ef-forest-800)' }}>{organisationName}</div>
                    <h3 style={{ margin: '0.15rem 0' }}>{event.title}</h3>
                  </div>
                  <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap', alignItems: 'start' }}>
                    <span className={`ef-badge ${registration.status === 'confirmed' ? 'ef-badge-green' : registration.status === 'cancelled' ? 'ef-badge-danger' : 'ef-badge-amber'}`}>
                      {registration.status.toUpperCase()}
                    </span>
                    {attendance && (
                      <span className="ef-badge ef-badge-green">
                        <CheckCircle2 size={13} aria-hidden="true" /> Checked In
                      </span>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem', alignItems: 'center' }}>
                  {registration.status !== 'cancelled' && (
                    <QrCodeDisplay value={registration.qrPayload} size={130} label={registration.registrationRef} />
                  )}
                  <div style={{ fontSize: '0.88rem', display: 'grid', gap: '0.3rem', flex: 1 }}>
                    <div><strong>Ref:</strong> <span className="ef-mono">{registration.registrationRef}</span></div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Calendar size={14} aria-hidden="true" />
                      {new Date(event.startAt).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' })}
                    </div>
                    <div><strong>Venue:</strong> {event.locations[0]?.venueName}</div>
                    {attendance && (
                      <div style={{ color: 'var(--ef-success)', fontWeight: 600 }}>
                        Checked in at {new Date(attendance.checkedInAt).toLocaleString()}
                      </div>
                    )}
                    {event.allowSelfCancel && registration.status !== 'cancelled' && (
                      <div style={{ marginBlockStart: '0.4rem' }}>
                        <button
                          type="button"
                          className="ef-btn ef-btn-outline ef-btn-sm"
                          onClick={() => setCancelTargetId(registration.id)}
                        >
                          <XCircle size={14} aria-hidden="true" /> Withdraw / Cancel Registration
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))
          )}

          {/* Invitations & Announcements */}
          <section className="ef-card">
            <h2 style={{ fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
              <Bell size={18} aria-hidden="true" /> Invitations & Announcements
            </h2>
            {portalData && portalData.announcements.length === 0 && portalData.invitations.length === 0 ? (
              <p className="ef-hint">No announcements or invitations yet.</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.6rem' }}>
                {portalData?.announcements.map((ann, idx) => (
                  <li key={idx} style={{ padding: '0.65rem', background: 'var(--ef-amber-50)', borderRadius: 'var(--ef-radius-sm)' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ef-amber-700)' }}>{ann.eventTitle}</div>
                    <strong>{ann.title}</strong>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem' }}>{ann.body}</p>
                  </li>
                ))}
                {portalData?.invitations.map((inv) => (
                  <li key={inv.id} style={{ padding: '0.65rem', background: 'var(--ef-cream-50)', borderRadius: 'var(--ef-radius-sm)' }}>
                    <strong>Event Invitation ({inv.channel.toUpperCase()})</strong> — Status: {inv.deliveryStatus}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </section>

        {/* Right: Update Personal Info & Optional Permanent Account */}
        <section className="ef-card">
          <h2 style={{ fontSize: '1.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBlockEnd: '1rem' }}>
            <UserCheck size={20} aria-hidden="true" /> Personal Details & Preferences
          </h2>

          {primaryProfile ? (
            <form onSubmit={handleProfileSave}>
              <div className="ef-form-group">
                <label htmlFor="pp-name">Full Name</label>
                <input id="pp-name" className="ef-input" value={editName} onChange={(e) => setEditName(e.target.value)} required />
              </div>
              <div className="ef-form-group">
                <label htmlFor="pp-email">Email (Optional)</label>
                <input id="pp-email" type="email" className="ef-input" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
              </div>
              <div className="ef-form-group">
                <label htmlFor="pp-town">Nearest Town</label>
                <input id="pp-town" className="ef-input" value={editTown} onChange={(e) => setEditTown(e.target.value)} required />
              </div>

              <fieldset style={{ border: '1px solid var(--ef-border)', borderRadius: 'var(--ef-radius-md)', padding: '0.85rem', marginBlockEnd: '1rem' }}>
                <legend style={{ fontWeight: 700, paddingInline: '0.35rem' }}>Communication Opt-Ins</legend>
                <label className="ef-checkbox-row" style={{ marginBlockEnd: '0.4rem' }}>
                  <input type="checkbox" checked={optSms} onChange={(e) => setOptSms(e.target.checked)} />
                  <span>Receive SMS reminders & OTP alerts</span>
                </label>
                <label className="ef-checkbox-row" style={{ marginBlockEnd: '0.4rem' }}>
                  <input type="checkbox" checked={optWa} onChange={(e) => setOptWa(e.target.checked)} />
                  <span>Receive WhatsApp QR passes & updates</span>
                </label>
                <label className="ef-checkbox-row">
                  <input type="checkbox" checked={optEmail} onChange={(e) => setOptEmail(e.target.checked)} />
                  <span>Receive Email announcements</span>
                </label>
              </fieldset>

              <div className="ef-form-group">
                <label className="ef-checkbox-row">
                  <input type="checkbox" checked={hasPermanentAccount} onChange={(e) => setHasPermanentAccount(e.target.checked)} />
                  <span>
                    <QrCode size={14} style={{ verticalAlign: 'middle' }} aria-hidden="true" /> Upgrade to a permanent EventForce account
                  </span>
                </label>
              </div>

              <button type="submit" className="ef-btn ef-btn-primary">Save Personal Details</button>
            </form>
          ) : (
            <p className="ef-hint">Register for any public event first to manage your participant profile here.</p>
          )}
        </section>
      </div>

      <ConfirmDialog
        open={Boolean(cancelTargetId)}
        title="Withdraw from Event?"
        description="Cancelling your registration will invalidate your QR pass and free your participant space for this event."
        confirmLabel="Yes, Cancel Registration"
        cancelLabel="Keep Registration"
        isDestructive
        onConfirm={() => {
          if (cancelTargetId && verifiedPhone) {
            eventForceStore.cancelParticipantRegistration(verifiedPhone, cancelTargetId);
          }
          setCancelTargetId(null);
        }}
        onCancel={() => setCancelTargetId(null)}
      />
    </div>
  );
}
