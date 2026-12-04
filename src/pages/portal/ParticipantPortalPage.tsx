import { type FormEvent, useEffect, useState } from 'react';
import { Bell, Calendar, CheckCircle2, Download, LogOut, UserCheck, XCircle, Users, Copy, Share2 } from 'lucide-react';
import { COUNTRIES } from '../../data/geography';
import { OtpVerificationBox } from '../../components/OtpVerificationBox';
import { QrCodeDisplay } from '../../components/QrCodeDisplay';
import { ConfirmDialog } from '../../components/ConfirmDialog';
import { supabase } from '../../services/supabaseClient';

export function ParticipantPortalPage() {
  const [portalData, setPortalData] = useState<any>(null);
  const [sessionToken, setSessionToken] = useState('');
  const [portalLoading, setPortalLoading] = useState(false);
  const [callingCode, setCallingCode] = useState('+254');
  const [phoneRaw, setPhoneRaw] = useState('');
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [referralUrl, setReferralUrl] = useState('');
  const [referralBusy, setReferralBusy] = useState(false);
  const [referralError, setReferralError] = useState('');

  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editTown, setEditTown] = useState('');
  const [optSms, setOptSms] = useState(true);
  const [optWa, setOptWa] = useState(true);
  const [optEmail, setOptEmail] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [cancelTargetId, setCancelTargetId] = useState<string | null>(null);

  const primaryProfile = portalData?.profiles?.[0];

  useEffect(() => {
    if (primaryProfile) {
      setEditName(primaryProfile.fullName);
      setEditEmail(primaryProfile.email ?? '');
      setEditTown(primaryProfile.nearestTown);
      setOptSms(primaryProfile.optInSms);
      setOptWa(primaryProfile.optInWhatsapp);
      setOptEmail(primaryProfile.optInEmail);
    }
  }, [primaryProfile?.id, verifiedPhone]);

  const handleVerifiedLogin = async (e164: string) => {
    if (!supabase) return;
    setPortalLoading(true);
    setReferralError('');
    try {
      const { data: session, error: sessionError } = await supabase.functions.invoke('participant-portal', { body: { action: 'session', phone_e164: e164 } });
      if (sessionError || !session?.session_token) throw new Error(session?.error || sessionError?.message || 'Could not create a secure participant session.');
      const token = session.session_token as string;
      const { data, error } = await supabase.functions.invoke('participant-portal', { body: { action: 'load', session_token: token } });
      if (error || !data?.profiles?.length) throw new Error(data?.error || error?.message || 'No participant profile was found for this verified phone.');
      const profiles = data.profiles.map((p: any) => ({
        id: p.id, organisationId: p.organisation_id, hasPermanentAccount: Boolean(p.user_id),
        fullName: p.full_name, callingCode: p.calling_code, phoneLocal: p.phone_local,
        phoneE164: p.phone_e164, phoneVerified: p.phone_verified, phoneVerifiedAt: p.phone_verified_at,
        email: p.email ?? '', nearestTown: p.nearest_town, optInSms: p.opt_in_sms,
        optInWhatsapp: p.opt_in_whatsapp, optInEmail: p.opt_in_email,
      }));
      const registrations = (data.registrations ?? []).map((item: any) => ({
        registration: { id: item.registration.id, registrationRef: item.registration.registration_ref, qrPayload: item.registration.qr_payload, status: item.registration.status, paymentStatus: item.registration.payment_status, registeredAt: item.registration.registered_at },
        event: { title: item.event.title, startAt: item.event.start_at, allowSelfCancel: item.event.allow_self_cancel, locations: (item.event.locations ?? []).map((l: any) => ({ venueName: l.venue_name, addressLine: l.address_line, nearestTown: l.nearest_town })) },
        organisationName: item.organisation_name,
        attendance: item.attendance ? { checkedInAt: item.attendance.checked_in_at } : undefined,
      }));
      const invitations = (data.invitations ?? []).map((i: any) => ({ id: i.id, channel: i.channel, deliveryStatus: i.delivery_status }));
      setSessionToken(token);
      setVerifiedPhone(e164);
      setPortalData({ profiles, registrations, invitations, announcements: [], referrals: data.referrals ?? [] });
      setReferralUrl('');
    } catch (err) {
      setVerifiedPhone('');
      setPortalData(null);
      setReferralError((err as Error).message);
    } finally { setPortalLoading(false); }
  };

  const handleCreateReferral = async () => {
    if (!verifiedPhone || !supabase) {
      setReferralError('EventForce services are not configured. Please contact the organiser.');
      return;
    }
    setReferralBusy(true);
    setReferralError('');
    try {
      const { data, error } = await supabase.functions.invoke('create-participant-referral', {
        body: { session_token: sessionToken, organisation_id: primaryProfile?.organisationId },
      });
      if (error || !data?.referral_url) throw new Error(data?.error || error?.message || 'Could not create referral link.');
      setReferralUrl(data.referral_url);
    } catch (err) {
      setReferralError((err as Error).message);
    } finally {
      setReferralBusy(false);
    }
  };

  const handleCopyReferral = async () => {
    if (!referralUrl) return;
    await navigator.clipboard.writeText(referralUrl);
    setStatusMsg('Referral link copied. Share it with someone who wants to join EventForce.');
  };

  const handleShareReferral = async () => {
    if (!referralUrl) return;
    if (navigator.share) {
      await navigator.share({ title: 'Join EventForce', text: 'You are invited to join EventForce. Verify your phone number to register.', url: referralUrl });
    } else {
      await handleCopyReferral();
    }
  };

  const handleLogout = async () => {
    if (supabase && sessionToken) await supabase.functions.invoke('participant-portal', { body: { action: 'logout', session_token: sessionToken } });
    setSessionToken(''); setVerifiedPhone(''); setPortalData(null); setReferralUrl(''); setReferralError('');
  };

  const handleProfileSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!sessionToken || !supabase) return;
    const { error, data } = await supabase.functions.invoke('participant-portal', {
      body: { action: 'update-profile', session_token: sessionToken, participant_id: primaryProfile?.id, full_name: editName, email: editEmail, nearest_town: editTown, opt_in_sms: optSms, opt_in_whatsapp: optWa, opt_in_email: optEmail },
    });
    if (error || data?.error) { setStatusMsg(data?.error || error?.message || 'Could not save profile.'); return; }
    setStatusMsg('Personal information and notification preferences updated.');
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

          <p className="ef-hint">For security, demo sign-in is disabled. You must verify control of your phone using the one-time code.</p>
          {portalLoading && <p role="status">Opening your secure participant portal…</p>}
          {referralError && <p role="alert" className="ef-error-text">{referralError}</p>}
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
              {primaryProfile?.hasPermanentAccount ? 'Permanent Account Enabled' : 'Passwordless Phone Access'}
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

      <section className="ef-card" style={{ marginBlockEnd: '1.25rem' }}>
        <h2 style={{ fontSize: '1.2rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <Users size={19} aria-hidden="true" /> Grow the EventForce Network
        </h2>
        <p className="ef-hint">Invite someone to join EventForce using your personal referral link. They must verify their own phone number and provide their own registration details. Sharing this link does not subscribe them to event messages.</p>
        <button type="button" className="ef-btn ef-btn-primary" onClick={handleCreateReferral} disabled={referralBusy}>
          <Share2 size={15} aria-hidden="true" /> {referralBusy ? 'Creating secure link…' : 'Create my referral link'}
        </button>
        {referralUrl && (
          <div style={{ display: 'grid', gap: '0.65rem', marginBlockStart: '0.85rem' }}>
            <label htmlFor="participant-referral-link">Your one-time referral link (expires in 14 days)</label>
            <input id="participant-referral-link" className="ef-input" value={referralUrl} readOnly />
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="button" className="ef-btn ef-btn-outline ef-btn-sm" onClick={handleCopyReferral}><Copy size={14} /> Copy link</button>
              <button type="button" className="ef-btn ef-btn-outline ef-btn-sm" onClick={handleShareReferral}><Share2 size={14} /> Share invitation</button>
            </div>
          </div>
        )}
        {referralError && <p role="alert" className="ef-error-text">{referralError}</p>}
        {(portalData?.referrals?.length ?? 0) > 0 && (
          <div style={{ marginBlockStart: '1rem' }}>
            <h3 style={{ fontSize: '1rem' }}>My referral activity</h3>
            <ul style={{ margin: 0, paddingInlineStart: '1.2rem' }}>
              {portalData.referrals.map((ref: any) => (
                <li key={ref.id}>{ref.status === 'registered' ? 'Joined' : ref.status === 'invited' ? 'Invitation sent' : ref.status} — expires {new Date(ref.expires_at).toLocaleDateString('en-KE')}</li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <div style={{ display: 'grid', gap: '1.5rem', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', alignItems: 'start' }}>
        {/* Left: Registered Events & QR Passes */}
        <section style={{ display: 'grid', gap: '1rem' }}>
          <h2 style={{ fontSize: '1.3rem', margin: 0 }}>My Registered Events & QR Passes</h2>
          {portalData && portalData.registrations.length === 0 ? (
            <div className="ef-card">
              <p>No event registrations found for {verifiedPhone} yet.</p>
            </div>
          ) : (
            portalData?.registrations.map(({ registration, event, organisationName, attendance }: any) => (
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
                  {registration.status !== 'cancelled' && registration.qrPayload && (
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
                {portalData?.announcements.map((ann: any, idx: number) => (
                  <li key={idx} style={{ padding: '0.65rem', background: 'var(--ef-amber-50)', borderRadius: 'var(--ef-radius-sm)' }}>
                    <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ef-amber-700)' }}>{ann.eventTitle}</div>
                    <strong>{ann.title}</strong>
                    <p style={{ margin: '0.2rem 0 0', fontSize: '0.85rem' }}>{ann.body}</p>
                  </li>
                ))}
                {portalData?.invitations.map((inv: any) => (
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
            void supabase?.functions.invoke('participant-portal', { body: { action: 'cancel-registration', session_token: sessionToken, registration_id: cancelTargetId } })
              .then(({ error, data }) => {
                  if (error || data?.error) setStatusMsg(data?.error || error?.message || 'Cancellation failed.');
                  else {
                    setPortalData((current: any) => ({ ...current, registrations: current.registrations.map((r: any) => r.registration.id === cancelTargetId ? { ...r, registration: { ...r.registration, status: 'cancelled', qrPayload: null } } : r) }));
                    setStatusMsg('Your registration has been cancelled.');
                  }
                });
          }
          setCancelTargetId(null);
        }}
        onCancel={() => setCancelTargetId(null)}
      />
    </div>
  );
}
