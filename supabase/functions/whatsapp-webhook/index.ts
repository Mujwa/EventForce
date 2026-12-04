import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

async function validSignature(raw: string, signature: string | null, secret: string): Promise<boolean> {
  if (!signature?.startsWith('sha256=')) return false;
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const digest = new Uint8Array(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(raw)));
  const hex = Array.from(digest).map((b) => b.toString(16).padStart(2, '0')).join('');
  const expected = `sha256=${hex}`;
  return expected.length === signature.length && [...expected].every((ch, i) => ch === signature[i]);
}

serve(async (req) => {
  const verifyToken = Deno.env.get('WHATSAPP_WEBHOOK_VERIFY_TOKEN') ?? '';
  if (req.method === 'GET') {
    const url = new URL(req.url);
    if (url.searchParams.get('hub.mode') === 'subscribe' &&
        url.searchParams.get('hub.verify_token') === verifyToken &&
        url.searchParams.get('hub.challenge')) {
      return new Response(url.searchParams.get('hub.challenge'), { status: 200 });
    }
    return new Response('Forbidden', { status: 403 });
  }
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  try {
    const raw = await req.text();
    const appSecret = Deno.env.get('META_APP_SECRET') ?? '';
    if (!appSecret || !await validSignature(raw, req.headers.get('x-hub-signature-256'), appSecret)) {
      return new Response('Invalid signature', { status: 401 });
    }
    const payload = JSON.parse(raw);
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        for (const status of change.value?.statuses ?? []) {
          const providerId = status.id;
          const state = status.status;
          const mapped = state === 'read' ? 'read' : state === 'delivered' ? 'delivered' : state === 'sent' ? 'sent' : state === 'failed' ? 'failed' : null;
          if (!providerId || !mapped) continue;
          await admin.from('notification_logs').update({
            delivery_status: mapped,
            error_detail: state === 'failed' ? JSON.stringify(status.errors ?? []).slice(0, 1500) : null,
          }).eq('provider_message_id', providerId);
          await admin.from('messaging_webhook_events').insert({
            provider: 'meta_whatsapp',
            provider_message_id: providerId,
            provider_event_id: `${providerId}:${state}:${status.timestamp ?? ''}`,
            event_type: state,
            payload: status,
          });
        }
      }
    }
    return json({ ok: true });
  } catch (error) {
    console.error('whatsapp-webhook error', error);
    return json({ error: 'Webhook processing failed' }, 500);
  }
});
