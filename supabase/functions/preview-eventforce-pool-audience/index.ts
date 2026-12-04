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
    const authorization = req.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer ')) return json({ error: 'Authentication required' }, 401);

    const url = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!url || !serviceKey || !anonKey) return json({ error: 'Server configuration is incomplete.' }, 503);

    const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
    const admin = createClient(url, serviceKey);
    const { data: authData, error: authError } = await userClient.auth.getUser();
    if (authError || !authData.user) return json({ error: 'Invalid session' }, 401);

    const input = await req.json();
    const eventId = String(input.event_id ?? '');
    const scope = String(input.scope ?? 'ward');
    const channel = String(input.channel ?? '');
    if (!eventId || !['ward', 'constituency', 'county', 'country', 'town'].includes(scope) ||
        !['whatsapp', 'sms', 'email'].includes(channel)) {
      return json({ error: 'Provide event_id, a supported geographic scope and channel.' }, 400);
    }

    const { data: event, error: eventError } = await admin
      .from('events').select('id, organisation_id, title, status')
      .eq('id', eventId).maybeSingle();
    if (eventError) throw eventError;
    if (!event) return json({ error: 'Event not found.' }, 404);
    if (event.status !== 'published') return json({ error: 'Only published events can preview invitation audiences.' }, 400);

    const { data: allowed, error: permissionError } = await userClient.rpc('has_org_permission', {
      p_org_id: event.organisation_id,
      p_permission_code: 'communications.send',
    });
    if (permissionError || !allowed) return json({ error: 'You do not have permission to preview this audience.' }, 403);

    const { data: audience, error: audienceError } = await admin.rpc('match_eventforce_pool_audience', {
      p_event_id: eventId,
      p_scope: scope,
      p_channel: channel,
    });
    if (audienceError) throw audienceError;

    return json({
      ok: true,
      event: { id: event.id, title: event.title, status: event.status },
      scope,
      channel,
      eligible_count: Array.isArray(audience) ? audience.length : 0,
      message: 'Preview only. No invitations have been sent.',
    });
  } catch (error) {
    console.error('eventforce-audience-preview error', error);
    return json({ error: error instanceof Error ? error.message : 'Unexpected error' }, 500);
  }
});
