# Feature inventory and history

Local evidence only. Verified means the named path ran with synthetic identities. Frontend pages live under artifacts/circl/src/pages. API route modules under artifacts/api-server/src/routes. See TESTING_REPORT for boundaries.

|Status|UI → processing → storage → result|
|---|---|
|Fully implemented and verified locally|Circle and profile → connections.ts → pending/accepted records and conversation → Requests, Sent, Friends, decline and message navigation|
|Verified locally|Discover API → users.ts search and overlap scores → ranked result. Profile patch and blank bio round trip. Settings → blocks.ts → user_blocks → hidden conversations, unblock restores.|
|Verified locally|Happening Now → activities.ts → activities and activity_participants → create, request, roster, concurrent approval, cancellation, capacity and decision states|
|Verified locally|Chat → conversations.ts → messages → send, preview and older page. Alerts → notifications.ts → notification rows, read, clear, mute preference and reload|
|Verified locally|Dashboard → campus-feed → time fit, plan link, date prefill and creation. Layout search → activity. Forest and dark selection survives reload.|
|Verified locally|Solo focus → browser timer → bounded completion summary → JSON download and erase. Auth gate preserves plan on synthetic session restoration.|
|Implemented but unverified|Hosted registration, confirmation, password login, recovery, logout, avatar upload, storage policy, external links, alternate signing keys. Other palettes and system theme need device checks.|
|Partially implemented|Reporting inserts pending reports with no staffed queue. Soft delete and purge have local tests, no verified hosted identity cleanup or support reversal. Leave and connections-only plans need fuller regression.|
|UI-only or placeholder|Online marker uses isOnline, no proven presence service. Monitoring modules in lib/monitoring.ts are optional stubs. No measured active-user dashboard.|
|Broken at baseline|Invite query lost across login, error logging included request details, readiness missed duration migration. Patched here. Hosts cannot edit time. Contact-support reversal lacks an operational channel.|
|Redundant|Discovery queries both default results and paged results for tags. Quick search maintains a separate activities key.|
|Missing essential|Verified campus admission, visibility choices, staffed safety escalation, complete account export, operational recovery and backup rehearsal.|
|High potential|Personal break outcomes, quiet sessions and voluntary repeat pairings. Evaluate before further investment.|

## Historical review

Local refs at inspection, clean feature/circl-release at 081e112. main 9801257 contains activity roster work 13b354f and earlier CI changes. No tracked paths deleted between main and baseline. The only unmerged remote-tracking branch, feature/discovery-reasons 2030e76, changes discover.tsx. Current code already shows shared intent, availability and interests. No restoration indicated. Old CIRCL-AUDIT.md describes main, including defects since fixed in 5e5369b. Later changes added palette selection, responsive navigation, sent requests and duration-aware plans. A path comparison cannot rule out behavior lost inside rewrites.

Inventory covered tracked directories, route wiring, dependencies, schema, tests, docs, deployment files and selected implementations. The separate mockup sandbox, Replit archive, pasted CI output and generated types are not independent product features. This was not a line audit of every archived file or all historical revisions.
