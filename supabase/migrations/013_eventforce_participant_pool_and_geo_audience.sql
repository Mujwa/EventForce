-- EventForce-wide participant pool and secure geographic audience matching.
create table if not exists public.participant_pool_profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text not null check (length(trim(full_name)) between 2 and 160),
  phone_e164 text not null unique check (phone_e164 ~ '^\\+[1-9][0-9]{6,14}$'),
  phone_verified boolean not null default false,
  phone_verified_at timestamptz,
  email text,
  country_id uuid not null references public.countries(id),
  region_id uuid references public.administrative_regions(id),
  county_id uuid references public.counties(id),
  constituency_id uuid references public.constituencies(id),
  ward_id uuid references public.wards(id),
  nearest_town text not null,
  consent_accepted boolean not null default false,
  consent_version text,
  consent_accepted_at timestamptz,
  allow_event_invitations boolean not null default false,
  opt_in_whatsapp boolean not null default false,
  opt_in_sms boolean not null default false,
  opt_in_email boolean not null default false,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pool_verified_timestamp_check check (not phone_verified or phone_verified_at is not null),
  constraint pool_consent_timestamp_check check (not consent_accepted or consent_accepted_at is not null),
  constraint pool_channel_consent_check check (
    (opt_in_whatsapp or opt_in_sms or opt_in_email) is false or
    (consent_accepted and allow_event_invitations)
  )
);

alter table public.participants
  add column if not exists pool_profile_id uuid
  references public.participant_pool_profiles(id) on delete set null;

create index if not exists participant_pool_country_idx
  on public.participant_pool_profiles(country_id) where is_active and phone_verified and consent_accepted and allow_event_invitations;
create index if not exists participant_pool_county_idx
  on public.participant_pool_profiles(country_id, county_id) where is_active and phone_verified and consent_accepted and allow_event_invitations;
create index if not exists participant_pool_constituency_idx
  on public.participant_pool_profiles(country_id, constituency_id) where is_active and phone_verified and consent_accepted and allow_event_invitations;
create index if not exists participant_pool_ward_idx
  on public.participant_pool_profiles(country_id, ward_id) where is_active and phone_verified and consent_accepted and allow_event_invitations;
create index if not exists participant_pool_town_idx
  on public.participant_pool_profiles(country_id, lower(nearest_town)) where is_active and phone_verified and consent_accepted and allow_event_invitations;

alter table public.participant_pool_profiles enable row level security;
revoke all on table public.participant_pool_profiles from anon, authenticated;
grant all on table public.participant_pool_profiles to service_role;
revoke all on table public.participants from anon;
grant select, insert, update, delete on table public.participants to authenticated;

alter table public.notification_logs
  add column if not exists pool_profile_id uuid
  references public.participant_pool_profiles(id) on delete set null;
create index if not exists notification_logs_pool_profile_idx
  on public.notification_logs(pool_profile_id) where pool_profile_id is not null;

create or replace function private.match_eventforce_pool_audience(
  p_event_id uuid,
  p_scope text,
  p_channel text
)
returns table (
  pool_profile_id uuid,
  full_name text,
  phone_e164 text
)
language plpgsql
security definer
set search_path = ''
stable
as $$
declare
  v_location public.event_locations%rowtype;
begin
  if coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'This audience matcher is available only to trusted server functions'
      using errcode = '42501';
  end if;

  if p_scope not in ('ward', 'constituency', 'county', 'country', 'town') then
    raise exception 'Unsupported geographic scope' using errcode = '22023';
  end if;
  if p_channel not in ('whatsapp', 'sms', 'email') then
    raise exception 'Unsupported communication channel' using errcode = '22023';
  end if;

  select el.* into v_location
  from public.event_locations el
  join public.events e on e.id = el.event_id and e.organisation_id = el.organisation_id
  where el.event_id = p_event_id and el.is_primary = true
  limit 1;

  if not found then
    raise exception 'Event primary location not found' using errcode = 'P0002';
  end if;

  return query
  select p.id, p.full_name, p.phone_e164
  from public.participant_pool_profiles p
  where p.is_active
    and p.phone_verified
    and p.consent_accepted
    and p.allow_event_invitations
    and p.country_id = v_location.country_id
    and case p_channel
      when 'whatsapp' then p.opt_in_whatsapp
      when 'sms' then p.opt_in_sms
      when 'email' then p.opt_in_email
      else false
    end
    and case p_scope
      when 'ward' then v_location.ward_id is not null and p.ward_id = v_location.ward_id
      when 'constituency' then v_location.constituency_id is not null and p.constituency_id = v_location.constituency_id
      when 'county' then v_location.county_id is not null and p.county_id = v_location.county_id
      when 'country' then p.country_id = v_location.country_id
      when 'town' then v_location.nearest_town is not null and lower(trim(p.nearest_town)) = lower(trim(v_location.nearest_town))
      else false
    end
  order by p.created_at;
end;
$$;

revoke all on function private.match_eventforce_pool_audience(uuid, text, text) from public, anon, authenticated;
grant usage on schema private to service_role;
grant execute on function private.match_eventforce_pool_audience(uuid, text, text) to service_role;

comment on table public.participant_pool_profiles is
  'EventForce-wide participant pool. Participants control discovery and each messaging channel separately.';
comment on function private.match_eventforce_pool_audience(uuid, text, text) is
  'Server-only geographic audience matcher. Returns only verified, consented pool members opted into the requested channel.';
