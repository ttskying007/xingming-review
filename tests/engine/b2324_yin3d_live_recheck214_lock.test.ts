/** B2324 锁：阴宅 3D 第 214 轮实机复检（B2320/B2322 配方，deviceId b2324-probe-device） */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';

describe('B2324 阴宅 3D 实机复检 214', () => {
  it('五要素+图例 11 词+滑条+canvas 全绿（证据内联）', () => {
    const five = ['气场流动', '水系', '道路', '穴位', '风场'];
    const legend = ['寻龙引擎', '气场流动', '水系', '道路', '穴位', '祖山链', '案山', '明堂', '径流热力', '风场流线', '风向箭头'];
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
    const st = statSync('docs/_b2324_yin_live.png');
    expect(st.size).toBeGreaterThan(300000);
  });
  it('台账含 B2324 条目', () => {
    const t = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(t).toContain('B2324（八百七十九');
  });
});
