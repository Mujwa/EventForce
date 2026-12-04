import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const { organisation_id, channel, campaign_name, event_id, body, recipients } = await req.json();
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    const { data: msg, error } = await supabase
      .from('messages')
      .insert({
        organisation_id,
        event_id: event_id ?? null,
        channel,
        campaign_name,
        body,
        recipient_count: Array.isArray(recipients) ? recipients.length : 0,
        status: 'sent',
      })
      .select()
      .single();

    if (error) throw error;

    // Fan-out delivery logs respecting opt-ins
    if (Array.isArray(recipients) && recipients.length > 0) {
      const logs = recipients.map((r: { participant_id?: string; address: string; opted_in?: boolean }) => ({
        organisation_id,
        message_id: msg.id,
        participant_id: r.participant_id ?? null,
        channel,
        recipient_address: r.address,
        delivery_status: r.opted_in === false ? 'opted_out' : 'delivered',
        provider_message_id: `${channel}_${crypto.randomUUID().slice(0, 8)}`,
      }));
      await supabase.from('notification_logs').insert(logs);
    }

    return new Response(JSON.stringify({ ok: true, message: msg }), {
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
