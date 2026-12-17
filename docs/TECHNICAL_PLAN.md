# Technical plan: Bangkok ย.9 plot-feasibility and 3D massing tool

Status: **for review, nothing built.** 2026-12-17. Rules live in [REGULATORY_MATRIX.md](REGULATORY_MATRIX.md) (IDs such as Z9, O4, S8 are cited below). Choices and rejected options are in [DECISION_LOG.md](DECISION_LOG.md) (D-numbers).

Clock: started 16 Dec 17:25 UTC, deadline 18 Dec 17:25 UTC. At the last check (16 Dec 18:30 UTC) 46 h 54 m remained. I can no longer query the server, so track time yourself.

---

## 1. What was measured in the feasibility experiments

Scripts: `research/experiments/`. Everything below was run, not assumed.

### 1.1 Setback erosion on concave plots (exp1)
Task: given a plot polygon with a different setback on each edge, find the region where every point is at least d_i from edge i. Ground truth: ~15,000 random points per shape, with the exact point-to-segment distance. Points within 5 cm of the limit are ignored.

| Method | Rect, L, U, dumbbell, thin, tiny | 150 random concave polygons (8-47 vertices) |
|---|---|---|
| **Clipper2** (`clipper2-js`): buffer each edge as a segment with round caps, union, subtract from plot | 0 mismatches on all six | 0 exceptions, 0 mismatched runs, **~45 ms average** |
| **polygon-clipping** (float): same method, hand-built stadiums | 0 mismatches on all six | 0 exceptions, 0 mismatched runs, **~14 ms average** |
| Naive "offset each edge as a half-plane and intersect" | **Wrong on every concave shape** (L, U and dumbbell return empty when buildable land exists; 4-23% of points misclassified) | not run |
| JSTS | Did not run: v2.12 has no package entry point, and the deep-import workaround left `union` undefined. **Not evaluated, not rejected on merit.** | n/a |

Findings:
- The segment-buffer method is correct and handles **disconnected** results (U and dumbbell give 2 parts) and **empty** results (thin, tiny give 0 parts).
- Clipper2's open-path offset takes the *full width* as its delta, so my first run used half the setback and every shape failed until I doubled it. This is a trap that needs a unit test.
- Round caps are the legally conservative reading ("no part of the building nearer than d to the boundary"). The reading is recorded as D-7. At a reflex plot corner the buildable boundary is an arc.
- `clipper2-js` pulls Angular as a peer dependency by default. Install with `--legacy-peer-deps` or an override.

### 1.2 Height envelope by floor, projection, OSM parsing (exp3)
- **Envelope slicing works.** For a 40 x 30 m plot on a road with a 12 m ROW and a 2 m front setback, each floor is the buildable area intersected with the half-plane y >= top/2 - 12 (distance to the opposite boundary at y = -12). Floors 1-8 keep the full 850 m2; floor 16 keeps 456 m2; floor 24 keeps 20 m2; floor 25 is empty. Summed GFA is 13,654 m2, **FAR 11.4**. So the envelope alone permits more than ย.9's 7:1. The FAR cap, not the 2:1 line, will often be the binding rule, and the tool must say which one binds.
- **Projection:** UTM zone 47N (EPSG:32647) at Asoke has scale factor about 0.99995, so area error is about 0.01%. Proj4js round-trips cleanly. A local transverse Mercator also works. Decision D-8 uses UTM 47N for everything.
- **Footprint parsing:** all 777 OSM buildings in the sample came back as closed rings. Median 265 m2, 95th percentile 1,773 m2, max 9,194 m2. The query used ways only; **multipolygon relations (courtyards, large complexes) are not included and must be added.**

### 1.3 Real data availability, around Asoke (13.734-13.742 N, 100.556-100.566 E)
Source: Overpass (overpass-api.de). The request took 35 s and returned 793 KB.

