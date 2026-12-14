# System and decisions

React + Wouter lazy pages in artifacts/circl/src/App.tsx → TanStack Query and generated fetch client in lib/api-client-react → Express routing in artifacts/api-server/src/routes/index.ts → Drizzle via lib/db/src/index.ts → PostgreSQL. Supabase owns session and avatar storage. OpenAPI in lib/api-spec drives Orval React Query v5 and Zod outputs. Handwritten validation also runs in routes. Keep the modular monolith while transaction boundaries matter more than service isolation. The mockup sandbox is outside the production Docker image.

Users map a unique provider subject to a local ID. Connections and blocks are directed edges. Accepted pairs get conversations containing messages. Reports reference polymorphic target IDs. Notifications reference a recipient and optional actor. Activities reference hosts and have unique activity/participant memberships. Scheduled, status, host and category indexes support feed queries. See lib/db/src/schema. Apply migrations in DEPLOYMENT.md before traffic. The process liveness endpoint can succeed without schema readiness.

## Interview-worthy algorithms

- Connection creation acquires a pair-ordered advisory lock. Reverse attempts share a lock key. Host decisions lock the activity row before counting accepted guests. A unique membership alone cannot protect the final seat across two users. This serializes hot hosts.
- Discovery excludes blocks, prior edges and deleted accounts. Score is min(100, 30 + 15 per shared interest + 20 per shared intent + 10 per shared availability). SQL ranks before paging 30. The score is heuristic, not a probability. Matching tags across fields in the UI can explain the score incorrectly. Test distinct normalized labels.
- Break Finder scans the authorized chronological feed. It filters unavailable activities and checks end ≤ min(selected deadline, next confirmed plan). O(n) over at most 200 returned rows. No class calendar, travel time or guarantee against hidden conflicts beyond the cap. Only three results are shown.
- Solo focus uses an absolute deadline, recalculating from the device clock so background throttling need not accumulate drift. It persists only on start. A local check-in is self-reported and can finish early. Seven local dates, 30 records maximum. Export is user initiated. Device clock changes and simultaneous edits remain limitations.
