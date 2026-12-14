ALTER TABLE reports ADD COLUMN IF NOT EXISTS subject_id integer REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS priority integer NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS case_decisions(id serial PRIMARY KEY,report_id integer NOT NULL REFERENCES reports ON DELETE CASCADE,actor integer REFERENCES users ON DELETE SET NULL,state text NOT NULL,note text NOT NULL,at timestamptz NOT NULL DEFAULT now());
