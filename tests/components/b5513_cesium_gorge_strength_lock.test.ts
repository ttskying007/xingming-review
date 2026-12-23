/** B5513 —— 3D 过峡 detail 强度 Math.round(undefined/null) → NaN/伪造 0 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const src = fs.readFileSync('src/components/panels/yin/useCesiumScene.ts', 'utf8');

describe('B5513 3D 过峡强度', () => {
  it('① 两处都判有限，缺失写 —', () => {
    const hits = src.match(/所属龙脉强度\$\{Number\.isFinite\(Number\(g\.veinStrength\)\) \? Math\.round\(Number\(g\.veinStrength\)\) : '—'\}/g) || [];
    expect(hits.length).toBe(2);
  });
  it('② 不再有裸 Math.round(g.veinStrength)', () => {
    expect(src).not.toContain('强度${Math.round(g.veinStrength)}');
  });
});
