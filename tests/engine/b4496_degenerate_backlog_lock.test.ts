/**
 * B4496 / B4497 —— 清 `audit:degenerate` 首跑 backlog（复核后只保留经得起推敲的两项）
 *
 * 1. `domainReports[*].score`：无规则证据的域此前拿**中性基线 60**，面板靠 B4483 的"评级=证据不足"绕过，
 *    但**导出/分域详批仍写 60 分** ⇒ 两个界面不一致。⇒ 无 `traceNodes` 即 `null`。
 * 2. `rectificationReport.originalScore/bestScore`：`overallExplanationAccuracy || 0.0` 让 0 样本的盘
 *    显示「原始吻合率 0%」「评分 0 → 0」⇒ 无样本即 `null`，UI 写「未测」。
 * 3. `starPowers['紫气']` 恒 40：四余不参与庙/垣/殿判定。**本批不改判据**（实测纳入后紫气 40→75，
 *    连带 qizheng 月限命中窗与"长驻星"触发变化，`b1142`/`b1145` 真值基线失配）⇒ 登记 `KNOWN_GAPS`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
const PROC = strip(fs.readFileSync('src/engine/processor.ts', 'utf8'));
const NATAL_RAW = fs.readFileSync('src/engine/processor_natal.ts', 'utf8');
const RECT = strip(fs.readFileSync('src/engine/rectification_engine.ts', 'utf8'));
const VP = fs.readFileSync('src/components/panels/VerificationPanel.tsx', 'utf8');
const PDF = fs.readFileSync('src/utils/pdf_export.ts', 'utf8');
const CONTENT = fs.readFileSync('src/utils/report_section_content.ts', 'utf8');
const LIB = fs.readFileSync('scripts/lib/degenerate_fields.mjs', 'utf8');

describe('B4496/B4497 清 audit:degenerate backlog', () => {
  it('① 无证据域 score = null，有证据域仍是数值', async () => {
    const { compileFullReport } = await import('../../src/engine/processor');
    const r: any = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male');
    const domains = r.domainReports ?? {};
    const keys = Object.keys(domains);
    expect(keys.length).toBeGreaterThan(5);
    for (const k of keys) {
      const d = domains[k];
      const hasEvidence = Array.isArray(d.evidenceChain) && d.evidenceChain.length > 0;
      if (hasEvidence) expect(typeof d.score, k).toBe('number');
      else {
        expect(d.score, `${k} 无证据必须 null（不许 60）`).toBeNull();
        expect(d.level, k).toBe('证据不足');
      }
    }
    expect(keys.some((k) => typeof domains[k].score === 'number')).toBe(true);
  }, 300_000);   // B5241：compileFullReport 单次 10-45s，整片 3 worker 并发下会超 60s 默认超时（同 B3587/B5237）

  it('② 定盘：无回测样本时吻合率是 null（不是 0）', async () => {
    const { compileFullReport } = await import('../../src/engine/processor');
    const r: any = compileFullReport('1990-05-12T10:30:00', 116.4, 39.9, {}, '+08:00', 'male');
    const rr = r.rectificationReport ?? {};
    expect(rr.originalScore, '0 个样本 ⇒ 未测').toBeNull();
    expect(rr.bestScore).toBeNull();
    expect(rr.verdictReason).toContain('样本不足');
  }, 300_000);   // B5241：compileFullReport 单次 10-45s，整片 3 worker 并发下会超 60s 默认超时（同 B3587/B5237）

  it('③ 紫气在申（其庙）仍判「半」= 已知缺口，且缺口已登记（不偷偷改结论）', async () => {
    const { compileFullReport } = await import('../../src/engine/processor');
    const r: any = compileFullReport('1990-07-20T10:30:00', 116.4, 39.9, {}, '+08:00', 'male');
    const st = r.astrometricData?.stars?.['紫气'];
    expect(st?.branchPalace).toBe('申');        // 确实在申（其庙）
    expect(st?.brightness).toBe('半');           // 现状：四余不参与判定
    expect(r.astrometricData?.starPowers?.['紫气']?.brightnessScore).toBe(40);
    expect(LIB).toContain('KNOWN_GAPS');
    expect(LIB).toContain("'starPowers.紫气.brightnessScore'");
    expect(LIB).toContain('qizheng_miao_table');   // 语证来源已写进缺口说明
  }, 300_000);   // B5241：compileFullReport 单次 10-45s，整片 3 worker 并发下会超 60s 默认超时（同 B3587/B5237）

  it('④ 源码：两处旧写法不许复活 + 未启用四余入庙必须写明理由', () => {
    expect(PROC).not.toContain('score: finalDomScore, level,');
    expect(PROC).toContain('score: hasEvidence ? finalDomScore : null');
    expect(RECT).toContain("typeof originalBacktest.overallExplanationAccuracy === 'number'");
    // 注释里写明"不改判据"的理由（用原文，不剥注释）
    expect(NATAL_RAW).toContain('四余（尤其紫气）不参与庙/垣/殿判定');
    expect(NATAL_RAW).not.toContain("紫气: ['申']");   // 不许私抄一份字面量表
  });

  it('⑤ 消费方：null 显示「未测 / 证据不足」，不许出现 0% 或 60', () => {
    expect(VP).toContain('rectReport.originalScore === null ? "未测"');
    expect(VP).toContain('rectReport.bestScore === null ? "未测"');
    expect(PDF).toContain("d.score === null ? '证据不足'");
    expect(CONTENT).toContain("d.score === null ? '证据不足（未得分）'");
  });
});
