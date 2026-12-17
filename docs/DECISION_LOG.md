# Decision log

Format: **D-n**, date, decision, why, rejected alternatives, evidence, status. Status: *decided* (owner confirmed), *proposed* (mine, awaiting review), *open*.

## Owner decisions (confirmed in chat)

| ID | Date | Decision | Notes |
|---|---|---|---|
| D-1 | 2026-12-17 | **Zone is ย.9.** | Owner finalised. Zone evidence for a specific plot is still not verified (D-9). |
| D-2 | 2026-12-17 | **All modelled floors count toward FAR** (basements, parking, plant, balconies) | Conservative. Alternative (exclude basements/parking) rejected for lack of a source. Show an "areas included" line. |
| D-3 | 2026-12-17 | **Exclude discretionary FAR bonuses**; **stricter multi-road reading** where unclear; **planned-road lines only when real geometry is supplied** | Without geometry, H7/Z14 show Requires verification. |

## Technical decisions (proposed)

### D-4 Surroundings data: pre-baked OSM, optional live refresh
- **Why:** measured on 1 km² at Asoke: 777 buildings, 41% with height or levels, 0 road widths. Overpass took 35 s and failed earlier (502/504, one empty reply).
- **Rejected:** live Overpass only (unreliable, slow); paid or proprietary building datasets (cost, licence); Overture (not tested here, no known height advantage); BMA GIS (inaccessible, licence unknown).
- **Consequence:** estimated heights are visibly marked; ROW is user input.

### D-5 Drawing: Terra Draw behind a `PlotDrawer` interface
- **Why:** supports MapLibre and polygon editing. Untested; a hand-written fallback is cheap.
- **Rejected:** maplibre-gl-draw (older, adapter-based), Leaflet.draw (wrong map library).
- **Decision point:** end of M1.

### D-6 Polygon engine: Clipper2 (`clipper2-js`) with `polygon-clipping` as test oracle. **SUPERSEDED by D-26: Clipper2-js was removed.**
- **Evidence:** exp1. Both gave 0 mismatches on six shapes and 150 random concave polygons. Clipper2 about 45 ms and polygon-clipping about 14 ms per plot. Naive half-plane offsets failed on every concave shape.
- **Why Clipper2 in the engine:** integer arithmetic (no epsilon surprises), built-in offsets and booleans.
- **Why two libraries:** the validator must not share code paths with the generator.
- **Rejected:** JSTS (could not be loaded cleanly in my test: no package entry point, `union` undefined after deep import; not evaluated on merit); Turf (float only); half-plane intersection (wrong).
- **Gotchas recorded:** Clipper2 open-path offset delta is full width; `clipper2-js` pulls Angular peer dependencies.

### D-7 Setback semantics: distance to the boundary segment, round caps
- **Meaning:** a point is buildable only if it is at least d_i from every boundary segment i, using Euclidean distance. Buildable region = plot minus union of segment buffers.
- **Why:** it is the conservative reading of "ห่างจากเขตที่ดิน ไม่น้อยกว่า". A perpendicular-to-infinite-line reading would allow building closer to the boundary near reflex corners.
- **Rejected:** mitred offsets (can exceed the distance near sharp reflex corners).
- **Open:** whether regulators measure in this way; the matrix labels it Interpretation.

### D-8 Coordinates: local transverse-Mercator frame (k = 1 at the origin), metres. **Revised 2026-12-17; supersedes the UTM choice below**
- **Revision:** the engine uses a local tmerc frame centred on the demo area (`ASOKE_ORIGIN`, 100.561 E, 13.738 N) instead of UTM 47N. UTM has scale factor about 0.99995 here (area error 0.01%); the local frame has k = 1 at the origin and is accurate to better than 1e-6 within a few km. Test `tests/unit/geo.test.ts` checks it against UTM divided by its own grid scale factor (agreement to 4 decimals) and round-trips lon/lat to 1e-11 degrees.
- **Why the reversal is cheap:** the frame is one constant per dataset, not per-plot state, so the "extra state" objection no longer applies.
- **Integer millimetres** are still used inside Clipper2 (decided at M2).
- Original text follows.

