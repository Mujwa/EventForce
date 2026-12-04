-- EventForce: provider-backed WhatsApp campaign delivery and verified webhook events.
-- Apply after migrations 001-004.

CREATE TABLE IF NOT EXISTS messaging_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider TEXT NOT NULL CHECK (provider IN ('meta_whatsapp', 'africas_talking')),
  provider_event_id TEXT,
  provider_message_id TEXT,
  event_type TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (provider, provider_event_id)
);

CREATE INDEX IF NOT EXISTS idx_notification_logs_provider_message
  ON notification_logs (provider_message_id)
  WHERE provider_message_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_notification_logs_org_status
  ON notification_logs (organisation_id, delivery_status, created_at DESC);

ALTER TABLE messaging_webhook_events ENABLE ROW LEVEL SECURITY;
-- No client policies: only service-role Edge Functions may write/read provider callbacks.

GRANT ALL ON TABLE public.messaging_webhook_events TO service_role;