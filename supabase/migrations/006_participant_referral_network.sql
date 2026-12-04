-- EventForce: participant-to-participant referral network
-- Adds auditable referral attribution without automatically enrolling invitees
-- in events or communication campaigns.

ALTER TABLE public.participants
  ADD COLUMN IF NOT EXISTS introduced_by_participant_id UUID,
  ADD COLUMN IF NOT EXISTS referral_code TEXT,
  ADD COLUMN IF NOT EXISTS referral_source TEXT NOT NULL DEFAULT 'direct'
    CHECK (referral_source IN ('direct', 'participant_referral', 'organiser', 'mobilisation_officer'));

-- Composite key allows referral records to enforce organisation-level ownership.
CREATE UNIQUE INDEX IF NOT EXISTS participants_org_id_id_uidx
  ON public.participants (organisation_id, id);

ALTER TABLE public.participants
  ADD CONSTRAINT participants_introduced_by_same_org_fk
  FOREIGN KEY (organisation_id, introduced_by_participant_id)
  REFERENCES public.participants (organisation_id, id)
  ON DELETE SET NULL (introduced_by_participant_id);

CREATE UNIQUE INDEX IF NOT EXISTS participants_org_referral_code_uidx
  ON public.participants (organisation_id, referral_code)
  WHERE referral_code IS NOT NULL;

CREATE INDEX IF NOT EXISTS participants_introduced_by_idx
  ON public.participants (organisation_id, introduced_by_participant_id)
  WHERE introduced_by_participant_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.participant_referrals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organisation_id UUID NOT NULL REFERENCES public.organisations(id) ON DELETE CASCADE,
  inviter_participant_id UUID NOT NULL,
  invitee_phone_e164 TEXT,
  invite_token_hash TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'invited'
    CHECK (status IN ('invited', 'registered', 'expired', 'revoked')),
  new_participant_id UUID,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  accepted_at TIMESTAMPTZ,
  CONSTRAINT participant_referrals_inviter_same_org_fk
    FOREIGN KEY (organisation_id, inviter_participant_id)
    REFERENCES public.participants (organisation_id, id)
    ON DELETE CASCADE,
  CONSTRAINT participant_referrals_new_participant_same_org_fk
    FOREIGN KEY (organisation_id, new_participant_id)
    REFERENCES public.participants (organisation_id, id)
    ON DELETE SET NULL (new_participant_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS participant_referrals_org_inviter_phone_uidx
  ON public.participant_referrals (organisation_id, inviter_participant_id, invitee_phone_e164)
  WHERE invitee_phone_e164 IS NOT NULL AND status = 'invited';

CREATE INDEX IF NOT EXISTS participant_referrals_inviter_created_idx
  ON public.participant_referrals (organisation_id, inviter_participant_id, created_at DESC);

CREATE INDEX IF NOT EXISTS participant_referrals_status_expiry_idx
  ON public.participant_referrals (status, expires_at);

-- Referral tokens and invitee contact details are private. Access is mediated
-- by trusted Edge Functions; no browser-role policies are created.
ALTER TABLE public.participant_referrals ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.participant_referrals FROM anon, authenticated;

GRANT ALL ON TABLE public.participant_referrals TO service_role;