#### Original D-8 (UTM, superseded)
- **Evidence:** scale factor about 0.99995 at Asoke (area error about 0.01%).
- **Why:** one fixed CRS, standard, verifiable. Integer mm makes comparisons at 22.99 / 23.00 m and 10,000 m² exact.
- **Rejected:** per-plot local projection (extra state), spherical Mercator (area inflated about 6% at this latitude, by 1/cos²(13.7°)), geographic degrees.

### D-9 Zone verification by user confirmation, never claimed by the tool
- **Why:** BMA pages returned HTTP 403 and the browser refused the host; no authoritative layer reached. Listings disagree.
- **Behaviour:** banner "Assuming ย.9 (not verified)", tick box with sub-area, and the roll-up is capped at Requires verification until ticked.
- **Rejected:** scraping the third-party ArcGIS address (unclear status and licence); inferring from listings.

### D-10 Four statuses and no "compliant" claim
- Pass, Fail, Requires verification, Not applicable. Roll-up wording never says "compliant", "legal" or "approved". See matrix section H.

### D-11 Regimes are evaluated per design
- Low-rise (L) versus high-rise or extra-large (H) is decided from the design's own H_deck and per-building area, not selected by the user. Reason: S8-S11 apply to extra-large buildings under 23 m (confirmed in MR33 ข้อ ๒-๖ text, "อาคารสูงหรืออาคารขนาดใหญ่พิเศษ"), and extra-large is **per single building**.

### D-12 Rendering: MapLibre `fill-extrusion` only; Three.js deferred
- **Why:** per-floor extruded slices represent the rule exactly; sloped envelope shown as stacked slices. Avoids custom-layer complexity.
- **Revisit:** end of M6 if the look is not client-ready.

### D-13 Engine runs in a Web Worker and has no UI dependencies
- **Why:** live updates must not block dragging; the same code runs in Node tests. Enforced with an import-boundary lint rule.

### D-14 Rule registry tied to the matrix
- Every matrix ID is either registered with a citation or listed as `not_modelled`; a test enforces it.

### D-15 Independent validator
- Generator output is only shown if the validator (different library, point sampling) agrees. Disagreements are logged in dev mode.

### D-16 Deployment: Vercel static
- Rejected: server-side anything (no need); GitHub Pages (fine alternative if Vercel is unavailable).

### D-17 MapLibre v6 needs an explicit worker URL under Vite (decided in M1)
- **Symptom (real browser):** "Worker failed to load" and a blank map, although tiles were reachable. Network success is not proof the map works.
- **Fix:** `import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url'; setWorkerUrl(workerUrl)`. Verified in dev and in the production build (`vite preview`).

### D-18 Basemap: OpenFreeMap "liberty" style with its building layers removed (decided in M1)
- **Why remove them:** our baked, attributed surroundings replace them, so there is one visible coverage boundary and no double buildings.
- **Fallback:** if the style fetch fails the map shows a plain background and a banner says so. Verified that the style loads and renders in the browser; its terms and rate limits were not read.
- **Known noise:** the style logs warnings for missing sprite icons and three layer filters. They are harmless and come from the upstream style.

### D-19 Buildings that overlap the drawn plot are hidden and reported (decided in M1)
- **Why:** a feasibility plot is land to be redeveloped. Hiding the overlapped footprints makes the plot visible; the panel states how many were hidden and their area. Computed with `polygon-clipping` in the engine (`src/engine/geo/overlap.ts`, tested).
- **Rejected:** silently ignoring overlaps; deleting buildings from the data.

### D-20 Drawing library behaviour found by testing in a real browser (M1)
- Terra Draw listens to **pointer** events on the map canvas, not mouse events on the container.
- It rejects coordinates with more than 9 decimal places (we round).
- **Select mode does not block self-intersection by default.** We pass `ValidateNotSelfIntersecting` to both modes. With it, a drag that would create a bow-tie stops at the last valid position. The panel also reports `self-intersecting` and shows area as "not defined" for any invalid ring (defence in depth).
- Clicking an orange midpoint adds a corner; right-click on a corner deletes it. A drag that begins on a midpoint did not insert a corner in my simulated test (not investigated further).
- Remaining risk: tested with simulated pointer events and the tool's click, not with a physical mouse or touch.

