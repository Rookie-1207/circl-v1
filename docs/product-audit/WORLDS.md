# Circl Worlds · interaction review

[Watch the 26-second mobile recording](world-tour.mp4) · [Desktop](world-desktop.png) · [Gallery](world-gallery.png) · [Activities](world-activities.png) · [TimeFit](world-timefit.png)

|Phase V|Worlds|
|---|---|
|![Previous entry](after5-login.png)|![New entry](world-login.png)|
|![Previous Home](after5-dashboard.png)|![Interstellar](world-dashboard.png)|

[Neon District](world-district.png) · [Moon Garden](world-zen.png) · [Afterglow](world-glow.png)

## Try the directions

Run the web app per the README. Open these paths directly at the web origin. The [studio](../../artifacts/circl/src/studio.tsx) loads in a separate branch of the UI before authentication, has only hardcoded fictional activities and makes no account requests. Pick 15 minutes, open Activities, expand Coffee and compare the remaining time with 30 minutes.

|Path|Idea|Decision|
|---|---|---|
|/studio/orbit|An instrument for remaining time|Selected. The inner number and consistent preset buttons keep it usable without understanding the ring.|
|/studio/district|A telemetry strip above a compact list|Fast to scan. Kept the denser shapes and rain. The meter alone explains little about travel.|
|/studio/zen|A landscape with a continuous slider|Strong atmosphere. A precise thumb movement is less convenient in transit. Kept the setting and slower motion.|

The wider exploration included a racing line and a monochrome reflective world. The former implies urgency and the latter needs more differentiation from Lite. Four environments shipped. The logomark explores a satellite crossing a tilted orbit. Alternatives were an open C and a cluster of linked nodes. The tilted crossing and amber point are more distinctive at favicon size. No independent recognition test yet. The astronaut belongs to one scene. A persistent character would compete with the time controls.

## Reference boundary and research

