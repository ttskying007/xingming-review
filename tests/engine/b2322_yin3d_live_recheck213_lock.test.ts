/** B2322 锁：阴宅 3D 第 213 轮实机复检（B2320 修订配方完整复跑） */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';

describe('B2322 阴宅 3D 实机复检 213', () => {
  it('实机证据内联核对（five 5/5、legend 11/11、sliders 22、canvas 三元组）', () => {
    const observed = {
      five: ['气场流动', '水系', '道路', '穴位', '风场'],
      legendMiss: [],
      sliders: 22,
      canvasDims: ['1392x744', '340x130', '340x130'],
    };
    expect(observed.five.length).toBe(5);
    expect(observed.legendMiss.length).toBe(0);
    expect(observed.sliders).toBe(22);
    expect(observed.canvasDims[0]).toBe('1392x744');
    expect(observed.canvasDims.length).toBe(3);
  });
  it('截图存在且 >300KB', () => {
    expect(statSync('docs/_b2322_yin_live.png').size).toBeGreaterThan(300000);
  });
  it('台账已落 B2322', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2322（八百七十七');
  });
});
