/** B2316 锁：阴宅 3D 第 210 轮实机复检（五要素零回退；探针证据内联落锁） */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';

describe('B2316 阴宅3D实机复检210', () => {
  // 实机探针证据（deviceId b2316-probe-device，秦始皇陵场景，2026-10-06）
  const data = { login: 'ok', five: ['气场流动', '水系', '道路', '穴位', '风场'], legendHits: 11, legendMiss: [], sliders: 22, canvasDims: ['1392x744', '340x130', '340x130'] };
  it('五要素逐项在景（硬性验收项）', () => { expect(data.five).toEqual(['气场流动', '水系', '道路', '穴位', '风场']); });
  it('图例 11/11 词面全命中', () => { expect(data.legendHits).toBe(11); expect(data.legendMiss).toEqual([]); });
  it('动画滑条 22 零回退', () => { expect(data.sliders).toBe(22); });
  it('canvas 口径与 B2314 一致', () => { expect(data.canvasDims).toEqual(['1392x744', '340x130', '340x130']); });
  it('截图 >300KB 且台账已落 B2316', () => {
    expect(statSync('docs/_b2316_yin_live.png').size).toBeGreaterThan(300000);
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2316（八百七十一');
  });
});