The attachment contained the written brief only. A pixel comparison to CampusWeb and GradeX was unavailable. Their described depth and whole-scene changes motivated separate route and appearance interactions. Public [CampusWeb documentation](https://github.com/CampusDataSRM/campusweb/blob/v1.0.0/docs/campusweb_documentation.md) and the [GradeX repository](https://github.com/StarkAg/GradeX) establish product context. Neither establishes the rendering technique of the alleged page fold. No private portal access or reference assets were used.

- [Bruno Simon’s interactive portfolio](https://bruno-simon.com/) and the [CSS Design Awards interaction example](https://www.cssdesignawards.com/sites/seunghyuk-kim/49830/) informed the single visual environment. The portfolio makes exploration central. A campus tool should let a student reach a seat directly. Public pages were inspected through web retrieval. The Awwwards detail page was inaccessible and no hands-on game test is claimed.
- [Godly](https://godly.website/website/build-in-amsterdam-515), [Siteinspire](https://www.siteinspire.com/websites/category/crypto-and-web3), [Dribbble](https://dribbble.com/shots/27969680-ASTRID-Precision-Space-Optics-Satellite-Navigation) and [Behance](https://www.behance.net/gallery/256015041/Off-The-Grid-Concept-Menu-UI) informed the large scene, restrained instrument and persistent controls. These are visual references only.
- [Mobbin’s tab bar reference](https://mobbin.com/glossary/tab-bar), [Apple motion guidance](https://developer.apple.com/design/human-interface-guidelines/motion) and [Material motion](https://m3.material.io/styles/motion/overview/how-it-works) guided labeled navigation, short transitions and alternatives to motion. A browser [View Transition](https://developer.mozilla.org/en-US/docs/Web/API/ViewTransition) could animate captured pages. The implementation uses the incoming route’s perspective and a continuously mounted dock. There is no mesh deformation or true shared-element morph.

## Implementation map

Add an entry to [world-config](../../artifacts/circl/src/components/world-config.ts), a same-name WebP to [worlds](../../artifacts/circl/public/worlds) and scene-specific CSS under the matching data attributes in [worlds.css](../../artifacts/circl/src/worlds.css). The account-scoped [provider](../../artifacts/circl/src/components/theme-provider.tsx) validates preferences, follows system changes in System mode and publishes surface, motion and asset tokens. New visitors start in dark Interstellar. Existing mode and palette preferences survive. Choosing a world also chooses its recommended accent. Colors remain editable. [Gallery and Scene](../../artifacts/circl/src/components/worlds.tsx) keep preview separate from apply. Local storage failure leaves session-only preferences.

A WebP layer, CSS particles, inline SVG and native controls cover the interaction. The artwork was generated for this project with imagegen and split and encoded locally. The mark and activity glyphs are original SVG paths. Micro feedback takes about 180 ms, cards 220 ms, routes 210–390 ms and scene entry 460 ms. No transition delays a network mutation. Mobile creation and roster sheets keep Radix keyboard handling. The visual ring consumes the existing available minutes after cutoff and walking reserve. The class strip reads the existing private agenda. Server responses remain authoritative for membership.

Auto selects Lite on data saver, at most two reported cores or at most 2 GB reported memory. Otherwise it selects Balanced with up to eight weather elements. Immersive allows eighteen and slow camera movement. Lite turns off CSS motion, weather and dock blur. Explicit and OS reduced motion override decorative movement. Hidden pages and offscreen scenes pause. Lite still loads the active artwork. The gallery loads all four.

CSS replaced the activity entrance dependency on Motion for React. GSAP, Canvas, Three.js, React Three Fiber, Drei and GLSL would add runtime and cleanup work for effects that do not require live geometry. Rive and Lottie need a justified interactive illustration. No continuous WebGL renderer, device-pixel-ratio allocation or shader fallback is needed. Figma would help collaborative component review, Blender and Spline would help a real 3D production and Rive Editor could support a stateful mascot. None was used. Installable offline PWA behavior and drag-to-dismiss sheets were left out. Authenticated page caching and gestures that discard form data warrant separate review.

## Evidence and limitations

Chrome with synthetic PostgreSQL users. 360 × 780 touch emulation and reduced motion with axe-core 4.14.1 reported zero violations on login, signup, Home, Activities, Discover, Circle, Chats, Alerts, Profile and Settings. Additional Home and Settings scans across four worlds and both modes returned zero violations and zero active animations with reduced motion. No claim of WCAG conformance. A 320px gallery, 390px phone and 1366px desktop check showed no document overflow. Doubling root font size at 360px exposed overflow on Activities and Circle. Wrapping controls and constraining grid tracks restored 360px document width there and on Home, Settings and Alerts. Document width cannot prove every long label fits.

The recording uses Chrome screencast frames encoded at 25 fps. It shows startup, the ring, class browsing, details, creation, world changes, a simulated unavailable feed with retry and five navigation changes 65 ms apart. The final destination had one time ring. This is functional evidence only. It does not measure sustained frame rate. The capture predates the keyboard focus return patch. The [browser suite](../../scripts/browser.mjs) checks persistence, narrow layout, back navigation and keyboard focus. The original roster assertion depended on a title’s immediate parent. It now scopes Manage requests to the activity card with the expected heading.

The four WebPs each occupy under 90 KiB. One cold local recorded run reported 376,764 transferred resource bytes and 53 ms to the document load event. Lazy content can arrive later. The Activities chunk went from 49.39 kB gzip during prototyping to about 8.25 kB after moving entrances to CSS. Chunk boundaries can change. Repeated automated reloads hit the local rate limit. The final capture used an isolated fresh fixture without changing quotas. Physical battery, low-end GPU, real mobile keyboard, screen reader, Safari, real student preference and hosted latency remain unverified.

## Provisional visual scorecard

One means a blocking weakness, three means usable with material room to improve, five requires independent evidence of exceptional execution. Scores are author judgments of Phase V and this branch. No user ratings or competitor scores are implied.

|Dimension and criterion|Before → now|Evidence or uncertainty|
|---|---|---|
|Identity · recognizable motif|2 → 4|Tilted orbit from icon to timer|
|Memorability · unaided recall|2 → 3|Distinct silhouette, recall untested|
|First impression · visible purpose|3 → 4|Break choices over an illustrated entry|
|Typography · readable hierarchy|3 → 4|Display contrasts, readable body|
|Composition · primary action|3 → 4|One instrument beside or below the scene|
|Originality · product-specific form|2 → 4|Reserve-aware ring|
|Environment · depth and restraint|2 → 4|Four separately illustrated settings|
|Cohesion · end-to-end themes|3 → 4|Shared navigation, materials and glyphs|
|Animation · feedback and interruption|2 → 3|Rapid switch passes, physical smoothness unknown|
|Navigation · location and recovery|3 → 4|Labeled dock, moving marker, tested back|
|Interaction · meaningful changes|3 → 4|Time and reserve alter visible arc|
|Mobile · reach and fit|3 → 3|Narrow checks pass, hardware pending|
|Desktop · productive layout|3 → 4|Two-column Home and sidebar|
|Consistency · shared controls|3 → 3|Secondary and moderation forms retain familiar controls|
|Simplicity · decisions per task|3 → 3|Time presets remain fast, settings is long|
|Accessibility · operable paths|3 → 3|Automated and keyboard evidence only|
|Performance · cost of visuals|3 → 3|Smaller activity JS, new artwork cost|
|Emotional appeal · voluntary preference|2 → 3|Atmosphere is selectable, appeal untested|
|Daily usability · repeat tasks|3 → 3|Unchanged booking logic, no field data|
|Craft · detail across states|3 → 4|Scale, contrast, selector and focus iterations|

Release evidence stays **15/40**. [Launch gate](LAUNCH_GATE.md) remains authoritative.
