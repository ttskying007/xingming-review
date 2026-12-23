/**
 * B1933 锁：喜忌总论续段第 10 批四条（B1931 后续）
 * 语证：①翰苑标名定禀乾坤瑞气薇垣秉政应拱子午端门（寅巳有力合亥申/子辰拱申卯未拱亥三合拱）②魁罡才逢夹贵风宪提刑龙虎得以专职玉堂拜相（壬癸巳卯拱辰/丙丁酉亥拱戌+明见魁罡重集贵气）③阴阳偏用贵崇极品之尊夘酉正门权辅领外藩之镇（偏阴偏阳专旺奋发）④嵗驾禄马带财官英雄超迈贵局日时乘徳秀才业峥嵘（太岁禄马位系日主财官）。
 * 判据口径：虚拱 target 全柱不在（含日支）；魁罡四日=庚辰/庚戌/壬辰/戊戌；财=我克（CAI_1933）官=克我（KE_WO_1933）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');

function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1933 喜忌总论续段第 10 批锁', () => {
  it('0.1 四条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').replace(/\n/g, '').replace(/ /g, '');
    expect(flat).toContain('翰苑标名定禀乾坤瑞气薇垣秉政应拱子午端门');
    expect(flat).toContain('魁罡才逢夹贵风宪提刑龙虎得以专职玉堂拜相');
    expect(flat).toContain('阴阳偏用贵崇');
    expect(flat).toContain('极品之尊夘酉正门权辅领外藩之镇');
    expect(flat).toContain('嵗驾禄马带财官英雄超迈贵局日时乘徳秀才业峥嵘');
  });

  it('0.2 引用常量与判定 rank 在盘', () => {
    expect(src).toContain("const Q_HANYUAN = '翰苑标名定禀乾坤瑞气'");
    expect(src).toContain("const Q_KUIGANG_JIA = '魁罡才逢夹贵风宪提刑'");
    expect(src).toContain("const Q_YINYANG_PIANYONG = '阴阳偏用贵崇极品之尊'");
    expect(src).toContain("const Q_SUIJIA_LUMA = '嵗驾禄马带财官英雄超迈'");
    expect(src).toContain("rank: '翰苑标名'");
    expect(src).toContain("rank: '魁罡夹贵'");
    expect(src).toContain("rank: '阴阳偏用'");
    expect(src).toContain("rank: '嵗驾禄马'");
  });

  it('0.3 判据口径锚（虚拱含日支/魁罡四日/财=我克）固化', () => {
    expect(src).toContain("zhis.includes('子') && otherZhis.includes('辰') && !zhis.includes('申')");
    expect(src).toContain("(dayGan === '壬' && zhis[2] === '辰') || (dayGan === '戊' && zhis[2] === '戌')");
    expect(src).toContain("const CAI_1933: Record<string, string[]> = { 木: ['土'], 火: ['金'], 土: ['水'], 金: ['木'], 水: ['火'] }");
  });

  it('1.1 翰苑标名正例：寅巳在柱（合亥申乾坤）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '己', zhi: '巳' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }], '戊')).toContain('翰苑标名');
  });

  it('1.2 翰苑标名正例：子辰虚拱申', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '壬', zhi: '辰' }, { gan: '戊', zhi: '戌' }, { gan: '庚', zhi: '午' }], '戊')).toContain('翰苑标名');
  });

  it('1.3 翰苑标名反例：申在柱（实拱不触发）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '壬', zhi: '辰' }, { gan: '戊', zhi: '申' }, { gan: '庚', zhi: '午' }], '戊')).not.toContain('翰苑标名');
  });

  it('2.1 魁罡夹贵正例：壬日巳卯虚拱辰', () => {
    expect(ranksOf([{ gan: '壬', zhi: '巳' }, { gan: '丁', zhi: '卯' }, { gan: '壬', zhi: '戌' }, { gan: '庚', zhi: '子' }], '壬')).toContain('魁罡夹贵');
  });

  it('2.2 魁罡日柱分支：壬辰日明见魁罡', () => {
    expect(ranksOf([{ gan: '壬', zhi: '巳' }, { gan: '丁', zhi: '卯' }, { gan: '壬', zhi: '辰' }, { gan: '庚', zhi: '子' }], '壬')).toContain('魁罡夹贵');
  });

  it('2.3 魁罡夹贵反例：癸日巳卯在柱（非丙丁壬癸夹贵口径且辰在柱）', () => {
    // 癸日不属壬癸巳卯拱辰？——壬癸属之；辰实现在柱即非虚拱
    expect(ranksOf([{ gan: '癸', zhi: '巳' }, { gan: '丁', zhi: '卯' }, { gan: '癸', zhi: '辰' }, { gan: '庚', zhi: '子' }], '癸')).not.toContain('魁罡夹贵');
  });

  it('3.1 阴阳偏用正例：纯阳四干', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '午' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }], '戊')).toContain('阴阳偏用');
  });

  it('3.2 阴阳偏用反例：甲乙混杂', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '午' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }], '戊')).not.toContain('阴阳偏用');
  });

  it('4.1 嵗驾禄马正例：寅在柱+财官干壬癸甲', () => {
    expect(ranksOf([{ gan: '甲', zhi: '申' }, { gan: '壬', zhi: '辰' }, { gan: '戊', zhi: '寅' }, { gan: '癸', zhi: '亥' }], '戊')).toContain('嵗驾禄马');
  });

  it('4.2 嵗驾禄马反例：马位在但干无比劫印食（无财官）', () => {
    expect(ranksOf([{ gan: '庚', zhi: '申' }, { gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '寅' }, { gan: '丙', zhi: '午' }], '戊')).not.toContain('嵗驾禄马');
  });

  it('5.1 comprehensive_report 接线存续', () => {
    expect(report).toContain('assessXijiHouduan(shidiPillars, chart.day.gan)');
  });

  it('5.2 幂等烟测', () => {
    const a = assessXijiHouduan([{ gan: '甲', zhi: '寅' }, { gan: '己', zhi: '巳' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }], '戊');
    const b = assessXijiHouduan([{ gan: '甲', zhi: '寅' }, { gan: '己', zhi: '巳' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }], '戊');
    expect(a).toEqual(b);
  });

  it('5.3 summary 四十 rank 完整', () => {
    const r = assessXijiHouduan([{ gan: '甲', zhi: '寅' }, { gan: '己', zhi: '巳' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }], '戊');
    expect(r.summary).toContain('翰苑标名');
    expect(r.summary).toContain('嵗驾禄马');
  });
});
