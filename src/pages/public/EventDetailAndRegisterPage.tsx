import { type FormEvent, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Calendar, CheckCircle2, Copy, CreditCard, MapPin, Share2, Smartphone, Users } from 'lucide-react';
import { COUNTRIES, getCountryByIso } from '../../data/geography';
import { eventForceStore } from '../../services/eventForceStore';
import { LocationSelector, type LocationValue } from '../../components/LocationSelector';
import { OtpVerificationBox } from '../../components/OtpVerificationBox';
import { QrCodeDisplay } from '../../components/QrCodeDisplay';
import type { EventRegistration, Participant, PaymentRecord } from '../../types/domain';

export function EventDetailAndRegisterPage() {
  const { slug } = useParams();
  const [, setTick] = useState(0);

  useEffect(() => eventForceStore.subscribe(() => setTick((t) => t + 1)), []);

  const event = eventForceStore.getPublicEventBySlug(slug ?? '');

  const [fullName, setFullName] = useState('');
  const [callingCode, setCallingCode] = useState('+254');
  const [phoneRaw, setPhoneRaw] = useState('');
  const [phoneVerified, setPhoneVerified] = useState(false);
  const [email, setEmail] = useState('');
  const [location, setLocation] = useState<LocationValue>({
    countryIso: 'KE',
    regionName: 'Nairobi',
    countyName: 'Nairobi',
    constituencyName: 'Westlands',
    wardName: 'Parklands/Highridge',
    nearestTown: 'Westlands',
  });
  const [customResponses, setCustomResponses] = useState<Record<string, string | boolean>>({});
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [createAccount, setCreateAccount] = useState(false);
  const [paymentGateway, setPaymentGateway] = useState<'mpesa' | 'card'>('mpesa');
  const [mpesaPhone, setMpesaPhone] = useState('');
  const [error, setError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const [confirmation, setConfirmation] = useState<{
    participant: Participant;
    registration: EventRegistration;
    payment?: PaymentRecord;
  } | null>(null);

  if (!event) {
    return (
      <div className="ef-container" style={{ paddingBlock: '3rem' }}>
        <div className="ef-card">
          <h1>Event Not Found</h1>
          <p>This event link may have expired or been unpublished.</p>
          <Link to="/events" className="ef-btn ef-btn-primary">Back to Events</Link>
        </div>
      </div>
    );
  }

  const shareUrl = typeof window !== 'undefined' ? window.location.href : `https://eventforce.app/events/${event.slug}`;

  const handleCopyInvite = () => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(shareUrl);
    }
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError('');

    try {
      const res = eventForceStore.registerPublicParticipant({
        eventId: event.id,
        fullName,
        callingCode,
        phoneRaw,
        phoneVerified,
        email,
        countryIso: location.countryIso,
        regionName: location.regionName,
        countyName: location.countyName,
        constituencyName: location.constituencyName,
        wardName: location.wardName,
        nearestTown: location.nearestTown,
        consentAccepted,
        createPermanentAccount: createAccount,
        customResponses,
        paymentGateway: event.paymentRequired ? paymentGateway : undefined,
        mpesaPhone,
      });
      setConfirmation({
        participant: res.participant,
        registration: res.registration,
        payment: res.payment,
      });
    } catch (err) {
      setError((err as Error).message);
    }
  };

  return (
    <div className="ef-container" style={{ paddingBlock: '2rem' }}>
      <div style={{ marginBlockEnd: '1rem' }}>
        <Link to="/events" style={{ textDecoration: 'none', fontWeight: 600 }}>← Back to all events</Link>
      </div>

      {/* Event Hero Banner */}
      <section className="ef-card" style={{ padding: 0, overflow: 'hidden', marginBlockEnd: '1.75rem' }}>
        <img src={event.bannerUrl} alt={event.title} style={{ inlineSize: '100%', blockSize: '260px', objectFit: 'cover' }} />
        <div style={{ padding: '1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem', marginBlockEnd: '0.75rem' }}>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <span className="ef-badge ef-badge-green">{event.category}</span>
              <span className="ef-badge ef-badge-amber">
                {event.paymentRequired
                  ? `Ticket: ${event.currency} ${(event.ticketPriceMinor / 100).toLocaleString()}`
                  : 'Free Registration'}
              </span>
              <span className="ef-badge ef-badge-neutral">{event.organisationName}</span>
            </div>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
              <button type="button" className="ef-btn ef-btn-outline ef-btn-sm" onClick={handleCopyInvite}>
                <Copy size={15} aria-hidden="true" />
                {copiedLink ? 'Invite Link Copied!' : 'Copy Shareable Invite Link'}
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(`Join ${event.title} on EventForce: ${shareUrl}`)}`}
                target="_blank"
                rel="noreferrer"
                className="ef-btn ef-btn-outline ef-btn-sm"
              >
                <Share2 size={15} aria-hidden="true" /> Share via WhatsApp
              </a>
            </div>
          </div>

          <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.25rem)', marginBlockEnd: '0.65rem' }}>{event.title}</h1>
          <p style={{ color: 'var(--ef-charcoal-600)', maxInlineSize: '72ch' }}>{event.description}</p>

          <div className="ef-grid-3" style={{ marginBlockStart: '1rem' }}>
            <div className="ef-card-cream" style={{ padding: '0.85rem' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ef-charcoal-600)' }}>DATES & SCHEDULE</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBlockStart: '0.3rem', fontWeight: 600 }}>
                <Calendar size={16} aria-hidden="true" />
                {new Date(event.startAt).toLocaleString('en-KE', { dateStyle: 'medium', timeStyle: 'short' })}
              </div>
            </div>
            <div className="ef-card-cream" style={{ padding: '0.85rem' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ef-charcoal-600)' }}>VENUES ({event.locations.length})</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBlockStart: '0.3rem', fontWeight: 600 }}>
                <MapPin size={16} aria-hidden="true" />
                {event.locations[0]?.venueName}
              </div>
            </div>
            <div className="ef-card-cream" style={{ padding: '0.85rem' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ef-charcoal-600)' }}>CAPACITY AVAILABILITY</div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBlockStart: '0.3rem', fontWeight: 600 }}>
                <Users size={16} aria-hidden="true" />
                {event.registeredCount} registered · {event.availableSpaces} spaces left
              </div>
            </div>
          </div>
        </div>
      </section>

      <div style={{ display: 'grid', gap: '1.75rem', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', alignItems: 'start' }}>
        {/* Left: Schedule, Multi-Locations & Announcements */}
        <div style={{ display: 'grid', gap: '1.25rem' }}>
          <section className="ef-card">
            <h2 style={{ fontSize: '1.25rem', marginBlockEnd: '0.75rem' }}>Event Programme</h2>
            {event.programme.length === 0 ? (
              <p className="ef-hint">Full schedule will be published shortly.</p>
            ) : (
              <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.75rem' }}>
                {event.programme.map((item) => (
                  <li key={item.id} style={{ padding: '0.75rem', background: 'var(--ef-cream-50)', borderRadius: 'var(--ef-radius-md)', borderLeft: '4px solid var(--ef-forest-800)' }}>
                    <div className="ef-mono" style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--ef-amber-700)' }}>{item.time}</div>
                    <div style={{ fontWeight: 700 }}>{item.title}</div>
                    <div style={{ fontSize: '0.84rem', color: 'var(--ef-charcoal-600)' }}>
                      {item.speaker ? `${item.speaker} · ` : ''}{item.location}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="ef-card">
            <h2 style={{ fontSize: '1.25rem', marginBlockEnd: '0.75rem' }}>Event Locations</h2>
            <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: '0.6rem' }}>
              {event.locations.map((loc) => (
                <li key={loc.id} style={{ padding: '0.7rem', border: '1px solid var(--ef-border)', borderRadius: 'var(--ef-radius-sm)' }}>
                  <div style={{ fontWeight: 700 }}>
                    {loc.venueName} {loc.isPrimary && <span className="ef-badge ef-badge-green">Primary</span>}
                  </div>
                  <div style={{ fontSize: '0.84rem', color: 'var(--ef-charcoal-600)' }}>
                    {loc.countyName} → {loc.constituencyName} → {loc.wardName} ({loc.nearestTown})
                  </div>
                </li>
              ))}
            </ul>
          </section>

          {event.announcements.length > 0 && (
            <section className="ef-card">
              <h2 style={{ fontSize: '1.25rem', marginBlockEnd: '0.75rem' }}>Latest Announcements</h2>
              {event.announcements.map((ann) => (
                <div key={ann.id} style={{ padding: '0.75rem', background: 'var(--ef-amber-50)', borderRadius: 'var(--ef-radius-sm)' }}>
                  <strong>{ann.title}</strong>
                  <p style={{ margin: '0.3rem 0 0', fontSize: '0.88rem' }}>{ann.body}</p>
                </div>
              ))}
            </section>
          )}
        </div>

        {/* Right: Phone-First Registration Form OR Instant QR Confirmation */}
        <section className="ef-card" id="register">
          {confirmation ? (
            <div style={{ textAlign: 'center' }}>
              <CheckCircle2 size={42} color="var(--ef-success)" aria-hidden="true" />
              <h2 style={{ marginBlock: '0.5rem 0.25rem', color: 'var(--ef-forest-900)' }}>Registration Confirmed!</h2>
              <p style={{ color: 'var(--ef-charcoal-600)', marginBlockEnd: '1rem' }}>
                No password account was required. Use your phone number anytime in the Participant Portal to access this pass.
              </p>

              <div className="ef-card-cream" style={{ display: 'inline-block', padding: '1.25rem', marginBlockEnd: '1rem' }}>
                <QrCodeDisplay value={confirmation.registration.qrPayload} size={190} label={confirmation.registration.registrationRef} />
              </div>

              <div style={{ textAlign: 'start', background: 'var(--ef-cream-50)', padding: '1rem', borderRadius: 'var(--ef-radius-md)', fontSize: '0.9rem', marginBlockEnd: '1rem' }}>
                <div><strong>Participant:</strong> {confirmation.participant.fullName}</div>
                <div><strong>Verified Phone:</strong> <span className="ef-mono">{confirmation.participant.phoneE164}</span></div>
                <div><strong>Reference:</strong> <span className="ef-mono">{confirmation.registration.registrationRef}</span></div>
                <div>
                  <strong>Location:</strong> {confirmation.participant.countryName} · {confirmation.participant.countyName} · {confirmation.participant.constituencyName} · {confirmation.participant.wardName} ({confirmation.participant.nearestTown})
                </div>
                {confirmation.payment && (
                  <div>
                    <strong>Payment Receipt:</strong> <span className="ef-mono">{confirmation.payment.receiptNumber}</span> ({confirmation.payment.gateway.toUpperCase()} {confirmation.payment.currency} {(confirmation.payment.amountMinor / 100).toLocaleString()})
                  </div>
                )}
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', justifyContent: 'center' }}>
                <Link to="/portal" className="ef-btn ef-btn-primary">Open Participant Portal</Link>
                <button
                  type="button"
                  className="ef-btn ef-btn-outline"
                  onClick={() => {
                    setConfirmation(null);
                    setFullName('');
                    setPhoneRaw('');
                    setPhoneVerified(false);
                    setConsentAccepted(false);
                  }}
                >
                  Register Another Participant
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} aria-labelledby="reg-heading">
              <h2 id="reg-heading" style={{ fontSize: '1.35rem', marginBlockEnd: '0.25rem' }}>
                Participant Registration
              </h2>
              <p className="ef-hint" style={{ marginBlockEnd: '1rem' }}>
                Register directly using your phone number — no permanent account required.
              </p>

              {event.availableSpaces <= 0 && (
                <div role="alert" style={{ padding: '0.85rem', background: 'var(--ef-danger-bg)', color: 'var(--ef-danger)', borderRadius: 'var(--ef-radius-md)', marginBlockEnd: '1rem', fontWeight: 600 }}>
                  This organiser has reached its current allocated participant capacity. New registrations are paused until the organiser expands capacity.
                </div>
              )}

              <div className="ef-form-group">
                <label htmlFor="reg-fullname">1. Full Name *</label>
                <input
                  id="reg-fullname"
                  type="text"
                  className="ef-input"
                  autoComplete="name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Enter your full name"
                  required
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '140px minmax(0, 1fr)', gap: '0.75rem' }}>
                <div className="ef-form-group">
                  <label htmlFor="reg-code">2. Calling Code *</label>
                  <select
                    id="reg-code"
                    className="ef-select"
                    value={callingCode}
                    onChange={(e) => {
                      const nextCode = e.target.value;
                      setCallingCode(nextCode);
                      setPhoneVerified(false);
                      const matched = COUNTRIES.find((c) => c.callingCode === nextCode);
                      if (matched) {
                        const c = getCountryByIso(matched.isoCode);
                        setLocation({
                          countryIso: c.isoCode,
                          regionName: c.regions[0]?.name ?? '',
                          countyName: '',
                          constituencyName: '',
                          wardName: '',
                          nearestTown: '',
                        });
                      }
                    }}
                  >
                    {COUNTRIES.map((c) => (
                      <option key={c.isoCode} value={c.callingCode}>
                        {c.isoCode} ({c.callingCode})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="ef-form-group">
                  <label htmlFor="reg-phone">Phone Number *</label>
                  <input
                    id="reg-phone"
                    type="tel"
                    className="ef-input"
                    autoComplete="tel-national"
                    value={phoneRaw}
                    onChange={(e) => {
                      setPhoneRaw(e.target.value);
                      setPhoneVerified(false);
                    }}
                    placeholder="e.g. 0712 345 678"
                    required
                  />
                </div>
              </div>

              <OtpVerificationBox
                callingCode={callingCode}
                phoneRaw={phoneRaw}
                verified={phoneVerified}
                onVerified={() => setPhoneVerified(true)}
              />

              <LocationSelector value={location} onChange={setLocation} />

              <div className="ef-form-group">
                <label htmlFor="reg-email">
                  Email Address {event.requireEmail ? '*' : '(Optional)'}
                </label>
                <input
                  id="reg-email"
                  type="email"
                  className="ef-input"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required={event.requireEmail}
                />
              </div>

              {event.customFields.length > 0 && (
                <fieldset style={{ border: '1px solid var(--ef-border)', borderRadius: 'var(--ef-radius-md)', padding: '1rem', marginBlockEnd: '1rem' }}>
                  <legend style={{ fontWeight: 700, paddingInline: '0.4rem' }}>Event-Specific Information</legend>
                  {event.customFields.map((cf) => (
                    <div key={cf.id} className="ef-form-group">
                      {cf.type === 'checkbox' ? (
                        <label className="ef-checkbox-row">
                          <input
                            type="checkbox"
                            checked={Boolean(customResponses[cf.key])}
                            onChange={(e) => setCustomResponses({ ...customResponses, [cf.key]: e.target.checked })}
                            required={cf.required}
                          />
                          <span>{cf.label}{cf.required ? ' *' : ''}</span>
                        </label>
                      ) : cf.type === 'select' ? (
                        <>
                          <label htmlFor={`cf-${cf.id}`}>{cf.label}{cf.required ? ' *' : ''}</label>
                          <select
                            id={`cf-${cf.id}`}
                            className="ef-select"
                            value={String(customResponses[cf.key] ?? '')}
                            onChange={(e) => setCustomResponses({ ...customResponses, [cf.key]: e.target.value })}
                            required={cf.required}
                          >
                            <option value="">Select an option...</option>
                            {cf.options?.map((opt) => (
                              <option key={opt} value={opt}>{opt}</option>
                            ))}
                          </select>
                        </>
                      ) : (
                        <>
                          <label htmlFor={`cf-${cf.id}`}>{cf.label}{cf.required ? ' *' : ''}</label>
                          <input
                            id={`cf-${cf.id}`}
                            type="text"
                            className="ef-input"
                            value={String(customResponses[cf.key] ?? '')}
                            onChange={(e) => setCustomResponses({ ...customResponses, [cf.key]: e.target.value })}
                            required={cf.required}
                          />
                        </>
                      )}
                    </div>
                  ))}
                </fieldset>
              )}

              {event.paymentRequired && event.ticketPriceMinor > 0 && (
                <fieldset style={{ border: '1px solid var(--ef-amber-500)', background: 'var(--ef-amber-50)', borderRadius: 'var(--ef-radius-md)', padding: '1rem', marginBlockEnd: '1rem' }}>
                  <legend style={{ fontWeight: 700, paddingInline: '0.4rem', color: 'var(--ef-amber-700)' }}>
                    Ticket Payment ({event.currency} {(event.ticketPriceMinor / 100).toLocaleString()})
                  </legend>
                  <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', marginBlockEnd: '0.75rem' }}>
                    <label className="ef-checkbox-row">
                      <input
                        type="radio"
                        name="pay-gw"
                        checked={paymentGateway === 'mpesa'}
                        onChange={() => setPaymentGateway('mpesa')}
                      />
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <Smartphone size={16} aria-hidden="true" /> M-Pesa STK Push
                      </span>
                    </label>
                    <label className="ef-checkbox-row">
                      <input
                        type="radio"
                        name="pay-gw"
                        checked={paymentGateway === 'card'}
                        onChange={() => setPaymentGateway('card')}
                      />
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem' }}>
                        <CreditCard size={16} aria-hidden="true" /> Card Payment
                      </span>
                    </label>
                  </div>
                  {paymentGateway === 'mpesa' && (
                    <div className="ef-form-group" style={{ marginBlockEnd: 0 }}>
                      <label htmlFor="mpesa-phone">M-Pesa Number (leave blank to use verified phone)</label>
                      <input
                        id="mpesa-phone"
                        type="tel"
                        className="ef-input"
                        value={mpesaPhone}
                        onChange={(e) => setMpesaPhone(e.target.value)}
                        placeholder="+2547..."
                      />
                    </div>
                  )}
                </fieldset>
              )}

              <div className="ef-form-group">
                <label className="ef-checkbox-row">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    required
                  />
                  <span style={{ fontSize: '0.88rem' }}>
                    <strong>Consent & Privacy Acknowledgement *:</strong> I consent to {event.organisationName} processing my registration details and sending event confirmations/QR passes via SMS/WhatsApp.
                  </span>
                </label>
              </div>

              <div className="ef-form-group">
                <label className="ef-checkbox-row">
                  <input
                    type="checkbox"
                    checked={createAccount}
                    onChange={(e) => setCreateAccount(e.target.checked)}
                  />
                  <span style={{ fontSize: '0.88rem' }}>
                    Optionally save a permanent EventForce participant profile for faster future check-ins.
                  </span>
                </label>
              </div>

              {error && (
                <p role="alert" className="ef-error-text" style={{ padding: '0.65rem', background: 'var(--ef-danger-bg)', borderRadius: 'var(--ef-radius-sm)', marginBlockEnd: '0.85rem' }}>
                  {error}
                </p>
              )}

              <button type="submit" className="ef-btn ef-btn-primary" style={{ inlineSize: '100%' }} disabled={event.availableSpaces <= 0}>
                {event.paymentRequired
                  ? `Pay ${event.currency} ${(event.ticketPriceMinor / 100).toLocaleString()} & Confirm Registration`
                  : 'Complete Phone Registration'}
              </button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
