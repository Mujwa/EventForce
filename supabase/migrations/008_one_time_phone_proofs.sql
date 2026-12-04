-- EventForce: one-time consumption of phone verification proofs.
ALTER TABLE public.otp_verifications
  ADD COLUMN IF NOT EXISTS consumed_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.consume_verified_phone_otp(p_phone_e164 TEXT)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE v_id UUID;
BEGIN
  SELECT id INTO v_id
  FROM public.otp_verifications
  WHERE phone_e164 = p_phone_e164 AND verified_at IS NOT NULL
    AND consumed_at IS NULL AND expires_at > NOW()
  ORDER BY verified_at DESC LIMIT 1 FOR UPDATE;
  IF v_id IS NULL THEN RETURN FALSE; END IF;
  UPDATE public.otp_verifications SET consumed_at = NOW() WHERE id = v_id;
  RETURN TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_verified_phone_otp(TEXT) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_verified_phone_otp(TEXT) TO service_role;
