# Decision · Private demonstration only

**Hold both recruitment and public launch.** The [existing release gate](../product-audit/LAUNCH_GATE.md) remains 15/40. No change to its criteria. Time fit, coordination, social, mobile, identity and safety each have two points. Differentiation, capacity and hosted release each have one. Voluntary repeat value remains zero. No production release, student outreach, hosted migration or real-world outcome occurred in this iteration.

The strongest idea is that a student without an established group can express a temporary intention, see why someone fits and request company without revealing a timetable. A class group chat already coordinates friends well. Circl adds value only if it finds suitable people who would otherwise miss each other, with less social pressure. The tour proves that the interaction exists. It says nothing about whether those people will show up.

## Product review · 65/100

An engineering judgment based on [browser evidence and tests](TEST_RESULTS.md). Each dimension receives 0 for absent, 1 for a concept, 2 for partial capability with major external unknowns, 3 for a working path with gaps, 4 for strong implementation with direct local evidence, 5 for sustained independent validation. These points do not transfer to the launch gate.

|Dimension|Points|Reason|
|---|---|---|
|Craftsmanship|4|Phone and desktop compositions, custom typography and controls|
|Originality|4|Five procedural families with seeded contours|
|Brand coherence|4|Shared tokens, icons and materials across routes|
|Interaction|3|Working request flow, indirect path to a booking|
|Motion|3|Reduced mode and feedback, uneven throttled cadence|
|Usability|3|Task-first Home, audience and timing need observation|
|Simplicity|3|Five destinations, secondary controls accumulate|
|Mobile|4|Narrow widths, keyboard recovery and phone tour|
|Desktop|3|Split Home, secondary views less adapted|
|Typography|4|Three self-hosted roles, mixed-script testing open|
|Personalization|4|Twenty material/graphic pairs checked, local only|
|Accessibility|3|Clean sampled scans, screen reader review pending|
|Preservation|3|Core regression passes, retired visual options and incomplete state coverage|
|Reliability|4|Local concurrency, purge, isolation and recovery checks|
|Performance|3|Single lab trace, layout shifts still visible as a risk|
|Matching|3|Explicit reasons and overlapping declarations, limited ranking|
|Social comfort|3|Withdrawal and mutual consent, no student evidence|
|Trust and safety|2|Local checks, unresolved operational and staging controls|
|Differentiation|3|Companionship before booking, familiar follow-through|
|Real-world usefulness|2|Fictional participants only|

## Ten remaining weaknesses and corresponding priorities

|Risk|Highest-value next change|
|---|---|
|1. A newcomer can find nobody across a dozen categories.|Concentrate the pilot on two staffed windows and track empty results by window with consent.|
|2. A declared window can overlap another commitment.|Offer a private on-device conflict warning before posting. Keep calendar details off search responses.|
|3. A commuter with a short gap must renegotiate time in chat.|Carry a mutually chosen slot into a prefilled plan and recheck eligibility at confirmation.|
|4. Small groups lack a shared decision record.|Validate a simple time vote with a host deadline and explicit participant acceptance before building group chat.|
|5. A broad or custom category can return irrelevant people.|Measure false positives, improve opt-in tags and paginate beyond 30 before attempting complex ranking.|
|6. Campus visibility and profile discovery can surprise a cautious student.|Test an audience preview and first-use walkthrough with a clear skip option.|
|7. An old alert can outlive a withdrawn offer.|Show unavailable context when resolving an alert and verify multi-device invalidation.|
|8. Visual refinement is uneven outside Home.|Prioritize accessible chat and plan details over a spatial Circle or more animation. Test a small Android device and iOS keyboard.|
|9. A per-process limiter and unverified hosted grants are insufficient evidence for release.|Rehearse scale, revocation, migration rollback and grant checks in isolated staging. Align custom routes with OpenAPI.|
|10. A student reporting harm has no verified human response service yet.|Staff independent review, rehearse escalation and re-entry checks, and demonstrate effective shutdown before invitations.|

## Founder actions and controlled validation

1. Obtain authorization, qualified privacy and retention review, and named safety coverage including an independent appeal reviewer. Follow [pilot operations](../product-audit/PILOT_OPERATIONS.md). Rehearse emergency response, restriction, deletion, appeals and shutdown. Stop for exposure, credible harm or loss of coverage.
2. Provide isolated staging credentials and approved mail redirects through secret management. Follow [founder actions](../product-audit/FOUNDER_ACTIONS.md) and [staging verification](../product-audit/STAGING_VERIFICATION.md). Check real account confirmation, recovery, token revocation, campus admission, storage access, migrations, incident logging, backups, restore and hosted load. Verify physical phones with assistive technology.
3. Only after the gate allows it, invite up to 30 consenting eligible adults at one approved campus. Use accessible public meeting places. Avoid unstaffed travel trials. Randomize whether participants start with Circl or ordinary group chat. Use comparable tasks and counterbalance the second session. Nobody has to meet or share private conversations.
4. Before coaching, ask what the product does. Record time to express intent, compatible result rate, accepted and declined requests, plan completion, comfort, abandonment reasons, safety concerns and device problems. Ask about visuals separately after task completion. Avoid retaining precise locations or chat text.
5. Count distinct pairs independently confirming the same real-world meeting once. Report the denominator of initiated intentions, missing follow-ups and repeat meetings separately. Use consented follow-up with short-lived study codes. The app has no verified pair-outcome counter. Compare week-two voluntary return without reminders, plus success and comfort against chat. Retain [precommitted thresholds](../product-audit/CAMPUS_PILOT_PLAN.md). Publish sample sizes and uncertainty. A small pilot cannot establish broad demand.
