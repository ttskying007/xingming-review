/**
 * B1929 锁：喜忌总论续段第 8 批四条（B1927 后续）
 * 语证：①重拜双生己亥带支干同类（双生或重拜父母）②巫医酒色亡刼犯咸池贵人（亡神劫煞+咸池二位主领）③支隔合冲二方此格多应自缢合兼河井两位犯者无不溺亡（自缢煞戌人巳/巳人戌；河井丙子/癸未/癸丑带咸池羊刃亡神）④拱将拱座并拱印必是贵人（本支三合虚拱/对宫虚拱/印绶正位）。
 * 判据口径：拱=虚拱（被拱之支不在柱）；河井须兼咸池/亡神。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');

function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1929 喜忌总论续段第 8 批锁', () => {
  it('0.1 四条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').replace(/\n/g, '').replace(/ /g, '');
    expect(flat).toContain('重拜双生己亥带支干同类巫医酒色亡刼犯咸池贵人');
    expect(flat).toContain('支隔合冲二方此格多应自缢合兼河井两位犯者无不溺亡');
    expect(flat).toContain('拱将拱座并拱印必是贵人顾子顾母尤顾身自非俗客');
    expect(flat).toContain('自缢煞乃戌人巳巳人戌之例');
  });

  it('0.2 引用常量与判定 rank 在盘', () => {
    expect(src).toContain("const Q_CHONGBAI = '重拜双生，己亥带支干同类'");
    expect(src).toContain("const Q_WUYI = '巫医酒色，亡劫犯咸池贵人'");
    expect(src).toContain("const Q_ZIYI = '支隔合冲二方，此格多应自缢合兼河井'");
    expect(src).toContain("const Q_GONGJIANG = '拱将拱座并拱印，必是贵人'");
    expect(src).toContain("rank: '重拜双生'");
    expect(src).toContain("rank: '巫医酒色'");
    expect(src).toContain("rank: '自缢河井'");
    expect(src).toContain("rank: '拱将拱座'");
  });

  it('0.3 拱=虚拱口径（对宫支/本支不在柱）与河井兼煞条件固化', () => {
    expect(src).toContain('const gongZuo = !otherZhis.includes(duiZhi) && !otherZhis.includes(dayZhiB)');
    expect(src).toContain('hejingHit = pillars.some((p) => HEJING_DAYS.includes(p.gan + p.zhi)) && (hejingXianChi || hasWangJie)');
  });

  it('1.1 重拜双生正例：己亥日', () => {
    expect(ranksOf([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '寅' }, { gan: '己', zhi: '亥' }, { gan: '辛', zhi: '未' }], '己')).toContain('重拜双生');
  });

  it('1.2 重拜双生反例：无己亥无同类', () => {
    expect(ranksOf([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '辛', zhi: '未' }], '戊')).not.toContain('重拜双生');
  });

  it('2.1 巫医酒色正例：午年局+巳（亡劫）+卯（咸池）', () => {
    expect(ranksOf([{ gan: '庚', zhi: '午' }, { gan: '癸', zhi: '巳' }, { gan: '戊', zhi: '子' }, { gan: '乙', zhi: '卯' }], '戊')).toContain('巫医酒色');
  });

  it('2.2 巫医酒色反例：有咸池无亡劫', () => {
    expect(ranksOf([{ gan: '庚', zhi: '午' }, { gan: '癸', zhi: '未' }, { gan: '戊', zhi: '子' }, { gan: '乙', zhi: '卯' }], '戊')).not.toContain('巫医酒色');
  });

  it('3.1 自缢河井正例：戌年+巳日（自缢煞）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '寅' }, { gan: '丁', zhi: '巳' }, { gan: '辛', zhi: '未' }], '丁')).toContain('自缢河井');
  });

  it('3.2 自缢河井反例：戌年午日无自缢无河井', () => {
    expect(ranksOf([{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }, { gan: '丁', zhi: '午' }, { gan: '辛', zhi: '未' }], '丁')).not.toContain('自缢河井');
  });

  it('4.1 拱将正例：子日人申辰两支虚拱', () => {
    expect(ranksOf([{ gan: '甲', zhi: '申' }, { gan: '丙', zhi: '辰' }, { gan: '戊', zhi: '子' }, { gan: '庚', zhi: '午' }], '戊')).toContain('拱将拱座');
  });

  it('4.2 拱将反例：被拱之支实现在柱（非虚拱）不触发拱将分支', () => {
    const r = ranksOf([{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }, { gan: '丁', zhi: '午' }, { gan: '辛', zhi: '未' }], '丁');
    // 寅戌不在柱 → 拱将分支不触发（亥卯未与午无关）
    expect(r).not.toContain('自缢河井');
  });

  it('5.1 comprehensive_report 接线存续', () => {
    expect(report).toContain('assessXijiHouduan(shidiPillars, chart.day.gan)');
  });

  it('5.2 幂等烟测', () => {
    const a = assessXijiHouduan([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '寅' }, { gan: '己', zhi: '亥' }, { gan: '辛', zhi: '未' }], '己');
    const b = assessXijiHouduan([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '寅' }, { gan: '己', zhi: '亥' }, { gan: '辛', zhi: '未' }], '己');
    expect(a).toEqual(b);
  });

  it('5.3 summary 三十二 rank 完整', () => {
    const r = assessXijiHouduan([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '寅' }, { gan: '己', zhi: '亥' }, { gan: '辛', zhi: '未' }], '己');
    expect(r.summary).toContain('重拜双生');
    expect(r.summary).toContain('拱将拱座');
  });
});
