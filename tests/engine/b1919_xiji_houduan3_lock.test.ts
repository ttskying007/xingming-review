/**
 * B1919 锁：喜忌总论续段第 3 批四条（《三命通会》喜忌篇总论 B1917 之后续）
 *
 * 语证（sanming_tonghui.txt flat）：
 * ①「水火动摇是非林里立身木金和恊义礼门庭发财」——水火乃人间之动物
 *   多惹是非唇吻；金木无偏倚气和得中阴阳相配相济必务本实获道义之财
 * ②「坎离交防老醉秦楼象类清幽防登仙府」——子午上有干神钩合如壬子戊午
 *   之类戊合子癸壬合午丁（戊癸合/丁壬合）水火有情至老迷恋
 * ③「魁罡权重却害六亲刼寡虽孤喜全三贵」——辰为天罡戌为天魁最有权威
 *   力量但孤克之气太重未免妨害六亲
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

describe('B1919 喜忌总论续段第 3 批锁', () => {
  // ── 语料锚点 ──
  it('0.1 三条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').replace(/\n/g, '').replace(/ /g, '');
    expect(flat).toContain('水火动摇是非林里立身木金和恊义礼门庭发财');
    expect(flat).toContain('坎离交防老醉秦楼象类清幽防登仙府');
    expect(flat).toContain('魁罡权重却害六亲');
  });

  it('0.2 引用常量与判定 rank 在盘', () => {
    expect(src).toContain("const Q_SHUIHUO = '水火动摇，是非林里立身；木金和协，义礼门庭发财'");
    expect(src).toContain("const Q_KANLI = '坎离交会，老醉秦楼；象类清幽，竟登仙府'");
    expect(src).toContain("const Q_KUIGANG = '魁罡权重，却害六亲'");
    expect(src).toContain("rank: '水火动摇'");
    expect(src).toContain("rank: '木金和协'");
    expect(src).toContain("rank: '坎离交会'");
    expect(src).toContain("rank: '魁罡权重'");
  });

  // ── ①水火动摇 ──
  it('1.1 正例：壬日主柱见火干 → 水火动摇', () => {
    expect(ranksOf([{ gan: '丙', zhi: '戌' }, { gan: '辛', zhi: '丑' }, { gan: '壬', zhi: '午' }, { gan: '丁', zhi: '未' }], '壬'))
      .toContain('水火动摇');
  });

  it('1.2 反例：壬日主柱无火干 → 不命中', () => {
    expect(ranksOf([{ gan: '庚', zhi: '午' }, { gan: '戊', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '辛', zhi: '丑' }], '壬'))
      .not.toContain('水火动摇');
  });

  // ── ②木金和协 ──
  it('2.1 正例：木日主通根≥2+金干明透 → 木金和协', () => {
    expect(ranksOf([{ gan: '庚', zhi: '午' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '巳' }], '甲'))
      .toContain('木金和协');
  });

  it('2.2 反例：通根不足（无气受凌）→ 不命中', () => {
    expect(ranksOf([{ gan: '庚', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '申' }, { gan: '辛', zhi: '巳' }], '甲'))
      .not.toContain('木金和协');
  });

  it('2.3 反例：水火日主不触发木金（限木日主受金）', () => {
    // 壬日主见庚辛=印非木金结构
    expect(ranksOf([{ gan: '庚', zhi: '午' }, { gan: '戊', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '辛', zhi: '丑' }], '壬'))
      .not.toContain('木金和协');
  });

  // ── ③坎离交会 ──
  it('3.1 正例：子午俱现+戊癸合 → 坎离交会', () => {
    expect(ranksOf([{ gan: '戊', zhi: '子' }, { gan: '癸', zhi: '亥' }, { gan: '甲', zhi: '寅' }, { gan: '壬', zhi: '午' }], '甲'))
      .toContain('坎离交会');
  });

  it('3.2 正例：丁壬合（子午俱现）→ 命中', () => {
    expect(ranksOf([{ gan: '丁', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '午' }], '甲'))
      .toContain('坎离交会');
  });

  it('3.3 反例：有子无午（坎离不交）→ 不命中', () => {
    expect(ranksOf([{ gan: '戊', zhi: '子' }, { gan: '癸', zhi: '亥' }, { gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '辰' }], '甲'))
      .not.toContain('坎离交会');
  });

  it('3.4 反例：子午俱现但无钩合干组 → 不命中', () => {
    // 甲庚丙（无戊癸/丁壬/壬子戊午全组）
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '庚', zhi: '申' }, { gan: '丙', zhi: '辰' }, { gan: '己', zhi: '午' }], '甲'))
      .not.toContain('坎离交会');
  });

  // ── ④魁罡权重 ──
  it('4.1 正例：庚辰日 → 魁罡权重', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '午' }], '庚'))
      .toContain('魁罡权重');
  });

  it('4.2 正例：壬辰日在列', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '壬', zhi: '辰' }, { gan: '庚', zhi: '午' }], '壬'))
      .toContain('魁罡权重');
  });

  it('4.3 反例：非魁罡日（庚午日）→ 不命中', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '庚', zhi: '午' }, { gan: '壬', zhi: '申' }], '庚'))
      .not.toContain('魁罡权重');
  });

  // ── 接线与幂等 ──
  it('5.1 comprehensive_report 接线存续', () => {
    expect(report).toContain('assessXijiHouduan(shidiPillars, chart.day.gan)');
    expect(report).toContain('xh.rank');
  });

  it('5.2 幂等烟测', () => {
    const a = assessXijiHouduan([{ gan: '戊', zhi: '子' }, { gan: '癸', zhi: '亥' }, { gan: '甲', zhi: '寅' }, { gan: '壬', zhi: '午' }], '甲');
    const b = assessXijiHouduan([{ gan: '戊', zhi: '子' }, { gan: '癸', zhi: '亥' }, { gan: '甲', zhi: '寅' }, { gan: '壬', zhi: '午' }], '甲');
    expect(a).toEqual(b);
  });
});
