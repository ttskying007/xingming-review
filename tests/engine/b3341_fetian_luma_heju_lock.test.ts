import { describe, it, expect } from 'vitest';
import { detectBaziPatterns } from '../../src/engine/bazi/bazi_patterns';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import type { FourPillars } from '../../src/engine/bazi/bazi_engine';

/**
 * B3341 — 飞天禄马「合住禄马 / 合神羁绊 / 填实」实装（补 B3339 登记差距）
 *
 * 语证（《三命通会》飞天禄马段）：
 *  「要柱中有一字合住禄马方不走了贵气」
 *  庚子日：「柱要有未或寅戌，但得一字合午为妙；若有丑羁绊，子去贪合，不能冲午中之禄……午字填实……减分数」
 *  辛亥日：「柱有申或酉丑，但得一作合为妙，多则不中；有寅羁绊，则亥贪合，不能冲巳中之禄」
 *
 * 实装：①合住禄马（子日未/寅/戌，亥日申/酉/丑）②破格：合神羁绊（子丑/亥寅）③破格：填实（子午/亥巳）
 * 未实装：「冬水纯阴」「多合则不中」「岁运见官减分」（登记）。
 */

function mk(yz: string, mz: string, dz: string, hz: string): FourPillars {
  return {
    year: { gan: yz[0], zhi: yz[1] },
    month: { gan: mz[0], zhi: mz[1] },
    day: { gan: dz[0], zhi: dz[1] },
    hour: { gan: hz[0], zhi: hz[1] },
    majorLucks: [],
    sex: '男',
    name: 'b3341',
  };
}

const run = (c: FourPillars) => {
  const scoring = calculateBaziScoring(c);
  return detectBaziPatterns(c, scoring).find((p) => p.patternName === '飞天禄马格');
};
const matched = (c: FourPillars) => !!run(c)?.matched;
const broken = (c: FourPillars) => {
  const r = run(c) as unknown as { breakReasons?: string[] } | undefined;
  return !!r && Array.isArray(r.breakReasons) && r.breakReasons.length > 0;
};

describe('B3341 飞天禄马 合住/羁绊/填实', () => {
  it('锁1：庚子·子月·四支同子·时未合午 → 成格且不破', () => {
    const c = mk('戊子', '壬子', '庚子', '癸未');
    expect(matched(c)).toBe(true);
    expect(broken(c)).toBe(false);
  });

  it('锁2：庚子·寅（三合午）亦作合 → 成格', () => {
    expect(matched(mk('戊子', '壬子', '庚子', '戊寅'))).toBe(true);
  });

  it('锁3：庚子·缺一字合午（时申，非财官干）→ 不成格', () => {
    expect(matched(mk('戊子', '壬子', '庚子', '戊申'))).toBe(false);
  });

  it('锁4：庚子·丑羁绊且无合住 → 不入格（贪合不能冲，等价结果）', () => {
    expect(matched(mk('戊子', '壬子', '庚子', '己丑'))).toBe(false);
  });

  it('锁5：庚子·午填实（合住未仍在）→ broken；无午则不破', () => {
    expect(broken(mk('戊午', '壬子', '庚子', '癸未'))).toBe(true);
    expect(broken(mk('戊子', '壬子', '庚子', '癸未'))).toBe(false);
  });

  it('锁6：辛亥·亥月·申合巳 → 成格；酉/丑亦可', () => {
    expect(matched(mk('己亥', '癸亥', '辛亥', '戊申'))).toBe(true);
    expect(matched(mk('己亥', '癸亥', '辛亥', '己酉'))).toBe(true);
    expect(matched(mk('己亥', '癸亥', '辛亥', '辛丑'))).toBe(true);
  });

  it('锁7：辛亥·寅羁绊且无合住 → 不入格；巳填实（申仍在）→ broken', () => {
    expect(matched(mk('己亥', '癸亥', '辛亥', '庚寅'))).toBe(false);
    expect(broken(mk('己巳', '癸亥', '辛亥', '戊申'))).toBe(true);
  });

  it('锁8：辛亥·无合（时卯）→ 不成格', () => {
    expect(matched(mk('己亥', '癸亥', '辛亥', '丁卯'))).toBe(false);
  });
});
