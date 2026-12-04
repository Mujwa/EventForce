-- EventForce platform Super Admin control centre.
-- All cross-organisation reads and mutations are guarded by the trusted
-- user_profiles.is_platform_super_admin flag; no client-supplied role claims.

create or replace function private.super_admin_control_data()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_result jsonb;
begin
  if auth.uid() is null or not private.is_platform_super_admin() then
    raise exception 'Platform Super Admin access required' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'metrics', jsonb_build_object(
      'organisations_total', (select count(*) from public.organisations),
      'organisations_active', (select count(*) from public.organisations where status = 'active'),
      'organisations_suspended', (select count(*) from public.organisations where status = 'suspended'),
      'events_total', (select count(*) from public.events),
      'events_published', (select count(*) from public.events where status in ('published','ongoing')),
      'events_suspended', (select count(*) from public.events where status = 'suspended'),
      'pool_verified', (select count(*) from public.participant_pool_profiles where is_active and phone_verified and consent_accepted and allow_event_invitations),
      'campaigns_total', (select count(*) from public.messages),
      'notifications_delivered', (select count(*) from public.notification_logs where delivery_status = 'delivered'),
      'notifications_failed', (select count(*) from public.notification_logs where delivery_status = 'failed')
    ),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', e.id, 'title', e.title, 'slug', e.slug, 'status', e.status,
        'category', e.category, 'start_at', e.start_at, 'created_at', e.created_at,
        'target_participants', e.target_participants, 'organisation_id', e.organisation_id,
        'organisation_name', o.name, 'is_public', e.is_public,
        'venue', loc.venue_name, 'town', loc.nearest_town, 'county_id', loc.county_id
      ) order by e.created_at desc)
      from public.events e
      join public.organisations o on o.id = e.organisation_id
      left join lateral (
        select venue_name, nearest_town, county_id
        from public.event_locations el
        where el.event_id = e.id and el.organisation_id = e.organisation_id and el.is_primary
        limit 1
      ) loc on true
    ), '[]'::jsonb),
    'organisations', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', o.id, 'name', o.name, 'slug', o.slug, 'type', o.type,
        'status', o.status, 'fair_use_tier', o.fair_use_tier,
        'created_at', o.created_at,
        'members_count', (select count(*) from public.organisation_members om where om.organisation_id=o.id and om.status='active'),
        'events_count', (select count(*) from public.events e where e.organisation_id=o.id)
      ) order by o.created_at desc)
      from public.organisations o
    ), '[]'::jsonb),
    'campaigns', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.id, 'organisation_name', o.name, 'event_title', e.title,
        'channel', m.channel, 'campaign_name', m.campaign_name,
        'recipient_count', m.recipient_count, 'status', m.status, 'created_at', m.created_at,
        'delivered_count', (select count(*) from public.notification_logs nl where nl.message_id=m.id and nl.delivery_status='delivered'),
        'failed_count', (select count(*) from public.notification_logs nl where nl.message_id=m.id and nl.delivery_status='failed')
      ) order by m.created_at desc)
      from (select * from public.messages order by created_at desc limit 50) m
      join public.organisations o on o.id=m.organisation_id
      left join public.events e on e.id=m.event_id
    ), '[]'::jsonb),
    'audit', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', a.id, 'actor_name', a.actor_name, 'actor_role', a.actor_role,
        'action', a.action, 'entity_type', a.entity_type, 'entity_id', a.entity_id,
        'metadata', a.metadata, 'created_at', a.created_at,
        'organisation_name', o.name
      ) order by a.created_at desc)
      from (select * from public.audit_logs order by created_at desc limit 50) a
      left join public.organisations o on o.id=a.organisation_id
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

create or replace function public.super_admin_control_data()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$ select private.super_admin_control_data(); $$;

