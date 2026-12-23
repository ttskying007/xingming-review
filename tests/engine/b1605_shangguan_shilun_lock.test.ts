/**
 * B1605 永久锁：神峰通考·伤官十论限域实装
 *
 * 语证：docs/gj/txt/shenfeng_tongkao.txt L379-390。十干伤官诗诀 →
 * 结构化喜/忌运判据。实装八干（甲乙丙丁己庚辛癸）；戊干语义存疑跳过
 * （「最怕金/金衰不喜行财运」两读并存，红线 4 诚实登记）。
 * 甲成立条件=寅午全（原文）；辛=申子辰（原文）；其余干=伤官星可见。
 */
import { describe, it, expect } from 'vitest';
import { assessShangguanShilun } from '../../src/engine/bazi/bazi_shangguan_shilun';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mkChart(y: string, m: string, d: string, h: string): BaziChart {
  const pillar = (gz: string) => ({ gan: gz[0], zhi: gz[1], ganzhi: gz, elementGan: '', elementZhi: '', nayin: '' });
  return {
    year: pillar(y), month: pillar(m), day: pillar(d), hour: pillar(h),
    luckDirection: '顺', luckStartAge: 3, majorLucks: [],
  } as unknown as BaziChart;
}

describe('B1605 伤官十论判据锁', () => {
  it('锁1 甲木伤官：寅午全成立→忌财官旺/忌戌（原文条件域）', () => {
    const r = assessShangguanShilun(mkChart('甲子', '丙寅', '甲午', '甲子'));
    const e = r.entries[0];
    expect(e.conditionMet).toBe(true);
    expect(e.unfavorable).toContain('运行最怕财官旺');
    expect(e.unfavorable).toContain('见戌行来阻寿元');
    // 寅午不全 → 不成立
    const r2 = assessShangguanShilun(mkChart('甲子', '丙寅', '甲申', '甲子'));
    expect(r2.entries[0].conditionMet).toBe(false);
  });

  it('锁2 辛日伤官：申子辰成立→喜财星/忌见官杀', () => {
    const r = assessShangguanShilun(mkChart('壬申', '庚子', '辛亥', '壬辰'));
    const e = r.entries[0];
    expect(e.conditionMet).toBe(true);
    expect(e.favorable).toContain('伤官伤尽喜财星');
    expect(e.unfavorable).toContain('见官见杀返为仇');
  });

  it('锁3 庚日伤官喜见官；癸水伤官忌见官（对偶判据并存）', () => {
    const g = assessShangguanShilun(mkChart('庚午', '壬午', '庚寅', '丙子'));
    expect(g.entries[0].favorable).toContain('庚日伤官喜见官，运逢官杀贵无端');
    const k = assessShangguanShilun(mkChart('癸亥', '甲寅', '癸卯', '甲寅'));
    expect(k.entries[0].unfavorable[0]).toContain('怕见官');
  });

  it('锁4 戊干跳过；ruleBasis 与语证引用诚实标注', () => {
    const r = assessShangguanShilun(mkChart('戊子', '戊午', '戊辰', '戊戌'));
    expect(r.entries).toHaveLength(0);
    const r2 = assessShangguanShilun(mkChart('庚午', '壬午', '庚寅', '丙子'));
    expect(r2.ruleBasis).toBe('神峰通考·伤官十论');
    expect(r2.entries[0].citation).toContain('庚日伤官喜见官');
  });
});
