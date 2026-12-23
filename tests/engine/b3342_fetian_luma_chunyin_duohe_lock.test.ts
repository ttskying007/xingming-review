import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { detectBaziPatterns } from '../../src/engine/bazi/bazi_patterns';
import { calculateBaziScoring } from '../../src/engine/bazi/bazi_scoring';
import type { FourPillars } from '../../src/engine/bazi/bazi_engine';

/**
 * B3342 — 飞天禄马「冬水纯阴」定谳 + 「多合则不中」实装（B3341 登记差距收口）
 *
 * ①冬水纯阴：通会「十月亥纯阴也」（亥月为纯阴之月）→「生十月十一月冬水纯阴」＝
 *   亥月（纯阴）/子月（冬水），**已由现有月令条件覆盖**，无需另设干支阴阳全判。
 * ②多合则不中：辛亥/癸亥日「柱有申或酉丑，但得一作合为妙，多则不中」
 *   → 亥日合神（申/酉/丑）≥2 时成格但破格（breakReasons）。
 * ③岁运见官减分：岁运层，不属本命格判（保留登记）。
 */

const T = 'docs/gj/txt/sanming_tonghui.txt';
const corpus = readFileSync(join(__dirname, '../../', T), 'utf8');

function mk(yz: string, mz: string, dz: string, hz: string): FourPillars {
  return {
    year: { gan: yz[0], zhi: yz[1] },
    month: { gan: mz[0], zhi: mz[1] },
    day: { gan: dz[0], zhi: dz[1] },
    hour: { gan: hz[0], zhi: hz[1] },
    majorLucks: [],
    sex: '男',
    name: 'b3342',
  };
}
const run = (c: FourPillars) => detectBaziPatterns(c, calculateBaziScoring(c)).find((p) => p.patternName === '飞天禄马格');
const broken = (c: FourPillars) => {
  const r = run(c) as unknown as { breakReasons?: string[] } | undefined;
  return !!r && Array.isArray(r.breakReasons) && r.breakReasons.length > 0;
};

describe('B3342 冬水纯阴定谳 + 多合不中', () => {
  it('锁1：语料锚——「十月亥纯阴也」与「多则不中」原文在位', () => {
    expect(corpus).toContain('十月亥纯阴也');
    expect(corpus).toContain('多则不中');
    expect(corpus).toContain('生十月十一月冬水纯隂');
  });

  it('锁2：亥月入格（纯阴月为载体）与子月入格（冬水）均成立', () => {
    expect(!!run(mk('己亥', '癸亥', '辛亥', '戊申'))?.matched).toBe(true);
    expect(!!run(mk('戊子', '壬子', '庚子', '癸未'))?.matched).toBe(true);
  });

  it('锁3：亥日单合（申）→ 不破；亥日多合（申+酉）→ 成格但破格「多则不中」', () => {
    expect(broken(mk('己亥', '癸亥', '辛亥', '戊申'))).toBe(false);
    expect(broken(mk('己酉', '癸亥', '辛亥', '戊申'))).toBe(true);
  });

  it('锁4：多合破格须有 breakReasons 且 description 已写明「多合不中」', () => {
    const r = run(mk('己酉', '癸亥', '辛亥', '戊申')) as unknown as { breakReasons: string[] };
    expect(r.breakReasons.join('|')).toContain('多合则不中');
    const SRC = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_patterns.ts'), 'utf8');
    expect(SRC).toContain('多合则不中');
    expect(SRC).toContain('十月亥纯阴也');
  });
});
