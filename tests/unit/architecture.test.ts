import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { IMPLEMENTED, PENDING, NOT_MODELLED, cite } from '../../src/engine/rules/registry';
import { evaluateDesign } from '../../src/engine/evaluate';
import { plotOf, rect, NB, road, prism, designOf, ZONE_OK } from '../builders';

const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const engineFiles = walk('src/engine').filter((f) => f.endsWith('.ts'));

describe('engine independence from the UI and one coordinate system (D-13, D-8)', () => {
  it('no engine file imports react, maplibre, terra-draw or touches window/document', () => {
    for (const f of engineFiles) {
      const src = fs.readFileSync(f, 'utf8');
      expect(src, f).not.toMatch(/from ['"](react|react-dom|maplibre-gl|terra-draw|terra-draw-maplibre-gl-adapter)['"]/);
      expect(src, f).not.toMatch(/\b(window|document)\./);
      expect(src, f).not.toMatch(/from ['"]\.\.?\/(\.\.\/)*(map|ui|App|worker)/);
    }
  });
  it('only geo/crs.ts knows about projections (proj4); every other engine file works in local metres', () => {
    for (const f of engineFiles) {
      const src = fs.readFileSync(f, 'utf8');
      if (f.replace(/\\/g, '/').endsWith('geo/crs.ts')) continue;
      expect(src, f).not.toMatch(/proj4|EPSG|lon(gitude)?\b.*lat|toLonLat|toLocal/i);
    }
  });
  it('the independent validator imports no production geometry and no boolean library: only the plain data types', () => {
    const src = fs.readFileSync('src/engine/validate/independent.ts', 'utf8');
    const imports = [...src.matchAll(/from ['"]([^'"]+)['"]/g)].map((m) => m[1]);
    expect(imports).toEqual(['../model/types']);
  });
});

describe('every rule is linked to the regulatory matrix (D-14)', () => {
  const matrix = fs.readFileSync('docs/REGULATORY_MATRIX.md', 'utf8');
  const matrixIds = new Set([...matrix.matchAll(/^\| ([A-Z]\d+) \|/gm)].map((m) => m[1]));
  const implemented = Object.keys(IMPLEMENTED).filter((i) => !i.startsWith('X'));
  it('the matrix parses to the expected number of rules', () => expect(matrixIds.size).toBeGreaterThanOrEqual(60));
  it('implemented, pending and not-modelled together cover every matrix ID exactly once', () => {
    const all = [...implemented, ...Object.keys(PENDING), ...NOT_MODELLED];
    expect(new Set(all).size, 'an ID is classified twice').toBe(all.length);
    expect([...matrixIds].filter((i) => !all.includes(i)), 'matrix IDs with no classification').toEqual([]);
    expect(all.filter((i) => !matrixIds.has(i)), 'registry IDs not in the matrix').toEqual([]);
  });
  it('every implemented rule has a title and a source clause', () => {
    for (const [id, m] of Object.entries(IMPLEMENTED)) { expect(m.title.length, id).toBeGreaterThan(5); expect(m.source.length, id).toBeGreaterThan(15); }
  });
  it('an unregistered rule cannot be cited', () => expect(() => cite('Z99')).toThrow());
  it('every check in a real report carries a registered ID and its citation', () => {
    const plot = plotOf(rect(0, 0, 40, 30), [road(12), NB, NB, NB]);
    const rep = evaluateDesign(plot, ZONE_OK, designOf('condo', [prism('b', [rect(6, 4, 34, 20)], 4)]));
    for (const c of rep.checks) { expect(IMPLEMENTED[c.ruleId], c.ruleId).toBeDefined(); expect(c.citation).toBe(IMPLEMENTED[c.ruleId].source); }
  });
  it('unassessed rules are listed, never silently passed', () => {
    const rep = evaluateDesign(plotOf(rect(0, 0, 40, 30), [road(12), NB, NB, NB]), ZONE_OK, designOf('condo', []));
    expect(rep.notAssessed).toContain('Z13'); expect(rep.notAssessed).toContain('N1');
    expect(rep.checks.some((c) => c.ruleId === 'Z13')).toBe(false);
  });
  it('every matrix row marked as matrix-class "N" stays out of the implemented set', () => {
    for (const n of NOT_MODELLED) expect(IMPLEMENTED[n]).toBeUndefined();
  });
});
