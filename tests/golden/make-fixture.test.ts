import { it } from 'vitest';
import fs from 'node:fs';
import { randomStar, lcg } from '../helpers';
// One-off generator (skipped unless FIXTURE=1): writes the plots on which Clipper2-js produced setback regions that were too generous.
it.skipIf(!process.env.FIXTURE)('write clipper2 failing-case fixture', () => {
  const cases = [40, 47, 49, 51, 54, 56, 82, 90, 106].map((k) => {
    const r = lcg(k + 1);
    const ring = randomStar(8 + (k % 14), 7000 + k);
    const dist = ring.map(() => [0, 2, 3, 6, 6.5, 12][Math.floor(r() * 6)]);
    return { id: `k${k}`, ring, distM: dist };
  });
  fs.writeFileSync('tests/golden/clipper2-failing-cases.json', JSON.stringify({ note: 'Plots and per-edge setbacks on which clipper2-js (ClipperOffset round-capped strokes, Union, Difference) left points closer to an edge than the setback. Observed worst shortfall 69.5 mm. See docs/DECISION_LOG.md D-26 and scripts/repro-clipper2.mjs.', cases }, null, 1));
});
