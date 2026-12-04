import { useMemo, useState, type ChangeEvent } from 'react';
import { Download, FileSpreadsheet, Upload, CheckCircle2, AlertTriangle } from 'lucide-react';
import * as XLSX from 'xlsx';
import { supabase } from '../../../services/supabaseClient';

type ImportRow = {
  full_name: string;
  phone_e164: string;
  country_iso: string;
  county_name: string;
  constituency_name: string;
  ward_name: string;
  nearest_town: string;
  region_name?: string;
  email?: string;
};
type PreparedRow = ImportRow & { calling_code: string; phone_local: string; country_id: string };
type PreviewRow = { row: number; name: string; phone: string; issue?: string };

const normaliseHeader = (value: string) => value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
const aliases: Record<string, keyof ImportRow> = {
  name: 'full_name', participant_name: 'full_name', full_name: 'full_name',
  phone: 'phone_e164', mobile: 'phone_e164', phone_number: 'phone_e164', phone_e164: 'phone_e164',
  country: 'country_iso', country_code: 'country_iso', country_iso: 'country_iso',
  county: 'county_name', county_name: 'county_name',
  constituency: 'constituency_name', district: 'constituency_name', constituency_name: 'constituency_name',
  ward: 'ward_name', locality: 'ward_name', ward_name: 'ward_name',
  town: 'nearest_town', nearest_town: 'nearest_town',
  region: 'region_name', region_name: 'region_name', email: 'email', email_address: 'email',
};
const requiredFields: Array<keyof ImportRow> = ['full_name','phone_e164','country_iso','county_name','constituency_name','ward_name','nearest_town'];

