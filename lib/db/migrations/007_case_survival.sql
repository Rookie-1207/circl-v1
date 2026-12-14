ALTER TABLE reports ALTER COLUMN reporter_id DROP NOT NULL;
DO $$
DECLARE fk text;
BEGIN
 FOR fk IN SELECT conname FROM pg_constraint WHERE conrelid='reports'::regclass AND contype='f' AND conkey=ARRAY[(SELECT attnum FROM pg_attribute WHERE attrelid='reports'::regclass AND attname='reporter_id')] LOOP
 EXECUTE format('ALTER TABLE reports DROP CONSTRAINT %I',fk);
 END LOOP;
END $$;
ALTER TABLE reports ADD CONSTRAINT report_author_fk FOREIGN KEY(reporter_id) REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS reports_subject_status_idx ON reports(subject_id,status);
