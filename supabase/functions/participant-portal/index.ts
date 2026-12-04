import { serve } from 'https://deno.land/std@0.208.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
const sha256 = async (value: string) => {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) return json({ error: 'Participant portal service is not configured' }, 503);
    const db = createClient(url, key);
    const body = await req.json();
    const action = body.action;

    if (action === 'session') {
      const phone = body.phone_e164;
      if (typeof phone !== 'string' || !/^\+[1-9]\d{6,14}$/.test(phone)) return json({ error: 'A valid verified phone number is required' }, 400);
      const bytes = new Uint8Array(32);
      crypto.getRandomValues(bytes);
      const token = Array.from(bytes).map((b) => b.toString(16).padStart(2, '0')).join('');
      const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
      const { error } = await db.rpc('issue_participant_access_session', {
        p_phone_e164: phone, p_token_hash: await sha256(token), p_expires_at: expiresAt,
      });
      if (error) return json({ error: error.message }, 403);
      return json({ ok: true, session_token: token, expires_at: expiresAt });
    }

    const token = body.session_token;
    if (typeof token !== 'string' || !/^[a-f0-9]{64}$/.test(token)) return json({ error: 'Participant session required' }, 401);
    const tokenHash = await sha256(token);
    const { data: phone, error: sessionError } = await db.rpc('get_participant_access_phone', { p_token_hash: tokenHash });
    if (sessionError || !phone) return json({ error: 'Participant session expired. Verify your phone again.' }, 401);

    if (action === 'logout') {
      const { error } = await db.rpc('revoke_participant_access_session', { p_token_hash: tokenHash });
      if (error) throw error;
      return json({ ok: true });
    }

    const { data: profiles, error: profileError } = await db.from('participants')
      .select('id, organisation_id, user_id, full_name, calling_code, phone_local, phone_e164, phone_verified, phone_verified_at, email, country_id, region_name, county_name, constituency_name, ward_name, nearest_town, consent_accepted, consent_accepted_at, opt_in_sms, opt_in_whatsapp, opt_in_email, source, created_at')
      .eq('phone_e164', phone).eq('phone_verified', true).eq('consent_accepted', true);
    if (profileError) throw profileError;
    const participantIds = (profiles ?? []).map((p) => p.id);

    if (action === 'update-profile') {
      const profileId = typeof body.participant_id === 'string' ? body.participant_id : '';
      if (!profileId || !participantIds.includes(profileId)) return json({ error: 'Participant profile not found for this session' }, 404);
      const name = typeof body.full_name === 'string' ? body.full_name.trim() : '';
      const town = typeof body.nearest_town === 'string' ? body.nearest_town.trim() : '';
      if (name.length < 2 || town.length < 2) return json({ error: 'Enter a valid name and nearest town' }, 400);
      const updates = {
        full_name: name, email: typeof body.email === 'string' && body.email.trim() ? body.email.trim() : null,
        nearest_town: town, opt_in_sms: body.opt_in_sms === true,
        opt_in_whatsapp: body.opt_in_whatsapp === true, opt_in_email: body.opt_in_email === true,
        updated_at: new Date().toISOString(),
      };
      const { error } = await db.from('participants').update(updates).eq('id', profileId);
      if (error) throw error;
      return json({ ok: true });
    }

    if (action === 'cancel-registration') {
      if (typeof body.registration_id !== 'string') return json({ error: 'Registration ID is required' }, 400);
      const { data: reg, error } = await db.from('event_registrations')
        .select('id, participant_id, event_id, status, events!inner(allow_self_cancel)')
        .eq('id', body.registration_id).maybeSingle();
      if (error) throw error;
      if (!reg || !participantIds.includes(reg.participant_id)) return json({ error: 'Registration not found for this participant' }, 404);
      const event = Array.isArray(reg.events) ? reg.events[0] : reg.events;
      if (!event?.allow_self_cancel) return json({ error: 'Self-cancellation is not permitted for this event' }, 403);
      if (reg.status === 'cancelled') return json({ ok: true });
      const { error: updateError } = await db.from('event_registrations')
        .update({ status: 'cancelled', cancelled_at: new Date().toISOString(), cancellation_reason: 'Participant withdrew' })
        .eq('id', reg.id);
      if (updateError) throw updateError;
      return json({ ok: true });
    }

    if (action !== 'load') return json({ error: 'Unsupported participant portal action' }, 400);
    if (!participantIds.length) return json({ profiles: [], registrations: [], invitations: [], referrals: [], announcements: [] });
    const orgIds = [...new Set((profiles ?? []).map((p) => p.organisation_id))];

    const [regResult, invitationResult, referralResult] = await Promise.all([
      db.from('event_registrations').select('id, organisation_id, event_id, participant_id, registration_ref, status, payment_status, custom_responses, registered_at, cancelled_at, cancellation_reason').in('participant_id', participantIds).order('registered_at', { ascending: false }),
      db.from('participant_invitations').select('id, organisation_id, event_id, participant_id, phone_e164, full_name, channel, delivery_status, sent_at, responded_at, created_at').eq('phone_e164', phone),
      db.from('participant_referrals').select('id, organisation_id, inviter_participant_id, invitee_phone_e164, status, new_participant_id, expires_at, created_at, accepted_at').in('inviter_participant_id', participantIds).order('created_at', { ascending: false }),
    ]);
    if (regResult.error) throw regResult.error;
    if (invitationResult.error) throw invitationResult.error;
    if (referralResult.error) throw referralResult.error;

    const registrations = regResult.data ?? [];
    const eventIds = [...new Set(registrations.map((r) => r.event_id))];
    const [eventsResult, orgResult, attendanceResult, qrResult] = await Promise.all([
      eventIds.length ? db.from('events').select('id, organisation_id, slug, title, description, category, start_at, end_at, allow_self_cancel, currency, ticket_price_minor').in('id', eventIds) : Promise.resolve({ data: [], error: null }),
      db.from('organisations').select('id, name').in('id', orgIds),
      registrations.length ? db.from('attendance_records').select('id, registration_id, participant_id, checked_in_at, checked_out_at, check_in_method').in('registration_id', registrations.map((r) => r.id)) : Promise.resolve({ data: [], error: null }),
      registrations.length ? db.from('qr_codes').select('registration_id, qr_payload, is_active').in('registration_id', registrations.map((r) => r.id)) : Promise.resolve({ data: [], error: null }),
    ]);
    for (const result of [eventsResult, orgResult, attendanceResult, qrResult]) if (result.error) throw result.error;
    const locationResult = eventIds.length
      ? await db.from('event_locations').select('event_id, venue_name, address_line, nearest_town, is_primary').in('event_id', eventIds).order('is_primary', { ascending: false })
      : { data: [], error: null };
    if (locationResult.error) throw locationResult.error;

    const events = eventsResult.data ?? [];
    const organisations = orgResult.data ?? [];
    const attendance = attendanceResult.data ?? [];
    const qrCodes = qrResult.data ?? [];
    const locations = locationResult.data ?? [];
    const data = registrations.map((registration) => {
      const event = events.find((e) => e.id === registration.event_id);
      const qr = qrCodes.find((q) => q.registration_id === registration.id);
      return {
        registration: { ...registration, qr_payload: qr?.is_active ? qr.qr_payload : null },
        event: event ? { ...event, locations: locations.filter((l) => l.event_id === event.id) } : null,
        organisation_name: organisations.find((o) => o.id === registration.organisation_id)?.name ?? 'EventForce Organiser',
        attendance: attendance.find((a) => a.registration_id === registration.id) ?? null,
      };
    }).filter((item) => item.event);
    return json({ profiles, registrations: data, invitations: invitationResult.data ?? [], referrals: referralResult.data ?? [], announcements: [] });
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Participant portal request failed' }, 500);
  }
});
