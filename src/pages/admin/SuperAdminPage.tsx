import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Activity, Building2, CalendarDays, CheckCircle2, CircleAlert, LogOut, Megaphone, RefreshCw, ShieldCheck, Users, XCircle } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../services/supabaseClient';

type Tab = 'overview' | 'events' | 'organisations' | 'campaigns' | 'audit';
type EventItem = { id:string; title:string; slug:string; status:string; category:string; start_at:string; created_at:string; target_participants:number; organisation_id:string; organisation_name:string; is_public:boolean; venue?:string|null; town?:string|null };
type Organisation = { id:string; name:string; slug:string; type:string; status:string; fair_use_tier:string; created_at:string; members_count:number; events_count:number };
type Campaign = { id:string; organisation_name:string; event_title?:string|null; channel:string; campaign_name:string; recipient_count:number; status:string; created_at:string; delivered_count:number; failed_count:number };
type AuditItem = { id:string; actor_name:string; actor_role:string; action:string; entity_type:string; entity_id?:string|null; metadata:Record<string,unknown>; created_at:string; organisation_name?:string|null };
type Payload = { metrics:Record<string,number>; events:EventItem[]; organisations:Organisation[]; campaigns:Campaign[]; audit:AuditItem[] };
const tabs:Array<{id:Tab;label:string;icon:any}> = [
 {id:'overview',label:'Platform Overview',icon:Activity},
 {id:'events',label:'Event Oversight',icon:CalendarDays},
 {id:'organisations',label:'Organisations',icon:Building2},
 {id:'campaigns',label:'Mobilisation Monitor',icon:Megaphone},
 {id:'audit',label:'Audit & Security',icon:ShieldCheck}
];
const number = (v:unknown) => Number(v ?? 0).toLocaleString();
const date = (v:string) => new Date(v).toLocaleString('en-KE',{dateStyle:'medium',timeStyle:'short'});

