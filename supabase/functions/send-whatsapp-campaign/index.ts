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
    if (!authHeader?.startsWith('Bearer ')) return json({ error: 'Authentication required' }, 401);

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const admin = createClient(supabaseUrl, serviceKey);
    const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userError } = await userClient.auth.getUser();
    if (userError || !userData.user) return json({ error: 'Invalid session' }, 401);

    const input = await req.json();
    const organisationId = String(input.organisation_id ?? '');
    const eventId = input.event_id ? String(input.event_id) : null;
    const recipientIds: string[] = Array.isArray(input.participant_ids)
      ? [...new Set(input.participant_ids.filter((v: unknown) => typeof v === 'string'))]
      : [];
    const campaignName = String(input.campaign_name ?? '').trim();
    const templateName = Deno.env.get('WHATSAPP_INVITATION_TEMPLATE') ?? '';
    const phoneNumberId = Deno.env.get('WHATSAPP_PHONE_NUMBER_ID') ?? '';
    const accessToken = Deno.env.get('WHATSAPP_ACCESS_TOKEN') ?? '';
    const graphVersion = Deno.env.get('WHATSAPP_GRAPH_VERSION') ?? 'v23.0';

    if (!organisationId || !campaignName || recipientIds.length === 0 || recipientIds.length > 500) {
      return json({ error: 'Provide organisation_id, campaign_name and 1–500 participant_ids.' }, 400);
    }
    if (!templateName || !phoneNumberId || !accessToken) {
      return json({ error: 'WhatsApp is not configured. Add WHATSAPP_INVITATION_TEMPLATE, WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_ACCESS_TOKEN secrets.' }, 503);
    }

    const { data: allowed, error: permissionError } = await userClient.rpc('has_org_permission', {
      p_org_id: organisationId,
      p_permission_code: 'communications.send',
    });
    if (permissionError || !allowed) return json({ error: 'You do not have permission to send organisation campaigns.' }, 403);

    const { data: participants, error: peopleError } = await admin
      .from('participants')
      .select('id, full_name, phone_e164, consent_accepted, opt_in_whatsapp')
      .eq('organisation_id', organisationId)
      .in('id', recipientIds);
    if (peopleError) throw peopleError;
    if (!participants?.length) return json({ error: 'No matching participants found.' }, 404);

    let eventTitle = 'our event';
    let inviteUrl = String(input.invitation_url ?? '');
    if (eventId) {
      const { data: event, error: eventError } = await admin
        .from('events').select('title, slug').eq('id', eventId)
        .eq('organisation_id', organisationId).maybeSingle();
      if (eventError) throw eventError;
      if (!event) return json({ error: 'Event not found in this organisation.' }, 404);
      eventTitle = event.title;
      if (!inviteUrl) inviteUrl = `${Deno.env.get('PUBLIC_APP_URL') ?? ''}/events/${event.slug}`;
    }

    const eligible = participants.filter((p: any) =>
      p.consent_accepted === true && p.opt_in_whatsapp === true &&
      /^\+[1-9]\d{6,14}$/.test(p.phone_e164 ?? ''),
    );
    const skipped = participants.length - eligible.length;

    const { data: campaign, error: campaignError } = await admin.from('messages').insert({
      organisation_id: organisationId,
      event_id: eventId,
      channel: 'whatsapp',
      campaign_name: campaignName,
      body: `WhatsApp template: ${templateName}`,
      audience_filter: { participant_ids: recipientIds, skipped_ineligible: skipped },
      recipient_count: eligible.length,
      sent_by: userData.user.id,
      status: 'queued',
    }).select().single();
    if (campaignError) throw campaignError;

    let sent = 0;
    let failed = 0;
    const outcomes: Array<{ participant_id: string; status: string; error?: string }> = [];
    for (const person of eligible as any[]) {
      const variables = [person.full_name, eventTitle, inviteUrl || Deno.env.get('PUBLIC_APP_URL') || ''];
      const response = await fetch(`https://graph.facebook.com/${graphVersion}/${phoneNumberId}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          recipient_type: 'individual',
          to: person.phone_e164.replace('+', ''),
          type: 'template',
          template: {
            name: templateName,
            language: { code: Deno.env.get('WHATSAPP_TEMPLATE_LANGUAGE') ?? 'en' },
            components: [{
              type: 'body',
              parameters: variables.map((text) => ({ type: 'text', text })),
            }],
          },
        }),
      });
      const result = await response.json().catch(() => ({}));
      const providerId = result?.messages?.[0]?.id ?? null;
      const ok = response.ok && Boolean(providerId);
      if (ok) sent++; else failed++;
      outcomes.push({ participant_id: person.id, status: ok ? 'sent' : 'failed', ...(!ok ? { error: result?.error?.message ?? 'Provider rejected message' } : {}) });
      const { error: logError } = await admin.from('notification_logs').insert({
        organisation_id: organisationId,
        message_id: campaign.id,
        participant_id: person.id,
        channel: 'whatsapp',
        recipient_address: person.phone_e164,
        delivery_status: ok ? 'sent' : 'failed',
        provider_message_id: providerId,
        error_detail: ok ? null : JSON.stringify(result).slice(0, 1500),
      });
      if (logError) console.error('Could not persist WhatsApp delivery log', logError.message);
    }

    const status = failed === 0 ? 'sent' : 'partial_failure';
    const { error: updateError } = await admin.from('messages').update({ status, recipient_count: eligible.length }).eq('id', campaign.id);
    if (updateError) throw updateError;
    return json({ ok: true, campaign_id: campaign.id, requested: participants.length, eligible: eligible.length, sent, failed, skipped, outcomes });
  } catch (error) {
    console.error('whatsapp-campaign error', error);
    return json({ error: error instanceof Error ? error.message : 'Unexpected error' }, 500);
  }
});
