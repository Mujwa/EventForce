-- EventForce: secure participant-to-participant referral lifecycle.
ALTER TABLE public.otp_verifications ADD COLUMN IF NOT EXISTS consumed_at TIMESTAMPTZ;

-- Apply after migrations 001-006. All referral writes are service-role-only RPCs.

ALTER TABLE public.otp_verifications
  ADD COLUMN IF NOT EXISTS consumed_at TIMESTAMPTZ;

ALTER TABLE public.participants
  ALTER COLUMN opt_in_sms SET DEFAULT FALSE,
  ALTER COLUMN opt_in_whatsapp SET DEFAULT FALSE,
  ALTER COLUMN opt_in_email SET DEFAULT FALSE;

-- A verified participant can mint a one-time referral link after verifying their own phone.
CREATE OR REPLACE FUNCTION public.create_participant_referral(
  p_inviter_phone_e164 TEXT,
  p_invite_token_hash TEXT,
  p_expires_at TIMESTAMPTZ
)
RETURNS TABLE(referral_id UUID, organisation_id UUID, inviter_participant_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_otp_id UUID;
  v_participant public.participants%ROWTYPE;
BEGIN
  IF p_invite_token_hash IS NULL OR length(p_invite_token_hash) <> 64
     OR p_expires_at <= NOW() OR p_expires_at > NOW() + INTERVAL '30 days' THEN
    RAISE EXCEPTION 'Invalid referral token or expiry';
  END IF;

  SELECT id INTO v_otp_id
  FROM public.otp_verifications
  WHERE phone_e164 = p_inviter_phone_e164
    AND verified_at IS NOT NULL
    AND consumed_at IS NULL
    AND expires_at > NOW()
  ORDER BY verified_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_otp_id IS NULL THEN
    RAISE EXCEPTION 'Verify your phone before creating a referral link';
  END IF;

  SELECT * INTO v_participant
  FROM public.participants
  WHERE phone_e164 = p_inviter_phone_e164
    AND phone_verified = TRUE
    AND consent_accepted = TRUE
  ORDER BY created_at ASC
  LIMIT 1;

  IF v_participant.id IS NULL THEN
    RAISE EXCEPTION 'Verified EventForce participant not found';
  END IF;

  UPDATE public.otp_verifications
  SET consumed_at = NOW()
  WHERE id = v_otp_id;

  INSERT INTO public.participant_referrals (
    organisation_id, inviter_participant_id, invite_token_hash, expires_at
  ) VALUES (
    v_participant.organisation_id, v_participant.id, p_invite_token_hash, p_expires_at
  )
  RETURNING id, participant_referrals.organisation_id, participant_referrals.inviter_participant_id
  INTO referral_id, organisation_id, inviter_participant_id;

  RETURN NEXT;
END;
$$;

-- An invitee must independently verify their own phone before the referral is accepted.
CREATE OR REPLACE FUNCTION public.accept_participant_referral(
  p_invite_token_hash TEXT,
  p_phone_e164 TEXT,
  p_full_name TEXT,
  p_calling_code TEXT,
  p_phone_local TEXT,
  p_email TEXT,
  p_country_id UUID,
  p_region_name TEXT,
  p_county_name TEXT,
  p_constituency_name TEXT,
  p_ward_name TEXT,
  p_nearest_town TEXT,
  p_consent_accepted BOOLEAN,
  p_opt_in_sms BOOLEAN DEFAULT FALSE,
  p_opt_in_whatsapp BOOLEAN DEFAULT FALSE,
  p_opt_in_email BOOLEAN DEFAULT FALSE
)
RETURNS TABLE(participant_id UUID, organisation_id UUID, referral_id UUID)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_referral public.participant_referrals%ROWTYPE;
  v_otp_id UUID;
  v_new_participant_id UUID;
BEGIN
  IF NOT p_consent_accepted THEN
    RAISE EXCEPTION 'Privacy acknowledgement is required';
  END IF;
  IF p_full_name IS NULL OR length(trim(p_full_name)) < 2
     OR p_phone_e164 IS NULL OR p_phone_e164 !~ '^\+[1-9][0-9]{6,14}$' THEN
    RAISE EXCEPTION 'Valid name and E.164 phone number are required';
  END IF;

  SELECT * INTO v_referral
  FROM public.participant_referrals
  WHERE invite_token_hash = p_invite_token_hash
    AND status = 'invited'
    AND expires_at > NOW()
  FOR UPDATE;

  IF v_referral.id IS NULL THEN
    RAISE EXCEPTION 'Referral link is invalid, expired, or already used';
  END IF;

  SELECT id INTO v_otp_id
  FROM public.otp_verifications
  WHERE phone_e164 = p_phone_e164
    AND verified_at IS NOT NULL
    AND consumed_at IS NULL
    AND expires_at > NOW()
  ORDER BY verified_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_otp_id IS NULL THEN
    RAISE EXCEPTION 'Verify your phone number before joining';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.participants
    WHERE organisation_id = v_referral.organisation_id
      AND phone_e164 = p_phone_e164
  ) THEN
    RAISE EXCEPTION 'This phone number is already in the participant network';
  END IF;

  UPDATE public.otp_verifications SET consumed_at = NOW() WHERE id = v_otp_id;

  INSERT INTO public.participants (
    organisation_id, full_name, calling_code, phone_local, phone_e164,
    phone_verified, phone_verified_at, email, country_id, region_name,
    county_name, constituency_name, ward_name, nearest_town,
    consent_accepted, consent_accepted_at, opt_in_sms, opt_in_whatsapp, opt_in_email,
    source, introduced_by_participant_id, referral_source
  ) VALUES (
    v_referral.organisation_id, trim(p_full_name), p_calling_code, p_phone_local, p_phone_e164,
    TRUE, NOW(), p_email, p_country_id, p_region_name,
    p_county_name, p_constituency_name, p_ward_name, p_nearest_town,
    TRUE, NOW(), COALESCE(p_opt_in_sms, FALSE), COALESCE(p_opt_in_whatsapp, FALSE),
    COALESCE(p_opt_in_email, FALSE), 'invitation',
    v_referral.inviter_participant_id, 'participant_referral'
  )
  RETURNING id INTO v_new_participant_id;

  UPDATE public.participant_referrals
  SET status = 'registered', new_participant_id = v_new_participant_id, accepted_at = NOW()
  WHERE id = v_referral.id;

  RETURN QUERY SELECT v_new_participant_id, v_referral.organisation_id, v_referral.id;
END;
$$;

REVOKE ALL ON FUNCTION public.create_participant_referral(TEXT, TEXT, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.accept_participant_referral(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_participant_referral(TEXT, TEXT, TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION public.accept_participant_referral(TEXT, TEXT, TEXT, TEXT, TEXT, TEXT, UUID, TEXT, TEXT, TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, BOOLEAN, BOOLEAN) TO service_role;
