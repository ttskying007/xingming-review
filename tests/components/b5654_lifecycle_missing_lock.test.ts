/**
 * B5654（审计 SCORE-07 的展示面）—— 百年批算的缺数据不再显示成「50分」。
 *
 * 现场：`lifecycleReport.yearlyAnalyses` 101 年里 **17 年**没有
 * `tiebanScore / shaoziScore / dadingScore`（条文/等级只覆盖部分年份），
 * 面板原来用 `?? 50` 显示「50分」—— 与"真的算出来 50 分"无法区分。
 * 现在：缺数据 → `—`（灰、title 说明），**不改任何分数/加权**（这些子分不进 overallScore）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const PANEL = read('src/components/panels/LifecyclePanel.tsx');

describe('B5654 · 百年批算缺数据展示', () => {
  it('SubScore 的 score 变可选，并识别非有限值', () => {
    expect(PANEL).toContain('function SubScore({ label, score, extra, match }: { label: string; score?: number;');
    expect(PANEL).toContain('const missing = score === undefined || !Number.isFinite(score);');
  });

  it('缺数据显 — 且带"不是 50 分"的说明', () => {
    expect(PANEL).toContain("missing ? '\\u2014'");
    expect(PANEL).toContain('不是 50 分');
    expect(PANEL).toContain("text-slate-600' : scoreColor(score)");
  });

  it('三系调用不再用 `?? 50` 兜底（缺口回归锁）', () => {
    expect(PANEL).not.toContain('y.tiebanScore ?? 50');
    expect(PANEL).not.toContain('y.shaoziScore ?? 50');
    expect(PANEL).not.toContain('y.dadingScore ?? 50');
    // 正证：仍把原字段传进去（不是干脆不显示）
    expect(PANEL).toContain('score={y.tiebanScore}');
    expect(PANEL).toContain('score={y.shaoziScore}');
    expect(PANEL).toContain('score={y.dadingScore}');
  });

  it('反证：合法 0 分不会被当成缺失（0 是有效值）', () => {
    // `score === undefined || !Number.isFinite(score)` ⇒ 0 通过；写成 `!score` 会误判 0
    expect(PANEL).not.toContain("const missing = !score");
  });
});
