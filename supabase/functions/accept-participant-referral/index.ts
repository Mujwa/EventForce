import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: cors });

  try {
    const body = await req.json();
    const token = body.token;
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) {
      return new Response(JSON.stringify({ error: 'Invalid referral link' }), {
        status: 400, headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) throw new Error('Referral service is not configured');

    const supabase = createClient(url, key);
    const { data, error } = await supabase.rpc('accept_participant_referral', {
      p_invite_token_hash: await sha256(token),
      p_phone_e164: body.phone_e164,
      p_full_name: body.full_name,
      p_calling_code: body.calling_code,
      p_phone_local: body.phone_local,
      p_email: body.email ?? null,
      p_country_id: body.country_id,
      p_region_name: body.region_name ?? null,
      p_county_name: body.county_name,
      p_constituency_name: body.constituency_name,
      p_ward_name: body.ward_name,
      p_nearest_town: body.nearest_town,
      p_consent_accepted: body.consent_accepted === true,
      p_opt_in_sms: body.opt_in_sms === true,
      p_opt_in_whatsapp: body.opt_in_whatsapp === true,
      p_opt_in_email: body.opt_in_email === true,
    });
    if (error) throw error;

    return new Response(JSON.stringify({ ok: true, registration: data?.[0] ?? null }), {
      status: 201, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unable to accept referral' }), {
      status: 400, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
