import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  try {
    const input = await req.json();
    const phone = String(input.phone_e164 ?? '');
    const fullName = String(input.full_name ?? '').trim();
    const town = String(input.nearest_town ?? '').trim();
    const countryId = String(input.country_id ?? '');
    if (!/^\+[1-9]\d{6,14}$/.test(phone)) return json({ error: 'Enter a valid verified phone number.' }, 400);
    if (fullName.length < 2 || fullName.length > 160 || !town || town.length > 120) return json({ error: 'Full name and nearest town are required.' }, 400);
    if (input.consent_accepted !== true || input.allow_event_invitations !== true) {
      return json({ error: 'Privacy acknowledgement and event-invitation permission are required.' }, 400);
    }
    if (!countryId) return json({ error: 'Select a country.' }, 400);

    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return json({ error: 'Registration service is not configured.' }, 503);
    const admin = createClient(url, key);

    const { data: country, error: countryError } = await admin.from('countries')
      .select('id, iso_code').eq('id', countryId).eq('is_active', true).maybeSingle();
    if (countryError) throw countryError;
    if (!country) return json({ error: 'Selected country is not available.' }, 400);

    const findOne = async (table: string, column: string, name: string, parentColumn?: string, parentId?: string) => {
      if (!name) return null;
      if (parentColumn && !parentId) return null;
      let query = admin.from(table).select('id').ilike(column, name.trim());
      if (parentColumn) query = query.eq(parentColumn, parentId);
      const { data, error } = await query.maybeSingle();
      if (error) throw error;
      return data?.id ?? null;
    };

    const regionId = await findOne('administrative_regions', 'name', String(input.region_name ?? ''), 'country_id', countryId);
    const countyId = await findOne('counties', 'name', String(input.county_name ?? ''), 'country_id', countryId);
    const constituencyId = await findOne('constituencies', 'name', String(input.constituency_name ?? ''), 'county_id', countyId ?? '');
    const wardId = await findOne('wards', 'name', String(input.ward_name ?? ''), 'constituency_id', constituencyId ?? '');

    if (String(country.iso_code ?? '').toUpperCase() === 'KE' && (!countyId || !constituencyId || !wardId)) {
      return json({ error: 'Select a valid Kenyan county, constituency and ward from the location suggestions.' }, 400);
    }

    const { data: existing, error: existingError } = await admin.from('participant_pool_profiles')
      .select('id, phone_verified').eq('phone_e164', phone).maybeSingle();
    if (existingError) throw existingError;
    if (existing) return json({ error: 'This phone number is already in the EventForce participant pool. Use the Participant Portal to manage your profile.' }, 409);

    const { data: proof, error: proofError } = await admin.rpc('consume_verified_phone_otp', { p_phone_e164: phone });
    if (proofError) throw proofError;
    if (proof !== true) return json({ error: 'Phone verification has expired or was already used. Please verify again.' }, 400);

    const now = new Date().toISOString();
    const { data: profile, error: insertError } = await admin.from('participant_pool_profiles').insert({
      full_name: fullName,
      phone_e164: phone,
      phone_verified: true,
      phone_verified_at: now,
      email: input.email ? String(input.email).trim() : null,
      country_id: countryId,
      region_id: regionId,
      county_id: countyId,
      constituency_id: constituencyId,
      ward_id: wardId,
      nearest_town: town,
      consent_accepted: true,
      consent_version: 'eventforce-pool-v1',
      consent_accepted_at: now,
      allow_event_invitations: true,
      opt_in_whatsapp: input.opt_in_whatsapp === true,
      opt_in_sms: input.opt_in_sms === true,
      opt_in_email: input.opt_in_email === true,
      is_active: true,
    }).select('id, full_name').single();
    if (insertError) {
      if (insertError.code === '23505') return json({ error: 'This phone number is already registered in the EventForce pool.' }, 409);
      throw insertError;
    }
    return json({ ok: true, participant: profile, message: 'You have joined the EventForce participant pool.' }, 201);
  } catch (error) {
    console.error('join-eventforce-pool error', error);
    return json({ error: error instanceof Error ? error.message : 'Registration failed.' }, 500);
  }
});
