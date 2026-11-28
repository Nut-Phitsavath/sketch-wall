import { describe, expect, it } from 'vitest';
import { buildMonths } from '../../src/data';
import { layoutWall } from '../../src/layout';
import { many, sk } from './helpers';

describe('layoutWall', () => {
  it('stacks at most 3 per column', () => {
    const { placed } = layoutWall(buildMonths(many('2026-03-02', 12)));
    const cols = new Set(placed.map(p => Math.round(p.x * 2)));
    expect(cols.size).toBe(4);
  });
  it('gives an empty month a short 0.75 stretch', () => {
    const { blocks } = layoutWall(buildMonths([sk('2026-01-02'), sk('2026-03-02')]));
    expect(blocks[1].n).toBe(0);
    expect(blocks[1].end - blocks[1].start).toBeCloseTo(0.75);
  });
  it('lays months left to right without overlap', () => {
    const { blocks, total } = layoutWall(buildMonths([...many('2026-01-02', 7), sk('2026-02-02'), ...many('2026-04-02', 3)]));
    for (let i = 1; i < blocks.length; i++) expect(blocks[i].start).toBeGreaterThanOrEqual(blocks[i - 1].end);
    expect(total).toBeGreaterThan(blocks.at(-1)!.end);
  });
  it('is deterministic', () => {
    const ms = buildMonths(many('2026-03-02', 6));
    expect(layoutWall(ms)).toEqual(layoutWall(ms));
  });
  it('handles no months', () => {
    expect(layoutWall([])).toMatchObject({ placed: [], blocks: [] });
  });
});