### D-21 Sample plots sit on open ground found from the data
- `scripts/find-open-ground.mjs` finds rectangles with no baked building and clear of baked road widths. Samples are demo shapes; they may be parks or private land. Zoning unknown.

### D-22 Numeric policy: integer millimetres, exact areas, stated tolerances (M2)
- Every plot and floor ring is snapped to 1 mm. Areas are carried as **A2 = twice the area in mm^2** (exact integers). Area thresholds (FAR, 4.5% OSR, 30%/10% shares, 10,000 m2) are compared by exact BigInt cross-multiplication (`geqScaled`), so "exactly 7.000 x site area" passes and "+1 mm^2" fails.
- Length tolerance `EPS_M` = 0.5 mm. Height tolerance 1 mm. Buildable regions are made **2 mm conservative** (`REGION_SLOP_M`) so snapping can never leave a point closer than the rule allows; the height envelope region uses 2 mm of position = 4 mm of height.
- A floor may lie up to **1 mm** outside the plot (`CONTAIN_TOL_M`): a vertex snapped onto a diagonal plot edge can sit ~0.7 mm off the true line. Two rings in one floor may overlap by up to 0.05 m2 (grid slivers) before X1 fails. Both numbers are the same in production and the validator.
- Why: floating point cannot answer "is this exactly the limit?". The tolerances are small, named, tested, and none is hidden inside a comparison.

### D-23 Neighbour walls are assumed to have openings
- S6 (2 m up to 9 m, 3 m above) is the opening-wall figure. The matrix allows less for blank walls; with no wall or window model we use the larger value. Conservative; stated in the assumptions list.

### D-24 Zoning is "user-confirmed", never "verified"
- `ZoneState.confirmation` is `unconfirmed` or `user-confirmed`. Z2 is **always** "requires verification" with the wording "confirmed by the user; not independently verified by this tool" (or "assumed" when unconfirmed). The roll-up can therefore never be a plain pass, and the banner never says compliant, legal, approved or verified (tested).

### D-25 Height limit is a continuous plane; stepped slices are only for drawing
- The legal limit is `h(p) <= 2 * d(p)` with d the distance to the opposite road boundary, i.e. an inclined plane with slope exactly 2. Because it is linear, a floor satisfies it iff all its vertices do, so H1 is an **exact vertex test** (`limitAt`), not sampling and not steps.
- `envelopeSteps` (one slice per floor) exists to draw the envelope in 3D. Tested: every point of every stepped slice is at or below the plane, and consecutive slices move back by exactly floor-height / 2.
- Multi-road lots use the minimum plane (strict reading). The wider-road permissions of ข้อ ๔๕/๔๖ (H2, H3) are not applied and are listed as not assessed.

### D-26 Boolean engine: Clipper2-js rejected, `polygon-clipping` adopted; the validator uses no boolean library (supersedes D-6)
- **What happened.** The independent validator disagreed with production on random plots. Tracing it showed that production was wrong, not the validator. Measuring against exact segment distance over 250 random concave plots (edges with 0 to 12 m setbacks):

  | Variant | Worst shortfall | Edge checks short by > 0.5 mm |
  |---|---|---|
  | Clipper2-js `ClipperOffset` arcs + `Union` + `Difference` | 11.6 mm to 69.5 mm | 16 of 8,787 |
  | Same, own circumscribed capsules, Clipper `Union` | 11.6 mm | 16 of 8,787 |
  | Same, capsules at shifted phases | 39 mm | 52 of 7,775 |
  | Same, sequential Clipper `Difference` | 31 mm | 11 of 3,584 |
  | **`polygon-clipping` difference of capsules** | **-2 mm (safe side)** | **0 of 3,553** |

  The library also emitted a single arc vertex 7 cm inside the radius (6.430 m for a 6.5 m setback), and its `Union` dropped up to 0.10 m2 from a polygon that lay entirely inside another. Both let a "buildable" region extend into a forbidden strip. Single-stroke spot checks (4 segments, 3 radii) did not show it; only the many-plot comparison did.