| Item | Result |
|---|---|
| Buildings | **777** |
| Roads | **396** ways (highway classes listed in the script) |
| Buildings with `height` | 53 (6.8%) |
| Buildings with `building:levels` | 315 (40.5%) |
| Buildings with either | **317 (40.8%)**. The other 59% need an estimate |
| Roads with a `width` tag | **0.** Right-of-way does not exist in OSM here |
| Roads with `lanes` | 55 |
| Most common building values | `yes` 409, `house` 136, `commercial` 104, `apartments` 50, `hotel` 16 |

Consequences: heights are a mix of tagged and estimated values and the UI must show which is which. ROW must be a user input per frontage road. Overpass is slow and was unreliable earlier (502/504, one empty reply), so the demo area is **pre-baked** and runtime fetching is a refresh with fallback (D-4).

### 1.4 Basemap
`https://tiles.openfreemap.org/styles/liberty` returned a valid MapLibre style (HTTP 200) and the tile description lists current planet tiles. Free, no key. Not yet rendered in a browser. Terms and rate limits not read. To be verified in milestone M1.

### 1.5 Not tested
- **Terra Draw** and **MapLibre fill-extrusion** need a browser. First task of M1, as a spike with a pass/fail criterion (6.3).
- **Zone evidence for a plot.** The three BMA pages returned HTTP 403 to an automated fetch and the built-in browser refused the host. **I could not verify any plot's zoning.** The tool will ask the user to confirm the zone (D-9).

---

## 2. Stack evaluation

| Choice | Verdict | Why, and what would change my mind |
|---|---|---|
| React + TypeScript + Vite | **Accept** | Strong types matter for a rule engine; Vite gives instant dev reload and a static build. Svelte would be lighter, but no benefit offsets switching cost. |
| MapLibre GL JS | **Accept, and use it for 3D too** | `fill-extrusion` gives base height and top height per feature. A massing can be drawn as one extruded feature per floor, surroundings as extruded footprints. It handles the camera, tiles and picking. |
| Three.js | **Defer.** | The envelope is a sloped plane, which `fill-extrusion` cannot draw (prisms only). Show it as stacked per-floor slices, which is what the rule actually evaluates. Switch to a MapLibre custom layer with Three.js only if the slice look fails the client-ready test at M6. |
| Terra Draw | **Accept, behind an interface** | Supports MapLibre, polygon draw, select and edit. It is young; I have not run it. Wrap it in a `PlotDrawer` interface so a hand-written fallback (click to add vertices, drag to edit) can replace it in under half a day. Own validation is needed anyway: self-intersection, too few vertices, area bounds. |
| OpenStreetMap | **Accept as the surroundings source, pre-baked** | Measured (1.3). No alternative with better Bangkok height coverage was verified. Overture was not tested here. |
| OpenFreeMap tiles | **Accept for the basemap, verify at M1** | Free, no key. Fallback: plain background with only our data. |
| Proj4js | **Accept** | Fixed CRS (UTM 47N). Tiny. |
| Polygon clipping | ~~Clipper2 as the engine, `polygon-clipping` as oracle~~ **Superseded by D-26: `polygon-clipping` is the engine; Clipper2-js was removed after it produced setback regions up to 4 cm too generous. The validator uses no boolean library.** Original rationale: | Both passed exp1. Clipper2 has built-in offsetting and integer robustness; polygon-clipping is faster here but has no offset. Using two implementations gives a differential test (D-6). |
| Turf | **Avoid in the engine** | Float-only, unnecessary weight. Fine in UI helpers. |
| Earcut | **Not needed** | MapLibre triangulates extrusions itself. |
| Vitest | **Accept** | Native to Vite, runs the engine in Node. |
| fast-check | **Add** | Property tests on random polygons. |
| Vercel | **Accept** | Static deploy, zero config. Alternative: GitHub Pages. |
| Web Worker | **Add** | Engine runs in a worker so dragging stays at 60 fps. Engine is pure TypeScript, so it runs in Node tests and the worker unchanged. |

Rejected: Mapbox GL (token and licence), Cesium (heavy), deck.gl (extra layer for no gain), a server (no need; static is faster to ship and cannot go down).

---

## 3. Architecture

