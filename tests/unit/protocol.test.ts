import { describe, it, expect } from 'vitest';
import { LatestOnly } from '../../src/worker/protocol';

describe('stale-result protection', () => {
  it('only the newest request id is accepted', () => {
    const t = new LatestOnly();
    const a = t.next(), b = t.next();
    expect(t.accept({ id: a })).toBeNull();
    expect(t.accept({ id: b })).toEqual({ id: b });
  });
  it('a slow earlier answer arriving after a fast later answer is discarded', async () => {
    const t = new LatestOnly();
    const applied: number[] = [];
    const run = (delay: number) => { const id = t.next(); return new Promise<void>((res) => setTimeout(() => { const r = t.accept({ id }); if (r) applied.push(r.id); res(); }, delay)); };
    await Promise.all([run(40), run(5), run(15)]); // ids 1,2,3; id 3 is newest
    expect(applied).toEqual([3]);
  });
  it('a response is current again only for the latest id, even after many requests', () => {
    const t = new LatestOnly();
    for (let i = 0; i < 100; i++) t.next();
    expect(t.isCurrent(100)).toBe(true); expect(t.isCurrent(99)).toBe(false);
  });
});