- **Decision.** All booleans use `polygon-clipping` (`src/engine/geo/region.ts`). Edge buffers are built by us (`capsule`): the hull of a regular polygon *circumscribing* the setback circle at both segment ends, so the buffer always contains the true one and the region can only be too small. The step count bounds the circumscription gap at 0.5 mm. Outputs are snapped to 1 mm. `clipper2-js` was removed from the project.
- **Regression tests:** capsule contains the disc; overshoot <= 0.6 mm; 500 random concave plots with 0 to 12 m edge setbacks, shortfall <= 0.5 mm over > 5,000 edge checks.
- **Validator independence is now structural.** `validate/independent.ts` imports only the data types. Containment = every piece of every ring edge, cut at all plot-edge crossings, lies in the plot (plot is simply connected, so a contained boundary means a contained interior). Overlap and covered area = exact trapezoid strip sweep over all vertices and edge crossings. Distance = exact segment-to-segment. Tests compare the sweep to `polygon-clipping` on 120 random pairs, containment on 400, and show that mutated copies of the validator (6 m changed to 5.5 m, slope 2 to 1.9, 3 m to 2.5 m, 23 m to 24 m) are caught.
- **Consequence for the write-up.** The first version of the independent check found a real defect in a dependency that the first version of the engine trusted. That is the reason the check exists.

### D-27 Worker protocol: request ids and stale-result protection
- Every request to the engine worker carries an increasing id. `LatestOnly` (`src/worker/protocol.ts`) discards any response whose id is not the newest, so a slow earlier answer can never overwrite a newer one while the user drags a corner. Unit-tested with out-of-order completion. The worker itself is wired in M6.

### D-28 Classification is per whole building (extends D-11)
- A building is classified once, from all its floors: roof-deck height >= 23.00 m (integer mm) is high-rise; a total or single-floor area >= 10,000 m2 is extra-large. Its class sets the setbacks for **every floor** (a 3 m podium inside a 24 m tower is held to 6 m; tested). Extra-large buildings below 23 m still get the 6 m rules, per the MR33 text. Floor heights are never used to relax a setback.

### D-29 Two designs may both be low-rise
- If a high-rise is not feasible on a plot, M5 produces two distinct low-rise alternatives (different footprint strategy or typology) and says why. The regime is never forced to make the pair look varied.

