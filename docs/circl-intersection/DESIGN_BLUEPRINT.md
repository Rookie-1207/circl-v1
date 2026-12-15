# Circl Intersection · Find your people. Make it happen.

A student should be able to look for company before committing to a venue or becoming a host. The first decision on Home is what to do. The second is when and with how many people. Searching keeps the optional note on the device. Publishing shares it. Interest opens a consent decision. Only booking reserves a place.

[Watch the phone journey](tour.mp4) · [Checks and comparisons](TEST_RESULTS.md) · [Engineering guide](TECHNICAL_OWNERSHIP_GUIDE.md) · [Release decision](LAUNCH_READINESS.md) · [Preservation map](FEATURE_PRESERVATION_MATRIX.md)

<img src="after/new-dashboard.png" width="285" alt="Intention controls above TimeFit"> <img src="after/interest.png" width="285" alt="A contextual request sent"> <img src="after/studio.png" width="285" alt="Appearance settings">

## Art direction

The [Swiss National Library's account of Zurich concrete art](https://www.nb.admin.ch/en/the-zurich-concretists) informed the repeated geometry. [Vitsœ](https://www.vitsoe.com/rw/about) informed the restraint around controls. The [OP–1 field guide](https://teenage.engineering/downloads/op-1/field) suggested making each control legible in context. The design uses original paths. No scenery, face ranking or decorative popularity scores. [CampusWeb](https://github.com/CampusDataSRM/campusweb/blob/v1.0.0/docs/campusweb_documentation.md) and [GradeX](https://github.com/StarkAg/GradeX) provide student utility context. The open question is whether a stranger with overlapping intent is more useful than asking classmates in a group chat.

Geist carries controls, [Instrument Serif](https://fontsource.org/fonts/instrument-serif/about) marks the change of voice in the heading and IBM Plex Mono sets small labels. Latin files and licenses ship locally. Other scripts fall back to the device. The intersecting mark also appears in the favicon and install icons.

## Material and control system

The first three tokens in each palette represent background, raised surface and text. The fourth is the original accent. See [paint](../../artifacts/circl/src/components/world-config.ts) for secondary, border, destructive and focus colors. Components consume HSL variables on the document root, including portaled sheets.

|Material|Background|Surface|Text|Accent|Example|
|---|---|---|---|---|---|
|Forma|#F1EEE4|#FAF8F0|#282921|#B34530|[Intersections](after/FormaIntersections.png)|
|Monolith|#151613|#252720|#F1EFE6|#DADDCA|[Orbit](after/MonolithOrbit.png)|
|Cobalt|#232D83|#303D96|#F1F0E8|#D7E8A9|[Flow](after/CobaltFlow.png)|
|Mineral|#D8DFD1|#EAF0E5|#253B2E|#355945|[Topology](after/MineralTopology.png) and [Topographical](after/MineralTopographical.png)|

Examples also vary finishes. Settings → Appearance previews locally. Apply saves browser storage per account. Cancel discards a draft. Restore defaults then apply returns to Forma, Intersections, intensity 65, Hybrid, Original, Comfortable, Subtle and Auto. Light and dark selections can follow system preference. Old dark and system settings have migration paths. Old artwork and exact accent swatches are retired. Preferences do not synchronize between devices.

- Intensity 0 removes the print. 100 uses full opacity. Surface choices are Hybrid, Editorial and Sculptural. Original, Cobalt, Moss and Amber tune the accent. Compact reduces spacing.
- [Print and Gallery](../../artifacts/circl/src/components/worlds.tsx) use an SVG viewBox of 300 × 180. Intersections crosses two ellipse families. Orbit rotates ellipses with marker dots. Flow fans cubic curves. Topology twists nested squares. Topographical samples 96 angles for each closed contour around two centers. Seeded third, fifth and ninth harmonics perturb radius. Every fifth contour has extra weight. Category length seeds Home so some categories share a print. This encodes no location or student data.
- Lite uses 10 lines per family. Balanced and Immersive currently share 22. Auto chooses Lite on reported data saving or two or fewer threads. Memoization avoids rebuilding paths on unrelated parent renders.
- [Motion and layout](../../artifacts/circl/src/worlds.css) use a 6px entry translation, 170ms default tempo, 330ms Full and 320ms ink entry. Full adds a seven-second alternating drift. Hidden tabs and offscreen groups pause. Reduced, Lite and OS reduced motion suppress animation. A publication ripple follows server success. No interaction depends on reading the graphic.
- The dock keeps Home, Discover, Plans, Circle and Inbox within reach. Profile, alerts and settings are secondary. Home stacks with bottom safe area clearance on phones. At 1100px it puts intentions and break planning side by side. [Desktop example](after/desktop.png).

## Interaction boundaries

[Intentions](../../artifacts/circl/src/components/intentions.tsx) uses category glyphs, a short note, time, party size, an audience disclosure, status region and a result list. Today ends at local midnight. Right now and picked starts cover two hours. Weekend ends Monday. Flexible covers seven days. The server limits the horizon to 31 days. Empty results leave publishing and hosting available. Existing activities in the loaded feed are suggested by start and category. Check details before committing.

Circle still uses lists for requests and contacts. Chat can compose a proposed time and place for deliberate sending. A proposal does not create an event. Plans retains host review, immediate admission where enabled, protected venue and cancellation. A host can now reserve room for just one guest. TimeFit and the private timetable remain independent tools. The design stops short of shared voting, automatic group formation and a spatial relationship map. Login, Home and Settings carry the most original composition. Several secondary screens still use the earlier card structure.
