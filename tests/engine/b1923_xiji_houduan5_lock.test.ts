/**
 * B1923 锁：喜忌总论续段第 5 批四条（B1921 后续）
 * 语证：①重驾身强妄爲狂荡（身旺如饮酒醉者+岁运重驾）②白虎兼刃骂杀时人（白虎与飞刃羊刃同宫）③华葢自墓享于清福（华盖带墓有气主福夀）④十恶大败犯此日生者主贫贱。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');

function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1923 喜忌总论续段第 5 批锁', () => {
  it('0.1 四条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').replace(/\n/g, '').replace(/ /g, '');
    expect(flat).toContain('重驾身强妄爲狂荡');
    expect(flat).toContain('白虎兼刃骂杀时人华葢自墓享于清福');
    expect(flat).toContain('华盖带墓有气主福夀');
    expect(flat).toContain('十恶大败犯此日生者主贫贱');
  });

  it('0.2 引用常量与判定 rank 在盘', () => {
    expect(src).toContain("const Q_CHONGJIA = '才伤用气抱怨嗟呼，重驾身强妄为狂荡'");
    expect(src).toContain("const Q_BAIHU = '白虎兼刃，骂杀时人'");
    expect(src).toContain("const Q_HUAGAI = '华盖自墓，享于清福'");
    expect(src).toContain("const Q_SHIWEI = '十恶大败，犯此日生者主贫贱'");
    expect(src).toContain("rank: '重驾身强'");
    expect(src).toContain("rank: '白虎兼刃'");
    expect(src).toContain("rank: '华盖自墓'");
    expect(src).toContain("rank: '十恶大败'");
  });

  it('0.3 白虎驾前十二神/华盖/十恶表在盘', () => {
    expect(src).toContain('DIZHI12.indexOf(nianZhi) + 7');
    expect(src).toContain('HUAGAI_BY_ZHI');
    expect(src).toContain("SHIWEI_DAYS.includes(dayGan + zhis[2])");
  });

  it('1.1 重驾身强正例：甲通根3+癸印+丁伤', () => {
    expect(ranksOf([{ gan: '癸', zhi: '亥' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '卯' }, { gan: '丁', zhi: '卯' }], '甲')).toContain('重驾身强');
  });

  it('1.2 重驾身强反例：通根1', () => {
    expect(ranksOf([{ gan: '癸', zhi: '酉' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '申' }, { gan: '丁', zhi: '卯' }], '甲')).not.toContain('重驾身强');
  });

  it('2.1 白虎兼刃正例：申年白虎在卯=甲刃位', () => {
    expect(ranksOf([{ gan: '戊', zhi: '申' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '未' }], '甲')).toContain('白虎兼刃');
  });

  it('2.2 白虎兼刃反例：子年白虎在未≠卯', () => {
    expect(ranksOf([{ gan: '戊', zhi: '子' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '未' }], '甲')).not.toContain('白虎兼刃');
  });

  it('3.1 华盖自墓正例：亥年见未+甲木墓未+通根', () => {
    expect(ranksOf([{ gan: '丁', zhi: '亥' }, { gan: '癸', zhi: '未' }, { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '未' }], '甲')).toContain('华盖自墓');
  });

  it('3.2 华盖自墓反例：子年华盖辰非木墓', () => {
    expect(ranksOf([{ gan: '丁', zhi: '子' }, { gan: '癸', zhi: '未' }, { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '未' }], '甲')).not.toContain('华盖自墓');
  });

  it('4.1 十恶大败正例：丙申日', () => {
    expect(ranksOf([{ gan: '丁', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '丙', zhi: '申' }, { gan: '辛', zhi: '未' }], '丙')).toContain('十恶大败');
  });

  it('4.2 十恶大败反例：丙午日不在表', () => {
    expect(ranksOf([{ gan: '丁', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '丙', zhi: '午' }, { gan: '辛', zhi: '未' }], '丙')).not.toContain('十恶大败');
  });

  it('5.1 comprehensive_report 接线存续', () => {
    expect(report).toContain('assessXijiHouduan(shidiPillars, chart.day.gan)');
  });

  it('5.2 幂等烟测', () => {
    const a = assessXijiHouduan([{ gan: '丁', zhi: '亥' }, { gan: '癸', zhi: '未' }, { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '未' }], '甲');
    const b = assessXijiHouduan([{ gan: '丁', zhi: '亥' }, { gan: '癸', zhi: '未' }, { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '未' }], '甲');
    expect(a).toEqual(b);
  });

  it('5.3 summary 二十 rank 完整', () => {
    const r = assessXijiHouduan([{ gan: '丁', zhi: '亥' }, { gan: '癸', zhi: '未' }, { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '未' }], '甲');
    expect(r.summary).toContain('华盖自墓');
    expect(r.summary).toContain('十恶大败');
  });
});
