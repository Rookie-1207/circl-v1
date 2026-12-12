BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS muted_notifications text[] NOT NULL DEFAULT '{}';
CREATE INDEX IF NOT EXISTS messages_thread_page_idx ON messages (conversation_id, id);
COMMIT;
