create or replace function public.match_eventforce_pool_audience(
  p_event_id uuid,
  p_scope text,
  p_channel text
)
returns table (
  pool_profile_id uuid,
  full_name text,
  phone_e164 text
)
language sql
security invoker
set search_path = ''
as $$
  select *
  from private.match_eventforce_pool_audience(p_event_id, p_scope, p_channel);
$$;

revoke all on function public.match_eventforce_pool_audience(uuid, text, text) from public, anon, authenticated;
grant execute on function public.match_eventforce_pool_audience(uuid, text, text) to service_role;
comment on function public.match_eventforce_pool_audience(uuid, text, text) is
  'Service-role-only PostgREST entry point for the private geographic pool matcher.';
