# Circl Sync decision

Keep it offline. [Focusmate](https://support.focusmate.com/en/articles/6385284-how-do-we-match-you-with-a-partner) already pairs people for sessions. [When2meet](https://www.when2meet.com/index.php) addresses shared availability. A private, short campus window plus a complementary need is a plausible distinction. Neither demand nor incremental completion over TimeFit is established.

Run `node scripts/sync-evaluation.mjs` from the root. The [simulation](../../scripts/sync-evaluation.mjs) uses seed 238 and 500 trials per size. Seekers and helpers share one cohort. Starts span minutes 0–44, lengths 30–59. Require 25 minutes of intersection, matching topic among three, and synthetic approval, consent, visibility, freshness, availability and exclusion checks on both sides. Random exclusion IDs limited to 0–29 distort large cohorts. Independent draws ignore friendships, walking distance and correlated demand.

Each triple counts pairs / shared-interest pairs / matched seekers in the later half of the queue across all trials. Empty counts trials without a pair. Mean time includes all strategies per trial on this machine.

|People|First eligible|Interest first|Augmenting paths|Empty|ms|
|---|---|---|---|---:|---:|
|1|0/0/0|0/0/0|0/0/0|500|0.005|
|5|154/52/46|154/54/46|154/55/46|356|0.009|
|10|477/163/161|479/189/163|485/190/167|165|0.011|
|30|2351/799/917|2347/1106/914|2421/1093/955|1|0.031|
|100|10737/3520/4472|10707/7207/4447|11013/6891/4652|0|0.170|

Constant-time interval checks yield O(LR) candidate work. Sorting by interest costs up to O(LR log R). Simple DFS reassignment costs O(VE) after constructing edges. [Hopcroft and Karp](https://web.eecs.umich.edu/~pettie/matching/Hopcroft-Karp-bipartite-matching.pdf) describe a faster maximum-cardinality approach. At 30, reassignment adds only 0.14 pairs per trial. Interest ranking sacrifices four total pairs. Shared interests measure neither teaching quality nor willingness. Later placement hints at starvation and cannot establish fairness. Timings exclude networking and database reads.

Stable matching needs meaningful preferences. Graph recommendations risk revealing associations. Constraint solvers need defensible priorities across groups. None solves the absence of available partners. Reconsider only if repeated unmet complementary needs occur despite overlapping supply. Then start with first eligible, age waiting requests, suppress repeated and declined pairs, expire invitations and recheck both approvals, visibility, blocks, sanctions, availability and conflicts atomically on acceptance. Explain “Both opted into calculus help for 25 minutes.” Share no schedules, inferred traits or live positions.
