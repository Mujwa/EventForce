import { FormEvent, useMemo, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { COUNTRIES } from '../../data/geography';
import { OtpVerificationBox } from '../../components/OtpVerificationBox';
import { supabase } from '../../services/supabaseClient';

export function JoinReferralPage() {
  const { token = '' } = useParams();
  const [countryIso, setCountryIso] = useState('KE');
  const country = useMemo(() => COUNTRIES.find((item) => item.isoCode === countryIso) ?? COUNTRIES[0], [countryIso]);
  const [phone, setPhone] = useState('');
  const [verifiedPhone, setVerifiedPhone] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [region, setRegion] = useState('');
  const [county, setCounty] = useState('');
  const [constituency, setConstituency] = useState('');
  const [ward, setWard] = useState('');
  const [town, setTown] = useState('');
  const [privacy, setPrivacy] = useState(false);
  const [sms, setSms] = useState(false);
  const [whatsapp, setWhatsapp] = useState(false);
  const [emailOptIn, setEmailOptIn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!supabase) return setError('EventForce registration is not configured yet.');
    if (!verifiedPhone) return setError('Verify your phone number before joining.');
    if (!privacy) return setError('Please acknowledge the privacy notice to continue.');
    setBusy(true);
    try {
      const { data: countryRow, error: countryError } = await supabase
        .from('countries').select('id').eq('iso_code', countryIso).eq('is_active', true).maybeSingle();
      if (countryError || !countryRow?.id) throw new Error('This country is not yet enabled for EventForce registration.');
      const callingCode = country.callingCode;
      const localPhone = phone.replace(/^0+/, '').replace(/\D/g, '');
      const { data, error: acceptError } = await supabase.functions.invoke('accept-participant-referral', {
        body: {
          token, phone_e164: verifiedPhone, full_name: name, calling_code: callingCode,
          phone_local: localPhone, email: email || null, country_id: countryRow.id,
          region_name: region, county_name: county, constituency_name: constituency,
          ward_name: ward, nearest_town: town, consent_accepted: privacy,
          opt_in_sms: sms, opt_in_whatsapp: whatsapp, opt_in_email: emailOptIn,
        },
      });
      if (acceptError || !data?.ok) throw new Error(data?.error || acceptError?.message || 'Registration could not be completed.');
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (done) return <main className="ef-container" style={{ maxWidth: 680, paddingBlock: '3rem' }}>
    <section className="ef-card">
      <h1>Welcome to EventForce</h1>
      <p>Your phone has been verified and your participant registration is complete.</p>
      <p>You can now access the participant portal. Event invitations and communication subscriptions remain separate choices.</p>
      <Link className="ef-btn ef-btn-primary" to="/portal">Go to Participant Portal</Link>
    </section>
  </main>;

  return <main className="ef-container" style={{ maxWidth: 760, paddingBlock: '2.5rem' }}>
    <section className="ef-card">
      <h1>Join EventForce</h1>
      <p>Complete your details to join the participant network. You will need to verify your own phone number. Your referrer will not see your private contact details.</p>
      <form onSubmit={handleSubmit}>
        <div className="ef-form-group"><label htmlFor="jr-name">Full name</label><input id="jr-name" className="ef-input" value={name} onChange={e=>setName(e.target.value)} required minLength={2}/></div>
        <div className="ef-form-group"><label htmlFor="jr-country">Country</label><select id="jr-country" className="ef-select" value={countryIso} onChange={e=>{setCountryIso(e.target.value);setVerifiedPhone('');}}>{COUNTRIES.map(c=><option key={c.isoCode} value={c.isoCode}>{c.name}</option>)}</select></div>
        <div className="ef-form-group"><label htmlFor="jr-phone">Phone number</label><input id="jr-phone" className="ef-input" type="tel" value={phone} onChange={e=>{setPhone(e.target.value);setVerifiedPhone('');}} placeholder="e.g. 0712345678" required/></div>
        <OtpVerificationBox callingCode={country.callingCode} phoneRaw={phone} verified={Boolean(verifiedPhone)} onVerified={setVerifiedPhone}/>
        <div className="ef-form-group"><label htmlFor="jr-email">Email (optional)</label><input id="jr-email" className="ef-input" type="email" value={email} onChange={e=>setEmail(e.target.value)}/></div>
        <div className="ef-form-group"><label htmlFor="jr-region">{country.labels.region}</label><input id="jr-region" className="ef-input" value={region} onChange={e=>setRegion(e.target.value)} /></div>
        <div className="ef-form-group"><label htmlFor="jr-county">{country.labels.county}</label><input id="jr-county" className="ef-input" value={county} onChange={e=>setCounty(e.target.value)} required/></div>
        <div className="ef-form-group"><label htmlFor="jr-constituency">{country.labels.constituency}</label><input id="jr-constituency" className="ef-input" value={constituency} onChange={e=>setConstituency(e.target.value)} required/></div>
        <div className="ef-form-group"><label htmlFor="jr-ward">{country.labels.ward}</label><input id="jr-ward" className="ef-input" value={ward} onChange={e=>setWard(e.target.value)} required/></div>
        <div className="ef-form-group"><label htmlFor="jr-town">{country.labels.town}</label><input id="jr-town" className="ef-input" value={town} onChange={e=>setTown(e.target.value)} required/></div>
        <fieldset style={{border:'1px solid var(--ef-border)',borderRadius:'var(--ef-radius-md)',padding:'0.85rem',marginBlock:'1rem'}}>
          <legend>Communication preferences (optional)</legend>
          <label className="ef-checkbox-row"><input type="checkbox" checked={sms} onChange={e=>setSms(e.target.checked)}/> I agree to receive EventForce SMS messages</label>
          <label className="ef-checkbox-row"><input type="checkbox" checked={whatsapp} onChange={e=>setWhatsapp(e.target.checked)}/> I agree to receive EventForce WhatsApp messages</label>
          <label className="ef-checkbox-row"><input type="checkbox" checked={emailOptIn} onChange={e=>setEmailOptIn(e.target.checked)}/> I agree to receive EventForce email messages</label>
        </fieldset>
        <label className="ef-checkbox-row" style={{marginBlockEnd:'1rem'}}><input type="checkbox" checked={privacy} onChange={e=>setPrivacy(e.target.checked)} required/> I acknowledge the EventForce privacy notice and agree to the use of my registration details to operate my participant account.</label>
        <button className="ef-btn ef-btn-primary" type="submit" disabled={busy || !verifiedPhone}>{busy ? 'Registering…' : 'Join EventForce'}</button>
      </form>
      {error && <p role="alert" className="ef-error-text">{error}</p>}
    </section>
  </main>;
}