```
┌────────────────────────── browser ──────────────────────────┐
│  UI (React)                                                  │
│   MapView ─ draw plot ─ edge roles/ROW ─ controls ─ report   │
│        │ state (plot, roads, type, assumptions)              │
│        ▼                                                     │
│  EngineClient ──postMessage──▶ Worker ──▶ ENGINE (pure TS)   │
│        ◀──────────── results ────────────                    │
│                                                              │
│  DataLayer: baked GeoJSON ▶ (optional) Overpass refresh      │
└──────────────────────────────────────────────────────────────┘
ENGINE has no DOM, no map, no React. Node tests import it directly.
```

Engine pipeline for one input state:

1. **Normalise:** project to UTM 47N, validate plot (simple ring, ≥3 vertices, area bounds), orient CCW, snap to integer millimetres.
2. **Rule context:** resolve zone constants (ย.9: FAR 7, OSR 4.5%), type, per-edge roles and ROW.
3. **Zone and use gates:** Z3-Z8, Z10.
4. **Setback region** per regime (4.1).
5. **Height envelope** per floor (4.2).
6. **Generate designs** (4.3).
7. **Validate each design independently** (4.4).
8. **Report:** per-rule status, binding constraints, EIA flags, assumptions list.

### 3.1 Folder structure

```
bangkok-massing/
  README.md                  # setup, scope, what is and is not verified
  docs/
    DECISION_LOG.md  REGULATORY_MATRIX.md  RESEARCH_REPORT.md  ONE_PAGER.md
  data/
    baked/asoke.buildings.geojson  asoke.roads.geojson  asoke.meta.json
    zone/ya9.json            # constants with citations
  scripts/
    fetch-osm.mjs            # Overpass with User-Agent, retry, mirrors
    bake-surroundings.mjs    # parse tags, estimate heights, write GeoJSON
  src/
    engine/                  # NO UI imports (lint-enforced)
      geo/                   # crs.ts, polygon.ts, offset.ts, sample.ts
      model/                 # types.ts (Plot, Edge, Road, Design, Check...)
      zone/                  # ya9.ts, uses.ts
      rules/                 # one file per matrix row group
        registry.ts          # id, citation, applies(), evaluate()
        far-osr.ts  open-space.ts  setbacks.ts  height.ts
        highrise.ts  eia.ts  gates.ts  unverified.ts
      envelope/              # regime.ts, floors.ts, slice.ts
      generate/              # lowrise.ts, tower.ts, fit.ts
      validate/              # independent.ts (uses polygon-clipping + sampling)
      report/                # statuses.ts, rollup.ts
    worker/engine.worker.ts  client.ts
    data/                    # loaders, height estimation, Overpass refresh
    map/                     # MapView, layers, PlotDrawer (Terra Draw)
    ui/                      # panels, checklist, tooltips, assumptions
  tests/
    unit/  property/  golden/  differential/
  vite.config.ts  vitest.config.ts  tsconfig.json  eslint config
```

### 3.2 Data models (TypeScript, simplified)

```ts
type Status = 'pass' | 'fail' | 'requires_verification' | 'not_applicable';

interface Plot {
  ring: Pt[];                 // metres, UTM 47N, CCW, simple
  edges: Edge[];              // edges[i] = ring[i] -> ring[i+1]
  zone: { id: 'ya9'; confirmedByUser: boolean; subArea?: string };
}
interface Edge {
  role: 'road' | 'neighbour' | 'water';
  roadId?: string;            // link to a Road
}
interface Road {
  id: string;
  rowM: number;               // right-of-way, user input
  rowSource: 'user' | 'default';
  oppositeLine: Line;         // far boundary, derived from edge + ROW, editable
  plannedLine?: Line;         // only when real geometry is supplied (D-10)
}
type BuildingType = 'condo' | 'hotel' | 'office';

interface Floor { index: number; z0: number; z1: number; ring: Pt[][]; use: 'main'|'podium'|'parking'; }
interface Design {
  id: string; name: string; type: BuildingType;
  buildings: { id: string; floors: Floor[]; basement?: Pt[][]; parapet: number }[];
  assumptions: Assumption[];  // floor height, efficiency, unit size, ...
}
interface CheckResult {
  ruleId: string;             // matches REGULATORY_MATRIX id
  status: Status;
  measured?: number; limit?: number; unit?: string;
  message: string;            // plain language
  citation: string;           // clause and instrument
  inputsUsed: string[];       // which user inputs mattered
}
interface Report { designId: string; checks: CheckResult[]; rollup: Status; binding: string[]; }
```