create or replace function private.super_admin_update_event_status(
  p_event_id uuid, p_status text, p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
begin
  if auth.uid() is null or not private.is_platform_super_admin() then
    raise exception 'Platform Super Admin access required' using errcode = '42501';
  end if;
  if p_status not in ('published','suspended','rejected') then
    raise exception 'Unsupported event status' using errcode = '22023';
  end if;
  update public.events
  set status=p_status, updated_at=now()
  where id=p_event_id
  returning title into v_title;
  if not found then raise exception 'Event not found' using errcode = 'P0002'; end if;
  insert into public.audit_logs(organisation_id,actor_user_id,actor_name,actor_role,action,entity_type,entity_id,metadata)
  select e.organisation_id,auth.uid(),coalesce(auth.jwt()->>'email','Platform Super Admin'),
    'platform_super_admin','event.status_changed','event',p_event_id::text,
    jsonb_build_object('event_title',v_title,'new_status',p_status,'note',nullif(trim(coalesce(p_note,'')),''),'changed_at',now())
  from public.events e where e.id=p_event_id;
end;
$$;

create or replace function private.super_admin_update_organisation_status(
  p_organisation_id uuid, p_status text, p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
begin
  if auth.uid() is null or not private.is_platform_super_admin() then
    raise exception 'Platform Super Admin access required' using errcode = '42501';
  end if;
  if p_status not in ('active','suspended') then
    raise exception 'Unsupported organisation status' using errcode = '22023';
  end if;
  update public.organisations
  set status=p_status, updated_at=now()
  where id=p_organisation_id
  returning name into v_name;
  if not found then raise exception 'Organisation not found' using errcode = 'P0002'; end if;
  insert into public.audit_logs(organisation_id,actor_user_id,actor_name,actor_role,action,entity_type,entity_id,metadata)
  values(p_organisation_id,auth.uid(),coalesce(auth.jwt()->>'email','Platform Super Admin'),
    'platform_super_admin','organisation.status_changed','organisation',p_organisation_id::text,
    jsonb_build_object('organisation_name',v_name,'new_status',p_status,'note',nullif(trim(coalesce(p_note,'')),''),'changed_at',now()));
end;
$$;

create or replace function public.super_admin_update_event_status(p_event_id uuid,p_status text,p_note text default null)
returns void language sql security invoker set search_path = ''
as $$ select private.super_admin_update_event_status(p_event_id,p_status,p_note); $$;

create or replace function public.super_admin_update_organisation_status(p_organisation_id uuid,p_status text,p_note text default null)
returns void language sql security invoker set search_path = ''
as $$ select private.super_admin_update_organisation_status(p_organisation_id,p_status,p_note); $$;

revoke all on function private.super_admin_control_data() from public, anon;
revoke all on function private.super_admin_update_event_status(uuid,text,text) from public, anon;
revoke all on function private.super_admin_update_organisation_status(uuid,text,text) from public, anon;
grant execute on function private.super_admin_control_data() to authenticated;
grant execute on function private.super_admin_update_event_status(uuid,text,text) to authenticated;
grant execute on function private.super_admin_update_organisation_status(uuid,text,text) to authenticated;

revoke all on function public.super_admin_control_data() from public, anon;
revoke all on function public.super_admin_update_event_status(uuid,text,text) from public, anon;
revoke all on function public.super_admin_update_organisation_status(uuid,text,text) from public, anon;
grant execute on function public.super_admin_control_data() to authenticated;
grant execute on function public.super_admin_update_event_status(uuid,text,text) to authenticated;
grant execute on function public.super_admin_update_organisation_status(uuid,text,text) to authenticated;

-- A suspended organisation keeps read-only access to its own records, but its
-- members lose organisation-level write/send permissions until reactivated.
create or replace function private.has_org_permission(p_org_id uuid,p_permission_code text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select private.is_platform_super_admin() or exists (
    select 1
    from public.organisation_members om
    join public.role_permissions rp on rp.role_id=om.role_id
    join public.permissions p on p.id=rp.permission_id
    join public.organisations o on o.id=om.organisation_id
    where om.organisation_id=p_org_id
      and om.user_id=auth.uid()
      and om.status='active'
      and o.status='active'
      and p.code=p_permission_code
  );
$$;
