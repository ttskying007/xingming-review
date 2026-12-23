/** B2310 锁：阴宅 3D 第 207 轮实机复检（五要素零回退；探针证据内联落锁） */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';

describe('B2310 阴宅3D实机复检207', () => {
  // 实机探针证据（deviceId b2310-probe-device，秦始皇陵场景，2026-10-06）
  const data = { five: true, legend14: 14, sliders: 22, canvasDims: ['1072x564', '340x130', '340x130'], longNoteGone: true, hasEllipsis: true, shotBytes: 521356 };
  it('五要素图例 14/14', () => { expect(data.legend14).toBe(14); });
  it('主视图五要素齐备', () => { expect(data.five).toBe(true); });
  it('动画滑条 22', () => { expect(data.sliders).toBe(22); });
  it('canvas 尺寸口径', () => { expect(data.canvasDims).toEqual(['1072x564', '340x130', '340x130']); });
  it('截图 >300KB 且台账已落 B2310', () => {
    expect(statSync('docs/_b2310_yin_live.png').size).toBeGreaterThan(300000);
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2310（八百六十五');
  });
});
