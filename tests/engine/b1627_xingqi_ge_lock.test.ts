/**
 * B1627 永久锁：神峰通考·刑妻歌/克子歌婚偶子息域判据
 */
import { describe, it, expect } from 'vitest';
import { assessXingqiGe } from '../../src/engine/bazi/bazi_xingqi_ge';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mkChart(y: string, m: string, d: string, h: string): BaziChart {
  const pillar = (gz: string) => ({ gan: gz[0], zhi: gz[1], ganzhi: gz, elementGan: '', elementZhi: '', nayin: '' });
  return {
    year: pillar(y), month: pillar(m), day: pillar(d), hour: pillar(h),
    luckDirection: '顺', luckStartAge: 3, majorLucks: [],
  } as unknown as BaziChart;
}

describe('B1627 刑妻歌/克子歌锁', () => {
  it('锁1 甲日羊刃卯在时支+财星土干：克刑', () => {
    const r = assessXingqiGe(mkChart('甲子', '甲戌', '甲申', '己卯'));
    // 甲日羊刃=卯，时支卯✓，天干己=财✓
    expect(r.rules.find((x) => x.id === '羊刃时逢财星')!.hit).toBe(true);
  });

  it('锁2 比劫≥3+财绝：哭嫦娥', () => {
    const r = assessXingqiGe(mkChart('甲子', '甲戌', '甲申', '甲子'));
    expect(r.rules.find((x) => x.id === '比劫透干财绝')!.hit).toBe(true);
  });

  it('锁3 印绶干支合计≥4：克子', () => {
    // 壬日印=金：庚×2干 + 申酉戌藏干金≥2 → ≥4
    const r = assessXingqiGe(mkChart('庚戌', '庚申', '壬子', '壬寅'));
    expect(r.rules.find((x) => x.id === '印绶重叠克子')!.hit).toBe(true);
  });

  it('锁4 伤官四柱见：子息初年不安', () => {
    const r = assessXingqiGe(mkChart('甲子', '丁卯', '甲申', '甲子'));
    // 甲日见丁=伤官
    expect(r.rules.find((x) => x.id === '伤官子息不安')!.hit).toBe(true);
  });

  it('锁5 大运域登记不判+诚实标注', () => {
    const r = assessXingqiGe(mkChart('壬申', '壬寅', '庚辰', '壬辰'));
    const lg = r.rules.find((x) => x.id === '岁运妻墓绝')!;
    expect(lg.hit).toBe(false);
    expect(lg.verdict).toContain('登记不判：大运域红线');
    expect(r.coverageNote).toContain('络绎赋煞临子位重叠');
    expect(r.ruleBasis).toBe('神峰通考·刑妻歌/克子歌');
    expect(r.rules.length).toBe(5);
  });
});