### D-30 Which copy of the docs is canonical
- `docs/` in this repository is canonical. The older copies under `C:\GeneralMachines\research\` are working drafts.

### D-31 M4 rules: what is checked separately, and what a status means
- **Separate checks, never one verdict:** fire lane capacity (S9), free frontage (S18), frontage geometry (S10 `frontage`), road continuity (S10 `continuity`, a user fact), building line (S14), permeable space beside the lane (Z12), lane versus planting (S17), spacing (O7, S7). Each has its own status and its own validator counterpart.
- **High-rise and extra-large rules follow each building's own class** (D-28): in a two-building design only the tall building gets S8-S11, S18 and E8 (tested).
- **O7 is a setback term on every edge.** The generator found a 1.6 m road gap (ROW/10) that O7 forbids for buildings over 15 m. Fixed in `edgeRequirements`, mirrored in the validator, tests updated.
- **A user "yes" is never a verification.** Hotel gate, road network, continuity: "requires verification" with "not independently verified". A user "no" can fail a design (hotel above 80 rooms with both tests denied; continuity denied; second road too narrow).
- **EIA is per design.** A triggered EIA is an obligation, so "requires verification", not "fail" (departs from the matrix's pass/fail wording, because a design needing an EIA is not invalid).
- **Hotel gate bands:** estimated rooms 72 to 80 are within 10% of the gate, so an estimate cannot clear them. Exactly 80 rooms is "no gate" (strictly more than 80) but still inside the band.
- All interpretations and tolerances: `docs/TOLERANCES_AND_INTERPRETATIONS.md`.

### D-32 Generator: three strategies, two shown, none forced
- **Strategies:** *Compact tower* (high-rise regime, tallest floor count the 2:1 limit and the open-space, fire-lane and building-line rules allow), *Garden mid-rise* (most floors under a 23 m roof deck, footprint deliberately 55% of the largest allowed so open space is generous), *Wide low-rise* (4 floors, largest footprint the rules allow). Masses are rectangles aligned to a road edge, slid against the road, because a concept massing should read as a building and because it makes the area rules closed-form.
- **Selection:** build all three; keep the most different pair that is *distinct* (height differs by 25% or footprint by 30%); show two. If the tower is infeasible the pair is two low-rise designs and the reason is printed. If only one design is feasible, only that one is shown with the others' reasons. If none, nothing is invented: each strategy lists the rules that block it.
- **Every shown design passed two implementations:** the production evaluator (no `fail`) and the independent validator (no disagreement). If they ever disagree the candidate is discarded and the reason recorded.
- **Not a maximiser (user priority):** one footprint per strategy, no search over shapes. A tower is the best of the floor counts that fit. Theoretical FAR allowance (7 x site) and the achievable floor area are reported separately, with the limiting rules named per design (buildable ground, open space, FAR, lane, height limit, deliberate choices).
- **Deliberate choices that cap area:** low-rise strategies stay under 10,000 m2 so they do not become extra-large (which would add 6 m setbacks, a fire lane and frontage rules). On big plots this makes them smaller than the FAR would allow, and the report says so.
- **Cost:** 20 to 400 ms per plot in tests.

### D-33 Tolerances and interpretations are documented in one place
- `docs/TOLERANCES_AND_INTERPRETATIONS.md` lists every numerical tolerance (value, location, reason) and every regulatory interpretation that nobody has verified. The UI assumptions list is generated from the same items in M6.

### D-34 Boolean robustness
- `polygon-clipping` can throw "Unable to complete output ring" on near-degenerate input (found with a 10 km probe band mixed with metre-scale coordinates). Probe bands are now sized to the plot, and every boolean retries once with inputs snapped and nudged by 0.1 mm before raising.
- The fire-lane buffer is built from the union outline, simplified within 3 mm and buffered by r + 3 mm. This cut a worst-case buffer from 2.7 s to tens of ms without ever making the buffer smaller than the true one.

### D-35 M6 interface decisions
- **Layout:** left = inputs (zone confirmation, plot, sides and roads, building type, optional facts); centre = 3D map with layer toggles; right = results (headline numbers, two-design comparison, what limits the design, roll-up, checklist / floors / assumptions). Below 900 px wide the three stack.
- **Worker:** `src/engine/plan.ts` (`computePlan`) is the one function the worker runs; the page sends a request 90 ms after the last change and applies only the newest answer (`LatestOnly`, D-27). While a request is out the previous result stays visible, dimmed, with "Updating..." on the map. Plot sides and their labels update at once on the main thread; computed layers follow when the worker answers.
- **Layers explain the rules:** red = ground lost to setbacks (including the 1 m / 2 m open space around buildings), green = buildable ground, indigo volume = 2:1 height envelope cut to the buildable ground, amber = 6 m fire lane (high-rise designs only), teal slabs = the selected design, blue-grey/beige = OSM surroundings (beige = estimated height). Setbacks and envelope follow the selected design's class (high-rise or under 23 m), because the setback depends on the building.
- **Draw order:** translucent extrusions write depth in MapLibre, so the envelope is added after the design; the other order hid the building.
- **Regions with holes:** a region is outer rings plus clockwise holes. Layer data pairs holes with their outer ring (`polygonsOf`); the first version filled the setback strip as a solid square.
- **Side roles survive edits:** moving a corner keeps roles by index; adding or deleting a corner gives each side the spec of the old side nearest its midpoint, so both halves of a split road side stay road (`carryEdges`, tested). A new plot starts with its longest side as the road at ROW 16 m, a visible default the user must check; ROW is never read from the map.
- **Generator speed:** the first browser test of a 14-corner plot took 2.4 s: the tower search rebuilt the 2:1 envelope for every floor count. It now builds it once and tries at most 8 floor counts (lowest, highest, even steps): 0.3 s. Still not a maximiser (D-32).
- **Wording:** zone box says "Confirmed by you, not verified"; the roll-up chip is never "pass"; "FAR allowance" and "best achievable" are always shown together.

### D-36 M7 product-quality decisions
- **Name and tone:** PlotIQ, "Bangkok Development Feasibility". Wording that avoids over-claiming: "Best generated design" (not proven optimal), "No feasible design found" (the three strategies tried failed; not a proof), "OSM-reported height".
- **Three-step number flow:** buildable ground (geometry) -> FAR allowance (ceiling) -> best generated design, always together, so the envelope, the FAR ceiling and real designs are not confused.
- **Rule-to-map highlight:** selecting a checklist row draws the restriction it describes (setback strip on the side, height envelope boosted, fire-lane band, 20 m building-line band, open ground). Rules with no geometry draw only the design outline.
- **Existing buildings on the plot** are hidden as demolished, counted, and can be shown (orange) with a layer toggle.
- **Zoning confirmation is per place:** cleared when a new plot is started or the plot centroid moves more than 25 m from where it was confirmed; cannot be given before a plot exists.
- **Starting road assumption** (longest side, ROW 16 m) is shown as a visible notice until the user edits any side; ROW presets and 1-100 m validation.
- **Displayed floor area reconciles:** each floor is shown to 0.1 m² and every total on screen is the sum of those values. Rule checks keep exact areas.
- **Surroundings muted** (three grey shades by height source) so the design is the only saturated mass; one attribution line (OSM ODbL, OpenFreeMap, OpenMapTiles) with the style's own copy removed.
- **Performance:** map libraries in separate chunks and the map loaded lazily; layers panel collapsed below 1500 px width; side panels collapse to give the map the full width.
- **Bugs found by the audit:** lazy-loaded MapLibre CSS overrode the map's absolute positioning (blank map); hidden panels broke grid placement; Terra Draw threw when a half-drawn polygon was cleared.

### D-37 Demo location moved to a block read as ย.9; low-detail surroundings fallback
- **Why:** the annex map (read after M7) shows the Asoke demo in a พ.5 block, not ย.9. A second pass georeferenced the sheet from its printed UTM ticks and compared roads; a ย.9 block (printed ย.9-14) in Thonglor was found with about ±250 m placement accuracy. Evidence and confidence: `docs/ZONING_VERIFICATION_ATTEMPT.md`.
- **Demo plots** (rectangle, L, U, irregular) moved to open ground in that block. The 14-corner stress test stays at Asoke, labelled synthetic and not ย.9. The zoning claim stays "user-confirmed, not verified".
- **Baked data** is now one strip from Asoke to Ekkamai (3.2 x 1.1 km, 3,795 buildings, 1,042 roads), file prefix `demo.` instead of `asoke.`. The engine frame origin stays at Asoke: the local frame is only a metric frame, and 2 km of offset changes nothing measurable.
- **Fallback outside the strip:** the basemap's own buildings are drawn from the vector tiles, hidden inside the strip (so nothing doubles) and hidden when wholly inside the plot. OpenMapTiles gives `render_height` from the OSM height or levels tag and a default of 5 m otherwise, so 5 m shows in a lighter grey as "height unknown". Heights there are never presented as estimated from building type. A notice appears on the map and in the left panel whenever the plot lies wholly or partly outside the strip.
- **Not done:** per-building replacement for fallback buildings (partly overlapped ones stay visible); roads outside the strip are the basemap's drawing, not the baked widths.

## Assumptions list (to display in the UI)
1. Zone is ย.9 and the user confirmed the sub-area.
2. Ground is flat; ground and road level equal 0.
3. Floor heights: condo 3.2 m, hotel 3.3 m, office 3.8 m; parapet 1.1 m counted in the 2:1 test, excluded from H_deck.
4. All modelled floors count toward FAR.
5. ROW is the user's value for each frontage road.
6. Estimated heights of surroundings are not measurements.
7. Permeable open-space base is the stricter reading (O8).
8. Unit and room counts are estimates from GFA.

## Rejected alternatives, summarised
Live-only Overpass; Overture-only; BMA GIS scraping; JSTS; Turf-in-engine; Three.js now; maplibre-gl-draw; server backend; per-plot projection; half-plane offset; counting only permitted floors toward FAR; inferring zone from listings.

## Open decisions
- Demo plot and its zone evidence (owner).
- Whether to include the office type (feasible; cut-list item).
- Acceptable form of "real-plot validation" (technical plan section 9).
