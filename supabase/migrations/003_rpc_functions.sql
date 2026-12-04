-- =============================================================================
-- EventForce: 003_rpc_functions.sql
-- Atomic capacity allocation, registration, duplicate checks, and offline sync
-- =============================================================================

-- Automatically provision exactly 10 initial participant spaces for every new organisation
CREATE OR REPLACE FUNCTION provision_initial_org_capacity()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO participant_capacity (organisation_id, initial_allocation, allocated_capacity)
  VALUES (NEW.id, 10, 10)
  ON CONFLICT (organisation_id) DO NOTHING;

  INSERT INTO capacity_transactions (
    organisation_id, added_spaces, preset_type, previous_capacity, new_capacity, reason
  ) VALUES (
    NEW.id, 10, 'initial', 0, 10, 'Initial organiser 10-participant capacity allocation'
  );

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_provision_org_capacity ON organisations;
CREATE TRIGGER trg_provision_org_capacity
  AFTER INSERT ON organisations
  FOR EACH ROW
  EXECUTE FUNCTION provision_initial_org_capacity();

-- Expand participant capacity repeatedly (10, 25, 50, 100, or custom) without creating participant records
CREATE OR REPLACE FUNCTION expand_participant_capacity(
  p_org_id UUID,
  p_added_spaces INTEGER,
  p_preset_type TEXT DEFAULT 'custom',
  p_event_id UUID DEFAULT NULL,
  p_reason TEXT DEFAULT NULL
)
RETURNS TABLE (
  organisation_id UUID,
  previous_capacity INTEGER,
  new_capacity INTEGER,
  added_spaces INTEGER
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_prev INTEGER;
  v_new INTEGER;
BEGIN
  IF p_added_spaces IS NULL OR p_added_spaces <= 0 THEN
    RAISE EXCEPTION 'Capacity addition must be a positive integer';
  END IF;

  IF NOT has_org_permission(p_org_id, 'capacity.expand') THEN
    RAISE EXCEPTION 'Forbidden: missing capacity.expand permission';
  END IF;

  SELECT allocated_capacity INTO v_prev
  FROM participant_capacity
  WHERE participant_capacity.organisation_id = p_org_id
  FOR UPDATE;

  IF v_prev IS NULL THEN
    RAISE EXCEPTION 'Organisation capacity record not found';
  END IF;

  v_new := v_prev + p_added_spaces;

  UPDATE participant_capacity
  SET allocated_capacity = v_new, updated_at = NOW()
  WHERE participant_capacity.organisation_id = p_org_id;

  INSERT INTO capacity_transactions (
    organisation_id, event_id, added_spaces, preset_type, previous_capacity, new_capacity, reason, performed_by
  ) VALUES (
    p_org_id, p_event_id, p_added_spaces, p_preset_type, v_prev, v_new, p_reason, auth.uid()
  );

  INSERT INTO audit_logs (
    organisation_id, actor_user_id, actor_name, actor_role, action, entity_type, entity_id, metadata
  ) VALUES (
    p_org_id, auth.uid(), COALESCE((SELECT full_name FROM user_profiles WHERE id = auth.uid()), 'Organiser'),
    'organisation_admin', 'capacity.expanded', 'participant_capacity', p_org_id::TEXT,
    jsonb_build_object('added_spaces', p_added_spaces, 'previous_capacity', v_prev, 'new_capacity', v_new, 'preset_type', p_preset_type)
  );

  RETURN QUERY SELECT p_org_id, v_prev, v_new, p_added_spaces;
END;
$$;

-- Capacity metrics view/function distinguishing allocated, registered, confirmed, pending, cancelled, available
CREATE OR REPLACE FUNCTION get_capacity_summary(p_org_id UUID)
RETURNS TABLE (
  allocated_capacity INTEGER,
  actual_registered BIGINT,
  confirmed_count BIGINT,
  pending_count BIGINT,
  cancelled_count BIGINT,
  available_spaces BIGINT
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NOT has_org_permission(p_org_id, 'capacity.read') THEN
    RAISE EXCEPTION 'Forbidden: missing capacity.read permission';
  END IF;
  RETURN QUERY
  WITH cap AS (
    SELECT pc.allocated_capacity FROM public.participant_capacity pc WHERE pc.organisation_id = p_org_id
  ),
  regs AS (
    SELECT
      COUNT(*) FILTER (WHERE er.status IN ('confirmed', 'pending')) AS active_count,
      COUNT(*) FILTER (WHERE er.status = 'confirmed') AS confirmed_cnt,
      COUNT(*) FILTER (WHERE er.status = 'pending') AS pending_cnt,
      COUNT(*) FILTER (WHERE er.status = 'cancelled') AS cancelled_cnt
    FROM public.event_registrations er
    WHERE er.organisation_id = p_org_id
  )
  SELECT cap.allocated_capacity, regs.active_count, regs.confirmed_cnt, regs.pending_cnt,
         regs.cancelled_cnt, GREATEST(cap.allocated_capacity - regs.active_count, 0)
  FROM cap, regs;
END;
$$;

-- Atomic registration with capacity check and duplicate prevention
CREATE OR REPLACE FUNCTION register_participant_atomic(
  p_org_id UUID,
  p_event_id UUID,
  p_full_name TEXT,
  p_calling_code TEXT,
  p_phone_local TEXT,
  p_phone_e164 TEXT,
  p_phone_verified BOOLEAN,
  p_email TEXT,
  p_country_id UUID,
  p_region_name TEXT,
  p_county_name TEXT,
  p_constituency_name TEXT,
  p_ward_name TEXT,
  p_nearest_town TEXT,
  p_consent_accepted BOOLEAN,
  p_custom_responses JSONB DEFAULT '{}'::jsonb
)
RETURNS TABLE (
  registration_id UUID,
  registration_ref TEXT,
  participant_id UUID,
  qr_payload TEXT
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_allocated INTEGER;
  v_active BIGINT;
  v_participant_id UUID;
  v_reg_id UUID;
  v_reg_ref TEXT;
  v_qr_payload TEXT;
BEGIN
  IF NOT p_consent_accepted THEN
    RAISE EXCEPTION 'Consent and privacy acknowledgement is required';
  END IF;
  IF p_phone_verified IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'A verified phone number is required';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM events
    WHERE id = p_event_id AND organisation_id = p_org_id
      AND status = 'published'
      AND reg_opens_at <= NOW() AND reg_closes_at >= NOW()
  ) THEN
    RAISE EXCEPTION 'Event is unavailable for registration';
  END IF;

  -- Lock capacity row for concurrency safety
  SELECT allocated_capacity INTO v_allocated
  FROM participant_capacity
  WHERE organisation_id = p_org_id
  FOR UPDATE;

  SELECT COUNT(*) INTO v_active
  FROM event_registrations
  WHERE organisation_id = p_org_id AND status IN ('confirmed', 'pending');

  IF v_active >= v_allocated THEN
    RAISE EXCEPTION 'Organisation participant capacity (%) reached. Expand capacity to register more participants.', v_allocated;
  END IF;

  INSERT INTO participants (
    organisation_id, full_name, calling_code, phone_local, phone_e164,
    phone_verified, phone_verified_at, email, country_id,
    region_name, county_name, constituency_name, ward_name, nearest_town,
    consent_accepted, consent_accepted_at
  ) VALUES (
    p_org_id, p_full_name, p_calling_code, p_phone_local, p_phone_e164,
    p_phone_verified, CASE WHEN p_phone_verified THEN NOW() ELSE NULL END,
    p_email, p_country_id, p_region_name, p_county_name, p_constituency_name,
    p_ward_name, p_nearest_town, TRUE, NOW()
  )
  ON CONFLICT (organisation_id, phone_e164) DO UPDATE
  SET full_name = EXCLUDED.full_name,
      email = COALESCE(EXCLUDED.email, participants.email),
      county_name = EXCLUDED.county_name,
      constituency_name = EXCLUDED.constituency_name,
      ward_name = EXCLUDED.ward_name,
      nearest_town = EXCLUDED.nearest_town,
      updated_at = NOW()
  RETURNING id INTO v_participant_id;

  IF EXISTS (
    SELECT 1 FROM event_registrations
    WHERE event_id = p_event_id AND participant_id = v_participant_id AND status <> 'cancelled'
  ) THEN
    RAISE EXCEPTION 'Duplicate registration: this phone number is already registered for this event';
  END IF;

  v_reg_ref := 'EF-' || TO_CHAR(NOW(), 'YYYY') || '-' || UPPER(SUBSTRING(REPLACE(gen_random_uuid()::TEXT, '-', ''), 1, 6));
  v_qr_payload := 'EVENTFORCE:' || p_event_id::TEXT || ':' || v_reg_ref;

  INSERT INTO event_registrations (
    organisation_id, event_id, participant_id, registration_ref, status, custom_responses
  ) VALUES (
    p_org_id, p_event_id, v_participant_id, v_reg_ref, 'confirmed', p_custom_responses
  )
  RETURNING id INTO v_reg_id;

  INSERT INTO qr_codes (organisation_id, registration_id, event_id, qr_payload)
  VALUES (p_org_id, v_reg_id, p_event_id, v_qr_payload);

  RETURN QUERY SELECT v_reg_id, v_reg_ref, v_participant_id, v_qr_payload;
END;
$$;

-- Privileged RPCs: expose only the operations intended for signed-in organisers.
REVOKE ALL ON FUNCTION public.provision_initial_org_capacity() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.expand_participant_capacity(UUID, INTEGER, TEXT, UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.expand_participant_capacity(UUID, INTEGER, TEXT, UUID, TEXT) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.get_capacity_summary(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_capacity_summary(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.register_participant_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, JSONB) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_participant_atomic(UUID, UUID, TEXT, TEXT, TEXT, TEXT, BOOLEAN, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, JSONB) TO service_role;
