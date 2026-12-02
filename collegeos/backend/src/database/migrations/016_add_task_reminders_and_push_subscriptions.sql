ALTER TABLE tasks
  ADD COLUMN IF NOT EXISTS reminder_minutes_before INTEGER,
  ADD COLUMN IF NOT EXISTS reminder_sent_at TIMESTAMPTZ;

ALTER TABLE tasks
  ADD CONSTRAINT chk_tasks_reminder_minutes_before
  CHECK (reminder_minutes_before IS NULL OR reminder_minutes_before BETWEEN 0 AND 10080);

CREATE INDEX IF NOT EXISTS idx_tasks_pending_reminders
  ON tasks (due_date)
  WHERE reminder_minutes_before IS NOT NULL AND reminder_sent_at IS NULL AND completed = FALSE;

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_push_subscriptions_set_updated_at
BEFORE UPDATE ON push_subscriptions
FOR EACH ROW
EXECUTE FUNCTION set_updated_at();
