ALTER TABLE activities ADD COLUMN IF NOT EXISTS duration_minutes integer CHECK (duration_minutes BETWEEN 5 AND 480);
