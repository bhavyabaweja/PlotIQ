# PlotIQ · Bangkok Development Feasibility

**Live: https://plotiq-two.vercel.app**

Draw a plot in Bangkok, mark which sides face a road, pick a building type, and PlotIQ shows the rules of **zone ย.9** that apply, the ground and height those rules leave you, and two concept massings in 3D among real surrounding buildings, each with a pass/fail checklist. Everything recalculates live in the browser, with no server.

![Two generated designs on a demo plot](docs/screenshots/01-overview-two-designs.png)

## Features
- **Any plot shape.** Draw, then drag corners, add or delete them. Concave L, U and 14-corner plots are handled exactly.
- **Rules that change the geometry.** Setbacks per side, open space around buildings, the 2:1 road height plane and the 6 m fire lane each reshape the buildable space and are drawn as map layers.
- **Three numbers, never confused:** buildable ground (geometry only), FAR allowance (a ceiling), best generated design (not proven optimal).
- **Two concept designs** (compact tower, wide low-rise, or a mid-rise alternative) with silhouettes, floor-by-floor tables and a 35-rule checklist in four statuses: pass, fail, requires verification, not applicable.
- **Click a rule, see it on the map.** Selecting a checklist row highlights the restriction it describes.
- **Real surroundings.** OpenStreetMap buildings and roads for a 3.2 km strip from Asoke to Ekkamai, with heights labelled as OSM-reported, from storeys, or estimated from type. Elsewhere in Bangkok the basemap's own buildings appear as a clearly labelled low-detail fallback. Existing buildings on the plot can be shown as replaced.
- **Honest limits.** Zoning is confirmed by the user, never verified. 19 rules that are not modelled are listed, never shown as passed.

| Rule highlight: setback strip | Height envelope | 14-corner stress plot |
|---|---|---|
| ![](docs/screenshots/02-rule-highlight-setback.png) | ![](docs/screenshots/03-rule-highlight-height-envelope.png) | ![](docs/screenshots/04-stress-test-14-corners.png) |

| No feasible design (explained) | Empty state | Outside the detailed area (labelled fallback) |
|---|---|---|
| ![](docs/screenshots/05-no-feasible-design.png) | ![](docs/screenshots/06-empty-state.png) | ![](docs/screenshots/07-outside-detailed-area.png) |

> **Zoning limitation.** PlotIQ applies the rules of zone **ย.9 only** and has **no zoning layer**. The user confirms that the plot is in ย.9; the tool never verifies it, and the confirmation is cleared when the plot moves to a new place. No result is ever "compliant", "legal" or "approved". Concept studies only.

## Run
```powershell
npm install
npm run dev          # http://localhost:5173
npm test             # 199 tests, about a minute
npm run build        # type-check + production build into dist/
npm run preview      # serve dist/ locally
```
Node 20 or newer. No API keys. At run time the page fetches basemap tiles from `tiles.openfreemap.org` (see "External dependencies").

## How to use it
1. **Plot.** Draw on the map, or pick a demo plot (made-up shapes) or the synthetic stress test. Drag corners, click an orange midpoint to add one, right-click a corner to delete it.
2. **Sides and roads.** Each side is Road or Neighbour; roads need a right-of-way (ROW, full road width). A new plot starts with its longest side as a 16 m road, flagged as a starting assumption. Click a numbered label on the map to switch a side.
3. **Building type.** Condominium, hotel or office. Optional site facts (second road, station distance) are your statements and are never shown as verified.
4. **Read the numbers.** 1 Buildable ground (geometry), 2 FAR allowance (7 × plot, a ceiling), 3 Best generated design (not proven optimal).
5. **Compare** designs A and B, switch the 3D view, open the checklist (grouped by topic) and select a rule to see its restriction on the map.

## Architecture
```
src/engine        pure TypeScript, no UI, runs in Node tests and in the worker
  geo/            local metric frame, mm-grid snapping, exact area, regions (polygon-clipping), setback erosion
  zone/ya9.ts     every zone constant with its source
  rules/          classification, setbacks, M4 gates (fire lane, frontage, hotel, EIA), registry of rule IDs + citations
  envelope/       2:1 height plane
  feasible.ts     buildable space per building class, floor by floor
  evaluate.ts     production evaluator -> checks, figures, roll-up
  validate/       independent second implementation (shares only types) used to cross-check
  generate/       three massing strategies, pair selection, explanations
  plan.ts         the one function the Web Worker runs
src/worker        worker entry and request-id protocol (only the newest answer is applied)
src/state         worker hook, plot/side editing state
src/map           MapLibre + Terra Draw, layer data, rule-to-map highlight
src/ui            panels, checklist, results
docs/             research, regulatory matrix, technical plan, decision log, tolerances, requirement checklist
tests/            unit, property, golden fixtures
```
Key choices (full list in `docs/DECISION_LOG.md`): local transverse-Mercator frame instead of UTM (D-22); integer-millimetre geometry with exact BigInt area tests (D-22); `polygon-clipping` plus our own edge capsules after Clipper2-js proved up to 69 mm too generous (D-26); a continuous 2:1 height plane, stepped slices for drawing only (D-25); per-building classification (D-28); an independent validator that must agree with production on every generated design (D-32).

