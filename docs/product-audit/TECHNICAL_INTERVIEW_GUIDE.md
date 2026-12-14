# Technical defense

~~~mermaid
flowchart LR
  Home[React Home] --> Query[Generated React Query client]
  Settings --> Fetch[Custom fetch]
  Query --> Gate[Express verified JWT and cohort]
  Fetch --> Gate
  Provider[Supabase] --> Gate
  Gate --> Plans[Activity router]
  Gate --> Cases[Safety cases]
  Plans --> DB[(Campus PostgreSQL)]
  Cases --> DB
  Home --> Diary[Opt-in device diary]
~~~

~~~mermaid
sequenceDiagram
 participant Host
 participant API
 participant DB
 Host->>API: Decide request
 API->>DB: Begin and lock activity
 API->>DB: Validate status, peer exclusions and count
 API->>DB: Update participant, insert allowed alert, update capacity
 DB-->>API: Commit or roll back
 API-->>Host: Decision or conflict
~~~

1. **Why keep a monolith?** Membership and alerts can share a transaction without distributed coordination.
2. **Why separate campus databases?** Isolation covers legacy endpoints without retrofitting every join. Provisioning and upgrades multiply.
3. **Can university text grant access?** No. The middleware evaluates operator metadata before profile provisioning.
4. **Why bind approval to email?** An email change must invalidate the previous mailbox approval on the next token.
5. **What about token revocation?** A previously issued token may survive until expiry. Urgent revocation needs a live check.
6. **How do two schools sharing a domain differ?** The signed campus key must match the configured deployment.
7. **Why offset-aware timestamps?** The same instant can have different campus and device wall times.
8. **Why half-open intervals?** A plan ending exactly at a commitment boundary does not overlap it.
9. **What does a duration-only filter miss?** Waiting for the start can consume the remaining window.
10. **What if duration is missing?** Exclude candidates and reserve eight hours for unknown commitments.
11. **Why push eligibility into SQL?** A suitable row can sit beyond the first 200 public results.
12. **What makes paging stable?** A start timestamp and unique ID form a total order for a static data set.
13. **Can a cursor miss records?** Concurrent changes and precision loss can shift rows between pages.
14. **Why index status first?** The fit path restricts to open plans before scanning a start range.
15. **What dominates query cost?** Repeated interval and roster checks for each candidate in dense windows.
16. **Why deterministic ordering?** Earliest eligible start is directly explainable and needs no behavioral history.
17. **What guarantees a seat?** Only committed host approval. A recommendation is a snapshot.
18. **Why lock the plan?** Two concurrent decisions must see the preceding seat update.
19. **How are duplicate joins handled?** The activity and user pair is unique. A conflicting insert reads the existing state.
20. **Can different hosts double-book someone?** Yes. Per-plan locks do not serialize conflicts across plans.
21. **How does cancellation interact with approval?** Both lock the plan and validate its current status.
22. **Why check blocked peers twice?** Roster membership can change between requesting and approval.
23. **Who withdraws after a shared block?** The blocker leaves an existing confirmed peer's future plan without a block alert.
24. **How are moderators authorized?** Server-side allowlisting of provider subjects with conflict checks.
25. **How are competing decisions reconciled?** Lock the case then validate its allowed transition and append a decision.
26. **Is the audit log immutable?** No. Report deletion cascades to notes. Independent retention controls remain open.
27. **How do notification links authorize?** An ID points to a detail endpoint that checks the current viewer.
28. **Why did 1,000 requests fail?** A shared in-flight limiter returned 429s. Separate transport errors remain unattributed.
29. **Why report errors alongside p95?** Successful response percentiles exclude rejected or timed-out clients.
30. **What proves attendance?** No existing signal proves it. The diary records voluntary accounts only.
31. **What keeps the system usable alone?** Solo tasks run locally without requiring live activity supply.
32. **How would you validate the thesis?** Compare time to an attended session against existing tools in a crossover study.

## Resume material

- Built a TypeScript and PostgreSQL scheduling filter with capacity, privacy and interval checks. Verified selection beyond 201 ineligible rows.
- Implemented transactional booking safeguards and a role-restricted moderation workflow with appeals and decision history.
- Measured synthetic class-change bursts at 100, 500 and 1,000 requests and documented a 50% failure rate at the highest concurrency.
