# Local TimeFit burst measurements

Two loopback runs per level, one authenticated GET per distinct synthetic subject after provisioning 1,000 accounts. Small seeded activity set, one Node process, PostgreSQL and client on the same machine. scripts/timefit-burst.mjs requires CIRCL_BURST=isolated, local disposable database, placeholder issuer and matching synthetic server configuration. Latency covers successful response bodies only, in milliseconds.

| Concurrent | Run | p50 | p95 | p99 | HTTP 200 | HTTP 429 | Transport failure | Total failure |
|---|---|---|---|---|---|---|---|---|
|100|1|97|111|111|100|0|0|0%|
|100|2|96|101|101|100|0|0|0%|
|500|1|436|448|449|500|0|0|0%|
|500|2|417|431|432|500|0|0|0%|
|1000|1|480|503|504|500|382|118|50%|
|1000|2|485|499|500|500|289|211|50%|

Second run sampled API peaks of 150.1% CPU and 215,056 KiB RSS across setup and bursts. At most ten other database connections and no sampled PostgreSQL Lock waits at roughly 200 ms sampling. Brief contention may be missed. No SQL-only timings or notification writes measured. Transport failures have no HTTP status and their cause is unresolved. The 500 in-flight shared IP ceiling explains why independent student quotas alone are insufficient. Investigate client socket limits and proxy topology before changing limits. Do not weaken unauthenticated protection to pass a benchmark.

Sizing hypotheses in USD per month, excluding labor, mail, media, backups and egress. Assume 5% concurrent, 30-second refresh and one query per refresh. At 100 registered students budget one small app and DB at $10 + $25. At 1,000 budget two $20 apps, $50 DB and $15 shared limiter. At 10,000 start testing four $40 apps, $150 DB and $40 cache. These are planning allowances, not quotes or demonstrated capacity. Real page fan-out and multiple campuses multiply cost.

## Phase IV · 14 December 2026

Planning reference for the next hosted rehearsal, derived from a 20–50 student cohort sharing a gateway and a local ten-connection pool. Target at least 99% successful operations, p95 below 300 ms for a mixed 50-client round and a usable break result within two seconds after one transient retry. Stop on inconsistent seats or duplicate notifications. Reassess after measuring the actual staging proxy. These targets were chosen after local measurement.

The prior per-IP counter held an authenticated request until response completion. It now releases immediately after signature and campus validation. Unverified attempts still share 500 per 15 minutes and students have their own 500 per 15 minutes. Only enable CIRCL_PROXY_HOPS=1 for one trusted proxy that replaces forwarding headers, with direct origin access denied. Validate topology and spoof-resistant IP handling in staging. Current counters are process-local. The per-student quota still follows profile lookup.

Two fresh loopback runs of scripts/timefit-burst.mjs, small synthetic data, one process, no external proxy. Triplets are p50 / p95 / p99 milliseconds. Throughput includes failed attempts. The two pooled samples include queue time. Recovery samples are separate cold bursts with one randomized 250–1000 ms retry on transport failure. The web app uses one retry on network TypeError for TimeFit only. Writes never receive that policy.

| Workload | Success | Successful latency | Failure latency | Attempts/s |
|---|---:|---|---|---:|
| 100 A | 100 | 90 / 95 / 95 | — | 1021 |
| 100 B | 100 | 100 / 103 / 103 | — | 942 |
| 500 A | 381 | 313 / 339 / 340 | 37 / 41 / 41 | 1360 |
| 500 B | 365 | 299 / 320 / 320 | 38 / 43 / 43 | 1416 |
| 1000 A | 727 | 566 / 582 / 584 | 42 / 44 / 44 | 1608 |
| 1000 B | 847 | 678 / 691 / 693 | 39 / 42 / 42 | 1368 |
| 1000 queued, 64 workers A | 1000 | 438 / 802 / 824 | — | 1212 |
| 1000 queued, 64 workers B | 1000 | 441 / 807 / 831 | — | 1203 |
| 1000 recovery A, 427 retries | 1000 | 575 / 991 / 1067 | — | unmeasured |
| 1000 recovery B, 372 retries | 1000 | 588 / 979 / 1046 | — | unmeasured |
| Mixed A | 2000 | 36 / 56 / 58 | — | 91 |
| Mixed B | 2000 | 33 / 58 / 105 | — | 91 |

All final raw failures were ECONNRESET. At 500 requests the loss rates **regressed** to 23.8% and 27%. At 1000 they fell to 27.3% and 15.3%. No 429s appeared. A local listen backlog cap of 128, early resets and successful bounded concurrency point to connection admission pressure. Causality across kernel, client and Node remains unresolved. Increasing the requested listen backlog alone did not fix it. Do not describe queued or recovered results as raw success.

Sampled API process peaks were 146.4% and 152.9% CPU, RSS 298496 and 330512 KiB during run A and B. Mixed rounds lasted about 22 seconds each, 40 rounds of 49 reads plus one instant join with transactional alert generation. Notification retrieval was exercised separately from delivery to the booking host. No delivery latency guarantee. Previous instrumented development runs sampled ten database connections and zero Lock waits. No measured event-loop delay, proxy behavior, per-query timing, long soak or provider saturation. Repeat on isolated staging with a separate generator, pool wait metrics, statement statistics and notification reconciliation.

## Phase V · December 15, 2026

Two fresh local PostgreSQL runs, one API process and loopback driver sharing the host. [Driver](../../scripts/pilot-load.mjs) provisions 30 profiles together with synthetic signed tokens, books 29 guests concurrently, repeats a join, mixes five reads across 30 clients for 60 rounds with one-second pauses and reconciles roster and host alerts.

|Run|Requests|Seconds|Requests/s|p50 / p95 / p99 ms|Peak API CPU / RSS KiB|DB connections|Seats / alerts|
|---|---:|---:|---:|---|---|---:|---|
|1|1863|62.589|29.766|29.5 / 54.4 / 80|58.2% / 137584|10|29 / 29|
|2|1863|62.871|29.632|32.5 / 61.2 / 76.4|71.7% / 141312|10|29 / 29|

Zero HTTP failures, 429s, transport errors or missing/duplicate join alerts. Failed latency undefined. Process and pg_stat_activity samples about every 200 ms included setup and saw no Lock waits. Brief waits can be missed. Pauses limit throughput and hide slowdowns. Alerts measured in app only. No provider sign-ins, delivery guarantee or endurance result.

Reproduce with the README build, a fresh local _test database and loopback API per run. Set DATABASE_URL with numeric loopback host, PORT, SUPABASE_URL=https://placeholder.supabase.co and a disposable random SUPABASE_JWT_SECRET. Set CIRCL_TEST_JWT_SECRET to that local value, CIRCL_TEST_ISSUER=https://placeholder.supabase.co/auth/v1, CIRCL_TEST_API to the loopback origin and CIRCL_BURST=isolated. Run `node scripts/pilot-load.mjs`. Never use provider secrets or live accounts.

Start estimates at one 1-vCPU 512 MiB service, ten DB connections plus maintenance reserve and a separate backed-up database. Use $35/month only as a planning ceiling pending quote and approval. Require 30 minutes of hosted mixed traffic at 30 users with a simultaneous class change, ≥99% expected successes, p95 below 300 ms, zero lost/duplicate seats or alerts, and recovery within 60 s after dependencies return. Measure generator saturation separately with a second host and compare ingress counts with application logs. Historical 500/1000 transport failures remain unattributed. Bounded concurrency succeeding cannot exonerate the server. Keep limits enabled and verify shared campus NAT behavior.
