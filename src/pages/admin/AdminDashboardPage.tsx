import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, LogOut, MessageSquare, ShieldCheck } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../services/supabaseClient';
import { AuthenticatedEventsModule } from './AuthenticatedEventsModule';
import { PoolCampaignModule } from './modules/PoolCampaignModule';

type OrgContext = { id:string; name:string; slug:string; type:any; countryIso:string; contactEmail:string; contactPhone:string; status:any; fairUseTier:string; createdAt:string };
type MemberContext = { id:string; organisationId:string; userId:string; fullName:string; email:string; phoneE164:string; role:any; status:any; createdAt:string };

export function AdminDashboardPage() {
  const [loading,setLoading]=useState(true);
  const [user,setUser]=useState<any>(null);
  const [members,setMembers]=useState<Array<{member:MemberContext;org:OrgContext}>>([]);
  const [active,setActive]=useState(0);
  const [module,setModule]=useState<'events'|'communications'>('events');
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);

  const load=async()=>{
    if(!supabase){setError('EventForce Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.');setLoading(false);return;}
    setLoading(true);
    const {data:{user:current},error:authError}=await supabase.auth.getUser();
    if(authError){setError(authError.message);setLoading(false);return;}
    setUser(current);
    if(!current){setMembers([]);setLoading(false);return;}
    const {data,error:memberError}=await supabase.from('organisation_members')
      .select('id,organisation_id,user_id,status,department,employee_code,created_at,roles(slug,name),organisations(id,name,slug,type,country_id,contact_email,contact_phone,status,fair_use_tier,created_at,countries(iso_code))')
      .eq('user_id',current.id).eq('status','active');
    if(memberError){setError(memberError.message);setLoading(false);return;}
    const rows=(data??[]) as any[];
    const profileResult=await supabase.from('user_profiles').select('full_name,phone_e164,email').eq('id',current.id).maybeSingle();
    const fullName=profileResult.data?.full_name??current.email??'Organiser';
    const mapped=rows.map((row)=>{
      const org=row.organisations;
      const role=row.roles?.slug??'volunteer';
      return {
        member:{id:row.id,organisationId:row.organisation_id,userId:row.user_id,fullName,email:current.email??'',phoneE164:profileResult.data?.phone_e164??'',role,status:row.status,createdAt:row.created_at},
        org:{id:org.id,name:org.name,slug:org.slug,type:org.type,countryIso:org.countries?.iso_code??'KE',contactEmail:org.contact_email??'',contactPhone:org.contact_phone??'',status:org.status,fairUseTier:org.fair_use_tier,createdAt:org.created_at}
      };
    });
    setMembers(mapped);
    setActive((index)=>Math.min(index,Math.max(0,mapped.length-1)));
    setLoading(false);
  };

  useEffect(()=>{void load();if(!supabase)return;const {data:{subscription}}=supabase.auth.onAuthStateChange(()=>{void load();});return()=>subscription.unsubscribe();},[]);

  const signIn=async(e:FormEvent)=>{
    e.preventDefault();if(!supabase)return;setBusy(true);setError('');
    const {error:signInError}=await supabase.auth.signInWithPassword({email:email.trim(),password});
    if(signInError)setError(signInError.message);else await load();
    setBusy(false);
  };
  const signOut=async()=>{await supabase?.auth.signOut();setUser(null);setMembers([]);};

  if(loading)return <div className="ef-container" style={{paddingBlock:'4rem'}}><div className="ef-card">Checking your secure EventForce session…</div></div>;
  if(!isSupabaseConfigured)return <div className="ef-container" style={{paddingBlock:'3rem'}}><div className="ef-card"><h1>Command Portal unavailable</h1><p>{error}</p></div></div>;
  if(!user)return <div className="ef-container" style={{maxWidth:520,paddingBlock:'4rem'}}><div className="ef-card"><div style={{display:'flex',alignItems:'center',gap:12}}><ShieldCheck/><h1 style={{margin:0}}>Organiser Sign In</h1></div><p>Sign in with your EventForce organiser account. Demo role switching has been removed.</p><form onSubmit={signIn} style={{display:'grid',gap:14}}><div className="ef-form-group"><label htmlFor="admin-email">Email address</label><input id="admin-email" className="ef-input" type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/></div><div className="ef-form-group"><label htmlFor="admin-password">Password</label><input id="admin-password" className="ef-input" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></div>{error&&<p role="alert" className="ef-error-text">{error}</p>}<button className="ef-btn ef-btn-primary" type="submit" disabled={busy}>{busy?'Signing in…':'Sign in securely'}</button></form><p style={{marginBottom:0}}>New organisation? <Link to="/organisations/register">Create an organiser account</Link></p></div></div>;
  if(members.length===0)return <div className="ef-container" style={{maxWidth:620,paddingBlock:'4rem'}}><div className="ef-card"><h1>Workspace not linked</h1><p>You are signed in as <strong>{user.email}</strong>, but this account has no active organisation membership.</p><p>Create a new workspace or ask your organisation administrator to invite your account.</p><Link className="ef-btn ef-btn-primary" to="/organisations/register">Create organisation workspace</Link><button className="ef-btn ef-btn-outline" style={{marginInlineStart:8}} onClick={signOut}>Sign out</button>{error&&<p role="alert" className="ef-error-text">{error}</p>}</div></div>;

  const current=members[active];
  const canWrite=['platform_super_admin','organisation_admin','national_coordinator','regional_coordinator'].includes(current.member.role);
  return <div className="ef-admin-shell"><aside className="ef-admin-sidebar"><div style={{padding:'1rem',borderBottom:'1px solid var(--ef-charcoal-800)'}}><strong style={{color:'#fff'}}>EVENTFORCE</strong><div className="ef-hint" style={{color:'var(--ef-amber-400)'}}>Secure Command Portal</div></div><nav style={{display:'grid',gap:6,padding:12}}><button className="ef-sidebar-btn" onClick={()=>setModule('events')} aria-current={module==='events'?'page':undefined}><Calendar size={16}/> Events Management</button><button className="ef-sidebar-btn" onClick={()=>setModule('communications')} aria-current={module==='communications'?'page':undefined}><MessageSquare size={16}/> Communications Centre</button></nav><div style={{marginTop:'auto',padding:12}}><Link to="/" className="ef-sidebar-btn">Public Website</Link></div></aside><div className="ef-admin-main"><header className="ef-admin-topbar"><div><strong style={{color:'var(--ef-forest-900)'}}>{current.org.name}</strong><div className="ef-hint">{current.member.fullName} · {current.member.role.replaceAll('_',' ')}</div></div><div style={{display:'flex',gap:8,alignItems:'center'}}>{members.length>1&&<select className="ef-select" value={active} onChange={e=>setActive(Number(e.target.value))}>{members.map((item,i)=><option key={item.member.id} value={i}>{item.org.name}</option>)}</select>}<button className="ef-btn ef-btn-outline ef-btn-sm" onClick={signOut}><LogOut size={15}/> Sign out</button></div></header><main className="ef-admin-content">{module==='events'?<AuthenticatedEventsModule org={current.org} canWrite={canWrite}/>:<PoolCampaignModule organisationId={current.org.id}/>}</main></div></div>;
}
