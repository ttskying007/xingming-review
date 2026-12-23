import { describe, it, expect } from 'vitest';
import { detectBaziPatterns, getAllPatternDefinitions } from '../../src/engine/bazi/bazi_patterns';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import type { FourPillars } from '../../src/engine/bazi/bazi_engine';

/**
 * B2602 — 从旺/从强格《千里命稿》书例真值对拍锁（B1186 族深化：从格六格书例补全）
 *
 * 语证锚（docs/gj/txt/qianli_minggao.txt 精确行号）：
 *   L1711-1712 从旺格之构成：「四柱皆比劫。绝无官杀之制，或有印绶之生，是旺之极者，只得从其旺神。」
 *   L1716 书例：癸卯 乙卯 甲寅 乙亥——「甲木生於仲春，支逢两卯之旺，寅之禄，亥之生，干有乙之劫，
 *     癸之印，旺之极矣。无财官伤食可取，唯有作从旺论焉。」（寅中丙戊余气不拆——「无财官伤食可取」主气口径）
 *   L1718 从旺格之用神：「以比劫为用神，喜印绶比劫之生助。逢官杀谓之犯旺，凶祸立至。遇财星众利相争，
 *     九死一生。若局中印轻，逢伤食不妨。」
 *   L1719-1721 从强格之构成：「四柱印绶重重，比劫亦多，日主又不失令，绝无一毫财星官杀之气，谓之二人同心。」
 *   L1721 书例：壬子 癸卯 甲子 甲子——「甲生卯月，值最旺之乡，……地支又子水三朋，财官绝迹，强之极矣。」
 *     （实测 ws=55.10 → 从强阈值 >50 按书例锚定，原 >80 过严 FN）
 *   L1723 从强格之用神：「逢比劫印绶顺其强神，最为吉利。食伤以有印绶冲克而必凶，一见财星官杀，谓之触怒强神。」
 *     （食伤有印制属行运吉凶论，非原局破格；破格=财官）
 *
 * B2602 修复前 FN 实录（tsx 探针实测）：
 *   从旺例 → 「从旺格」不成立（原条件禁印+破格见印即破，与书「或有印绶之生」「喜印绶比劫之生助」相反）
 *   从强例 → 「从强格」不成立（原阈值 >80，书例 ws=55.10 过严）
 *   修复后三书例（含 B1186 已锁从杀例）全部命中 @1.00。
 */

function mk(yz: string, mz: string, dz: string, hz: string): FourPillars {
  return {
    year: { gan: yz[0], zhi: yz[1] },
    month: { gan: mz[0], zhi: mz[1] },
    day: { gan: dz[0], zhi: dz[1] },
    hour: { gan: hz[0], zhi: hz[1] },
    majorLucks: [],
    sex: '男',
    name: 'b2602',
  };
}

function hitNames(chart: FourPillars): string[] {
  const scoring = calculateBaziScoring(chart);
  return detectBaziPatterns(chart, scoring).filter(p => p.matched).map(p => p.patternName);
}

describe('B2602 从旺/从强格千里命稿书例真值对拍（B1186 族从格书例补全）', () => {
  it('锁1 从旺书例：癸卯乙卯甲寅乙亥 → 从旺格成立（印绶之生不破、寅余气不拆主气口径）', () => {
    const names = hitNames(mk('癸卯', '乙卯', '甲寅', '乙亥'));
    expect(names, `实际命中: ${names.join(',')}`).toContain('从旺格');
  });

  it('锁2 从强书例：壬子癸卯甲子甲子 → 从强格成立（ws=55.10 锚定阈值 >50；财官绝迹口径）', () => {
    const chart = mk('壬子', '癸卯', '甲子', '甲子');
    const scoring = calculateBaziScoring(chart);
    // 阈值锚定不变量：书例 ws 必须落在 (50, 80] 区间（若引擎评分变化致出界，需重考阈值锚）
    expect(scoring.wangshuaiScore).toBeGreaterThan(50);
    expect(scoring.wangshuaiScore).toBeLessThanOrEqual(80);
    const names = hitNames(chart);
    expect(names, `实际命中: ${names.join(',')}`).toContain('从强格');
  });

  it('锁3 破格语义：官杀犯旺/财星破两格；食伤不破从强（L1723 印制行运论）；印不破从旺（L1711）', () => {
    // 从旺例含印（癸印透干）仍成立 → 印不破从旺已在锁1 隐含；此处直接断言构成描述锚
    const defs = getAllPatternDefinitions();
    const cw = defs.find(p => p.name === '从旺格');
    const cq = defs.find(p => p.name === '从强格');
    // 构成语义锚：印允许
    expect(cw!.conditions.some(c => c.description.includes('印绶之生'))).toBe(true);
    expect(cq!.conditions.some(c => c.description.includes('绝无一毫财星官杀'))).toBe(true);
    // 破格语义锚：从旺破=官杀犯旺+财；从强破=财官（判定函数体不含食伤十神）
    expect(cw!.breakConditions.some(c => c.description.includes('官杀犯旺'))).toBe(true);
    expect(cq!.breakConditions.some(c => c.description.includes('见财官破从'))).toBe(true);
    const cqBreakSrc = cq!.breakConditions.map(c => c.check.toString()).join('');
    expect(cqBreakSrc.includes('食神')).toBe(false);
    expect(cqBreakSrc.includes('伤官')).toBe(false);
    // 用神方向锚（favorableElements）
    expect(cw!.favorableElements).toContain('比劫');
    expect(cq!.favorableElements).toContain('印');
  });

  it('锁4 B1186 已锁从杀书例不回退（戊戌辛酉乙酉乙酉 → 从杀格仍成立）', () => {
    const names = hitNames(mk('戊戌', '辛酉', '乙酉', '乙酉'));
    expect(names, `实际命中: ${names.join(',')}`).toContain('从杀格');
  });
});