### 3.3 Rule registry
Each rule is a pure function `(ctx, design) -> CheckResult[]` registered with its matrix ID and citation. A test asserts every ID in the matrix is registered or explicitly listed as `not_modelled`, so the matrix and the code cannot drift.

---

## 4. Geometry algorithms

### 4.1 Buildable region (low-rise and high-rise regimes evaluated separately)
Per plot edge i the required distance is `d_i = max(applicable rules)`, depending on regime:
- **Regime L (low-rise):** H_deck < 23 m **and** every building < 10,000 m2 (S12). Road edge: S1-S4 by ROW. Neighbour edge: S6 (2 m or 3 m; 2 m is used for floors up to 9 m and 3 m above, so the region is **per height band**). Z13 strip, S15 water edge.
- **Regime H (high-rise or extra-large):** all edges `max(d_i, 6.00)` (S8). Plus S9 fire-lane ring, S10 frontage, S11.
- Regimes are not chosen by the user. For each candidate design the tool computes H_deck and building areas, then **evaluates under the regime the design falls in**. The generator produces one design that stays inside L and one that deliberately uses H.

Algorithm (D-7): `region = plot − ⋃ buffer(edge_i, d_i)` with round caps in integer millimetres. Output is a list of polygons (possibly several, possibly none). Disconnected parts are reported to the user. An empty region produces a clear message naming the edge that exhausts the plot.

### 4.2 Height envelope, floor by floor
- For floor k with slab top `z_k = k * floorHeight`, the 2:1 rule allows a plan point p only if `z_k + parapet <= 2 * d_r(p)`.
- For road r the condition `2*d_r(p) >= z` is the half-plane `signedDist(p, oppositeLine_r) >= z/2`.
- **Multi-road (matrix H8):** default strict mode = intersection of the half-planes of **every** road. The literal "nearest road per point" reading is also computed (partition by nearest road) and displayed as a comparison. Where the roads are unequal and ≤60 m apart, ข้อ ๔๕/๔๖ (H2, H3) are applied by using the wider road only.
- **Planned road (H7, Z14):** applied only when `plannedLine` geometry exists. Otherwise reported as Requires verification.
- `R_k = BuildableRegion(regime(z_k)) ∩ EnvelopeSlice(z_k)`. Regime for slice k may be the building's final regime, so the generator iterates once if a candidate crosses 23 m.
- Both heights are stored: `H_deck` (to the roof slab, for the 23 m test) and `H_top` (to the highest part, excluding separate roof structures, for the 2:1 test).

### 4.3 Open-space accounting
- `C = ⋃ over all floors, all buildings, of floor polygons` (outer edge, including balconies and cantilevers). `O_act = A − C` (O5).
- `O_req` per O4 (type-specific). Fail if `O_act < O_req`.
- Fire lane polygon (S9) is computed from the footprint: ring of width 6 m around the building inside the plot, intersect connected components, test connection to the frontage strip (S18). It counts toward `O_act` but is subtracted from the permeable area (O8).
- Permeable base is shown both ways (O8) and the stricter drives Pass/Fail.

### 4.4 FAR and floor areas
`G = Σ floor area` over all modelled floors of all buildings (decision: all modelled floors count). Floor area of a floor is the polygon area in mm, so floors sum exactly to G; the report prints the same integers it adds up. FAR = G / A where A is the plot area as drawn.

### 4.5 Design generation strategy
Two designs, genuinely different in regime, form and trade-off. The generator searches; it never certifies.

