-- No historical user has explicitly opted into the people directory.
ALTER TABLE users ADD COLUMN IF NOT EXISTS discoverable boolean NOT NULL DEFAULT false;

-- Release orphaned reservations left by prior versions. Run during a maintenance window.
WITH removed AS (
 DELETE FROM activity_participants p USING activities a, users u
 WHERE p.activity_id=a.id AND p.user_id=u.id AND a.scheduled_at>now()
 AND a.status IN ('open','full') AND p.status IN ('pending','accepted')
 AND (u.deleted_at IS NOT NULL OR EXISTS (
  SELECT 1 FROM user_blocks b WHERE
  (b.blocker_id=u.id AND b.blocked_id=a.host_user_id)
  OR (b.blocked_id=u.id AND b.blocker_id=a.host_user_id)
 ))
 RETURNING p.activity_id,p.status
)
UPDATE activities SET status='open'
WHERE status='full' AND id IN (SELECT activity_id FROM removed WHERE status='accepted');

-- Old plans were already hidden. Do not send retroactive notifications.
UPDATE activities a SET status='cancelled' FROM users u
WHERE a.host_user_id=u.id AND u.deleted_at IS NOT NULL
AND a.scheduled_at>now() AND a.status IN ('open','full');
