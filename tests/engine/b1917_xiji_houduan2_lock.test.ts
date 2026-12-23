/**
 * B1917 锁：喜忌总论续段四条（《三命通会》喜忌篇总论 B1913 后段续）
 *
 * 语证（sanming_tonghui.txt flat，B1913「偏气鄙俗」语块直后）：
 * ①「独为煞布众辰虚张声势一种贵由三处分散英灵」——煞本不聚力自轻疏；
 *   一件贵气精专为奇，二三处皆有如密云不雨秀而不实多学少成
 * ②「身强露刃翻宜聚敛营营」——身强力健我力既专财神有情反宜刃露善能聚财
 * ③「财居库地身入衰乡性能鄙吝气亦猥慵」——财神遇库闲藏欠刑冲开激身弱度量悭鄙
 * ④「木遇学堂火临生地文既精华志尤倨傲」——木火文明居生旺文学疏通但倨傲骄忽
 *
 * 接线：bazi_comprehensive_report.ts huaqiNotes（B1913 第 9 处同循环）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');

function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1917 喜忌总论续段四条锁', () => {
  // ── 语料锚点 ──
  it('0.1 四条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').replace(/\n/g, '').replace(/ /g, '');
    expect(flat).toContain('独爲煞布众辰虚张声势一种贵由三处分散英灵');
    expect(flat).toContain('身强露刃翻宜聚敛营营');
    expect(flat).toContain('财居库地身入衰乡性能鄙吝气亦猥慵');
    expect(flat).toContain('木遇学堂火临生地文既精华志尤倨傲');
  });

  it('0.2 引用常量与判定函数在盘', () => {
    expect(src).toContain("const Q_DuSha = '独为煞布众辰虚张声势，一种贵由三处分散英灵'");
    expect(src).toContain("const Q_LuRen = '身强露刃翻宜聚敛营营'");
    expect(src).toContain("const Q_CaiKu = '财居库地，身入衰乡，性能鄙吝，气亦猥慵'");
    expect(src).toContain("const Q_MuHuo = '木遇学堂，火临生地，文既精华，志尤倨傲'");
    expect(src).toContain("rank: '独煞虚张'");
    expect(src).toContain("rank: '露刃聚敛'");
    expect(src).toContain("rank: '财库悭鄙'");
    expect(src).toContain("rank: '木火倨傲'");
  });

  // ── ①独煞/贵气分散 ──
  it('1.1 独煞虚张：七杀恰 1 位无官混 → 命中', () => {
    // 壬日主：戊=七杀，柱无己（正官）
    expect(ranksOf([{ gan: '庚', zhi: '午' }, { gan: '戊', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '辛', zhi: '丑' }], '壬'))
      .toContain('独煞虚张');
  });

  it('1.2 贵气分散：正官 ≥2 位明透 → 密云不雨', () => {
    // 甲日主：辛=正官 ×2
    expect(ranksOf([{ gan: '辛', zhi: '卯' }, { gan: '辛', zhi: '卯' }, { gan: '甲', zhi: '寅' }, { gan: '己', zhi: '巳' }], '甲'))
      .toContain('贵气分散');
  });

  it('1.3 反例：官杀皆无 → 两者均不命中', () => {
    const hits = ranksOf([{ gan: '乙', zhi: '卯' }, { gan: '甲', zhi: '寅' }, { gan: '甲', zhi: '卯' }, { gan: '己', zhi: '巳' }], '甲');
    expect(hits).not.toContain('独煞虚张');
    expect(hits).not.toContain('贵气分散');
  });

  // ── ②露刃聚敛 ──
  it('2.1 正例：通根 3+劫财+财干明透 → 露刃聚敛', () => {
    // 壬通根亥子申 3 处+癸劫财+丁财
    expect(ranksOf([{ gan: '己', zhi: '亥' }, { gan: '癸', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '丁', zhi: '未' }], '壬'))
      .toContain('露刃聚敛');
  });

  it('2.2 反例：通根不足 3（力不专）→ 不命中', () => {
    expect(ranksOf([{ gan: '丁', zhi: '丑' }, { gan: '壬', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '丙', zhi: '午' }], '壬'))
      .not.toContain('露刃聚敛');
  });

  it('2.3 反例：劫财有而财神无 → 不命中', () => {
    // 癸=劫财、己=正官（非财）
    expect(ranksOf([{ gan: '己', zhi: '丑' }, { gan: '癸', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '壬', zhi: '子' }], '壬'))
      .not.toContain('露刃聚敛');
  });

  // ── ③财库悭鄙 ──
  it('3.1 正例：财干明透+财库支现+无刑冲开激+身弱 → 命中', () => {
    // 壬日主丙丁财、戌=火库、柱无辰（无冲）、通根 0
    const hits = ranksOf([{ gan: '丙', zhi: '戌' }, { gan: '辛', zhi: '丑' }, { gan: '壬', zhi: '午' }, { gan: '丁', zhi: '未' }], '壬');
    expect(hits).toContain('财库悭鄙');
  });

  it('3.2 反例：库被冲开（辰戌冲）→ 不命中', () => {
    // 柱有辰冲戌=刑冲开激
    expect(ranksOf([{ gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '子' }, { gan: '壬', zhi: '辰' }, { gan: '丁', zhi: '未' }], '壬'))
      .not.toContain('财库悭鄙');
  });

  it('3.3 反例：身不弱（通根≥2）→ 不命中', () => {
    // 壬通根子申 2 处
    expect(ranksOf([{ gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '丁', zhi: '未' }], '壬'))
      .not.toContain('财库悭鄙');
  });

  // ── ④木火倨傲 ──
  it('4.1 正例：木日主生旺≥2+食伤吐秀 → 命中', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '午' }, { gan: '甲', zhi: '卯' }, { gan: '丁', zhi: '卯' }], '甲'))
      .toContain('木火倨傲');
  });

  it('4.2 反例：金水日主不触发（限木火）', () => {
    expect(ranksOf([{ gan: '庚', zhi: '午' }, { gan: '戊', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '辛', zhi: '丑' }], '壬'))
      .not.toContain('木火倨傲');
  });

  it('4.3 反例：木日主但无食伤明透 → 不命中', () => {
    // 甲日主通根寅卯但柱无丙丁（己癸水土木无食伤）
    expect(ranksOf([{ gan: '己', zhi: '亥' }, { gan: '癸', zhi: '卯' }, { gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '亥' }], '甲'))
      .not.toContain('木火倨傲');
  });

  // ── 接线 ──
  it('5.1 comprehensive_report 接线存续（B1913 循环覆盖新 rank）', () => {
    expect(report).toContain('assessXijiHouduan(shidiPillars, chart.day.gan)');
    expect(report).toContain('xh.rank');
  });

  it('5.2 幂等烟测：同一输入两次调用结果一致', () => {
    const a = assessXijiHouduan([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '午' }, { gan: '甲', zhi: '卯' }, { gan: '丁', zhi: '卯' }], '甲');
    const b = assessXijiHouduan([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '午' }, { gan: '甲', zhi: '卯' }, { gan: '丁', zhi: '卯' }], '甲');
    expect(a).toEqual(b);
  });
});