| | **Design A: low-rise perimeter block** | **Design B: slender tower on podium** |
|---|---|---|
| Regime | L: H_deck < 23 m, each building < 10,000 m2 | H: ≥23 m (high-rise rules apply) |
| Form | Fills the buildable region as a slab or L/U block, 6-7 storeys, envelope clips upper floors | Podium (low floors) plus one tower footprint on the widest inscribed rectangle/circle, set back 6 m on all sides |
| Binding rule | Usually height (23 m cap) and open space | FAR and the 6 m zone plus fire lane |
| Open space | Courtyard or rear yard | Large unbuilt area, mostly ground-level |
| Fit method | Largest inscribed oriented rectangle(s) by sampling orientations and grid search, then boolean with `R_k` | Same, plus a podium from `R` for floors under 23 m |

Search: for orientation θ in 0..180° (step 5°, refine 1°), for the buildable region find the maximum-area axis-aligned rectangle in the rotated frame (grid raster at 0.5 m, histogram method), score by GFA subject to constraints. Complexity is small at plot sizes of 500-5,000 m2. Concave or disconnected regions are handled by working on each part, then combining at most N parts.

Building types change the *inputs*, not the engine: floor height (condo 3.2 m, hotel 3.3 m, office 3.8 m, all editable assumptions), efficiency, unit or room estimate, open-space rule (O1 vs O3), gates (Z4-Z6) and EIA flags (E1-E3).

### 4.6 Independent validation
`validate/independent.ts` shares **no geometry code** with `generate/`:
- uses `polygon-clipping` instead of Clipper2;
- recomputes setback compliance by **point sampling on the design's edges and vertices** against exact point-to-segment distances (the exp1 oracle);
- recomputes envelope compliance on vertices and sampled interior points;
- recomputes G, C, O_act from scratch.
The report only shows results from the validator. If generator and validator disagree on a design, the design is dropped and the disagreement is logged in dev mode.

---

## 5. Map data strategy
1. **Pre-bake** (script): Overpass for the demo bbox (with User-Agent and mirror fallback), including **building ways and multipolygon relations** and highway ways. Normalise to GeoJSON with fields `{ heightM, heightSource: 'tag' | 'levels' | 'estimated', levels, type }`.
2. **Height estimation order:** `height` tag → `building:levels` × 3.2 m → type default (house 7 m, apartments/commercial 15 m, yes 12 m) marked `estimated`. In the UI, estimated heights get a different colour or hatch, a legend, and a statistic ("41% of surroundings have tagged heights").
3. **Runtime:** map shows baked data instantly; "Refresh from OpenStreetMap" re-queries Overpass for the current view in the background, with timeout and fallback to baked data. Cache in IndexedDB.
4. **Roads:** drawn as extruded ground ribbons with width from `width` tag, else `lanes` × 3.2, else by class. ROW for the **plot's own frontage roads** is a required user input with an editable default, never silently assumed.
5. **Attribution:** "© OpenStreetMap contributors" (ODbL), OpenFreeMap and OpenMapTiles credits.
6. **Zone:** user selects "I have confirmed this plot is in ย.9 (sub-area ____)". Until ticked, everything is labelled "assuming ย.9". No zone polygon is drawn unless verified data is obtained.

---

## 6. Testing approach

| Layer | What | Tooling |
|---|---|---|
| Unit | Each matrix row, both sides of each boundary: 22.99 / 23.00 m, 9,999.99 / 10,000.00 m2, ROW 9.99 / 10 / 20 / 20.01, rooms 79/80/81, area 29,999 / 30,001 | Vitest |
| Golden | 6-8 hand-computed plots (rectangle, L, U, corner, flag lot, triangle, thin sliver): setbacks, envelope heights per floor, G, C, O_req, O_act. Hand calculations kept in a spreadsheet and CSV | Vitest |
| Property | Random simple polygons: region ⊂ plot; every vertex ≥ its edge distance; floors sum to G; no floor above envelope; generator output passes validator | fast-check |
| Differential | Clipper2 result vs polygon-clipping vs sampled oracle on 200 random plots (exp1 promoted to a test) | Vitest |
| Regression of traps | Clipper2 open-path delta doubling; empty and disconnected regions; unclosed rings | Vitest |
| Rule coverage | Every matrix ID registered or `not_modelled` | Vitest |
| UI smoke | Draw plot, change ROW, switch type, results update without reload; no console errors | Playwright (one spec) |
| Performance | Engine time for 50-vertex plot, 2 designs, 30 floors; target < 200 ms in worker; frame rate while dragging a vertex | Vitest bench, manual |

