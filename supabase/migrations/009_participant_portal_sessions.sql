-- EventForce: short-lived, server-validated participant portal sessions.
-- Apply after migrations 001-008.
CREATE TABLE IF NOT EXISTS public.participant_access_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  phone_e164 TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS participant_access_sessions_phone_idx
  ON public.participant_access_sessions (phone_e164, expires_at DESC);
ALTER TABLE public.participant_access_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.participant_access_sessions FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.issue_participant_access_session(
  p_phone_e164 TEXT, p_token_hash TEXT, p_expires_at TIMESTAMPTZ
) RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_otp_id UUID;
BEGIN
  IF p_phone_e164 IS NULL OR p_phone_e164 !~ '^\+[1-9][0-9]{6,14}$'
     OR p_token_hash IS NULL OR length(p_token_hash) <> 64
     OR p_expires_at <= NOW() OR p_expires_at > NOW() + INTERVAL '24 hours' THEN
    RAISE EXCEPTION 'Invalid participant session request';
  END IF;
  SELECT id INTO v_otp_id
  FROM public.otp_verifications
  WHERE phone_e164 = p_phone_e164 AND verified_at IS NOT NULL
    AND consumed_at IS NULL AND expires_at > NOW()
  ORDER BY verified_at DESC LIMIT 1 FOR UPDATE;
  IF v_otp_id IS NULL THEN RAISE EXCEPTION 'Phone verification is missing or expired'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.participants
    WHERE phone_e164 = p_phone_e164 AND phone_verified = TRUE AND consent_accepted = TRUE
  ) THEN RAISE EXCEPTION 'No verified participant profile exists for this phone'; END IF;
  UPDATE public.otp_verifications SET consumed_at = NOW() WHERE id = v_otp_id;
  INSERT INTO public.participant_access_sessions(phone_e164, token_hash, expires_at)
  VALUES (p_phone_e164, p_token_hash, p_expires_at);
  RETURN TRUE;
END; $$;

CREATE OR REPLACE FUNCTION public.get_participant_access_phone(p_token_hash TEXT)
RETURNS TEXT
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_phone TEXT;
BEGIN
  SELECT phone_e164 INTO v_phone
  FROM public.participant_access_sessions
  WHERE token_hash = p_token_hash AND revoked_at IS NULL AND expires_at > NOW()
  LIMIT 1;
  RETURN v_phone;
END; $$;

CREATE OR REPLACE FUNCTION public.revoke_participant_access_session(p_token_hash TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  UPDATE public.participant_access_sessions
  SET revoked_at = NOW()
  WHERE token_hash = p_token_hash AND revoked_at IS NULL;
  RETURN FOUND;
END; $$;

REVOKE ALL ON FUNCTION public.issue_participant_access_session(TEXT, TEXT, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_participant_access_phone(TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.revoke_participant_access_session(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.issue_participant_access_session(TEXT, TEXT, TIMESTAMPTZ) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_participant_access_phone(TEXT) TO service_role;
GRANT EXECUTE ON FUNCTION public.revoke_participant_access_session(TEXT) TO service_role;

CREATE OR REPLACE FUNCTION public.create_participant_referral_for_session(
  p_session_token_hash TEXT, p_organisation_id UUID, p_invite_token_hash TEXT, p_expires_at TIMESTAMPTZ
) RETURNS TABLE(referral_id UUID, organisation_id UUID, inviter_participant_id UUID)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_phone TEXT; v_participant public.participants%ROWTYPE;
BEGIN
  SELECT phone_e164 INTO v_phone FROM public.participant_access_sessions
  WHERE token_hash = p_session_token_hash AND revoked_at IS NULL AND expires_at > NOW()
  LIMIT 1;
  IF v_phone IS NULL THEN RAISE EXCEPTION 'Participant session expired'; END IF;
  IF p_invite_token_hash IS NULL OR length(p_invite_token_hash) <> 64
     OR p_expires_at <= NOW() OR p_expires_at > NOW() + INTERVAL '30 days' THEN
    RAISE EXCEPTION 'Invalid referral token or expiry';
  END IF;
  SELECT * INTO v_participant FROM public.participants
  WHERE phone_e164 = v_phone AND organisation_id = p_organisation_id
    AND phone_verified = TRUE AND consent_accepted = TRUE
  LIMIT 1;
  IF v_participant.id IS NULL THEN RAISE EXCEPTION 'Verified EventForce participant not found'; END IF;
  INSERT INTO public.participant_referrals(organisation_id, inviter_participant_id, invite_token_hash, expires_at)
  VALUES(v_participant.organisation_id, v_participant.id, p_invite_token_hash, p_expires_at)
  RETURNING id, participant_referrals.organisation_id, participant_referrals.inviter_participant_id
  INTO referral_id, organisation_id, inviter_participant_id;
  RETURN NEXT;
END; $$;
REVOKE ALL ON FUNCTION public.create_participant_referral_for_session(TEXT, UUID, TEXT, TIMESTAMPTZ) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_participant_referral_for_session(TEXT, UUID, TEXT, TIMESTAMPTZ) TO service_role;

GRANT ALL ON TABLE public.participant_access_sessions TO service_role;