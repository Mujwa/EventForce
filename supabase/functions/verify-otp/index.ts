import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const { phone_e164, code } = await req.json();
    if (!phone_e164 || !code || !/^\d{6}$/.test(code)) {
      return new Response(JSON.stringify({ error: 'Phone number and 6-digit code required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    const { data: latest } = await supabase
      .from('otp_verifications')
      .select('*')
      .eq('phone_e164', phone_e164)
      .is('verified_at', null)
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!latest || latest.attempts >= 5) {
      return new Response(JSON.stringify({ verified: false, error: 'OTP expired or max attempts exceeded' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const hashBuffer = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`${phone_e164}:${code}`),
    );
    const candidateHash = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    if (candidateHash !== latest.code_hash) {
      const { error: attemptError } = await supabase
        .from('otp_verifications')
        .update({ attempts: latest.attempts + 1 })
        .eq('id', latest.id);
      if (attemptError) throw attemptError;
      return new Response(JSON.stringify({ verified: false, error: 'Invalid verification code' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { error: verificationUpdateError } = await supabase
      .from('otp_verifications')
      .update({ verified_at: new Date().toISOString() })
      .eq('id', latest.id);
    if (verificationUpdateError) throw verificationUpdateError;

    return new Response(JSON.stringify({ verified: true, phone_e164 }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
