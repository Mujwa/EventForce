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
    const { session_token, organisation_id } = await req.json();
    if (typeof session_token !== 'string' || !/^[a-f0-9]{64}$/.test(session_token) || typeof organisation_id !== 'string') {
      return new Response(JSON.stringify({ error: 'A valid participant session is required' }), {
        status: 400, headers: { ...cors, 'Content-Type': 'application/json' },
      });
    }

    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const publicUrl = Deno.env.get('PUBLIC_APP_URL');
    if (!url || !key || !publicUrl) throw new Error('Referral service is not configured');

    const supabase = createClient(url, key);
    const tokenBytes = new Uint8Array(32);
    crypto.getRandomValues(tokenBytes);
    const token = Array.from(tokenBytes).map((b) => b.toString(16).padStart(2, '0')).join('');
    const tokenHash = await sha256(token);

    const { data, error } = await supabase.rpc('create_participant_referral_for_session', {
      p_session_token_hash: await sha256(session_token),
      p_organisation_id: organisation_id,
      p_invite_token_hash: tokenHash,
      p_expires_at: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
    });
    if (error) throw error;

    return new Response(JSON.stringify({
      ok: true,
      referral_url: `${publicUrl.replace(/\/$/, '')}/join/${token}`,
      expires_in_days: 14,
    }), { status: 201, headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (error) {
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : 'Unable to create referral' }), {
      status: 400, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
