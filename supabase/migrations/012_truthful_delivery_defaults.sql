-- Prevent implicit, fabricated delivery claims for messages that have not
-- passed through a provider. Provider callbacks set delivered/read explicitly.
ALTER TABLE public.messages
  ALTER COLUMN status SET DEFAULT 'draft';
ALTER TABLE public.notification_logs
  ALTER COLUMN delivery_status SET DEFAULT 'queued';
