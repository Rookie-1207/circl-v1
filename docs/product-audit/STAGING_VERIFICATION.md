# Staging release checklist

No hosted verification or production deployment was performed. Provision a separate project, storage bucket, origin, mail sink and database. Follow DEPLOYMENT.md and CAMPUS_IDENTITY_ARCHITECTURE.md. Back up first. Apply migrations 004 through 006 in order after 003 on a restored copy. Never point a synthetic test at a hosted tenant.

1. Confirm a mailbox and attempt access before and after operator approval. Verify eligibility expiry, identity switch, wrong domain, password recovery redirects, expired links, logout, token refresh and revoked access.
2. Exercise the official provider's password confirmation claim before deletion. Check stale credentials fail. Verify account removal, avatar privacy, private table grants and that browser roles cannot bypass the API.
3. Rehearse export of profile, messages and bookings before deletion. Full account export is outstanding. The local diary download covers only the diary.
4. Restore a snapshot in an isolated environment. Run purge dry-run and retry with a missing identity. Compare object and row counts and document recovery duration and rollback. Check report retention and outstanding sanctions.
5. Verify production environment fails closed, secrets never enter the build, moderator roles are independent, alert deep links reauthorize and logs exclude personal data. Assign a safety lead. Capture dated evidence for every step.
