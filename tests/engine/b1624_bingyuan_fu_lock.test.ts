/**
 * B1624 永久锁：神峰通考·病源赋疾病域判据
 */
import { describe, it, expect } from 'vitest';
import { assessBingyuanFu } from '../../src/engine/bazi/bazi_bingyuan_fu';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mkChart(y: string, m: string, d: string, h: string): BaziChart {
  const pillar = (gz: string) => ({ gan: gz[0], zhi: gz[1], ganzhi: gz, elementGan: '', elementZhi: '', nayin: '' });
  return {
    year: pillar(y), month: pillar(m), day: pillar(d), hour: pillar(h),
    luckDirection: '顺', luckStartAge: 3, majorLucks: [],
  } as unknown as BaziChart;
}

describe('B1624 病源赋疾病域锁', () => {
  it('锁1 甲庚冲克对：气损于肢', () => {
    const r = assessBingyuanFu(mkChart('甲子', '庚午', '丙寅', '庚寅'));
    const rule = r.rules.find((x) => x.id === '甲庚乙辛')!;
    expect(rule.hit).toBe(true);
    expect(rule.reason).toContain('甲庚');
  });

  it('锁2 木为金制：金计数≥3', () => {
    const r = assessBingyuanFu(mkChart('辛酉', '辛卯', '甲申', '癸酉'));
    expect(r.rules.find((x) => x.id === '木为金制')!.hit).toBe(true);
  });

  it('锁3 土临甲乙：干木≥2 且干土≥1', () => {
    const r = assessBingyuanFu(mkChart('甲辰', '乙丑', '戊子', '甲子'));
    expect(r.rules.find((x) => x.id === '土临甲乙')!.hit).toBe(true);
  });

  it('锁4 金见丙丁：衄血', () => {
    const r = assessBingyuanFu(mkChart('庚午', '丁卯', '庚辰', '丙子'));
    expect(r.rules.find((x) => x.id === '金见丙丁')!.hit).toBe(true);
  });

  it('锁5 反例+诚实标注：无冲克对/coverageNote', () => {
    const r = assessBingyuanFu(mkChart('壬申', '壬寅', '庚辰', '壬辰'));
    expect(r.rules.find((x) => x.id === '甲庚乙辛')!.hit).toBe(false);
    expect(r.rules.find((x) => x.id === '戊甲己乙')!.hit).toBe(false);
    expect(r.coverageNote).toContain('倾向提示非诊断');
    expect(r.coverageNote).toContain('语义两读登记不判');
    expect(r.ruleBasis).toBe('神峰通考·病源赋');
    expect(r.rules.length).toBe(7);
  });
});