Real-plot check: compare against one public EIA or planning document for a ย.9 project. Not located; if none is found, the write-up must say validation is by hand-computed cases and clause tests, not by an external real project.

---

## 7. Milestones and commit checkpoints

Time is the constraint (deadline 18 Dec 17:25 UTC). Build order puts the engine first because correctness is the quality bar and it needs no UI. Budgets are working-time estimates, not promises.

| # | Milestone | Done when | Budget | Commit checkpoint |
|---|---|---|---|---|
| M0 | Repo skeleton | Vite + React + TS, Vitest, lint, CI-less; docs and experiments copied in | 0.5 h | `chore: scaffold project, docs, experiments` |
| M1 | Map spike | MapLibre renders basemap + baked buildings extruded; Terra Draw draws, edits, deletes a polygon; decide D-5 (Terra Draw vs fallback) | 1.5 h | `feat(map): basemap, extruded surroundings, polygon drawing` |
| M2 | Geometry core | CRS, polygon validate, per-edge erosion, area, with differential tests passing | 2 h | `feat(engine): geometry core and setback erosion with oracle tests` |
| M3 | Rules, part 1 | Zone constants, FAR/OSR, open space, height envelope per floor; statuses model; unit tests at boundaries | 3 h | `feat(engine): FAR, OSR, open space, 2:1 envelope` |
| M4 | Rules, part 2 | High-rise and extra-large regime, fire-lane ring, frontage, EIA per design, gates, unverifiable list | 3 h | `feat(engine): MR33 regime, fire lane, EIA flags, gates` |
| M5 | Generator + independent validator | Two designs; validator agrees; property tests | 4 h | `feat(engine): two design generators and independent validation` |
| M6 | Integrate UI | Worker, live updates, controls, checklist with four statuses, 3D floor slabs, surroundings with estimated-height legend, assumptions panel | 4 h | `feat(ui): live feasibility report and 3D massing` |
| M7 | Polish and deploy | Empty/disconnected states, error handling, performance pass, visual polish, Vercel deploy, README | 3 h | `chore: polish and deploy` |
| M8 | Submission material | One-pager (own words), transcript export, setup answers; verify deployed link | 2 h | `docs: one-pager and submission notes` |

Total about 23 working hours, leaving a buffer inside the 48 h. Tag `v0.1-engine` after M5 and `v1.0` after M7. Keep every commit green on tests.

**Cut order if time runs short:** office type, literal multi-road display, IndexedDB cache, Playwright spec, then live Overpass refresh. Do **not** cut: the independent validator, the four-status model, estimated-height labelling.

---

## 8. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| Zone of the demo plot unverified | Reviewer disputes "ย.9" | Confirmation prompt, banner, no zone claims; ask the user to check the plot in the BMA viewer |
| Terra Draw rough edges | Lost time in M1 | Interface plus a half-day fallback |
| `fill-extrusion` cannot show a sloped envelope | Visual gap | Show per-floor slices; envelope as a translucent stepped ghost |
| Rule interpretation challenged | Credibility | Each interpretation tagged, cited, switchable where cheap (stricter default) |
| Overpass failure at demo time | Empty map | Baked data is the default |
| Floating point in thresholds (22.99, 10,000) | Off-by-one-ulp verdicts | Integer millimetres and square-mm; compare with explicit tolerance policy |
| Legal text changed since reading | Wrong values | Clause table with dates; displayed disclosure |

---

## 9. Open questions for you
1. Demo plot: please confirm one plot's sub-area in the BMA viewer, or give me a plot you already know is ย.9. Until then I will build against a plot shape on baked Asoke data and label the zone as assumed.
2. Is a one-time hand-computed spreadsheet check acceptable as the "real plot" validation if no public project is found?
3. Default floor heights: condo 3.2 m, hotel 3.3 m, office 3.8 m, parapet 1.1 m. OK, or do you want different defaults?
