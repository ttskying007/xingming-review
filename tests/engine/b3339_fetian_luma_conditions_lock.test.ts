import { describe, it, expect } from 'vitest';
import { detectBaziPatterns } from '../../src/engine/bazi/bazi_patterns';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import type { FourPillars } from '../../src/engine/bazi/bazi_engine';

/**
 * B3339 — 飞天禄马格：月令/并冲/无财官条件实装（补 B3338 登记差距）
 *
 * 语证（docs/gj/txt/sanming_tonghui.txt「飞天禄马」段）：
 *  「此格惟有四日庚子壬子辛亥癸亥，生十月十一月冬水纯阴，柱无财官方用，
 *    又须月时或年与日同支方能并冲，忌官星显露，禄难飞冲，合神羁绊，不能飞冲。」
 *
 * 实装四面：①四日 ②亥/子月 ③年月时与日同支（并冲） ④柱无财官（天干口径）
 * 未实装（诚实登记）：冬水纯阴、合住禄马/合神羁绊（需干支双向合神扫描，另批）。
 */

function mk(yz: string, mz: string, dz: string, hz: string): FourPillars {
  return {
    year: { gan: yz[0], zhi: yz[1] },
    month: { gan: mz[0], zhi: mz[1] },
    day: { gan: dz[0], zhi: dz[1] },
    hour: { gan: hz[0], zhi: hz[1] },
    majorLucks: [],
    sex: '男',
    name: 'b3339',
  };
}

const hit = (c: FourPillars) => {
  const scoring = calculateBaziScoring(c);
  return detectBaziPatterns(c, scoring).some((p) => p.matched && p.patternName === '飞天禄马格');
};

describe('B3339 飞天禄马格条件实装', () => {
  it('锁1：庚子日·子月·四支同子·无财官天干 → 成格', () => {
    // 庚日：财=木、官=火；戊=偏印、壬=食神，均非财官
    // B3341 起另有「一字合住禄马」条件 → 时支取未（合午）
    expect(hit(mk('戊子', '壬子', '庚子', '癸未'))).toBe(true);
  });

  it('锁2：亥月辛亥日·年时同亥 → 成格（原文四日之辛亥）', () => {
    // 辛日：财=木、官=火；己=偏印、癸=食神
    // B3341 起另有「一字合住禄马」条件 → 时支取申（合巳）
    expect(hit(mk('己亥', '癸亥', '辛亥', '戊申'))).toBe(true);
  });

  it('锁3：非亥子月 → 不成格', () => {
    expect(hit(mk('戊寅', '甲寅', '庚子', '戊寅'))).toBe(false);
  });

  it('锁4：年月时与日不同支（无以并冲）→ 不成格', () => {
    // 庚子日、亥月，年/时皆丑 → 仅日支子，不成并冲
    expect(hit(mk('戊丑', '丁亥', '庚子', '戊丑'))).toBe(false);
  });

  it('锁5：官星显露（丙=七杀）→ 不成格', () => {
    expect(hit(mk('戊子', '壬子', '庚子', '丙子'))).toBe(false);
  });

  it('锁6：财星显露（甲=偏财）→ 不成格', () => {
    expect(hit(mk('甲子', '丙子', '庚子', '戊子'))).toBe(false);
  });

  it('锁7：四日之外（庚午日）→ 不成格（B3338 日柱纠正回归）', () => {
    expect(hit(mk('戊子', '壬子', '庚午', '戊子'))).toBe(false);
  });
});
