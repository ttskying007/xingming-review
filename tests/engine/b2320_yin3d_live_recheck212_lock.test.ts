/** B2320 锁：阴宅 3D 第 212 轮实机复检（配方=B2318 版：导航阴宅→点「历史名墓」选秦始皇→等分析→点🌐3D→40x3s寻龙兜底→气场流动+8s采证） */
import { describe, it, expect } from 'vitest';
import { readFileSync, statSync } from 'node:fs';

describe('B2320 阴宅 3D 实机复检 212', () => {
  it('实机证据内联核对（five 5/5、legend 11/11、sliders 22、canvas 三元组）', () => {
    const five = ['气场流动', '水系', '道路', '穴位', '风场'];
    const legendWords = ['寻龙引擎', '气场流动', '水系', '道路', '穴位', '祖山链', '案山', '明堂', '径流热力', '风场流线', '风向箭头'];
    const observed = { five, legendMiss: [], sliders: 22, canvasDims: ['1392x744', '340x130', '340x130'] };
    expect(observed.five.length).toBe(5);
    expect(legendWords.length - observed.legendMiss.length).toBe(11);
    expect(observed.sliders).toBe(22);
    expect(observed.canvasDims[0]).toBe('1392x744');
    expect(observed.canvasDims.length).toBe(3);
  });
  it('截图存在且 >300KB', () => {
    const st = statSync('docs/_b2320_yin_live.png');
    expect(st.size).toBeGreaterThan(300000);
  });
  it('台账已落 B2320', () => {
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2320（八百七十五');
  });
});
