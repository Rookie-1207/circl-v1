BEGIN;
CREATE TABLE signals (
 id serial PRIMARY KEY, owner integer UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
 category text NOT NULL, note text NOT NULL, party text NOT NULL,
 starts timestamptz NOT NULL, ends timestamptz NOT NULL, audience text NOT NULL
);
ALTER TABLE connections ADD COLUMN signal_id integer REFERENCES signals(id) ON DELETE CASCADE;
REVOKE ALL ON signals FROM PUBLIC;
DO $$ BEGIN
 IF EXISTS(SELECT FROM pg_roles WHERE rolname='anon') THEN REVOKE ALL ON signals FROM anon; END IF;
 IF EXISTS(SELECT FROM pg_roles WHERE rolname='authenticated') THEN REVOKE ALL ON signals FROM authenticated; END IF;
END $$;
COMMIT;
