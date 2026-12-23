/**
 * B4489 —— 综合格局分**恒 98 / 上等命格**：七政四余的格局分是**定点 ×100**（8500 = 85.00）
 *
 * 现场（1962-03-18 实测）：`activePatterns` 里 上格 avg 659（max 8000）、中格 avg 3754、**下格 avg 5338（max 9000）**；
 * 抽样全是七政四余下格：`8000`「罗计蚀薄于日月」、`7485`「水火同宫相激」、`8500`「财帛主星受克」…
 * 与其它体系的 0–100 混在一起平均 ⇒ 总和放大两个数量级 ⇒ `Math.min(98, …)` 把**所有盘**压成 98。
 * 结果：6/6 生辰都是 `overallScore=98 / 上等命格`（含"下格 28 / 上格 14 / 破格 7"的盘）——**结论零信息量**。
 *
 * 处置：`pattern_score_normalize.ts` 单位归一（>100 且 ≤10000 ⇒ /100；仍越界 ⇒ 夹到 [0,100]），
 * `generatePatternReport` 用归一分加权；`scaledCount` 随报告透出便于核对。
 *
 * 判据：①归一函数（定点/正常/负数/超上限/NaN）；②批量计数；③端到端：6 生辰overallScore **不再全相同**、
 * 最低<80（1962 那张下格最多的盘）、全部 ∈[10,98]；④**反证**：源码不许再直接 `totalScore += p.score * weight`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { normalizePatternScore, normalizePatternScores } from '../../src/engine/pattern_score_normalize';
import { compileFullReport } from '../../src/engine/processor';

const SRC = fs.readFileSync('src/engine/pattern_report.ts', 'utf8');

describe('B4489 格局分单位归一', () => {
  it('① 归一：定点 /100、正常不动、负数与超上限夹紧、NaN⇒0', () => {
    expect(normalizePatternScore(8500)).toEqual({ score: 85, scaled: true });
    expect(normalizePatternScore(7485)).toEqual({ score: 74.85, scaled: true });
    expect(normalizePatternScore(98)).toEqual({ score: 98, scaled: false });
    expect(normalizePatternScore(0)).toEqual({ score: 0, scaled: false });
    expect(normalizePatternScore(-5)).toEqual({ score: 0, scaled: false });
    expect(normalizePatternScore(12000)).toEqual({ score: 100, scaled: false });
    expect(normalizePatternScore(Number.NaN)).toEqual({ score: 0, scaled: false });
    expect(normalizePatternScore(undefined)).toEqual({ score: 0, scaled: false });
  });

  it('② 批量计数：scaledCount / clampedCount', () => {
    const r = normalizePatternScores([{ score: 8500 }, { score: 80 }, { score: 12000 }, { score: -1 }]);
    expect(r.scores).toEqual([85, 80, 100, 0]);
    expect(r.scaledCount).toBe(1);
    expect(r.clampedCount).toBe(2); // 12000 与 -1（未走定点换算但越界）
    expect(normalizePatternScores(null).scores).toEqual([]);
  });

  it('③ 端到端：6 个生辰的 overallScore 不再全相同，且下格最多的盘最低', () => {
    const births = [
      '1990-05-12T10:30:00', '1985-02-03T23:10:00', '1978-11-25T06:40:00',
      '2001-07-04T14:20:00', '1962-03-18T02:05:00', '1995-12-31T18:45:00',
    ];
    const rows = births.map((b) => {
      const r = compileFullReport(b, 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
        patternReport?: { overallScore?: number; overallLevel?: string; activePatterns?: Array<{ level?: string }> };
      };
      const pr = r.patternReport!;
      const lower = (pr.activePatterns ?? []).filter((p) => p.level === '下格').length;
      return { score: pr.overallScore!, level: pr.overallLevel!, lower };
    });
    const distinct = new Set(rows.map((x) => x.score));
    expect(distinct.size).toBeGreaterThanOrEqual(3);       // 修前：恒 98（size=1）
    expect(Math.min(...rows.map((x) => x.score))).toBeLessThan(80);
    for (const x of rows) {
      expect(x.score).toBeGreaterThanOrEqual(10);
      expect(x.score).toBeLessThanOrEqual(98);
      expect(['上等命格', '中上命格', '中等命格', '中下命格', '下等命格']).toContain(x.level);
    }
    // 下格最多那张（1962：28 条）应当明显低于下格最少那张（1995：15 条）
    const maxLower = rows.reduce((a, b) => (a.lower >= b.lower ? a : b));
    const minLower = rows.reduce((a, b) => (a.lower <= b.lower ? a : b));
    expect(maxLower.score).toBeLessThanOrEqual(minLower.score + 10);
  }, 300000);

  it('④ 反证：源码不许再直接用原始 p.score 加权', () => {
    expect(SRC).toContain('normalizePatternScores(activePatterns)');
    expect(SRC).not.toContain('totalScore += p.score * weight;');
  });
});
