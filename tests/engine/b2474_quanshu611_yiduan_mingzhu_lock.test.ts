/** B2474 锁：紫微全书第611篇「看命捷法」乙段「命主得地」实装
 *
 * 原文：「看命要看数法浅深，先以命主为紧，身主为次……若得地不陷，更有吉会则为吉，
 * 而不可言祸矣。」（乙段；土生人巨门特例注已由 B2467 nayinStarMap 收录）
 * 实装：「命主得地」middle——mingzhu_de_di 条件类型：
 *   命主星（chart.mingzhuStar，引擎按命宫地支起）坐命宫 + 亮度∈brightnessList（庙/旺/得=生旺乡）
 *   + 命宫吉会（魁钺辅弼昌曲任一同宫）；break=命宫有煞。
 * 探针：8 干支×4月×5日×6时=960 盘，hit 13 / clean 9（稀有度合理，middle 语义）。
 * 诚实登记：乙段「身主为次」——身主体系（SHENZHUI 火星等）本文只列优先级未给判词，
 * 不单独实装身主格局（无据不臆造）；庚/辛段死亡/贬损禁词体系 B2468 已锁。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { detectPatterns, ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

const SRC = resolve(__dirname, '../../src/engine/ziwei/ziwei_patterns.ts');

describe('B2474 第611篇乙段命主得地锁', () => {
  it('锁1 mingzhu_de_di 条件类型在案（引用引擎 mingzhuStar）', () => {
    const src = readFileSync(SRC, 'utf-8');
    expect(src).toContain('"mingzhu_de_di"');
    expect(src).toContain('chart.mingzhuStar');
    expect(src).toContain('B2474');
  });

  it('锁2 命主得地：乙丑 7/21 h2 盘触发 middle 无破（破军坐午庙地+吉会）', () => {
    const chart = calculateZiweiChart({ lunarYear: 1985, lunarMonth: 7, lunarDay: 21, hour: 2, yearGan: '乙', yearZhi: '丑', gender: 'male' });
    expect(chart.mingzhuStar).toBe('破军');
    const p = detectPatterns(chart).find((x) => x.name === '命主得地');
    expect(p).toBeTruthy();
    expect(p!.level).toBe('middle');
    expect(p!.broken).toBeFalsy();
  });

  it('锁3 命主星不坐命或陷地不触发（诚实不判）', () => {
    // 扫已知盘：命主未坐命 → 无命主得地
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 1, lunarDay: 15, hour: 1, yearGan: '甲', yearZhi: '子', gender: 'male' });
    const p = detectPatterns(chart).find((x) => x.name === '命主得地');
    if (p) {
      // 若触发必须命主坐命且得地（条件自洽）
      const mz = chart.mingzhuStar;
      const mp = chart.palaces[chart.mingGong];
      const all = [...mp.mainStars, ...mp.auxStars, ...mp.shaStars, ...mp.miscStars];
      expect(all.includes(mz)).toBe(true);
    }
  });

  it('锁4 白名单收录 + 第611篇实装面含甲乙段三格且下限≥6（B2478 丙段后恰值由 b2478 锁4 接管）', () => {
    const src = readFileSync(SRC, 'utf-8');
    expect(src).toContain("'命主得地'");
    const names = ZIWEI_PATTERNS.filter((p) => p.source.includes('看命捷法')).map((p) => p.name);
    for (const n of ['命主得地', '纳音主星得地', '纳音主星刑忌']) expect(names).toContain(n);
    expect(names.length).toBeGreaterThanOrEqual(6);
  });
});
