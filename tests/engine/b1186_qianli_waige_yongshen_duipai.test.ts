/**
 * B1186 — 《千里命稿》外格（专旺五格+从格）用神对拍永久锁
 *
 * 真值来源：docs/gj/txt/qianli_minggao.txt L1636-L1710「外格」章（韦千里亲断 14 例，
 * 每例附「用神」节明示用神/忌神五行）。
 *
 * 取用规则（语证定型）：
 * - 专旺五格（曲直/炎上/稼穑/从革/润下）：用神=格局本行（日干五行），
 *   忌神=克本行者，喜=生本行印（韦氏五格同构：「以X为用神，忌Y克伐，喜相助」）。
 * - 从格（从财/从杀/从儿）：用神=所从之神（财/杀/食伤）；
 *   从财忌印（L1695）、从杀忌印（L1702「忌印之泄杀生身」）、从儿忌印（L1710「最忌印绶」）。
 *
 * B1186 引擎修复（本锁防回归）：
 * 1. analyzeYongShen special 分支：专旺格命中后不再按扶抑取反（修复前用神命中 1/14）。
 * 2. 专旺五格破格计数局成员豁免 countClashOutsideJu：三合局/三会方成员支是成格本体
 *    非外来克破（《三命通会》卷六「壬癸格得申子辰」辰在局内不破水；《渊海子平》
 *    「全无庚辛申酉等字」指局外之字）。修复前润下1/2、从革2、稼穑1 被误破（conf×0.4）。
 * 3. 稼穑格第二口径「四柱纯土」（L1657/L1662 稼穑2 辰未未辰无戌丑不成四库仍判稼穑）。
 * 4. 从格构成：阈值 32 按书例边界 29.59/30.61/27.55 锚定；本气根+局成员豁免
 *    （L1690 从财例戌中丁火余气仍从财；L1708 从儿例辰中癸水墓库仍从儿、寅卯辰会方豁免）；
 *    从财印星被五合合去豁免（L1690「乙木被庚合」仍从财）。
 * 5. resolvePatternPriority 极弱阈值 30→32 与从格构成阈值对齐（从财2 30.61 需 congge 优先）。
 */
import { describe, expect, it } from 'vitest';
import { analyzeYongShen } from '../../src/engine/bazi/bazi_yongshen';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';

type FourPillars = Record<string, unknown>;

function mkChart(yz: string, mz: string, dz: string, hz: string): FourPillars {
  return {
    year: { gan: yz[0], zhi: yz[1] },
    month: { gan: mz[0], zhi: mz[1] },
    day: { gan: dz[0], zhi: dz[1] },
    hour: { gan: hz[0], zhi: hz[1] },
    majorLucks: [],
    sex: '男',
    name: 'b1186',
  };
}

// [名, 四柱, 期望用神, 期望忌神, 书证行号]
const CASES: Array<[string, string, string, string, string]> = [
  ['曲直1', '壬寅癸卯甲辰甲子', '木', '金', 'L1644'],
  ['曲直2', '癸亥乙卯乙卯癸未', '木', '金', 'L1644'],
  ['炎上1', '丁巳丙午丙寅乙未', '火', '水', 'L1654'],
  ['炎上2', '丙戌甲午丁卯壬寅', '火', '水', 'L1654'],
  ['稼穑1', '戊戌己未戊辰癸丑', '土', '木', 'L1660'],
  ['稼穑2', '戊辰己未己未戊辰', '土', '木', 'L1660'],
  ['从革1', '戊申辛酉庚戌乙酉', '金', '火', 'L1666'],
  ['从革2', '戊戌辛酉辛巳己丑', '金', '火', 'L1666'],
  ['润下1', '壬申壬子壬辰庚子', '水', '土', 'L1672'],
  ['润下2', '辛亥庚子癸丑癸丑', '水', '土', 'L1672'],
  ['从财1', '庚戌乙酉丙申己丑', '金', '木', 'L1695'],
  ['从财2', '戊申辛酉丁巳辛丑', '金', '木', 'L1695'],
  ['从杀1', '戊戌辛酉乙酉乙酉', '金', '水', 'L1702'],
  ['从儿1', '丁卯壬寅癸卯丙辰', '木', '金', 'L1710'],
];

describe('B1186 千里命稿外格用神对拍（14 例书例真值锁）', () => {
  it.each(CASES)('%s（%s）用=%s 忌=%s 书证=%s', (_name, gz, wantY, wantJ, _src) => {
    const chart = mkChart(gz.slice(0, 2), gz.slice(2, 4), gz.slice(4, 6), gz.slice(6, 8)) as never;
    const scoring = calculateBaziScoring(chart);
    const ys = analyzeYongShen(chart, scoring) as {
      primaryYongShen: string;
      jiShen: string;
      methodology: string;
    };
    expect(ys.primaryYongShen).toBe(wantY);
    expect(ys.jiShen).toBe(wantJ);
    // 外格一律走顺势取用大类（专旺+从格同归 congge 方法论）
    expect(ys.methodology).toBe('congge');
  });

  it('B1186 局成员豁免：润下1（申子辰局）土破格计数不将申/辰藏戊计入', async () => {
    // 防御性回归：countClashOutsideJu 口径——局成员藏干豁免
    const { detectBaziPatterns } = await import('../../src/engine/bazi/bazi_patterns');
    const chart = mkChart('壬申', '壬子', '壬辰', '庚子') as never;
    const patterns = detectBaziPatterns(chart, {
      wangshuaiScore: 93.88,
    } as never);
    const runxia = patterns.find((p) => p.patternName === '润下格');
    expect(runxia).toBeDefined();
    expect(runxia!.confidence).toBeGreaterThan(0.9); // 修复前被误破 conf=0.4
  });

  it('B1186 从格书例边界：从财1/从儿1 成格（阈值 32 + 本气根/局豁免 + 印合去豁免）', async () => {
    const { detectBaziPatterns } = await import('../../src/engine/bazi/bazi_patterns');
    for (const [gz, want] of [
      ['庚戌乙酉丙申己丑', '从财格'],
      ['戊申辛酉丁巳辛丑', '从财格'],
      ['丁卯壬寅癸卯丙辰', '从儿格'],
    ] as const) {
      const chart = mkChart(gz.slice(0, 2), gz.slice(2, 4), gz.slice(4, 6), gz.slice(6, 8)) as never;
      const scoring = calculateBaziScoring(chart);
      const patterns = detectBaziPatterns(chart, scoring);
      expect(patterns.some((p) => p.patternName === want), `${gz} 应检出${want}`).toBe(true);
    }
  });
});
