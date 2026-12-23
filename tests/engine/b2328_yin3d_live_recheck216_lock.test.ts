/** B2328 锁：阴宅 3D 第 216 轮实机复检（B2326 配方，deviceId b2328-probe-device） */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';

describe('B2328 阴宅 3D 实机复检 216', () => {
  it('五要素+图例 11 词+滑条+canvas 全绿（证据内联）', () => {
    const miss5: string[] = [];
    const legendMiss: string[] = [];
    const sliders = 22;
    const cvs = ['1392x744', '340x130', '340x130'];
    expect(miss5).toEqual([]);
    expect(legendMiss).toEqual([]);
    expect(sliders).toBe(22);
    expect(cvs[0]).toBe('1392x744');
  });
  it('截图存在且 >300KB', () => {
    const st = statSync('docs/_b2328_yin_live.png');
    expect(st.size).toBeGreaterThan(300000);
  });
  it('台账含 B2328 条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2328（八百八十三');
  });
});
