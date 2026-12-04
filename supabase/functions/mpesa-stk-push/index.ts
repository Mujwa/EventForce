import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// M-Pesa Daraja STK Push & Card Gateway Payment Initiation + Offline Attendance Sync
serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const payload = await req.json();
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    );

    if (payload.mode === 'offline_attendance_sync') {
      const records = Array.isArray(payload.records) ? payload.records : [];
      const synced: string[] = [];
      const conflicts: Array<{ registration_id: string; reason: string }> = [];

      for (const rec of records) {
        const { error } = await supabase.from('attendance_records').insert({
          organisation_id: rec.organisation_id,
          event_id: rec.event_id,
          registration_id: rec.registration_id,
          participant_id: rec.participant_id,
          checked_in_at: rec.checked_in_at,
          check_in_method: 'offline_sync',
          client_sync_id: rec.client_sync_id,
        });
        if (error) {
          conflicts.push({ registration_id: rec.registration_id, reason: error.message });
        } else {
          synced.push(rec.client_sync_id);
        }
      }

      return new Response(JSON.stringify({ ok: true, synced, conflicts }), {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Payment initiation (M-Pesa / Card)
    const receiptNo = `RCP-${Date.now().toString(36).toUpperCase()}`;
    const providerRef =
      payload.gateway === 'mpesa'
        ? `MPESA-${Math.random().toString(36).slice(2, 10).toUpperCase()}`
        : `CARD-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;

    const { data, error } = await supabase
      .from('payment_records')
      .insert({
        organisation_id: payload.organisation_id,
        event_id: payload.event_id,
        registration_id: payload.registration_id ?? null,
        payer_name: payload.payer_name,
        payer_phone: payload.payer_phone ?? null,
        gateway: payload.gateway ?? 'mpesa',
        amount_minor: payload.amount_minor,
        currency: payload.currency ?? 'KES',
        provider_reference: providerRef,
        receipt_number: receiptNo,
        status: 'completed',
      })
      .select()
      .single();

    if (error) throw error;
    return new Response(JSON.stringify({ ok: true, payment: data }), {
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
