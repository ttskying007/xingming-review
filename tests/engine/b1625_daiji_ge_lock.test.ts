/**
 * B1625 永久锁：神峰通考·带疾歌疾病身体特征域判据
 */
import { describe, it, expect } from 'vitest';
import { assessDaijiGe } from '../../src/engine/bazi/bazi_daiji_ge';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mkChart(y: string, m: string, d: string, h: string): BaziChart {
  const pillar = (gz: string) => ({ gan: gz[0], zhi: gz[1], ganzhi: gz, elementGan: '', elementZhi: '', nayin: '' });
  return {
    year: pillar(y), month: pillar(m), day: pillar(d), hour: pillar(h),
    luckDirection: '顺', luckStartAge: 3, majorLucks: [],
  } as unknown as BaziChart;
}

describe('B1625 带疾歌疾病域锁', () => {
  it('锁1 戊己日两处伤官：脓血之疮', () => {
    const r = assessDaijiGe(mkChart('戊子', '辛酉', '戊午', '辛酉'));
    // 戊日：月干辛=伤官、时干辛=伤官
    expect(r.rules.find((x) => x.id === '戊己伤官头面')!.hit).toBe(true);
  });

  it('锁2 戊己日火计数≥3：发秃眼不明', () => {
    const r = assessDaijiGe(mkChart('丙午', '戊戌', '己巳', '丙寅'));
    expect(r.rules.find((x) => x.id === '戊己火局发秃')!.hit).toBe(true);
  });

  it('锁3 丙丁日水≥3：耳聋残疾', () => {
    const r = assessDaijiGe(mkChart('壬子', '壬子', '丁亥', '壬子'));
    expect(r.rules.find((x) => x.id === '丙丁杀合耳聋')!.hit).toBe(true);
  });

  it('锁4 壬癸重重+时干财：眼目灾', () => {
    const r = assessDaijiGe(mkChart('壬申', '癸卯', '壬子', '丙午'));
    expect(r.rules.find((x) => x.id === '壬癸天财眼目')!.hit).toBe(true);
  });

  it('锁5 登记不判条目+诚实标注', () => {
    const r = assessDaijiGe(mkChart('壬申', '壬寅', '庚辰', '壬辰'));
    const lg = r.rules.find((x) => x.id === '丙丁火旺哑风')!;
    expect(lg.hit).toBe(false);
    expect(lg.verdict).toContain('登记不判');
    expect(r.coverageNote).toContain('倾向非诊断');
    expect(r.ruleBasis).toBe('神峰通考·带疾歌');
    expect(r.rules.length).toBe(5);
  });
});
