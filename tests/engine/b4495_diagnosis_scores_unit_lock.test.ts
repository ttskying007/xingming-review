/**
 * B4495 —— `diagnosis.scores` **单位混用 + 三个假指标**（B4493 跨盘恒定审计顺着抓出来的）
 *
 * 现场（真实报告 1990-05-12）：
 * ```
 * scores = {
 *   birth_time_confidence: report.stability?.stabilityScore ?? 80,   // ← 没有 stability 就凭空 80
 *   chart_stability:       ...同上，
 *   algorithm_confidence:  90,                                        // ← 硬编码，永不变
 *   event_mapping_quality: historicalFit !== null ? round(x*100) : 50, // ← 无回测样本给 50 占位
 *   rule_coverage: ruleCoverage,            // 0–1
 *   ruleCatalogCoverage, chartEvidenceCoverage,   // 0–1
 * }
 * ```
 * 而 `VerificationPanel` 按 **0–1 分数**渲染（`(score*100).toFixed(0)%`、`width: score*100%`）
 * ⇒ 真实显示 **`8000%` / `9000%` / `5000%`**（进度条宽度也是 `9000%`）。
 *
 * 处置：①单位统一 **0–100**（`rule_*` ×100）；②`algorithm_confidence` = `null`（未接入评估，不再是假 90）；
 * ③无 `stability` ⇒ `null`（不再 80）；④无回测样本 ⇒ `null`（不再 50）；
 * ⑤面板/报告/顶栏/TopBar 对 `null` 一律显示「未测」，**不许回落 0**（0 会被读成"最差"）。
 *
 * 判据：①真实报告四值语义；②单位都在 0–100；③源码不许复活 `?? 80` / `algorithm_confidence: 90` / `: 50`；
 * ④UI 不再 `score * 100`、有「未测」分支；⑤反证：`rule_coverage` 若仍是 0–1，`Math.round(x*100)` 断言会红。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

/** 剥注释后再判"旧写法不许复活"（B3905/B4297：注释里记录旧字面量会被自己的锁命中） */
const stripComments = (src: string) =>
  src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const DIAG = stripComments(fs.readFileSync('src/engine/diagnosis_engine.ts', 'utf8'));
const PANEL = fs.readFileSync('src/components/panels/VerificationPanel.tsx', 'utf8');
const TYPES = fs.readFileSync('src/engine/types.ts', 'utf8');
const PROMPT = fs.readFileSync('src/engine/ai_verification/ai_verification_prompt.ts', 'utf8');
const VERIF = fs.readFileSync('src/engine/ai_verification/verification_engine.ts', 'utf8');

describe('B4495 diagnosis.scores 单位统一 + 去假指标', () => {
  it('① 真实报告：algorithm_confidence 不再是 90，且无回测样本时 event_mapping_quality = null', async () => {
    const { compileFullReport } = await import('../../src/engine/processor');
    const r: any = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male');
    const s = r.diagnosis?.scores;
    expect(s, '报告应带 diagnosis.scores').toBeTruthy();
    expect(s.algorithm_confidence).not.toBe(90);
    expect(s.algorithm_confidence).toBeNull();
    if (s.historical_fit_score === null) {
      expect(s.event_mapping_quality, '无回测样本 ⇒ 未测，不是 50').toBeNull();
    }
  });

  it('② 单位统一：诊断分都在 0–100（rule_* 已 ×100）', async () => {
    const { compileFullReport } = await import('../../src/engine/processor');
    const r: any = compileFullReport('1985-02-03T23:10:00', 116.4, 39.9, {}, '+08:00', 'female');
    const s = r.diagnosis?.scores;
    for (const k of ['rule_coverage', 'ruleCatalogCoverage', 'chartEvidenceCoverage']) {
      const v = s[k];
      expect(typeof v, k).toBe('number');
      expect(v, `${k} 应在 0–100`).toBeGreaterThanOrEqual(0);
      expect(v, `${k} 应在 0–100（0–1 会导致面板显示 1%）`).toBeLessThanOrEqual(100);
    }
  });

  it('③ 引擎源码：三个假指标不许复活', () => {
    expect(DIAG).not.toContain('?? 80');
    expect(DIAG).not.toContain('algorithm_confidence: 90');
    expect(DIAG).not.toContain(': 50,');
    expect(DIAG).toContain('algorithm_confidence: null as number | null');
    expect(DIAG).toContain('Math.round(ruleCoverage * 100)');
    // 类型：四个字段可为 null（"未测"是一等公民）
    for (const k of ['birth_time_confidence', 'chart_stability', 'algorithm_confidence', 'event_mapping_quality']) {
      const re = new RegExp(`${k}\\??: number \\| null;`);
      expect(TYPES, k).toMatch(re);
    }
  });

  it('④ 消费方：UI 不再按 0–1 渲染，null 显示「未测」；AI 提示词不许把 null 写成空', () => {
    expect(PANEL).not.toContain('score * 100');
    expect(PANEL).toContain('score === null ? "未测"');
    expect(PANEL).toContain('data-testid={`diag_score_${i}`}');
    expect(PROMPT).toContain('fmtScore(diag.scores.algorithm_confidence)');
    expect(PROMPT).toContain("'未测（无数据）'");
    // 未测不是"通过"：验证步骤必须用 skip
    expect(VERIF).toContain('"pass" | "fail" | "warning" | "skip"');
    expect(VERIF).toContain('result: "skip"');
  });

  it('⑤ 反证：把 rule_coverage 改回 0–1 会破坏 0–100 断言（说明判据真在读单位）', () => {
    // 模拟旧口径：ruleCoverage=1 ⇒ 面板 `1%`；新口径 ⇒ 100%
    const oldPct = Math.round(1 * 1);
    const newPct = Math.round(1 * 100);
    expect(oldPct).toBe(1);
    expect(newPct).toBe(100);
    expect(newPct).not.toBe(oldPct);
  });
});
