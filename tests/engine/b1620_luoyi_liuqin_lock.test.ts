/**
 * B1620 永久锁：神峰通考·络绎赋六亲宫位判据
 */
import { describe, it, expect } from 'vitest';
import { assessLuoyiLiuqin } from '../../src/engine/bazi/bazi_luoyi_liuqin';
import type { BaziChart } from '../../src/engine/bazi/bazi_engine';

function mkChart(y: string, m: string, d: string, h: string): BaziChart {
  const pillar = (gz: string) => ({ gan: gz[0], zhi: gz[1], ganzhi: gz, elementGan: '', elementZhi: '', nayin: '' });
  return {
    year: pillar(y), month: pillar(m), day: pillar(d), hour: pillar(h),
    luckDirection: '顺', luckStartAge: 3, majorLucks: [],
  } as unknown as BaziChart;
}

describe('B1620 络绎赋六亲宫位锁', () => {
  it('锁1 马入妻宫：庚寅日（年支申→申子辰组马在寅）', () => {
    const r = assessLuoyiLiuqin(mkChart('甲申', '丙寅', '庚寅', '甲申'));
    const rule = r.rules.find((x) => x.id === '马入妻宫')!;
    expect(rule.hit).toBe(true);
    expect(rule.verdict).toContain('必得能家之妇');
    expect(rule.reason).toContain('驿马');
  });

  it('锁2 禄入妻宫：甲日寅日支', () => {
    const r = assessLuoyiLiuqin(mkChart('甲戌', '丙寅', '甲寅', '甲子'));
    expect(r.rules.find((x) => x.id === '禄入妻宫')!.hit).toBe(true);
    // 时支子=癸…日干甲：子主气癸=正印→印临子位
    expect(r.rules.find((x) => x.id === '印临子位')!.hit).toBe(true);
  });

  it('锁3 煞临子位：庚日巳时（巳主气丙=七杀）', () => {
    const r = assessLuoyiLiuqin(mkChart('壬申', '戊申', '庚午', '辛巳'));
    expect(r.rules.find((x) => x.id === '煞临子位')!.hit).toBe(true);
    // 年月双申藏壬/戊（庚日皆为偏印）→ 支藏偏印≥2 → 枭印重生同盘命中
    const xiaoYin = r.rules.find((x) => x.id === '枭印重生')!;
    expect(xiaoYin.hit).toBe(true);
    expect(xiaoYin.reason).toContain('≥2 判重生');
  });

  it('锁4 枭印重生：亥卯未支藏乙（甲日）计数≥2', () => {
    const r = assessLuoyiLiuqin(mkChart('癸亥', '乙卯', '甲戌', '乙丑'));
    // 亥藏壬甲(甲=比肩? 日干甲→壬=偏印! 甲日壬=偏印) 亥藏壬=偏印1; 卯藏乙=劫; 戌藏戊辛丁无; 丑藏己癸辛无
    // 年干癸=正印…判定以支藏干：亥壬偏印1 → <2 不中。改断：hit=false 且计数=1
    const rule = r.rules.find((x) => x.id === '枭印重生')!;
    expect(rule.hit).toBe(false);
    expect(rule.reason).toContain('计数1');
  });

  it('锁5 财宫月旺：甲日丑月（己=正财）', () => {
    const r = assessLuoyiLiuqin(mkChart('甲子', '乙丑', '甲午', '甲子'));
    expect(r.rules.find((x) => x.id === '财宫月旺')!.hit).toBe(true);
    expect(r.coverageNote).toContain('限域实装 12 条');
    expect(r.ruleBasis).toBe('神峰通考·络绎赋');
  });

  it('锁6 马落空亡+禄遭冲破联动', () => {
    // 庚午日：旬空申酉（庚午在甲子旬→戌亥？核算：庚午日=甲子旬（甲子…癸酉），旬空戌亥）。
    // 年支申→寅午戌组马=申∈{戌亥}? 否。改庚申日：甲子旬空戌亥，申不在。用明确例：
    // 甲戌日=甲戌旬（甲戌…癸未），旬空申酉。驿马：年支寅→马=申∈{申,酉}→马落空亡 hit。
    // 禄位=甲禄寅；时支壬申：CLASH_MAP[申]=寅→禄位寅被申冲→禄遭冲破 hit。同盘双中。
    const r = assessLuoyiLiuqin(mkChart('丙寅', '甲戌', '甲戌', '壬申'));
    const ma = r.rules.find((x) => x.id === '马落空亡')!;
    const lu = r.rules.find((x) => x.id === '禄遭冲破')!;
    expect(ma.hit).toBe(true);
    expect(ma.reason).toContain('旬空');
    expect(lu.hit).toBe(true);
    expect(lu.reason).toContain('六冲');
  });

  it('锁7 反例：禄位不被冲', () => {
    const r = assessLuoyiLiuqin(mkChart('甲子', '乙亥', '甲寅', '甲子'));
    expect(r.rules.find((x) => x.id === '禄遭冲破')!.hit).toBe(false);
  });
});
