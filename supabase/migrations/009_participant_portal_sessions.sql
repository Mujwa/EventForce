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
