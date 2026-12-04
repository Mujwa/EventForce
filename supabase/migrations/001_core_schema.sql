-- =============================================================================
-- EventForce: 001_core_schema.sql
-- Multi-organisation relational schema with strict isolation & capacity control
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Geography Hierarchy (Global + 47 Kenyan Counties + adaptive labels)
CREATE TABLE IF NOT EXISTS countries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  iso_code CHAR(2) NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  calling_code TEXT NOT NULL, -- e.g. '+254'
  region_label TEXT NOT NULL DEFAULT 'Region',
  county_label TEXT NOT NULL DEFAULT 'County / State',
  constituency_label TEXT NOT NULL DEFAULT 'Constituency / District',
  ward_label TEXT NOT NULL DEFAULT 'Ward / Locality',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS administrative_regions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id UUID NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  UNIQUE (country_id, code)
);

CREATE TABLE IF NOT EXISTS counties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id UUID NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
  region_id UUID REFERENCES administrative_regions(id) ON DELETE SET NULL,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  target_participants INTEGER NOT NULL DEFAULT 0,
  UNIQUE (country_id, code)
);

CREATE TABLE IF NOT EXISTS constituencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  county_id UUID NOT NULL REFERENCES counties(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  target_participants INTEGER NOT NULL DEFAULT 0,
  UNIQUE (county_id, code)
);

CREATE TABLE IF NOT EXISTS wards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  constituency_id UUID NOT NULL REFERENCES constituencies(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  target_participants INTEGER NOT NULL DEFAULT 0,
  UNIQUE (constituency_id, code)
);

CREATE TABLE IF NOT EXISTS towns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id UUID NOT NULL REFERENCES countries(id) ON DELETE CASCADE,
  county_id UUID REFERENCES counties(id) ON DELETE SET NULL,
  constituency_id UUID REFERENCES constituencies(id) ON DELETE SET NULL,
  ward_id UUID REFERENCES wards(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  latitude NUMERIC(9, 6),
  longitude NUMERIC(9, 6),
  is_manual BOOLEAN NOT NULL DEFAULT FALSE
);

-- 2. Organisations, Users, Roles & Permissions
CREATE TABLE IF NOT EXISTS organisations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL DEFAULT 'civic', -- civic, corporate, ngo, faith, education, sports
  country_id UUID REFERENCES countries(id),
  contact_email TEXT,
  contact_phone TEXT,
  logo_url TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'pending')),
  fair_use_tier TEXT NOT NULL DEFAULT 'commercial_standard',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_profiles (
  id UUID PRIMARY KEY, -- matches auth.users(id) when authenticated
  full_name TEXT NOT NULL,
  phone_e164 TEXT UNIQUE,
  email TEXT,
  avatar_url TEXT,
  is_platform_super_admin BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE CHECK (slug IN (
    'platform_super_admin',
    'organisation_admin',
    'national_coordinator',
    'regional_coordinator',
    'county_coordinator',
    'constituency_coordinator',
    'ward_coordinator',
    'team_leader',
    'volunteer',
    'participant'
  )),
  name TEXT NOT NULL,
  hierarchy_level INTEGER NOT NULL,
  description TEXT
);

CREATE TABLE IF NOT EXISTS permissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE, -- e.g. 'capacity.expand', 'events.write', 'participants.export'
  module TEXT NOT NULL,
  description TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id UUID NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS organisation_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES user_profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES roles(id),
  department TEXT,
  employee_code TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'invited', 'suspended')),
  assigned_country_id UUID REFERENCES countries(id),
  assigned_region_id UUID REFERENCES administrative_regions(id),
  assigned_county_id UUID REFERENCES counties(id),
  assigned_constituency_id UUID REFERENCES constituencies(id),
  assigned_ward_id UUID REFERENCES wards(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organisation_id, user_id)
);

-- 3. Events & Multi-Locations
CREATE TABLE IF NOT EXISTS events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  banner_url TEXT,
  gallery_urls JSONB NOT NULL DEFAULT '[]'::jsonb,
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  reg_opens_at TIMESTAMPTZ NOT NULL,
  reg_closes_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'ongoing', 'completed', 'cancelled')),
  is_public BOOLEAN NOT NULL DEFAULT TRUE,
  require_email BOOLEAN NOT NULL DEFAULT FALSE,
  allow_self_cancel BOOLEAN NOT NULL DEFAULT TRUE,
  payment_required BOOLEAN NOT NULL DEFAULT FALSE,
  ticket_price_minor INTEGER NOT NULL DEFAULT 0,
  currency CHAR(3) NOT NULL DEFAULT 'KES',
  programme JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_fields JSONB NOT NULL DEFAULT '[]'::jsonb,
  target_participants INTEGER NOT NULL DEFAULT 100,
  created_by UUID REFERENCES user_profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organisation_id, slug),
  CHECK (end_at >= start_at),
  CHECK (reg_closes_at >= reg_opens_at)
);

