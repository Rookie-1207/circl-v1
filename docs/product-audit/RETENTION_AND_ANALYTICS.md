# Measure successful use

Primary pilot outcome is the proportion of eligible consenting students reporting a useful, on-time campus activity each week. Count individuals once. Report attendance evidence separately, including missing responses. Neither a host decision nor a timer indicates attendance.

VITE_OUTCOMES=true enables a voluntary Home diary. VITE_SYNTHETIC=true labels fixture exports. Default off. Device-local storage holds up to 300 entries per account with UTC day and approximate seconds since page load capped at one hour. No plan IDs, chat, names or exact calendar times. Download and erase are manual. Treat all exports as untrusted. Never merge synthetic exports with participant observations.

| Signal | Measurement and limitations |
|---|---|
| Display, view, selection | Result rendered, intersecting viewport, clicked. Intersection cannot establish attention. |
| Request | Pending response observed. A retry may count twice. |
| Approval, join, cancellation | Separate operational states. Record request and decision times manually in supervised sessions. No analytics ingestion or physical check-in. |
| Completion, abandonment | Voluntary diary responses. Unlinked, possibly repeated. |
| Activation and first value | First observed selection of a feasible task or plan divided by new participants. Stopwatch from first Home display. |
| Join and approval delay | Start to confirmation and submission to decision respectively. Report unanswered by scheduled start separately over all requests. |
| D1, D7, D30 | Cohort with a voluntary Home return on the specified UTC day divided by activated participants observed long enough. Missing diaries are unknown. |
| Weekly use and repeat | Unique consenting diaries with an open in seven days. Compare meaningful completions in two distinct weeks. |
| Feedback | Helpful and unhelpful alert votes plus interviews. No free text collected automatically. |

No central telemetry, automated cohort dashboard or reliable cross-device attribution exists. Open events start on subsequent Home mounts after opt-in. Do not infer retention from local exports alone.
