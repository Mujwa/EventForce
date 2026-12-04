import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: corsHeaders });

  try {
    const body = await req.json();
    if (typeof body.phone_e164 !== 'string' || !/^\\+[1-9]\\d{6,14}$/.test(body.phone_e164)) {
      return new Response(JSON.stringify({ error: 'Valid phone number is required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (body.consent_accepted !== true) {
      return new Response(JSON.stringify({ error: 'Privacy acknowledgement is required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    // Never trust a client-supplied phone_verified boolean.
    const { data: verified, error: otpError } = await supabase.rpc('consume_verified_phone_otp', {
      p_phone_e164: body.phone_e164,
    });
    if (otpError) throw otpError;
    if (verified !== true) {
      return new Response(JSON.stringify({ error: 'Verify this phone number before registration' }), {
        status: 403, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data, error } = await supabase.rpc('register_participant_atomic', {
      p_org_id: body.organisation_id,
      p_event_id: body.event_id,
      p_full_name: body.full_name,
      p_calling_code: body.calling_code,
      p_phone_local: body.phone_local,
      p_phone_e164: body.phone_e164,
      p_phone_verified: true,
      p_email: body.email ?? null,
      p_country_id: body.country_id,
      p_region_name: body.region_name ?? null,
      p_county_name: body.county_name,
      p_constituency_name: body.constituency_name,
      p_ward_name: body.ward_name,
      p_nearest_town: body.nearest_town,
      p_consent_accepted: true,
      p_custom_responses: body.custom_responses ?? {},
    });
    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ ok: true, registration: data?.[0] ?? data }), {
      status: 201, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