CREATE TABLE IF NOT EXISTS event_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  venue_name TEXT NOT NULL,
  address_line TEXT,
  country_id UUID NOT NULL REFERENCES countries(id),
  region_id UUID REFERENCES administrative_regions(id),
  county_id UUID REFERENCES counties(id),
  constituency_id UUID REFERENCES constituencies(id),
  ward_id UUID REFERENCES wards(id),
  nearest_town TEXT,
  latitude NUMERIC(9, 6),
  longitude NUMERIC(9, 6),
  is_primary BOOLEAN NOT NULL DEFAULT TRUE
);

-- 4. Unlimited Repeatable Participant Capacity (Initial 10, no arbitrary lifetime ceiling)
CREATE TABLE IF NOT EXISTS participant_capacity (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE UNIQUE,
  initial_allocation INTEGER NOT NULL DEFAULT 10 CHECK (initial_allocation = 10),
  allocated_capacity INTEGER NOT NULL DEFAULT 10 CHECK (allocated_capacity >= 10),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS capacity_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  added_spaces INTEGER NOT NULL CHECK (added_spaces > 0),
  preset_type TEXT NOT NULL CHECK (preset_type IN ('initial', 'pack_10', 'pack_25', 'pack_50', 'pack_100', 'custom')),
  previous_capacity INTEGER NOT NULL,
  new_capacity INTEGER NOT NULL,
  reason TEXT,
  performed_by UUID REFERENCES user_profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Phone-First Participants, OTPs, Registrations & Invitations
CREATE TABLE IF NOT EXISTS otp_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_e164 TEXT NOT NULL,
  channel TEXT NOT NULL DEFAULT 'sms' CHECK (channel IN ('sms', 'whatsapp')),
  code_hash TEXT NOT NULL,
  domain_bound TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  verified_at TIMESTAMPTZ,
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS participants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL, -- optional permanent account
  full_name TEXT NOT NULL,
  calling_code TEXT NOT NULL,
  phone_local TEXT NOT NULL,
  phone_e164 TEXT NOT NULL,
  phone_verified BOOLEAN NOT NULL DEFAULT FALSE,
  phone_verified_at TIMESTAMPTZ,
  email TEXT,
  country_id UUID NOT NULL REFERENCES countries(id),
  region_id UUID REFERENCES administrative_regions(id),
  region_name TEXT,
  county_id UUID REFERENCES counties(id),
  county_name TEXT NOT NULL,
  constituency_id UUID REFERENCES constituencies(id),
  constituency_name TEXT NOT NULL,
  ward_id UUID REFERENCES wards(id),
  ward_name TEXT NOT NULL,
  nearest_town TEXT NOT NULL,
  consent_accepted BOOLEAN NOT NULL DEFAULT FALSE,
  consent_accepted_at TIMESTAMPTZ,
  opt_in_sms BOOLEAN NOT NULL DEFAULT FALSE,
  opt_in_whatsapp BOOLEAN NOT NULL DEFAULT FALSE,
  opt_in_email BOOLEAN NOT NULL DEFAULT FALSE,
  source TEXT NOT NULL DEFAULT 'public_web' CHECK (source IN ('public_web', 'bulk_import', 'organiser_manual', 'invitation')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (organisation_id, phone_e164)
);

CREATE TABLE IF NOT EXISTS event_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  registration_ref TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status IN ('confirmed', 'pending', 'cancelled')),
  payment_status TEXT NOT NULL DEFAULT 'not_required' CHECK (payment_status IN ('not_required', 'pending', 'paid', 'refunded', 'failed')),
  custom_responses JSONB NOT NULL DEFAULT '{}'::jsonb,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  cancelled_at TIMESTAMPTZ,
  cancellation_reason TEXT,
  UNIQUE (event_id, participant_id)
);

CREATE TABLE IF NOT EXISTS participant_invitations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  participant_id UUID REFERENCES participants(id) ON DELETE CASCADE,
  phone_e164 TEXT NOT NULL,
  full_name TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('sms', 'whatsapp', 'email', 'link')),
  invite_token TEXT NOT NULL UNIQUE,
  delivery_status TEXT NOT NULL DEFAULT 'queued' CHECK (delivery_status IN ('queued', 'sent', 'delivered', 'failed', 'accepted', 'declined')),
  sent_at TIMESTAMPTZ,
  responded_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Mobilisation Teams, Coordinators & Volunteers
CREATE TABLE IF NOT EXISTS mobilisation_teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  leader_member_id UUID REFERENCES organisation_members(id) ON DELETE SET NULL,
  country_id UUID REFERENCES countries(id),
  county_id UUID REFERENCES counties(id),
  constituency_id UUID REFERENCES constituencies(id),
  ward_id UUID REFERENCES wards(id),
  target_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS coordinators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES organisation_members(id) ON DELETE CASCADE,
  scope_level TEXT NOT NULL CHECK (scope_level IN ('national', 'regional', 'county', 'constituency', 'ward')),
  country_id UUID REFERENCES countries(id),
  region_id UUID REFERENCES administrative_regions(id),
  county_id UUID REFERENCES counties(id),
  constituency_id UUID REFERENCES constituencies(id),
  ward_id UUID REFERENCES wards(id),
  mobilisation_target INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS volunteers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  team_id UUID REFERENCES mobilisation_teams(id) ON DELETE SET NULL,
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  phone_e164 TEXT NOT NULL,
  role_assignment TEXT NOT NULL, -- e.g. 'Check-in Marshall', 'Ward Mobiliser'
  county_name TEXT,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'standby', 'completed')),
  hours_logged NUMERIC(6, 2) NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. QR Codes & Offline-Capable Attendance
