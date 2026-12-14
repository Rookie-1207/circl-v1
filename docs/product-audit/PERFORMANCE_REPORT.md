# Measurements and limits

Local Node 22, pnpm 10, Chrome headless, 390 × 840 viewport, local Postgres, separate equivalent synthetic previews, default network. One browser sample per build. For each, visit dashboard, read Navigation and Paint Timing, then 10 batches of four authenticated GET /api/activities calls including JSON parse, then reload and sum PerformanceResourceTiming.transferSize for /assets/. Nearest-rank median and p95. This is a smoke measurement, not a capacity benchmark.

|Measurement|081e112|Final|
|---|---:|---:|
|Navigation load event ms|70.5|81.9|
|First contentful paint ms|100|116|
|Feed median ms|10.8|8.1|
|Feed p95 ms|18.7|15.6|
|Reload asset transfer bytes|3900|0|
|Main JS gzip kB|127.03|127.41|
|Break Finder gzip kB|2.97|4.89|

Warm reload benefits from immutable Vite asset URLs. HTML is revalidated and API responses are not stored. Preserve fingerprinting. The cold sample regressed and the sample size cannot establish causality. The new timer adds JS. Consider lazy loading only after measuring interaction delay. Two dashboard queries now use SQL counts instead of materializing all matching rows. No production query timing, field LCP/INP/CLS or memory claim. Lighthouse and Docker were absent. Profile slow 4G and throttled CPU, responsive avatar variants, long lists and interrupted uploads on real devices.

## Capacity hypotheses

100 registered students could already share an IP. Two layout polls every 30 s plus 5 s chat polling cost roughly 240 calls per open chat per 15 min against 500 per IP before other traffic. At 1,000, measure daily concurrency and pooled connection waits. At 10,000, profile ranking, message polling and capped feeds need query plans, keyset pagination and campus partitioning by policy. At 100,000, benchmark event delivery, queue backpressure, shared limits and restore time before choosing replicas or sharding. None of these populations was tested.
