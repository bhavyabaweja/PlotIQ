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

### D-6 Polygon engine: Clipper2 (`clipper2-js`) with `polygon-clipping` as test oracle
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