CREATE TABLE IF NOT EXISTS qr_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  registration_id UUID NOT NULL REFERENCES event_registrations(id) ON DELETE CASCADE UNIQUE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  qr_payload TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS attendance_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  registration_id UUID NOT NULL REFERENCES event_registrations(id) ON DELETE CASCADE,
  participant_id UUID NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  checked_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  checked_out_at TIMESTAMPTZ,
  check_in_method TEXT NOT NULL DEFAULT 'qr_scan' CHECK (check_in_method IN ('qr_scan', 'manual_ref', 'offline_sync')),
  scanned_by UUID REFERENCES user_profiles(id),
  client_sync_id TEXT UNIQUE, -- idempotency key for offline check-in sync
  synced_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (event_id, registration_id) -- duplicate check-in prevention
);

-- 8. Communications Centre
CREATE TABLE IF NOT EXISTS message_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'email')),
  category TEXT NOT NULL CHECK (category IN ('confirmation', 'invitation', 'reminder', 'announcement', 'team', 'followup')),
  subject TEXT,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'email')),
  campaign_name TEXT NOT NULL,
  body TEXT NOT NULL,
  audience_filter JSONB NOT NULL DEFAULT '{}'::jsonb,
  recipient_count INTEGER NOT NULL DEFAULT 0,
  sent_by UUID REFERENCES user_profiles(id),
  status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('draft', 'queued', 'sent', 'partial_failure')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  message_id UUID REFERENCES messages(id) ON DELETE CASCADE,
  participant_id UUID REFERENCES participants(id) ON DELETE SET NULL,
  channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'email')),
  recipient_address TEXT NOT NULL,
  delivery_status TEXT NOT NULL DEFAULT 'delivered' CHECK (delivery_status IN ('queued', 'sent', 'delivered', 'read', 'failed', 'opted_out')),
  provider_message_id TEXT,
  error_detail TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Finance, Ticketing & Sponsorship
CREATE TABLE IF NOT EXISTS payment_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  registration_id UUID REFERENCES event_registrations(id) ON DELETE SET NULL,
  payer_name TEXT NOT NULL,
  payer_phone TEXT,
  gateway TEXT NOT NULL CHECK (gateway IN ('mpesa', 'card', 'bank_transfer', 'cash')),
  amount_minor INTEGER NOT NULL CHECK (amount_minor >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'KES',
  provider_reference TEXT NOT NULL,
  receipt_number TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'completed' CHECK (status IN ('pending', 'completed', 'failed', 'refunded')),
  paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS event_budgets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  category TEXT NOT NULL,
  description TEXT NOT NULL,
  planned_amount_minor INTEGER NOT NULL CHECK (planned_amount_minor >= 0),
  actual_amount_minor INTEGER NOT NULL DEFAULT 0 CHECK (actual_amount_minor >= 0),
  currency CHAR(3) NOT NULL DEFAULT 'KES',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sponsors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES organisations(id) ON DELETE CASCADE,
  event_id UUID REFERENCES events(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'gold' CHECK (tier IN ('platinum', 'gold', 'silver', 'community')),
  committed_amount_minor INTEGER NOT NULL DEFAULT 0,
  received_amount_minor INTEGER NOT NULL DEFAULT 0,
  currency CHAR(3) NOT NULL DEFAULT 'KES',
  contact_name TEXT,
  contact_email TEXT,
  status TEXT NOT NULL DEFAULT 'committed' CHECK (status IN ('pledged', 'committed', 'paid')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Security & Immutable Audit Logs
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID REFERENCES organisations(id) ON DELETE SET NULL,
  actor_user_id UUID REFERENCES user_profiles(id) ON DELETE SET NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Performance & Scalability Indexes
CREATE INDEX IF NOT EXISTS idx_org_members_org_user ON organisation_members(organisation_id, user_id);
CREATE INDEX IF NOT EXISTS idx_events_org_status ON events(organisation_id, status, start_at);
CREATE INDEX IF NOT EXISTS idx_participants_org_phone ON participants(organisation_id, phone_e164);
CREATE INDEX IF NOT EXISTS idx_participants_geo ON participants(organisation_id, country_id, county_id, constituency_id, ward_id);
CREATE INDEX IF NOT EXISTS idx_registrations_org_event_status ON event_registrations(organisation_id, event_id, status);
CREATE INDEX IF NOT EXISTS idx_attendance_event ON attendance_records(organisation_id, event_id);
CREATE INDEX IF NOT EXISTS idx_audit_org_created ON audit_logs(organisation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notification_logs_org ON notification_logs(organisation_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payments_org_event ON payment_records(organisation_id, event_id, status);
