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
    const { phone_e164, channel = 'sms', domain = 'eventforce.app' } = await req.json();
    if (!phone_e164 || !/^\+[1-9]\d{6,14}$/.test(phone_e164)) {
      return new Response(JSON.stringify({ error: 'Valid E.164 phone number is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    // Generate cryptographically random 6-digit OTP
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    const code = String(100000 + (arr[0] % 900000));

    // SHA-256 hash before storing
    const hashBuffer = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(`${phone_e164}:${code}`),
    );
    const codeHash = Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');

    const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
    const { error } = await supabase.from('otp_verifications').insert({
      phone_e164,
      channel,
      code_hash: codeHash,
      domain_bound: domain,
      expires_at: expiresAt,
    });

    if (error) throw error;

    // Origin-bound SMS format compliant with WebOTP API & iOS/macOS autofill
    const formattedMessage = `Your EventForce verification code is ${code}.\n\n@${domain} #${code}`;

    // Dispatch via configured SMS or WhatsApp Cloud API provider
    const smsWebhook = Deno.env.get('SMS_GATEWAY_URL');
    if (smsWebhook) {
      await fetch(smsWebhook, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${Deno.env.get('SMS_GATEWAY_KEY') ?? ''}`,
        },
        body: JSON.stringify({ to: phone_e164, message: formattedMessage, channel }),
      });
    }

    return new Response(
      JSON.stringify({
        ok: true,
        expires_at: expiresAt,
        channel,
        // Note: never expose OTP in production responses when SMS_GATEWAY_URL is set
        preview_message: smsWebhook ? undefined : formattedMessage,
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
