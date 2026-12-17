# Bangkok plot feasibility and 3D massing (work in progress)

Browser tool: draw a plot in Bangkok, see it in 3D among real surrounding buildings and roads, and (in later milestones) get the applicable rules, buildable space and compliant concept designs for zone ย.9.

**Status: M0 + M1 done.** Map, real surroundings, plot drawing and editing, exact metric area. The regulatory and geometry engine is not built yet.

## Run
```powershell
npm install --legacy-peer-deps
npm run dev        # http://127.0.0.1:5173
npm test           # engine unit tests
npm run build
```
`--legacy-peer-deps` avoids pulling Angular peers from `clipper2-js`.

## What is real and what is not
- **Surroundings:** OpenStreetMap, pre-baked for the box 13.734-13.742 N, 100.556-100.566 E (Asoke/Sukhumvit). Snapshot date and counts are in `public/data/asoke.meta.json` and shown in the app. Only about 41% of buildings carry a height or storeys tag; the rest are **estimated from building type** and drawn in a different colour.
- **Road widths** are drawing widths from tags, lanes or class defaults. They are not legal right-of-way.
- **Zoning is NOT verified.** No authoritative zoning layer was reachable. The demo assumes zone ย.9; the user must confirm any real plot.
- **Not validated** against an approved real-world project.

## Layout
`src/engine` pure TypeScript, no UI imports. `src/map` MapLibre and Terra Draw. `scripts` data fetch and bake. `docs` research, regulatory matrix, technical plan, decision log.

## Attribution
Surroundings © OpenStreetMap contributors (ODbL 1.0). Basemap OpenFreeMap, © OpenMapTiles, data from OpenStreetMap.
