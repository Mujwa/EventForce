import { type FormEvent, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Users } from 'lucide-react';
import { COUNTRIES, getCountryByIso } from '../../data/geography';
import { LocationSelector, type LocationValue } from '../../components/LocationSelector';
import { OtpVerificationBox } from '../../components/OtpVerificationBox';
import { supabase } from '../../services/supabaseClient';

const initialLocation: LocationValue = {
  countryIso: 'KE', regionName: 'Nairobi', countyName: '', constituencyName: '', wardName: '', nearestTown: '',
};

export function JoinPoolPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [location, setLocation] = useState<LocationValue>(initialLocation);
  const country = useMemo(() => getCountryByIso(location.countryIso), [location.countryIso]);
  const [privacy, setPrivacy] = useState(false);
  const [invitations, setInvitations] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [sms, setSms] = useState(false);
  const [emailOptIn, setEmailOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [complete, setComplete] = useState(false);

  const handleLocationChange = (next: LocationValue) => {
    if (next.countryIso !== location.countryIso) {
      setPhone('');
      setVerifiedPhone('');
    }
    setLocation(next);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!supabase) return setError('EventForce registration is not configured yet.');
    if (!verifiedPhone) return setError('Verify your phone number before joining.');
    if (!privacy || !invitations) return setError('Privacy acknowledgement and permission to receive event invitations are required.');
    if ((whatsapp || sms || emailOptIn) && !invitations) return setError('Channel subscriptions require event-invitation permission.');
    setBusy(true);
    try {
      const { data: countryRow, error: countryError } = await supabase.from('countries')
        .select('id').eq('iso_code', location.countryIso).eq('is_active', true).maybeSingle();
      if (countryError || !countryRow?.id) throw new Error('The selected country is not enabled for EventForce.');
      const local = phone.replace(/^0+/, '').replace(/\\D/g, '');
      const { data, error: joinError } = await supabase.functions.invoke('join-eventforce-pool', {
        body: {
          full_name: name.trim(), email: email.trim() || null, phone_e164: verifiedPhone,
          country_id: countryRow.id, country_iso: location.countryIso,
          region_name: location.regionName, county_name: location.countyName,
          constituency_name: location.constituencyName, ward_name: location.wardName,
          nearest_town: location.nearestTown, consent_accepted: privacy,
          allow_event_invitations: invitations, opt_in_whatsapp: whatsapp,
          opt_in_sms: sms, opt_in_email: emailOptIn,
          calling_code: country.callingCode, phone_local: local,
        },
      });
      if (joinError || !data?.ok) throw new Error(data?.error || joinError?.message || 'Could not join the participant pool.');
      setComplete(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (complete) return (
    <main className="ef-container" style={{ maxWidth: 720, paddingBlock: '3rem' }}>
      <section className="ef-card" style={{ textAlign: 'center' }}>
        <CheckCircle2 size={42} color="var(--ef-success)" aria-hidden="true" />
        <h1>You're in the EventForce pool</h1>
        <p>Your phone number has been verified and your participant profile is saved to the shared EventForce pool.</p>
        <p>Joining the pool does not register you for an event. You will only receive messages through channels you selected.</p>
        <Link to="/portal" className="ef-btn ef-btn-primary">Open Participant Portal</Link>
      </section>
    </main>
  );

  return (
    <main className="ef-container" style={{ maxWidth: 820, paddingBlock: '2.5rem' }}>
      <section className="ef-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', marginBlockEnd: '1rem' }}>
          <span className="ef-brand-mark"><Users size={22} aria-hidden="true" /></span>
          <div>
            <h1 style={{ margin: 0 }}>Join the EventForce Participant Pool</h1>
            <p className="ef-hint" style={{ margin: '0.25rem 0 0' }}>Join once. Discover relevant events and invitations in your area.</p>
          </div>
        </div>
        <p>Your details are stored in EventForce's shared participant pool. Organisers can target audiences by location, but your phone and contact details are not publicly displayed.</p>
        <form onSubmit={handleSubmit}>
          <div className="ef-form-group">
            <label htmlFor="pool-name">Full name *</label>
            <input id="pool-name" className="ef-input" value={name} onChange={e => setName(e.target.value)} minLength={2} maxLength={160} required autoComplete="name" />
          </div>
          <div className="ef-form-group">
            <label htmlFor="pool-email">Email address (optional)</label>
            <input id="pool-email" className="ef-input" type="email" value={email} onChange={e => setEmail(e.target.value)} autoComplete="email" />
          </div>
          <div className="ef-form-group">
            <label htmlFor="pool-phone">Mobile phone number *</label>
            <div className="ef-grid-2">
              <select className="ef-select" aria-label="Country calling code" value={location.countryIso} onChange={e => handleLocationChange({ ...location, countryIso: e.target.value, regionName: '', countyName: '', constituencyName: '', wardName: '', nearestTown: '' })}>
                {COUNTRIES.map(c => <option key={c.isoCode} value={c.isoCode}>{c.name} ({c.callingCode})</option>)}
              </select>
              <input id="pool-phone" className="ef-input" type="tel" value={phone} onChange={e => { setPhone(e.target.value); setVerifiedPhone(''); }} placeholder="e.g. 0712 345 678" required autoComplete="tel-national" />
            </div>
            <OtpVerificationBox callingCode={country.callingCode} phoneRaw={phone} verified={Boolean(verifiedPhone)} onVerified={setVerifiedPhone} />
          </div>
          <LocationSelector value={location} onChange={handleLocationChange} required />
          <fieldset style={{ border: '1px solid var(--ef-border)', borderRadius: 'var(--ef-radius-md)', padding: '1rem', marginBlock: '1rem' }}>
            <legend style={{ fontWeight: 700 }}>Privacy and event invitations</legend>
            <label className="ef-checkbox-row">
              <input type="checkbox" checked={privacy} onChange={e => setPrivacy(e.target.checked)} required />
              I acknowledge the EventForce privacy notice and agree to the use of my details to maintain my participant profile.
            </label>
            <label className="ef-checkbox-row">
              <input type="checkbox" checked={invitations} onChange={e => setInvitations(e.target.checked)} required />
              I agree that EventForce may use my location to match me with relevant event invitations.
            </label>
          </fieldset>
          <fieldset style={{ border: '1px solid var(--ef-border)', borderRadius: 'var(--ef-radius-md)', padding: '1rem', marginBlock: '1rem' }}>
            <legend style={{ fontWeight: 700 }}>Choose your messaging channels (all optional)</legend>
            <p className="ef-hint">Each channel is independent. Leave a box unchecked if you do not want invitations through that channel.</p>
            <label className="ef-checkbox-row"><input type="checkbox" checked={whatsapp} onChange={e => setWhatsapp(e.target.checked)} /> I consent to receive EventForce invitations by WhatsApp.</label>
            <label className="ef-checkbox-row"><input type="checkbox" checked={sms} onChange={e => setSms(e.target.checked)} /> I consent to receive EventForce invitations by SMS.</label>
            <label className="ef-checkbox-row"><input type="checkbox" checked={emailOptIn} onChange={e => setEmailOptIn(e.target.checked)} /> I consent to receive EventForce invitations by email.</label>
          </fieldset>
          {error && <p role="alert" className="ef-error-text">{error}</p>}
          <button type="submit" className="ef-btn ef-btn-primary" disabled={busy || !verifiedPhone || !privacy || !invitations}>
            {busy ? 'Joining participant pool…' : 'Join EventForce'}
          </button>
        </form>
      </section>
    </main>
  );
}
