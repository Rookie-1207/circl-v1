-- Scheduled maintenance for closed cases. Active restrictions remain reviewable.
DELETE FROM reports WHERE status IN ('dismissed','lifted') AND updated_at < now()-interval '30 days';
