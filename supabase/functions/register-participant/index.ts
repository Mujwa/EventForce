import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const body = await req.json();
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    const { data, error } = await supabase.rpc('register_participant_atomic', {
      p_org_id: body.organisation_id,
      p_event_id: body.event_id,
      p_full_name: body.full_name,
      p_calling_code: body.calling_code,
      p_phone_local: body.phone_local,
      p_phone_e164: body.phone_e164,
      p_phone_verified: Boolean(body.phone_verified),
      p_email: body.email ?? null,
      p_country_id: body.country_id,
      p_region_name: body.region_name ?? null,
      p_county_name: body.county_name,
      p_constituency_name: body.constituency_name,
      p_ward_name: body.ward_name,
      p_nearest_town: body.nearest_town,
      p_consent_accepted: Boolean(body.consent_accepted),
      p_custom_responses: body.custom_responses ?? {},
    });

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ ok: true, registration: data?.[0] ?? data }), {
      status: 201,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