## Testing
- **199 tests.** Hand-computed rule cases with both sides of each threshold, random-plot property tests, golden Clipper2 failure cases (`tests/golden/`), generator soundness on 60 random concave plots, and deliberately invalid designs that both implementations must reject.
- **Differential check.** Every design shown has zero failures in the production evaluator and no disagreement with the independent validator.
- **Mutation checks** run by hand: changing a threshold (hotel gate, EIA units, frontage, fire lane, S14, O7, FAR, setback distances, 23 m) makes tests fail.
- **Browser checks** (Chrome, 1366×768, 1440×900, 1600×1000; dev server and production build): rapid input, building-type changes, design switching, impossible plots, validation, accessibility scan (axe-core). Screenshots in `docs/screenshots/`. The same scenarios were repeated against the public deployment.
- **Not tested:** Firefox, Safari, touch devices, screen readers, hand-dragging Terra Draw corners (simulated events only).

## Regulatory sources
Rules come from the Bangkok Comprehensive Plan B.E. 2556 as amended by BMA Ordinance B.E. 2569, the Bangkok Building Control Ordinance B.E. 2544, Ministerial Regulations 33/2535 and 55/2543, and MNRE EIA notification B.E. 2566. Each rule has an ID, a citation and a status in `docs/REGULATORY_MATRIX.md`; each check in the app shows its source. Interpretations that nobody has verified, and every numerical tolerance, are in `docs/TOLERANCES_AND_INTERPRETATIONS.md`. The BMA portals could not be reached from the research environment, so the texts were read from secondary copies of the Gazette.

## Data and attribution
- **Detailed surroundings:** © OpenStreetMap contributors, ODbL 1.0, via Overpass. A snapshot for 13.7315–13.742 N, 100.5555–100.5875 E (Asoke to Thonglor / Ekkamai, 3,795 buildings, 1,042 roads) is baked into `public/data/demo.*`; metadata and snapshot date in `demo.meta.json`.
- **Heights in the strip:** 63 buildings carry an OSM height tag; 358 are derived from storeys × 3.2 m; **3,374 (89%) are estimated from building type**. They are not surveyed.
- **Outside the strip (fallback):** the basemap's vector-tile buildings are drawn, with OSM height where tagged and otherwise a 5 m default, shown in a lighter grey as **height unknown**. A notice says so whenever a plot lies wholly or partly outside the strip. Existing buildings under the plot are not listed or removed individually there.
- Road widths are drawing widths, not legal right-of-way.
- **Basemap:** OpenFreeMap with © OpenMapTiles data from OpenStreetMap. One combined credit line is shown on the map.
- Rebuild the baked data with `npm run bake` (needs network).

## External dependencies at run time
Only `tiles.openfreemap.org` (basemap style and tiles). If it is unreachable the app shows a notice and draws on a plain background; analysis still works. Everything else is bundled. Free public service with no SLA; for production use, self-host tiles.

## Known limitations
- One zone (ย.9). Zoning is user-confirmed, never verified. The primary demo block (Thonglor) reads as ย.9 on the 2556 annex map with about ±250 m placement accuracy and medium confidence; the old Asoke demo does not (it reads พ.5). Evidence: [`docs/ZONING_VERIFICATION_ATTEMPT.md`](docs/ZONING_VERIFICATION_ATTEMPT.md). The 14-corner stress test sits at Asoke and is synthetic.
- Detailed surroundings cover one strip; elsewhere only low-detail basemap buildings with unknown heights are shown.
- Not validated against an approved real project. Rules are read from the texts available; see the interpretations list.
- Rectangular single-building prisms only; two strategies shown at a time; "best generated design" is not an optimum.
- Not modelled: parking, stairs, lifts, corridors, fire systems, room layouts, structure, basements, water-body setbacks, corner splays, wide-road permissions, planned road lines (no geometry). Listed in the app under Notes and data, never shown as passed.
- Floor heights (3.2 / 3.3 / 3.8 m) and the 1.1 m parapet are assumptions. Unit and room counts are estimates.
- Chrome-class desktop browsers with WebGL. Mobile is not designed for.
