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
