-- =============================================================================
-- EventForce: 002_rls_and_security.sql
-- Organisation-level isolation, RBAC enforcement, and PII protection
-- =============================================================================

-- Enable RLS across all organisation-owned and sensitive tables
ALTER TABLE organisations ENABLE ROW LEVEL SECURITY;
ALTER TABLE organisation_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_locations ENABLE ROW LEVEL SECURITY;
ALTER TABLE participant_capacity ENABLE ROW LEVEL SECURITY;
ALTER TABLE capacity_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE participant_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE mobilisation_teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE coordinators ENABLE ROW LEVEL SECURITY;
ALTER TABLE volunteers ENABLE ROW LEVEL SECURITY;
ALTER TABLE qr_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE attendance_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE message_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE payment_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_budgets ENABLE ROW LEVEL SECURITY;
ALTER TABLE sponsors ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE otp_verifications ENABLE ROW LEVEL SECURITY;

-- Public read access for geographic reference tables
ALTER TABLE countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE administrative_regions ENABLE ROW LEVEL SECURITY;
ALTER TABLE counties ENABLE ROW LEVEL SECURITY;
ALTER TABLE constituencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE wards ENABLE ROW LEVEL SECURITY;
ALTER TABLE towns ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Public read countries" ON countries FOR SELECT USING (TRUE);
CREATE POLICY "Public read regions" ON administrative_regions FOR SELECT USING (TRUE);
CREATE POLICY "Public read counties" ON counties FOR SELECT USING (TRUE);
CREATE POLICY "Public read constituencies" ON constituencies FOR SELECT USING (TRUE);
CREATE POLICY "Public read wards" ON wards FOR SELECT USING (TRUE);
CREATE POLICY "Public read towns" ON towns FOR SELECT USING (TRUE);

-- Security helper functions
CREATE OR REPLACE FUNCTION is_platform_super_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT is_platform_super_admin FROM user_profiles WHERE id = auth.uid()),
    FALSE
  );
$$;

CREATE OR REPLACE FUNCTION is_org_member(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT is_platform_super_admin() OR EXISTS (
    SELECT 1 FROM organisation_members
    WHERE organisation_id = p_org_id
      AND user_id = auth.uid()
      AND status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION has_org_permission(p_org_id UUID, p_permission_code TEXT)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT is_platform_super_admin() OR EXISTS (
    SELECT 1
    FROM organisation_members om
    JOIN role_permissions rp ON rp.role_id = om.role_id
    JOIN permissions p ON p.id = rp.permission_id
    WHERE om.organisation_id = p_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND p.code = p_permission_code
  );
$$;

-- Organisations: members view own org; public can see active org names for public events
CREATE POLICY "Org members select own organisation" ON organisations
  FOR SELECT USING (is_org_member(id) OR status = 'active');

CREATE POLICY "Org admin updates own organisation" ON organisations
  FOR UPDATE USING (has_org_permission(id, 'organisation.manage'));

-- User profiles: self-read/update or org admins reading staff
CREATE POLICY "Users manage own profile" ON user_profiles
  FOR ALL USING (id = auth.uid() OR is_platform_super_admin());

-- Organisation Members: strict org isolation
CREATE POLICY "Members select own org members" ON organisation_members
  FOR SELECT USING (is_org_member(organisation_id));

CREATE POLICY "Org admins manage members" ON organisation_members
  FOR ALL USING (has_org_permission(organisation_id, 'staff.manage'));

-- Events: public published events readable; all org events readable/writable by org members with permissions
CREATE POLICY "Public read published events" ON events
  FOR SELECT USING ((is_public = TRUE AND status IN ('published', 'ongoing', 'completed')) OR is_org_member(organisation_id));

CREATE POLICY "Org staff write events" ON events
  FOR INSERT WITH CHECK (has_org_permission(organisation_id, 'events.write'));

CREATE POLICY "Org staff update events" ON events
  FOR UPDATE USING (has_org_permission(organisation_id, 'events.write'));

CREATE POLICY "Public read event locations" ON event_locations
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM events e WHERE e.id = event_id AND ((e.is_public = TRUE AND e.status IN ('published', 'ongoing', 'completed')) OR is_org_member(e.organisation_id)))
  );

CREATE POLICY "Org staff manage event locations" ON event_locations
  FOR ALL USING (has_org_permission(organisation_id, 'events.write'));

-- Participant Capacity & Transactions: strict org isolation
CREATE POLICY "Org members read capacity" ON participant_capacity
  FOR SELECT USING (is_org_member(organisation_id));

CREATE POLICY "Permissioned staff expand capacity" ON participant_capacity
  FOR UPDATE USING (has_org_permission(organisation_id, 'capacity.expand'));

CREATE POLICY "Org members read capacity transactions" ON capacity_transactions
  FOR SELECT USING (is_org_member(organisation_id));

-- Participants: NEVER exposed publicly or across organisations!
CREATE POLICY "Permissioned org staff read participants" ON participants
  FOR SELECT USING (
    has_org_permission(organisation_id, 'participants.read')
    OR user_id = auth.uid()
  );

