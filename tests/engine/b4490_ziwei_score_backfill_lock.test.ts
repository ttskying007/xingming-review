/**
 * B4490 —— `ziweiChart.score` **一直是 0**（引擎写死 `score: 0`，从没人回填），而它被 5 处消费
 *
 * 现场（4 个生辰）：`ziweiChart.score = 0 / 0 / 0 / 0`，而 `baziScoring.score = 77/59/67/83`。
 * 消费方（实测/源码）：
 * ```
 * OverviewPanel      report.ziweiChart?.score ?? 50        → 0（`??` 不兜 0）
 * VerificationPanel  scores.push(report.ziweiChart.score) → 0 参与交叉验证
 * cross_validation   { system:"紫微", score: 0 }
 * processor          synthesisScore = calculateSynthesisScore({ ziwei: 0, … }) → 综合分被系统性压低
 * ZiweiPanel         命盘综合分 {chartScore ?? overall.totalScore} → 显示 0
 * ```
 * 处置：`ziwei_runner` 用**既有评分模块** `calculateOverallScoreBreakdown(chart).totalScore` 回填（不新写算法），
 * 失败则保持 0 并 `warn` 留痕（不臆造）。
 *
 * 实测影响（4 盘）：`ziweiChart.score` 0 → **70/77/36/52**；`synthesisScore` 63.7/59.9/60.8/66.45 → **77.7/75.3/68/76.85**
 * （⇒ 综合分普遍上升，属**语义修正**：此前把紫微按 0 分计入）。
 *
 * 判据：①4 盘 score ∈(0,100]；②**与既有评分一致**：`score === round(calculateOverallScoreBreakdown(chart).totalScore)`；
 * ③runner 回填代码在（含失败 warn，不许静默）；④引擎侧仍是文档化的 0 哨兵（不改成假值）；⑤端到端 synthesisScore 已用非 0 紫微分。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { compileFullReport } from '../../src/engine/processor';
import { calculateOverallScoreBreakdown } from '../../src/engine/ziwei/ziwei_scoring';

const RUNNER = fs.readFileSync('src/engine/runners/ziwei_runner.ts', 'utf8');
const ENGINE = fs.readFileSync('src/engine/ziwei/ziwei_engine.ts', 'utf8');

describe('B4490 紫微总分回填（此前恒 0）', () => {
  it('① 4 盘 score 在 (0,100]', () => {
    for (const b of ['1990-05-12T10:30:00', '1985-02-03T23:10:00', '1978-11-25T06:40:00', '2001-07-04T14:20:00']) {
      const rep = compileFullReport(b, 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
        ziweiChart?: { score?: number };
        synthesisScore?: number;
      };
      const s = rep.ziweiChart!.score!;
      expect(s, b).toBeGreaterThan(0);
      expect(s, b).toBeLessThanOrEqual(100);
      expect(Number.isFinite(rep.synthesisScore!)).toBe(true);
    }
  }, 300000);

  it('② 与既有评分模块一致（不新写算法）', () => {
    const rep = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
      ziweiChart?: Parameters<typeof calculateOverallScoreBreakdown>[0] & { score?: number };
    };
    const chart = rep.ziweiChart!;
    const expectScore = Math.max(0, Math.min(100, Math.round(calculateOverallScoreBreakdown(chart).totalScore)));
    expect(chart.score).toBe(expectScore);
  }, 180000);

  it('③ 回填代码在 runner 里，失败必须留痕（不许静默）；④ 引擎侧保持文档化的 0 哨兵', () => {
    expect(RUNNER).toContain('calculateOverallScoreBreakdown');
    expect(RUNNER).toContain('ziweiChart.score = filled');
    expect(RUNNER).toContain('紫微总分回填失败');
    // 引擎侧仍是 0 + 注释（不把"未计算"伪造成具体分）
    expect(ENGINE).toContain('score: 0');
    expect(ENGINE).toMatch(/评分由 ziwei_scoring/);
  });

  it('⑤ 端到端：synthesisScore 已按非 0 紫微分计算（旧实现把它当 0）', () => {
    const rep = compileFullReport('1978-11-25T06:40:00', 116.4, 39.9, {}, '+08:00', 'male') as unknown as {
      ziweiChart?: { score?: number };
      synthesisScore?: number;
    };
    expect(rep.ziweiChart!.score!).toBeGreaterThan(0);
    // 综合分应高于"紫微按 0 计"的旧基线（该盘旧值 60.8）
    expect(rep.synthesisScore!).toBeGreaterThan(61);
  }, 180000);
});