function readRows(file: File): Promise<ImportRow[]> {
  return file.arrayBuffer().then(buffer => {
    const workbook = XLSX.read(buffer, { type: 'array' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet) throw new Error('The selected workbook has no worksheet.');
    const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
    return raw.map(item => {
      const mapped: Record<string, string> = {};
      Object.entries(item).forEach(([header, value]) => {
        const key = aliases[normaliseHeader(header)];
        if (key) mapped[key] = String(value ?? '').trim();
      });
      return mapped as unknown as ImportRow;
    });
  });
}

export function ParticipantIntakeModule({ organisationId }: { organisationId: string }) {
  const [fileName,setFileName] = useState('');
  const [rows,setRows] = useState<ImportRow[]>([]);
  const [issues,setIssues] = useState<PreviewRow[]>([]);
  const [duplicates,setDuplicates] = useState(0);
  const [loading,setLoading] = useState(false);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');

  const validRows = useMemo(() => rows.filter((row,index) => !issues.some(issue => issue.row === index + 2)), [rows,issues]);

  const downloadTemplate = () => {
    const sample = [{
      full_name: 'Jane Wanjiku',
      phone_e164: '+254712345678',
      country_iso: 'KE',
      county_name: 'Nairobi',
      constituency_name: 'Westlands',
      ward_name: 'Kitisuru',
      nearest_town: 'Nairobi',
      region_name: 'Nairobi',
      email: ''
    }];
    const sheet = XLSX.utils.json_to_sheet(sample);
    const book = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(book, sheet, 'Participants');
    XLSX.writeFile(book, 'eventforce-participant-import-template.xlsx');
  };

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(''); setNotice(''); setRows([]); setIssues([]); setDuplicates(0); setFileName(file.name);
    if (file.size > 5 * 1024 * 1024) { setError('File is larger than 5 MB. Split it into smaller files and try again.'); return; }
    setLoading(true);
    try {
      const parsed = await readRows(file);
      if (!parsed.length) throw new Error('No participant rows were found. Check that the first worksheet has a header row.');
      if (parsed.length > 500) throw new Error('This import contains more than 500 rows. Split the file into batches of 500 or fewer.');
      const seen = new Set<string>();
      const problems: PreviewRow[] = [];
      parsed.forEach((row,index) => {
        const missing = requiredFields.filter(field => !String(row[field] ?? '').trim());
        const phone = String(row.phone_e164 ?? '').replace(/[\s()-]/g,'');
        const name = String(row.full_name ?? '').trim();
        if (missing.length) problems.push({row:index+2,name,phone,issue:'Missing: '+missing.join(', ')});
        else if (name.length < 2 || name.length > 160) problems.push({row:index+2,name,phone,issue:'Name must be between 2 and 160 characters.'});
        else if (!/^\+[1-9]\d{6,14}$/.test(phone)) problems.push({row:index+2,name,phone,issue:'Phone must use international E.164 format, e.g. +254712345678.'});
        else if (!/^[A-Za-z]{2}$/.test(row.country_iso.trim())) problems.push({row:index+2,name,phone,issue:'Country must be a two-letter ISO code, e.g. KE.'});
        else if (seen.has(phone)) problems.push({row:index+2,name,phone,issue:'Duplicate phone number within this file.'});
        else seen.add(phone);
        row.phone_e164 = phone;
        row.country_iso = String(row.country_iso ?? '').trim().toUpperCase();
      });
      setRows(parsed); setIssues(problems);
      if (!parsed.length) setError('No usable rows were found.');
    } catch (err) {
      setError((err as Error).message);
    } finally { setLoading(false); event.target.value = ''; }
  };

  const importRows = async () => {
    if (!supabase || !validRows.length) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) throw new Error('Your organiser session has expired. Sign in again.');
      const isoCodes = [...new Set(validRows.map(row=>row.country_iso))];
      const { data: countries, error: countryError } = await supabase.from('countries').select('id,iso_code,calling_code').in('iso_code',isoCodes).eq('is_active',true);
      if (countryError) throw countryError;
      const countryMap = new Map((countries??[]).map(country=>[String(country.iso_code).trim().toUpperCase(),country]));
      const missingCountries = isoCodes.filter(code=>!countryMap.has(code));
      if (missingCountries.length) throw new Error('These countries are not enabled in EventForce: '+missingCountries.join(', '));
      const prepared: PreparedRow[] = validRows.map(row => {
        const country = countryMap.get(row.country_iso)!;
        const phone = row.phone_e164;
        if (!phone.startsWith(country.calling_code)) throw new Error('Phone '+phone+' does not start with the selected country calling code '+country.calling_code+'.');
        const local = phone.slice(country.calling_code.length);
        if (!local) throw new Error('Phone '+phone+' is missing its local number.');
        return {...row,country_id:country.id,calling_code:country.calling_code,phone_local:local};
      });
      const phones = prepared.map(row=>row.phone_e164);
      const { data: existing, error: duplicateError } = await supabase.from('participants').select('phone_e164').eq('organisation_id',organisationId).in('phone_e164',phones);
      if (duplicateError) throw duplicateError;
      const existingPhones = new Set((existing??[]).map(row=>row.phone_e164));
      const fresh = prepared.filter(row=>!existingPhones.has(row.phone_e164));
      const skipped = prepared.length-fresh.length;
      if (!fresh.length) { setNotice('No new records imported. All valid phone numbers already exist in this organisation.'); setDuplicates(skipped); return; }
      const payload = fresh.map(row=>({
        organisation_id:organisationId,user_id:null,full_name:row.full_name.trim(),
        calling_code:row.calling_code,phone_local:row.phone_local,phone_e164:row.phone_e164,
        phone_verified:false,phone_verified_at:null,email:row.email?.trim()||null,
        country_id:row.country_id,region_name:row.region_name?.trim()||null,
        county_name:row.county_name.trim(),constituency_name:row.constituency_name.trim(),
        ward_name:row.ward_name.trim(),nearest_town:row.nearest_town.trim(),
        consent_accepted:false,consent_accepted_at:null,opt_in_sms:false,opt_in_whatsapp:false,opt_in_email:false,
        source:'bulk_import'
      }));
      const { error: insertError } = await supabase.from('participants').insert(payload);
      if (insertError) throw insertError;
      setDuplicates(skipped);
      setNotice(skipped ? 'Imported '+fresh.length+' records. Skipped '+skipped+' numbers already in this organisation.' : 'Imported '+fresh.length+' participant records successfully.');
      setRows([]); setIssues([]); setFileName('');
    } catch (err) {
      setError((err as Error).message);
    } finally { setBusy(false); }
  };

  return <div style={{display:'grid',gap:'1rem'}}>
    <div><div className="ef-badge ef-badge-green">PARTICIPANT INTAKE</div><h1 style={{fontSize:'1.65rem',margin:'.5rem 0'}}>Add participants</h1><p className="ef-hint">Register participant contact records in your organisation. Imported records remain unverified and cannot receive EventForce invitations until participants independently verify their phone number and provide consent.</p></div>
    <div className="ef-grid-2">
      <section className="ef-card"><FileSpreadsheet size={22}/><h2 style={{fontSize:'1.05rem'}}>1. Prepare your participant list</h2><p className="ef-hint">Use the Excel template. Required fields are name, international phone, country ISO code, county, constituency, ward and nearest town.</p><button type="button" className="ef-btn ef-btn-outline" onClick={downloadTemplate}><Download size={16}/> Download Excel template</button></section>
      <section className="ef-card"><Upload size={22}/><h2 style={{fontSize:'1.05rem'}}>2. Upload and review</h2><p className="ef-hint">Upload an .xlsx, .xls or .csv file. Maximum 500 rows and 5 MB per upload.</p><label className="ef-btn ef-btn-primary" htmlFor="participant-import-file"><Upload size={16}/> Choose participant file</label><input id="participant-import-file" type="file" accept=".xlsx,.xls,.csv" onChange={handleFile} style={{display:'none'}}/><div className="ef-hint" style={{marginTop:8}}>{loading?'Reading file…':fileName||'No file selected'}</div></section>
    </div>
    {error&&<div className="ef-card" role="alert" style={{color:'var(--ef-danger)'}}><AlertTriangle size={17}/> {error}</div>}
    {notice&&<div className="ef-card" role="status" style={{color:'var(--ef-success)'}}><CheckCircle2 size={18}/> {notice}{duplicates>0?' Already registered: '+duplicates+'.':''}</div>}
    {rows.length>0&&<section className="ef-card" style={{display:'grid',gap:12}}>
      <div style={{display:'flex',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}><div><h2 style={{fontSize:'1.1rem',margin:0}}>Import preview</h2><p className="ef-hint">{rows.length} rows · {validRows.length} valid · {issues.length} need correction</p></div><button className="ef-btn ef-btn-primary" type="button" onClick={()=>void importRows()} disabled={busy||validRows.length===0}>{busy?'Importing…':'Import '+validRows.length+' valid records'}</button></div>
      <div className="ef-table-wrapper"><table className="ef-table ef-table-responsive"><thead><tr><th>Spreadsheet row</th><th>Participant</th><th>Phone</th><th>Validation</th></tr></thead><tbody>{rows.slice(0,100).map((row,index)=>{const issue=issues.find(item=>item.row===index+2);return <tr key={index}><td>{index+2}</td><td>{row.full_name||'—'}</td><td className="ef-mono">{row.phone_e164||'—'}</td><td>{issue?<span className="ef-badge ef-badge-neutral">{issue.issue}</span>:<span className="ef-badge ef-badge-green">Ready</span>}</td></tr>;})}</tbody></table></div>
      {rows.length>100&&<p className="ef-hint">Showing first 100 rows. All {rows.length} rows are included in validation and import.</p>}
      <p className="ef-hint">Safety: imports do not mark phone numbers as verified, do not accept privacy consent on a participant's behalf, and do not enable WhatsApp or SMS. Imported entries are not eligible for event campaigns until they complete participant verification and opt in.</p>
    </section>}
  </div>;
}
