# Requirement-by-requirement review (M7)

Brief as recorded at the start of the assignment. Status: **Works** (demonstrated), **Partial** (works with a stated gap), **Unverified** (cannot be shown from here). Evidence points to tests (`tests/…`), docs or screenshots (`docs/screenshots/`).

| # | Requirement | Status | Evidence and gaps |
|---|---|---|---|
| 1 | Plot drawn on a map, any shape | **Works** | Terra Draw polygon editing; concave L, U, 5-side, 14-corner plots in `tests/unit/plan.test.ts`, `tests/unit/generate.test.ts`, screenshots 05/08. Self-crossing, under 100 m² and over 100,000 m² are rejected with a message. **Gap:** corner dragging was exercised with simulated pointer events and API-driven plots, not by hand. |
| 2 | Zone | **Partial** | Single zone ย.9, as the assignment allows ("one zone"). The primary demo block (Thonglor) was located on the annex zoning map as printed ย.9 (medium confidence, ±250 m, `docs/ZONING_VERIFICATION_ATTEMPT.md`); the former Asoke demo was found to be พ.5 and was replaced. The user confirms the zone; confirmation resets when the plot moves more than 25 m or a new plot is started. No zoning layer exists, so the tool cannot verify (D-24). |
| 3 | Road the plot faces | **Works** | Per-side Road/Neighbour with ROW 1–100 m, validated; starting assumption flagged. Multiple roads use the stricter reading (D-3). Planned-road lines are not supplied, so not applied. |
| 4 | Building type | **Works** | Condominium, hotel, office change the floor heights, open-space share, hotel and EIA gates, and the designs (browser test C; `tests/unit/m4.test.ts`). |
| 5 | Applicable rules: FAR, open space, setbacks, height | **Works** | Each shown with measured value, limit, citation and status in the grouped checklist; matrix in `docs/REGULATORY_MATRIX.md`. **Unverified:** legal correctness against BMA practice and against an approved real project (nothing was available to compare). Interpretations: `docs/TOLERANCES_AND_INTERPRETATIONS.md`. |
| 6 | Allowed buildable space | **Works** | Setback strips, buildable ground, 2:1 envelope and fire lane drawn; strips + buildable = plot area (`plan.test.ts`); region slop 2 mm conservative; Clipper2 failure fixtures. |
| 7 | At least two concept designs | **Partial** | Two distinct designs on plots that allow them (tower plus low-rise, or two low-rise when a tower is blocked). With one or none feasible, the app says so and lists the binding rules instead of inventing designs (`generate.test.ts`). Designs are single rectangular prisms. |
| 8 | Each design has a pass/fail checklist | **Works** | Four statuses only; roll-up never a plain pass because zoning is unverified. Each design passes production and independent validator; invalid variants fail in both (`generate.test.ts`). |
| 9 | Accurate to the real plot outline | **Works** | Millimetre grid, exact areas, local frame replacing UTM (area error ~0.01%). Containment tolerance 1 mm. |
| 10 | Each rule visibly changes the buildable space | **Partial** | Setbacks, open space around buildings, height plane and fire lane are visible, and selecting a checklist row highlights its restriction (setback strip per side, height envelope, fire lane, building-line band, open ground). Rules with no geometry (EIA, hotel gate, use) cannot be shown on the map and are not. |
| 11 | Floor areas add up | **Works** | Floors tab sums rounded per-floor areas to the total shown everywhere; FAR checked exactly; `plan.test.ts` re-evaluates displayed numbers. Display rounding is 0.1 m². |
| 12 | Plot in 3D among real surrounding buildings and roads | **Partial** | Detailed strip Asoke to Ekkamai: 3,795 OSM buildings, 1,042 roads; heights 63 OSM-reported, 358 from storeys, 3,374 (89%) estimated from type, in three muted shades. Anywhere else in Bangkok: the basemap's own buildings as a labelled low-detail fallback (OSM height or 5 m default shown as "height unknown"), with a notice; verified on a plot at Siam. Existing buildings under a plot are listed and removable only inside the strip. |
| 13 | Live updates, no reload | **Works** | Web Worker, 90 ms debounce, stale answers discarded (`protocol.test.ts`, browser test A: 30 edits became 1 request). Typical 30–400 ms; the 14-corner stress plot took 0.3 s in Node and about 3 s in headless Chrome under software rendering. |
| 14 | Smooth and client-ready | **Partial** | Professional layout, loading, empty, error and recalculating states, keyboard operable, axe-core scan clean after fixes. Judged visually at 1366×768, 1440×900, 1600×1000 in Chrome only. **Unverified:** Firefox, Safari, touch, screen readers, GPU-less machines. |
| 15 | Live public link | **Works** | https://plotiq-two.vercel.app, no authentication; rapid input, type changes, design switching, impossible plots and validation re-run against it. |
| 16 | Repository | **Pending** | Local git history (milestone commits); no remote configured. |
| 17 | One-pager, transcripts, setup answers, best project, about you | **Pending, the candidate's own** | Not written by the agent. This session's transcript is Part 4 material. |

## Remaining issues
- Zone is user-confirmed only; no authoritative layer.
- Nothing validated against an approved real project.
- Detailed surroundings cover one strip; single-building rectangular designs.
- The demo block is read as ย.9 from a scanned map, not verified at parcel level.
- Chrome tested only; hand-dragging of corners untested.
- Basemap relies on a free public tile service.
