/** B2467 锁：紫微全书第611篇「看命捷法」甲段语证实装（纳音主星）
 *
 * 原文（《紫微斗数全书·看命捷法》甲段）：
 * 「看命先看本命纳音所属何星，如甲子乙丑海中金，即以金星为主，乃看武曲属金在何宫分，
 *   以辨祸福，余仿此。若在生旺之乡，或在贵人之位与官禄同宫，便为吉论。
 *   若与七杀刑忌同缠，乃为下等之论。」
 * 乙段注「巨门属土」补土→巨门映射。
 * 实装（诚实缩小范围）：nayinStarMap 只收原文明示两例——金→武曲（甲段原文例）、
 *   土→巨门（乙段注例）；其余五行本段未明示不判（诚实缺省，不臆造全表）。
 * 两格局：「纳音主星得地」middle（生旺得地乡 or 魁钺贵人同宫）/
 *         「纳音主星刑忌」inferior（七杀同宫 or 化忌同宫，breakConditions 留空——
 *          救应主星随纳音五行动态变化，静态条件无法表达）。
 * 探针：256 盘（16 组金/土干支 × 4 月 × 4 时）得地 204（80%，middle 语义匹配）
 *       刑忌 70（27%）；火/水纳音盘诚实不判。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateZiweiChart, type ZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { detectPatterns } from '../../src/engine/ziwei/ziwei_patterns';

const SRC = resolve(__dirname, '../../src/engine/ziwei/ziwei_patterns.ts');

function mkChart(gan: string, zhi: string, y: number, m: number, d: number, h: number, g: 'male' | 'female'): ZiweiChart {
  return calculateZiweiChart({ lunarYear: y, lunarMonth: m, lunarDay: d, hour: h, yearGan: gan, yearZhi: zhi, gender: g });
}

describe('B2467 第611篇看命捷法纳音主星锁', () => {
  it('锁1 类型与条件字段在案（nayin_star_state + nayinStarMap/requireEvil）', () => {
    const src = readFileSync(SRC, 'utf-8');
    expect(src).toContain('"nayin_star_state"');
    expect(src).toContain('nayinStarMap');
    expect(src).toContain('requireEvil');
    expect(src).toContain('B2467');
    // 诚实红线：映射只收原文明示两例
    expect(src).toContain('"金": "武曲"');
    expect(src).toContain('"土": "巨门"');
  });

  it('锁2 得地格：土年巨门旺位触发 + 金年武曲得位触发（middle 级）', () => {
    const c1 = mkChart('庚', '午', 1990, 6, 15, 6, 'female');
    const p1 = detectPatterns(c1).find((p) => p.name === '纳音主星得地');
    expect(p1).toBeTruthy();
    expect(p1!.level).toBe('middle');
    expect(p1!.broken).toBeFalsy();
    const c2 = mkChart('甲', '子', 1984, 5, 23, 6, 'male');
    const p2 = detectPatterns(c2).find((p) => p.name === '纳音主星得地');
    expect(p2).toBeTruthy();
  });

  it('锁3 刑忌格：七杀同宫或化忌同宫触发（inferior 级）', () => {
    const c = mkChart('甲', '子', 1984, 1, 15, 0, 'female');
    const p = detectPatterns(c).find((x) => x.name === '纳音主星刑忌');
    expect(p).toBeTruthy();
    expect(p!.level).toBe('inferior');
  });

  it('锁4 火/水纳音盘诚实不判（不臆造未明示映射）', () => {
    const c = mkChart('戊', '午', 1978, 11, 2, 0, 'male'); // 戊午天上火
    const pats = detectPatterns(c);
    expect(pats.some((p) => p.name === '纳音主星得地')).toBe(false);
    expect(pats.some((p) => p.name === '纳音主星刑忌')).toBe(false);
  });

  it('锁5 白名单收录 2 名 + 冒烟（多盘 detectPatterns 无崩溃）', () => {
    const src = readFileSync(SRC, 'utf-8');
    expect(src).toContain("'纳音主星得地', '纳音主星刑忌'");
    for (const [gan, zhi, y] of [['庚', '午', 1990], ['甲', '子', 1984], ['丙', '戌', 2006]] as const) {
      expect(() => detectPatterns(mkChart(gan, zhi, y, 3, 15, 6, 'male'))).not.toThrow();
    }
  });
});
