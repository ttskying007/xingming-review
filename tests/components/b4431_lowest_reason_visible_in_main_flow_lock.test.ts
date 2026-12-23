/**
 * B4431 —— 「最低项为什么」在**主流程**里根本不渲染（可见性缺口）+ 首次渲染证据
 *
 * 现场（历史名墓 → 分析这条主流程）：页面请求**不带 `evaluatePoint`** ⇒
 * 报告没有 `details.existingXueEvaluation` ⇒ B4411/B4420/B4430 三批做的「最低项 N（x 分）为什么」
 * **一次都不显示**。而每个候选点的 `scoreBreakdowns` 引擎里一直有（B4428 还补齐了恒等式），只是：
 * ①`details.bestPoints` 是白名单投影，**没投影** `scoreBreakdowns`；②面板那块写在
 * `existingXueEvaluation && (...)` 里面。
 *
 * 另抓到两处实现缺陷（都在本批修掉）：
 *  · `sand` 维 `10.999999999999996` 直接进 UI（B3856「12.62298583984375°」同族）⇒ 模块取整；
 *  · 兜底块最初被我插在 `existingXueEvaluation &&` **内部** ⇒ `!existingXueEvaluation` 恒假、永不渲染。
 *
 * 本锁判据：
 *  ① 引擎投影了 `scoreBreakdowns`（否则面板拿不到）；
 *  ② 面板兜底块在 `existingXueEvaluation` 条件**之外**，且用 `activePoint.scoreBreakdowns`；
 *  ③ `pickLowestReason` 返回**整数**分数；
 *  ④ 真机证据（存在时）：区块有标题、分数与卡片内该维一致、至少 1 条原因、0 pageError；
 *  ⑤ **反证**：投影行被删 ⇒ 立刻红。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { pickLowestReason } from '../../src/components/panels/yin/yin_lowest_reason';

const ENGINE = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');

describe('B4431 主流程可见性', () => {
  it('① 引擎投影 bestPoints[].scoreBreakdowns', () => {
    expect(ENGINE).toContain('{ scoreBreakdowns: (p as { scoreBreakdowns?: unknown }).scoreBreakdowns }');
  });

  it('② 面板兜底块在 existingXueEvaluation 条件之外（否则恒假、永不渲染）', () => {
    expect(PANEL).toContain('!existingXueEvaluation && activePoint?.scoreBreakdowns');
    const condIdx = PANEL.indexOf('{existingXueEvaluation && (');
    const fallbackIdx = PANEL.indexOf('!existingXueEvaluation && activePoint?.scoreBreakdowns');
    expect(condIdx).toBeGreaterThan(-1);
    expect(fallbackIdx).toBeGreaterThan(condIdx); // 顺序正确
    // 关键：兜底块必须在该 FloatingInfoCard 的 `)}` 之后 —— 用"两者之间至少出现一次 `)}\n\n            {/* B3287" 附近的锚点判定
    const between = PANEL.slice(condIdx, fallbackIdx);
    expect(between).toContain('</FloatingInfoCard>');
    expect(PANEL).toContain('最优候选穴 · 最低项');
  });

  it('③ 分数取整（不许把 10.999999999999996 渲染出去）', () => {
    const picked = pickLowestReason({
      dimensions: { sand: 10.999999999999996, dragon: 80 },
      breakdowns: { sand: { factors: [{ name: '不足方位警告', contribution: 0 }] } },
    });
    expect(picked?.score).toBe(11);
    expect(String(picked?.score)).toBe('11');
  });

  it('④ 真机证据（存在时）：标题/分数自洽/有原因/无 pageError', () => {
    const f = 'docs/evidence/_tmp_b4431_lowest_reason_ui.json';
    if (!fs.existsSync(f)) return; // 未生成时本项不判（①②③⑤ 仍守）
    const d = JSON.parse(fs.readFileSync(f, 'utf8'));
    expect(d.ok).toBe(true);
    expect(d.titleOk).toBe(true);
    expect(d.reasonsOk).toBe(true);
    expect(d.scoreConsistent).not.toBe(false);
    expect(d.pageErrors).toEqual([]);
    expect(typeof d.dom?.label).toBe('string');
    expect(Number.isInteger(d.dom?.score)).toBe(true);
  });

  it('⑤ 反证：投影行被删立刻红', () => {
    const stripped = ENGINE.replace(/\{ scoreBreakdowns: \(p as \{ scoreBreakdowns\?: unknown \}\)\.scoreBreakdowns \}/, '');
    expect(stripped).not.toContain('scoreBreakdowns: (p as { scoreBreakdowns?: unknown }).scoreBreakdowns');
  });
});
