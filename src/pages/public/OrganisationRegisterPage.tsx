import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import { COUNTRIES } from '../../data/geography';
import { supabase } from '../../services/supabaseClient';
import type { Organisation } from '../../types/domain';

export function OrganisationRegisterPage(){
 const navigate=useNavigate();
 const [name,setName]=useState(''),[type,setType]=useState<Organisation['type']>('civic'),[countryIso,setCountryIso]=useState('KE'),[email,setEmail]=useState(''),[phone,setPhone]=useState(''),[adminName,setAdminName]=useState(''),[password,setPassword]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const submit=async(e:FormEvent)=>{e.preventDefault();if(!supabase){setError('Supabase is not configured for EventForce.');return;}setBusy(true);setError('');setMessage('');
 const {data:{user:existingUser}}=await supabase.auth.getUser();
 if(!existingUser){
   const {data:authData,error:authError}=await supabase.auth.signUp({email:email.trim(),password,options:{data:{full_name:adminName.trim()}}});
   if(authError){setError(authError.message);setBusy(false);return;}
   if(!authData.session){setMessage('Check your email and confirm your account. Then sign in at the Command Portal and return here to finish creating your organisation workspace.');setBusy(false);return;}
 }
 const {error:createError}=await supabase.rpc('create_organiser_workspace',{p_name:name,p_type:type,p_country_iso:countryIso,p_contact_email:email.trim(),p_contact_phone:phone.trim(),p_admin_name:adminName.trim()});
 if(createError){setError(createError.message);setBusy(false);return;}
 setMessage('Your organiser account and organisation workspace have been created. Opening the secure Command Portal…');setBusy(false);navigate('/admin');};
 return <div className="ef-container" style={{paddingBlock:'2.5rem',maxInlineSize:760}}><h1 style={{fontSize:'2rem'}}>Create an EventForce Organiser Account</h1><p style={{color:'var(--ef-charcoal-600)'}}>Register your email login and create an isolated organisation workspace. Your account becomes its first organisation administrator. Initial capacity is 10 participant spaces.</p><form onSubmit={submit} className="ef-card" style={{display:'grid',gap:14}}><div className="ef-grid-2"><div className="ef-form-group"><label>Organisation name *</label><input className="ef-input" value={name} onChange={e=>setName(e.target.value)} required/></div><div className="ef-form-group"><label>Organisation type *</label><select className="ef-select" value={type} onChange={e=>setType(e.target.value as Organisation['type'])}><option value="civic">Civic / Community</option><option value="ngo">NGO / Non-Profit</option><option value="corporate">Corporate</option><option value="education">Education</option><option value="faith">Faith-Based</option><option value="sports">Sports / Association</option></select></div><div className="ef-form-group"><label>Country *</label><select className="ef-select" value={countryIso} onChange={e=>setCountryIso(e.target.value)}>{COUNTRIES.map(c=><option key={c.isoCode} value={c.isoCode}>{c.name}</option>)}</select></div><div className="ef-form-group"><label>Organisation contact email *</label><input className="ef-input" type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></div><div className="ef-form-group"><label>Administrator full name *</label><input className="ef-input" value={adminName} onChange={e=>setAdminName(e.target.value)} required/></div><div className="ef-form-group"><label>Contact phone *</label><input className="ef-input" type="tel" value={phone} onChange={e=>setPhone(e.target.value)} required/></div><div className="ef-form-group"><label>Login password *</label><input className="ef-input" type="password" minLength={10} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} required/><span className="ef-hint">Use at least 10 characters.</span></div></div>{error&&<p role="alert" className="ef-error-text">{error}</p>}{message&&<p role="status" className="ef-card">{message}</p>}<button type="submit" className="ef-btn ef-btn-primary" disabled={busy}><Building2 size={17}/>{busy?'Creating account…':'Create Organiser Workspace'}</button></form><p>Already registered? <Link to="/admin">Sign in</Link></p></div>;
}
