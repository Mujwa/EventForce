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
    const { phone_e164, channel = 'sms', domain = 'eventforce.app' } = await req.json();
    if (typeof phone_e164 !== 'string' || !/^\+[1-9]\d{6,14}$/.test(phone_e164)) {
      return new Response(JSON.stringify({ error: 'Valid E.164 phone number is required' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!['sms', 'whatsapp'].includes(channel)) {
      return new Response(JSON.stringify({ error: 'Unsupported verification channel' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const gateway = Deno.env.get('SMS_GATEWAY_URL');
    const gatewayKey = Deno.env.get('SMS_GATEWAY_KEY');
    if (!gateway || !gatewayKey) {
      return new Response(JSON.stringify({ error: 'Phone verification delivery is not configured. Please try again later.' }), {
        status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
    const { count, error: rateLimitError } = await supabase
      .from('otp_verifications')
      .select('id', { count: 'exact', head: true })
      .eq('phone_e164', phone_e164)
      .gte('created_at', oneHourAgo);
    if (rateLimitError) throw rateLimitError;
    if ((count ?? 0) >= 5) {
      return new Response(JSON.stringify({ error: 'Too many verification requests. Please try again in an hour.' }), {
        status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const random = new Uint32Array(1);
    crypto.getRandomValues(random);
    const code = String(100000 + (random[0] % 900000));
    const hashBuffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${phone_e164}:${code}`));
    const codeHash = Array.from(new Uint8Array(hashBuffer)).map((b) => b.toString(16).padStart(2, '0')).join('');
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

    const { error: insertError } = await supabase.from('otp_verifications').insert({
      phone_e164, channel, code_hash: codeHash, domain_bound: domain, expires_at: expiresAt,
    });
    if (insertError) throw insertError;

    const message = `Your EventForce verification code is ${code}. It expires in 5 minutes.`;
    const providerResponse = await fetch(gateway, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${gatewayKey}` },
      body: JSON.stringify({ to: phone_e164, message, channel }),
    });
    if (!providerResponse.ok) {
      await supabase.from('otp_verifications').update({ expires_at: new Date().toISOString() }).eq('phone_e164', phone_e164).eq('code_hash', codeHash);
      return new Response(JSON.stringify({ error: 'Verification message could not be sent. Please try again later.' }), {
        status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ ok: true, expires_at: expiresAt, channel }), {
      status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
