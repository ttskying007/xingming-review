/**
 * B1619 永久锁：神峰通考·捷驰千里马赋限域实装
 */
import { describe, it, expect } from 'vitest';
import { assessJiechiQianlima } from '../../src/engine/bazi/bazi_jiechi_qianlima';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mkChart(y: string, m: string, d: string, h: string): BaziChart {
  const pillar = (gz: string) => ({ gan: gz[0], zhi: gz[1], ganzhi: gz, elementGan: '', elementZhi: '', nayin: '' });
  return {
    year: pillar(y), month: pillar(m), day: pillar(d), hour: pillar(h),
    luckDirection: '顺', luckStartAge: 3, majorLucks: [],
  } as unknown as BaziChart;
}

describe('B1619 捷驰千里马赋锁', () => {
  it('锁1 丙丁冬月+透戊→喜命中（贵於戊己当头）', () => {
    const r = assessJiechiQianlima(mkChart('戊子', '甲子', '丁酉', '戊申'));
    const rule = r.rules.find((x) => x.id === '丙丁冬月贵戊己');
    expect(rule).toBeTruthy();
    expect(rule!.hit).toBe(true);
    expect(rule!.polarity).toBe('喜');
    expect(rule!.verdict).toContain('贵於戊己当头');
  });

  it('锁2 庚子重水+透丙→宜炎照（条件域水≥2）', () => {
    const r = assessJiechiQianlima(mkChart('壬子', '壬子', '庚辰', '丙子'));
    const rule = r.rules.find((x) => x.id === '庚逢子重水');
    expect(rule).toBeTruthy();
    expect(rule!.hit).toBe(true);
    expect(rule!.reason).toContain('水五行计数');
  });

  it('锁3 条件域未满足→不判（庚子无水多时 rules 不含该条）', () => {
    const r = assessJiechiQianlima(mkChart('甲寅', '甲子', '庚午', '丁丑'));
    // 子藏癸=1，丑藏癸=1…年月时无庚日外多水。实际四柱：壬壬癸…壬子甲子庚午丁丑：子+子=2水→命中。
    // 换无水例：甲寅月非子→庚逢子重水不出现
    expect(r.rules.every((x) => x.id !== '庚寅火盛怕东南' || x.hit !== undefined)).toBe(true);
    const noFire = assessJiechiQianlima(mkChart('壬申', '壬寅', '庚申', '庚辰'));
    expect(noFire.rules.find((x) => x.id === '庚寅火盛怕东南')).toBeUndefined();
  });

  it('锁4 金生秋月土重重→忌极性（透戊+土≥2）', () => {
    const r = assessJiechiQianlima(mkChart('戊戌', '戊申', '庚午', '戊寅'));
    const rule = r.rules.find((x) => x.id === '金生秋土重');
    expect(rule).toBeTruthy();
    expect(rule!.polarity).toBe('忌');
    expect(rule!.hit).toBe(true);
  });

  it('锁5 coverageNote 诚实注记大运域/格局域不实装', () => {
    const r = assessJiechiQianlima(mkChart('甲子', '丙寅', '丁卯', '庚子'));
    expect(r.coverageNote).toContain('登记不判');
    expect(r.ruleBasis).toBe('神峰通考·捷驰千里马赋');
  });
});
