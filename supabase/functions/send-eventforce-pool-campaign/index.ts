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
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Authentication required.' }, 401);
    const url = Deno.env.get('SUPABASE_URL');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    if (!url || !serviceKey || !anonKey) return json({ error: 'Server configuration is incomplete.' }, 503);

    const userClient = createClient(url, anonKey, { global: { headers: { Authorization: authHeader } } });
    const admin = createClient(url, serviceKey);
    const { data: auth, error: authError } = await userClient.auth.getUser();
    if (authError || !auth.user) return json({ error: 'Invalid organiser session.' }, 401);

    const input = await req.json();
    const eventId = String(input.event_id ?? '');
    const scope = String(input.scope ?? 'ward');
    const channel = String(input.channel ?? '');
    const campaignName = String(input.campaign_name ?? '').trim();
    if (!eventId || !campaignName || !['ward','constituency','county','country','town'].includes(scope) || !['whatsapp','sms'].includes(channel)) {
      return json({ error: 'Choose an event, campaign name, supported location scope and WhatsApp or SMS channel.' }, 400);
    }

    const { data: event, error: eventError } = await admin.from('events')
      .select('id, organisation_id, title, slug, status').eq('id', eventId).maybeSingle();
    if (eventError) throw eventError;
    if (!event || event.status !== 'published') return json({ error: 'Only published events can launch invitations.' }, 400);

    const { data: allowed, error: permissionError } = await userClient.rpc('has_org_permission', {
      p_org_id: event.organisation_id, p_permission_code: 'communications.send',
    });
    if (permissionError || !allowed) return json({ error: 'You do not have permission to send invitations for this event.' }, 403);

    const { data: audience, error: audienceError } = await admin.rpc('match_eventforce_pool_audience', {
      p_event_id: eventId, p_scope: scope, p_channel: channel,
    });
    if (audienceError) throw audienceError;
    const recipients = Array.isArray(audience) ? audience : [];
    if (!recipients.length) return json({ error: 'No eligible participants match this location and channel consent.' }, 400);
    if (recipients.length > 500) return json({ error: 'This campaign exceeds the 500-recipient batch limit. Narrow the geographic audience.' }, 400);

    const appUrl = (Deno.env.get('PUBLIC_APP_URL') ?? '').replace(/\/$/, '');
    const invitationUrl = appUrl ? `${appUrl}/events/${event.slug}` : '';
    const waTemplate = Deno.env.get('WHATSAPP_INVITATION_TEMPLATE') ?? '';
    const waPhoneId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID') ?? '';
    const waToken = Deno.env.get('WHATSAPP_ACCESS_TOKEN') ?? '';
    const smsUrl = Deno.env.get('SMS_GATEWAY_URL') ?? '';
    const smsKey = Deno.env.get('SMS_GATEWAY_KEY') ?? '';
    if (channel === 'whatsapp' && (!waTemplate || !waPhoneId || !waToken || !invitationUrl)) {
      return json({ error: 'WhatsApp is not configured. Set the dedicated EventForce WhatsApp credentials, approved template and PUBLIC_APP_URL.' }, 503);
    }
    if (channel === 'sms' && (!smsUrl || !smsKey || !invitationUrl)) {
      return json({ error: 'SMS is not configured. Set the EventForce SMS gateway credentials and PUBLIC_APP_URL.' }, 503);
    }

    const { data: campaign, error: campaignError } = await admin.from('messages').insert({
      organisation_id: event.organisation_id, event_id: eventId, channel, campaign_name: campaignName,
      body: channel === 'whatsapp' ? `WhatsApp template: ${waTemplate}` : String(input.message_body ?? '').trim(),
      audience_filter: { source: 'participant_pool_profiles', scope, channel },
      recipient_count: recipients.length, sent_by: auth.user.id, status: 'queued',
    }).select('id').single();
    if (campaignError) throw campaignError;

    let sent = 0;
    let failed = 0;
    for (const person of recipients) {
      let providerId: string | null = null;
      let errorDetail: string | null = null;
      try {
        let response: Response;
        if (channel === 'whatsapp') {
          response = await fetch(`https://graph.facebook.com/${Deno.env.get('WHATSAPP_GRAPH_VERSION') ?? 'v23.0'}/${waPhoneId}/messages`, {
            method: 'POST',
            headers: { Authorization: `Bearer ${waToken}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({
              messaging_product: 'whatsapp', recipient_type: 'individual', to: String(person.phone_e164).replace('+',''),
              type: 'template', template: { name: waTemplate, language: { code: Deno.env.get('WHATSAPP_TEMPLATE_LANGUAGE') ?? 'en' },
                components: [{ type: 'body', parameters: [
                  { type: 'text', text: person.full_name }, { type: 'text', text: event.title }, { type: 'text', text: invitationUrl },
                ] }] },
            }),
          });
        } else {
          const message = String(input.message_body ?? '').trim() || `You are invited to ${event.title}. Details and registration: ${invitationUrl}`;
          response = await fetch(smsUrl, {
            method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${smsKey}` },
            body: JSON.stringify({ to: person.phone_e164, message, channel: 'sms' }),
          });
        }
        const result = await response.json().catch(() => ({}));
        providerId = result?.messages?.[0]?.id ?? result?.messageId ?? result?.message_id ?? result?.id ?? null;
        if (!response.ok) errorDetail = String(result?.error?.message ?? result?.message ?? 'Provider rejected the message').slice(0, 1500);
        else if (channel === 'whatsapp' && !providerId) errorDetail = 'Provider did not return a WhatsApp message ID.';
        else if (channel === 'sms' && result?.success === false) errorDetail = String(result?.message ?? 'SMS provider reported failure').slice(0, 1500);
      } catch (err) {
        errorDetail = (err as Error).message.slice(0, 1500);
      }
      const ok = !errorDetail;
      if (ok) sent++; else failed++;
      const { error: logError } = await admin.from('notification_logs').insert({
        organisation_id: event.organisation_id, message_id: campaign.id, pool_profile_id: person.pool_profile_id,
        channel, recipient_address: person.phone_e164, delivery_status: ok ? 'sent' : 'failed',
        provider_message_id: providerId, error_detail: errorDetail,
      });
      if (logError) console.error('pool campaign delivery log error', logError.message);
    }

    const status = failed === 0 ? 'sent' : sent === 0 ? 'failed' : 'partial_failure';
    const { error: updateError } = await admin.from('messages').update({ status }).eq('id', campaign.id);
    if (updateError) throw updateError;
    return json({ ok: true, campaign_id: campaign.id, eligible: recipients.length, sent, failed, status });
  } catch (error) {
    console.error('send-eventforce-pool-campaign error', error);
    return json({ error: error instanceof Error ? error.message : 'Campaign failed.' }, 500);
  }
});
