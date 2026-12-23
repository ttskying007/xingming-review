/**
 * B1617 永久锁：金不换骨髓歌运支忌交互域
 * 判定：歌诀命中且运支落入忌集（原文写支/方向隐指）→ yunWarning。
 */
import { describe, it, expect } from 'vitest';
import { assessJinbuhuanGusui } from '../../src/engine/bazi/bazi_jinbuhuan_gusui';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mkChart(y: string, m: string, d: string, h: string): BaziChart {
  const pillar = (gz: string) => ({ gan: gz[0], zhi: gz[1], ganzhi: gz, elementGan: '', elementZhi: '', nayin: '' });
  return {
    year: pillar(y), month: pillar(m), day: pillar(d), hour: pillar(h),
    luckDirection: '顺', luckStartAge: 3, majorLucks: [],
  } as unknown as BaziChart;
}

describe('B1617 金不换运支忌锁', () => {
  it('锁1 甲子提+午运→yunWarning（原文写支：午未相逢总徒劳）', () => {
    const r = assessJinbuhuanGusui(mkChart('甲子', '丙子', '甲午', '甲子'), '午');
    expect(r.rules[0].yunWarning).toBeTruthy();
    expect(r.rules[0].yunWarning).toContain('忌运支午');
    expect(r.rules[0].yunWarning).toContain('午未相逢总徒劳');
  });

  it('锁2 甲子提+寅运→无警告；不传运支→无警告字段', () => {
    const safe = assessJinbuhuanGusui(mkChart('甲子', '丙子', '甲午', '甲子'), '寅');
    expect(safe.rules[0].yunWarning).toBeUndefined();
    const none = assessJinbuhuanGusui(mkChart('甲子', '丙子', '甲午', '甲子'));
    expect(none.rules[0].yunWarning).toBeUndefined();
  });

  it('锁3 乙辰提+戌运→yunWarning（若行戌运多颠倒）；癸寅+申→申宫判', () => {
    const yi = assessJinbuhuanGusui(mkChart('甲子', '戊辰', '乙丑', '丙子'), '戌');
    expect(yi.rules[0].yunWarning).toContain('若行戌运多颠倒');
    const gui = assessJinbuhuanGusui(mkChart('甲寅', '丙寅', '癸亥', '甲寅'), '申');
    expect(gui.rules[0].yunWarning).toContain('若到申宫寿有干');
  });

  it('锁4 方向隐指条目注记（丁子+酉运→方向隐指）', () => {
    const ding = assessJinbuhuanGusui(mkChart('庚子', '戊子', '丁未', '庚子'), '酉');
    expect(ding.rules[0].yunWarning).toContain('方向隐指');
  });
});
