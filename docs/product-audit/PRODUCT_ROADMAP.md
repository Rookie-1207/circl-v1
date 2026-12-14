# Decisions in execution order

Impact and confidence are qualitative engineering estimates. Effort is relative to the current codebase.

|Priority and work|Impact|Confidence|Effort|Risk and dependency|
|---|---|---|---|---|
|P0 patch production dependencies|High|High|M|Schema compatibility, rerun integration|
|P0 isolate sessions, logs and responses|High|High|M|Cross-account transitions, provider|
|P0 verify hosted identity, storage and restore|High|High|L|Needs isolated staging and owner access|
|P0 restrict pilot audience and staff reports|High|High|L|Institutional agreement and responder|
|P1 preserve invites and show failures|High|High|S|Router and auth callbacks|
|P1 cache immutable assets and check migration readiness|Medium|High|S|Hashed output and Postgres|
|P2 solo breaks and private weekly record|High|Medium|M|Local storage and time limits|
|P2 peer matching by complementary needs|Medium|Low|L|Enough opted-in participants|
|P3 push, embeddings, cross-campus expansion|Unknown|Low|XL|Wait for measured search misses and moderation capacity|
