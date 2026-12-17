# Numerical tolerances and unverified interpretations

Nothing here is legal advice. Every item in part B is a place where this tool reads a regulation, or fills a gap in it, in a way nobody has verified with the authority. The UI lists the same items as assumptions.

## A. Numerical tolerances (all in code, all tested)

| Name | Value | Where | Why |
|---|---|---|---|
| Grid | 1 mm | `geo/mm.ts` | All geometry is snapped to integer millimetres; areas are exact integers (A2 = 2 x area in mm2). |
| Length tolerance `EPS_M` | 0.5 mm | `geo/mm.ts` | A setback or distance check passes if it is short by less than this. |
| Region slop `REGION_SLOP_M` | 2 mm | `geo/mm.ts` | Buildable regions are 2 mm smaller than exact, so snapping can never put a point inside a forbidden strip. Measured worst shortfall over 500 random plots: below 0.5 mm. |
| Capsule circumscription | <= 0.5 mm | `geo/offset.ts` | The setback buffer is a polygon that contains the true circle, never smaller. |
| Envelope slop | 2 mm position = 4 mm height | `envelope/envelope.ts` | Same reason, for the 2:1 limit. |
| Height tolerance | 1 mm | `evaluate.ts` (`HEIGHT_EPS_M`) | 2:1 check passes if no more than 1 mm over. |
| Containment `CONTAIN_TOL_M` | 1 mm | `geo/mm.ts`; validator | A floor may lie this far outside the plot (a vertex snapped onto a diagonal edge reaches ~0.7 mm). |
| Overlap `OVERLAP_TOL_M2` | 0.05 m2 | `geo/mm.ts`; validator | Two rings of one floor may overlap by this before integrity fails (grid slivers along a shared edge). |
| Area comparisons | exact | `geo/mm.ts` `geqScaled` | FAR, OSR, shares, 10,000 m2: integer cross-multiplication, no tolerance. |
| Classification | exact | `rules/classify.ts` | 23.00 m and 10,000 m2 compared in integer mm / exact area. |
| Fire-lane buffer gap | <= 5 mm | `rules/access.ts` `BUFFER_GAP_M` | Lane AREA is a slight overestimate (stricter for the permeable check). |
| Outline simplification | 3 mm | `rules/access.ts` | The outline is simplified before buffering and the radius widened by the same 3 mm, so the buffer still contains the true one. |
| Lane reach | 0.5 mm | `rules/access.ts` | Whether the 6 m band fits uses exact distances, not the polygon. |
| Free-frontage probe `STRIP_TOL_M` | 12 mm | `rules/access.ts` | The probe strip lies 4 mm inside the edge and the buffer overshoots by up to 5 mm. A frontage blocked by less than 12 mm is not detected. |
| Building-line band | +1 mm | `rules/access.ts` `BAND_TOL_M` | "Within 20 m" is inclusive. |
| Estimates | 10% (units, rooms), 15% (area) | `rules/m4.ts` | Within these bands of an EIA or hotel threshold the estimate cannot decide: requires verification. |
| Generator area margin | 0.1% | `generate/generate.ts` | Footprints are snapped to the grid; closed-form area limits are tightened so the exact check still passes. |
| Generator shrink | 3%, 6%, 10%, 15% | `generate/generate.ts` | If only an area rule fails by rounding, the footprint is shrunk a few times; plot-level failures are never "fixed" by shrinking. |
| Boolean retry | 0.1 mm | `geo/region.ts` | `polygon-clipping` can throw on near-degenerate input; one retry with inputs nudged by 0.1 mm, then the error is raised. |

## B. Regulatory interpretations not verified

Zone ย.9 itself is **user-confirmed, never verified** (D-24). Floor areas include every modelled floor (D-2). FAR bonuses are excluded.

1. **Hotel counts as residential** for the 30% open-space share (matrix O4). The regulation text names "residential"; hotels are not clearly in or out.
2. **Neighbour walls have openings** (S6: 2 m / 3 m). Blank walls may need less; there is no wall model.
3. **Several roads: the strictest reading** (H8). The wider-road permissions of MR 55 ข้อ ๔๕-๔๖ (H2, H3) are not applied.
4. **Planned road lines apply only if geometry is supplied** (D-3). Their effect on the height limit (H7) is not applied.
5. **O7 (open space around buildings: 1 m up to 15 m, 2 m above) is applied on every plot edge, roads included**, as one more term in the setback. The Ordinance text speaks of space "around" buildings; whether the road side counts is not checked. This is the stricter reading.
6. **S9 fire lane:** a 6 m clear band around the building must fit inside the plot. That shows space exists, not that a surfaced road exists, so the status is always "requires verification" when it fits. The lane is assumed to occupy the whole 6 m band beside the building (an upper bound on paving).
7. **S10 frontage:** "plot side of 12 m or more" is read as one whole plot edge of at least 12 m on a road tagged with ROW >= 10 m (>= 18 m above 30,000 m2 of building area). **Continuity to a second road is a network fact the tool cannot know**; the user states it, and it is never shown as verified.
8. **S18 entry strip:** read as a stretch of the frontage edge of at least 12 m that stays at least 6 m from the building. The matrix gives the intent, not a drawing.
9. **S14 building line:** read as the width, projected on the road edge, of the part of the building within 20 m of the road, which must exceed 1/8 of the plot perimeter. The Ordinance (ข้อ ๕๓) wording is short; another reading could count the ground floor only.
10. **Z4 hotel gate** (more than 80 rooms): the number of rooms is an estimate (65% of floor area / 32 m2 per room). A user statement that the station or road-network test is met leaves the result at "requires verification". The tool has no station data (Z8) and no road-network data (Z7).
11. **E1-E3 EIA:** "usable area" is not captured; floor area is used as a proxy. A triggered EIA is reported as "requires verification" (an obligation, not a failure of the design), not as "fail".
12. **Z6 office gate:** operating area is not modelled; floor area is used as an upper bound.
13. **Z12 permeable space:** at least half the actual open space must be planted and permeable. The fire lane is paved, so it reduces what is available. Whether planted area under a lane edge, a drop-off or parking counts is unknown. "Requires verification" is the best this tool says when space exists; "fail" only when the lane alone makes 50% impossible.
14. **Floor heights** (condo 3.2 m, hotel 3.3 m, office 3.8 m) and the **1.1 m parapet** are configurable assumptions, not legal values.
15. **Unit and room counts** are estimates from floor area (condo 80% efficiency / 35 m2; hotel 65% / 32 m2).
16. **Not modelled at all** (never a pass): N1-N7, parking, stairs, lifts, corridors, fire systems, room sizes, daylight, structure, basements (E5-E8), spacing tiers between buildings (S7), canal and roadside strips (Z13), water-body setbacks (S15), corner splays (S16).
17. **Not validated against an approved real project.** Evidence is hand-computed cases, thresholds tested on both sides, a second implementation that shares no geometry code, and random-plot differential tests.
