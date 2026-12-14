# Evidence scorecard

Scores are review judgments of demonstrated readiness on a 100-point scale. 0 means no implementation, 50 a usable path with major gaps, 75 tested local flow, 100 monitored and validated in production. U means unavailable evidence. Targets are proposed gates, not forecasts. The equal-weight mean excludes U. Paths below refer to pages in artifacts/circl/src, routes in artifacts/api-server/src or root files. Scores reflect this checkout only.

|Dimension|Before|After|Target|Evidence and strength|Gap → action|Priority|Verify|
|---|---:|---:|---:|---|---|---|---|
|Market fit|U|U|80|Break Finder narrows the use case|Unknown willingness → observe|1|Pilot repeat usage|
|Relevance|U|U|80|Time limits match short gaps|No interviews → diary|1|Interview commuters|
|Value proposition|60|72|85|dashboard time matching|Empty network → solo path added|2|Zero peers walkthrough|
|Innovation|62|69|80|duration-aware matching|Generic tasks → compare useful outcomes|2|Diary study|
|First impression|68|68|80|login campus art|No example result → show one|1|Five second recall|
|Visual design|76|76|85|experience.css theme tokens|Mixed controls → unify|3|Visual diff|
|UX|65|72|85|break-finder time bar|Dead end alone → focus added|1|First task completion|
|Interactivity|74|78|85|calendar and timer|Timer background drift → check resume|2|Sleep device|
|Navigation|69|76|85|auth-gate routes|Dropped plan query → restore|1|Invite test|
|Onboarding|48|48|75|login signup|No campus verification → gate|0|Hosted email test|
|Activation|U|U|80|First solo task possible|No funnel → consent cohort|1|Median first value|
|Engagement|U|U|80|Weekly check-ins|No behavioral evidence → pilot|2|Useful days|
|Retention|U|U|80|History available|No cohorts → measure|1|D7 and D30|
|Personalization|63|66|80|users.ts tag overlap|Points lack context → test reasons|2|Rank relevance|
|Accessibility|55|58|85|aria-pressed and timer|No assistive review → audit|1|VoiceOver and keyboard|
|Mobile|74|76|90|browser.mjs phone widths|Keyboard occlusion unknown → devices|1|iOS and Android|
|Completeness|62|65|80|Roster decisions|Host edit missing → lifecycle|2|Change-time scenario|
|Reliability|61|67|85|readyz and retry|Partial schema checks → migration gate|0|Missing column test|
|Frontend|70|72|85|App lazy routes|Large activity page → split|2|Chunk regression|
|Backend|69|73|85|Transactional seats|Broad user reads → projections|1|Query trace|
|Database|67|69|85|Unique membership|Sparse upgrade history → rehearsal|0|Restore snapshot|
|API|66|69|85|OpenAPI generation|Manual response paths → contract tests|1|Schema diff|
|Code quality|65|67|80|Typecheck|Large components → extract|2|Review complexity|
|Security|40|62|90|Auth tests and audit|Advisories fixed, hosted controls unknown → staging|0|Scan and identity matrix|
|Privacy|43|61|90|Block filters|Broad profiles → minimize and opt in|0|Two account tests|
|Performance|60|63|85|Lazy chunks|Asset revalidation → cache added|1|Warm transfer|
|Scale|45|47|80|Indexed relations|Polling and ranking → load test|2|Campus traffic replay|
|Maintainability|59|65|80|Workspace contracts|Setup drift → runbook|1|Fresh install|
|Errors|54|62|80|Retry UI|Outage handling uneven → failure tests|1|Abort feed|
|Testing|63|73|90|Postgres and browser|Hosted auth missing → staging suite|0|CI and staging|
|Deployment|50|55|85|Dockerfile probes|No rollout evidence → rehearse|0|Rollback drill|
|Community|U|U|80|Shared plans|Density unknown → seed hosts|1|Repeat hosts|
|Growth|U|U|75|Plan links|Unknown conversion → invite study|2|Opt-in attribution|
|Network effects|U|U|75|Connections|No density data → bounded pilot|2|Fill rate by cohort|
|AI quality|U|U|U|Deterministic ranking|No labels → defer model|3|Compare offline|
|Differentiation|61|69|80|Break durations|Copyable → validate repeat value|2|Alternative comparison|
|Brand|73|73|85|Campus clock|Recall unknown → test|3|Unaided recall|
|Resume evidence|71|78|85|Concurrent seat tests|No impact study → gather|2|Reproducible demo|
|Interview depth|75|80|90|Transactions and limits|No scale trace → benchmark|2|Explain trade-offs|
|Launch readiness|33|44|85|Local full stack|Identity and safety gates → hold|0|Launch checklist|