export function SuperAdminPage(){
 const [user,setUser]=useState<any>(null);
 const [loading,setLoading]=useState(true);
 const [authorised,setAuthorised]=useState(false);
 const [payload,setPayload]=useState<Payload|null>(null);
 const [tab,setTab]=useState<Tab>('overview');
 const [email,setEmail]=useState('');
 const [password,setPassword]=useState('');
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const [filter,setFilter]=useState('');

 const load = useCallback(async()=>{
  if(!supabase){setError('EventForce Supabase is not configured.');setLoading(false);return;}
  setLoading(true);setError('');
  const {data:{user:current},error:authError}=await supabase.auth.getUser();
  if(authError){setError(authError.message);setUser(null);setAuthorised(false);setLoading(false);return;}
  setUser(current);
  if(!current){setAuthorised(false);setPayload(null);setLoading(false);return;}
  const {data:flag,error:flagError}=await supabase.rpc('is_platform_super_admin');
  if(flagError){setError(flagError.message);setAuthorised(false);setLoading(false);return;}
  if(flag!==true){setAuthorised(false);setPayload(null);setLoading(false);return;}
  setAuthorised(true);
  const {data,error:dataError}=await supabase.rpc('super_admin_control_data');
  if(dataError){setError(dataError.message);setPayload(null);}else setPayload(data as Payload);
  setLoading(false);
 },[]);

 useEffect(()=>{void load();if(!supabase)return;const {data:{subscription}}=supabase.auth.onAuthStateChange(()=>{void load();});return()=>subscription.unsubscribe();},[load]);

 const signIn=async(e:FormEvent)=>{e.preventDefault();if(!supabase)return;setBusy(true);setError('');const {error:e1}=await supabase.auth.signInWithPassword({email:email.trim(),password});if(e1)setError(e1.message);else await load();setBusy(false);};
 const signOut=async()=>{await supabase?.auth.signOut();setUser(null);setAuthorised(false);setPayload(null);};
 const updateEvent=async(ev:EventItem,status:string)=>{
  if(!supabase)return;
  const note=window.prompt('Optional reason for this event status change:')??'';
  if(!window.confirm('Confirm '+status+' for “'+ev.title+'”?'))return;
  setBusy(true);setError('');setNotice('');
  const {error:e}=await supabase.rpc('super_admin_update_event_status',{p_event_id:ev.id,p_status:status,p_note:note});
  if(e)setError(e.message);else{setNotice('Event status updated and recorded in the audit log.');await load();}
  setBusy(false);
 };
 const updateOrganisation=async(org:Organisation,status:string)=>{
  if(!supabase)return;
  const note=window.prompt('Optional reason for this organisation status change:')??'';
  if(!window.confirm('Confirm '+status+' for “'+org.name+'”?'))return;
  setBusy(true);setError('');setNotice('');
  const {error:e}=await supabase.rpc('super_admin_update_organisation_status',{p_organisation_id:org.id,p_status:status,p_note:note});
  if(e)setError(e.message);else{setNotice('Organisation status updated and recorded in the audit log.');await load();}
  setBusy(false);
 };

 const events=useMemo(()=>payload?.events.filter(x=>(x.title+' '+x.organisation_name+' '+x.status).toLowerCase().includes(filter.toLowerCase()))??[],[payload,filter]);
 const organisations=useMemo(()=>payload?.organisations.filter(x=>(x.name+' '+x.status).toLowerCase().includes(filter.toLowerCase()))??[],[payload,filter]);

 if(loading)return <div className="ef-container" style={{paddingBlock:'4rem'}}><div className="ef-card">Verifying platform administrator access…</div></div>;
 if(!isSupabaseConfigured)return <div className="ef-container" style={{paddingBlock:'3rem'}}><div className="ef-card"><h1>Super Admin unavailable</h1><p>{error}</p></div></div>;
 if(!user)return <div className="ef-container" style={{maxWidth:520,paddingBlock:'4rem'}}><div className="ef-card"><div style={{display:'flex',alignItems:'center',gap:12}}><ShieldCheck/><h1 style={{margin:0}}>Platform Super Admin</h1></div><p>Restricted access for EventForce platform governance. Organiser accounts cannot sign in here unless separately authorised as a platform Super Admin.</p><form onSubmit={signIn} style={{display:'grid',gap:14}}><div className="ef-form-group"><label htmlFor="super-admin-email">Email address</label><input id="super-admin-email" className="ef-input" type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required/></div><div className="ef-form-group"><label htmlFor="super-admin-password">Password</label><input id="super-admin-password" className="ef-input" type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/></div>{error&&<p role="alert" className="ef-error-text">{error}</p>}<button className="ef-btn ef-btn-primary" type="submit" disabled={busy}>{busy?'Signing in…':'Sign in to Control Centre'}</button></form><p><Link to="/">Return to EventForce</Link></p></div></div>;
 if(!authorised)return <div className="ef-container" style={{maxWidth:620,paddingBlock:'4rem'}}><div className="ef-card"><div className="ef-badge ef-badge-amber">ACCESS RESTRICTED</div><h1>Super Admin permission required</h1><p>Signed in as <strong>{user.email}</strong>, but this account is not designated as a platform Super Admin. Organisation administrator access does not grant platform-wide control.</p>{error&&<p role="alert" className="ef-error-text">{error}</p>}<button className="ef-btn ef-btn-outline" onClick={signOut}><LogOut size={15}/> Sign out</button></div></div>;

 const metrics=payload?.metrics??{};
 return <div className="ef-admin-shell">
  <aside className="ef-admin-sidebar">
   <div style={{padding:'1rem',borderBottom:'1px solid var(--ef-charcoal-800)'}}><strong style={{color:'#fff',fontSize:'1.1rem'}}>EVENTFORCE</strong><div className="ef-hint" style={{color:'var(--ef-amber-400)'}}>Platform control centre</div></div>
   <nav style={{display:'grid',gap:8,padding:12}}>{tabs.map(item=>{const Icon=item.icon;return <button key={item.id} className="ef-sidebar-btn" onClick={()=>{setTab(item.id);setFilter('');}} aria-current={tab===item.id?'page':undefined}><Icon size={16}/>{item.label}</button>;})}</nav>
   <div style={{marginTop:'auto',padding:12}}><Link to="/" className="ef-sidebar-btn">Public Website</Link><Link to="/admin" className="ef-sidebar-btn">Organiser Workspace</Link></div>
  </aside>
  <div className="ef-admin-main">
   <header className="ef-admin-topbar"><div><strong style={{color:'var(--ef-forest-900)'}}>Super Admin Control Centre</strong><div className="ef-hint">{user.email} · Platform-wide authority</div></div><div style={{display:'flex',gap:8,alignItems:'center'}}><button className="ef-btn ef-btn-outline ef-btn-sm" onClick={()=>void load()} disabled={loading}><RefreshCw size={14}/> Refresh</button><button className="ef-btn ef-btn-outline ef-btn-sm" onClick={signOut}><LogOut size={14}/> Sign out</button></div></header>
   <main className="ef-admin-content">
    {error&&<p role="alert" className="ef-error-text ef-card">{error}</p>}{notice&&<p role="status" className="ef-card" style={{color:'var(--ef-success)'}}>{notice}</p>}
    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap',marginBottom:18}}><div><div className="ef-badge ef-badge-green">PLATFORM GOVERNANCE</div><h1 style={{fontSize:'1.75rem',margin:'.5rem 0'}}>{tabs.find(x=>x.id===tab)?.label}</h1><p className="ef-hint" style={{margin:0}}>Manage event mobilisation across all authorised organisations.</p></div>{tab!=='overview'&&tab!=='campaigns'&&tab!=='audit'&&<input aria-label="Filter records" className="ef-input" style={{maxWidth:280}} placeholder="Search records…" value={filter} onChange={e=>setFilter(e.target.value)}/>}</div>
    {tab==='overview'&&<><div className="ef-grid-3">{[
      ['Organisations',number(metrics.organisations_total),number(metrics.organisations_active)+' active'],
      ['Events',number(metrics.events_total),number(metrics.events_published)+' published / ongoing'],
      ['Eligible pool',number(metrics.pool_verified),'Verified, consented and invitation-enabled'],
      ['Campaigns',number(metrics.campaigns_total),'WhatsApp and SMS mobilisation records'],
      ['Delivered',number(metrics.notifications_delivered),'Confirmed delivery receipts'],
      ['Failed',number(metrics.notifications_failed),'Delivery failures requiring attention']
     ].map(([label,value,detail])=><section className="ef-card" key={label}><div className="ef-hint">{label}</div><div className="ef-stat-value">{value}</div><div className="ef-hint">{detail}</div></section>)}</div>
     <div className="ef-grid-2" style={{marginTop:18}}><section className="ef-card"><h2 style={{fontSize:'1.1rem'}}>Events requiring oversight</h2><p className="ef-hint">{number(metrics.events_suspended)} events currently suspended. Review publication status and organisation ownership.</p><button className="ef-btn ef-btn-primary" onClick={()=>setTab('events')}>Review events</button></section><section className="ef-card"><h2 style={{fontSize:'1.1rem'}}>Organisation standing</h2><p className="ef-hint">{number(metrics.organisations_suspended)} organisations suspended. Suspension prevents the organisation from continuing platform mobilisation once backend checks are enforced.</p><button className="ef-btn ef-btn-outline" onClick={()=>setTab('organisations')}>Manage organisations</button></section></div>
    </>}
    {tab==='events'&&<div className="ef-table-wrapper"><table className="ef-table ef-table-responsive"><caption>All platform events ({events.length})</caption><thead><tr><th>Event</th><th>Organisation</th><th>Venue / town</th><th>Start</th><th>Status</th><th>Control</th></tr></thead><tbody>{events.map(ev=><tr key={ev.id}><td><strong>{ev.title}</strong><div className="ef-hint">{ev.category} · Target {number(ev.target_participants)}</div></td><td>{ev.organisation_name}</td><td>{ev.venue??'—'} · {ev.town??''}</td><td>{date(ev.start_at)}</td><td><span className="ef-badge">{ev.status}</span></td><td style={{minWidth:190}}>{ev.status==='published'||ev.status==='ongoing'?<button className="ef-btn ef-btn-outline ef-btn-sm" disabled={busy} onClick={()=>void updateEvent(ev,'suspended')}><XCircle size={14}/> Suspend</button>:<button className="ef-btn ef-btn-primary ef-btn-sm" disabled={busy} onClick={()=>void updateEvent(ev,'published')}><CheckCircle2 size={14}/> Publish / restore</button>} <button className="ef-btn ef-btn-outline ef-btn-sm" disabled={busy} onClick={()=>void updateEvent(ev,'rejected')}>Reject</button></td></tr>)}{events.length===0&&<tr><td colSpan={6}>No events found.</td></tr>}</tbody></table></div>}
    {tab==='organisations'&&<div className="ef-table-wrapper"><table className="ef-table ef-table-responsive"><caption>All organisations ({organisations.length})</caption><thead><tr><th>Organisation</th><th>Type / tier</th><th>Members</th><th>Events</th><th>Status</th><th>Control</th></tr></thead><tbody>{organisations.map(org=><tr key={org.id}><td><strong>{org.name}</strong><div className="ef-hint">Created {date(org.created_at)}</div></td><td>{org.type}<div className="ef-hint">{org.fair_use_tier}</div></td><td>{number(org.members_count)}</td><td>{number(org.events_count)}</td><td><span className="ef-badge">{org.status}</span></td><td>{org.status==='active'?<button className="ef-btn ef-btn-outline ef-btn-sm" disabled={busy} onClick={()=>void updateOrganisation(org,'suspended')}><XCircle size={14}/> Suspend</button>:<button className="ef-btn ef-btn-primary ef-btn-sm" disabled={busy} onClick={()=>void updateOrganisation(org,'active')}><CheckCircle2 size={14}/> Reactivate</button>}</td></tr>)}{organisations.length===0&&<tr><td colSpan={6}>No organisations found.</td></tr>}</tbody></table></div>}
    {tab==='campaigns'&&<><div className="ef-card" style={{marginBottom:14}}><div style={{display:'flex',gap:10,alignItems:'center'}}><CircleAlert size={18}/><strong>Monitoring only in this release</strong></div><p className="ef-hint">This view reports campaign records and delivery outcomes. The current sender dispatches campaigns as a single operation; pause/stop controls must be added to a queued dispatch system before they can safely interrupt messages already being processed.</p></div><div className="ef-table-wrapper"><table className="ef-table ef-table-responsive"><caption>Recent mobilisation campaigns</caption><thead><tr><th>Campaign</th><th>Organisation / event</th><th>Channel</th><th>Recipients</th><th>Delivered</th><th>Failed</th><th>Status</th><th>Created</th></tr></thead><tbody>{(payload?.campaigns??[]).map(c=><tr key={c.id}><td>{c.campaign_name}</td><td>{c.organisation_name}<div className="ef-hint">{c.event_title??'No event linked'}</div></td><td>{c.channel}</td><td>{number(c.recipient_count)}</td><td>{number(c.delivered_count)}</td><td>{number(c.failed_count)}</td><td>{c.status}</td><td>{date(c.created_at)}</td></tr>)}{!payload?.campaigns.length&&<tr><td colSpan={8}>No campaigns have been recorded.</td></tr>}</tbody></table></div></>}
    {tab==='audit'&&<div className="ef-table-wrapper"><table className="ef-table ef-table-responsive"><caption>Latest platform audit activity</caption><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Entity</th><th>Organisation</th><th>Details</th></tr></thead><tbody>{(payload?.audit??[]).map(a=><tr key={a.id}><td>{date(a.created_at)}</td><td>{a.actor_name}<div className="ef-hint">{a.actor_role}</div></td><td>{a.action}</td><td>{a.entity_type} · {a.entity_id??'—'}</td><td>{a.organisation_name??'Platform'}</td><td>{JSON.stringify(a.metadata??{})}</td></tr>)}{!payload?.audit.length&&<tr><td colSpan={6}>No audit activity has been recorded.</td></tr>}</tbody></table></div>}
   </main>
  </div>
 </div>;
}