CREATE POLICY "Permissioned org staff write participants" ON participants
  FOR INSERT WITH CHECK (has_org_permission(organisation_id, 'participants.write'));

CREATE POLICY "Permissioned org staff update participants" ON participants
  FOR UPDATE USING (
    has_org_permission(organisation_id, 'participants.write')
    OR user_id = auth.uid()
  );

-- Registrations: strict org isolation + participant self-access
CREATE POLICY "Org staff or owner reads registrations" ON event_registrations
  FOR SELECT USING (
    has_org_permission(organisation_id, 'participants.read')
    OR EXISTS (SELECT 1 FROM participants p WHERE p.id = participant_id AND p.user_id = auth.uid())
  );

CREATE POLICY "Org staff manages registrations" ON event_registrations
  FOR ALL USING (has_org_permission(organisation_id, 'participants.write'));

-- Invitations, Teams, Coordinators, Volunteers, Attendance, QR, Comms, Finance, Audit: strict org isolation
CREATE POLICY "Org isolation invitations" ON participant_invitations
  FOR ALL USING (is_org_member(organisation_id));

CREATE POLICY "Org isolation teams" ON mobilisation_teams
  FOR ALL USING (is_org_member(organisation_id));

CREATE POLICY "Org isolation coordinators" ON coordinators
  FOR ALL USING (is_org_member(organisation_id));

CREATE POLICY "Org isolation volunteers" ON volunteers
  FOR ALL USING (is_org_member(organisation_id));

CREATE POLICY "Org isolation qr_codes" ON qr_codes
  FOR SELECT USING (
    is_org_member(organisation_id)
    OR EXISTS (
      SELECT 1 FROM event_registrations er
      JOIN participants p ON p.id = er.participant_id
      WHERE er.id = registration_id AND p.user_id = auth.uid()
    )
  );

CREATE POLICY "Org isolation attendance" ON attendance_records
  FOR ALL USING (is_org_member(organisation_id));

CREATE POLICY "Org isolation message templates" ON message_templates
  FOR ALL USING (is_org_member(organisation_id));

CREATE POLICY "Org isolation messages" ON messages
  FOR ALL USING (is_org_member(organisation_id));

CREATE POLICY "Org isolation notification logs" ON notification_logs
  FOR ALL USING (is_org_member(organisation_id));

CREATE POLICY "Org isolation payment records" ON payment_records
  FOR ALL USING (has_org_permission(organisation_id, 'finance.read'));

CREATE POLICY "Org isolation event budgets" ON event_budgets
  FOR ALL USING (has_org_permission(organisation_id, 'finance.read'));

CREATE POLICY "Org isolation sponsors" ON sponsors
  FOR ALL USING (has_org_permission(organisation_id, 'finance.read'));

CREATE POLICY "Org isolation audit logs" ON audit_logs
  FOR SELECT USING (has_org_permission(organisation_id, 'audit.read') OR is_platform_super_admin());

-- OTP table only accessible via Edge Functions (service role)
CREATE POLICY "Deny direct otp access" ON otp_verifications
  FOR ALL USING (FALSE);

-- Security-definer helpers are callable by signed-in clients only because RLS
-- policies use them; anonymous callers must not probe organisation membership.
REVOKE ALL ON FUNCTION public.is_platform_super_admin() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_org_member(UUID) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_org_permission(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_super_admin() TO authenticated, service_role;
-- Safe for anon: auth.uid() is NULL, so this helper can only return FALSE.
GRANT EXECUTE ON FUNCTION public.is_org_member(UUID) TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.has_org_permission(UUID, TEXT) TO authenticated, service_role;


-- Explicit Data API privileges. Row access remains governed by the RLS policies
-- above; sensitive OTP, referral-token, webhook and participant-session tables
-- are intentionally not granted to browser roles.
GRANT SELECT ON TABLE countries, administrative_regions, counties, constituencies, wards, towns,
  organisations, events, event_locations
  TO anon, authenticated;
GRANT SELECT ON TABLE roles, permissions, role_permissions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  organisations, organisation_members, user_profiles, events, event_locations,
  participant_capacity, capacity_transactions, participants, event_registrations,
  participant_invitations, mobilisation_teams, coordinators, volunteers, qr_codes,
  attendance_records, message_templates, messages, notification_logs,
  payment_records, event_budgets, sponsors, audit_logs
  TO authenticated;
GRANT ALL ON TABLE
  countries, administrative_regions, counties, constituencies, wards, towns,
  organisations, organisation_members, user_profiles, roles, permissions, role_permissions,
  events, event_locations, participant_capacity, capacity_transactions, participants,
  event_registrations, participant_invitations, mobilisation_teams, coordinators,
  volunteers, qr_codes, attendance_records, message_templates, messages, notification_logs,
  payment_records, event_budgets, sponsors, audit_logs, otp_verifications
  TO service_role;
