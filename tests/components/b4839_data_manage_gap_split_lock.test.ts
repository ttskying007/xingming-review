// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4839 —— 「容量 vs 采集」的**第三处消费点**：数据管理面板
 *
 * B4837 把审计报告分了两类、B4838 改了优先级清单，但 `DataManagePanel` 还在直接用
 * `ledger.classicGaps`（含容量到顶的书），并且用**琥珀警告色**渲染：
 * ```
 * ⚠ 六大经典缺口
 * 青囊奥语: 44/80（缺36条）　·　地理正宗: 133/150（缺17条）
 * ```
 * ⇒ 用户会以为要去补 36 条，而原文只有 25 句（B1363 考据）。
 *
 * 口径：**分类只在引擎侧改是不够的，展示侧也必须分开**（B4271「修一处 ≠ 修一类」第三例）。
 */

const SRC = fs.readFileSync('src/components/panels/DataManagePanel.tsx', 'utf8');

describe('B4839 数据管理面板：缺口分两块', () => {
  it('① 面板不再直接用 classicGaps 渲染', () => {
    expect(SRC).not.toContain('ledger.classicGaps.join');
    expect(SRC).toContain('ledger.collectionGaps');
    expect(SRC).toContain('ledger.capacityBoundGaps');
  });

  it('② 标题写明两类数量（待补 N 本 ｜ 原文容量到顶 M 本）', () => {
    expect(SRC).toContain('待补 {ledger.collectionGaps.length} 本');
    expect(SRC).toContain('原文容量到顶 {ledger.capacityBoundGaps.length} 本');
  });

  it('③ 颜色随语义变：只有容量到顶时**不许再用琥珀警告色**', () => {
    // 三元的两个分支：有真缺口 ⇒ amber；否则 slate（正则避开 CRLF 差异）
    expect(SRC).toMatch(/collectionGaps\.length > 0\s*\?\s*'text-amber-300 bg-amber-950\/30 border-amber-900\/40'/);
    expect(SRC).toContain("'text-slate-400 bg-slate-950/40 border-slate-800'");
  });

  it('④ 容量到顶必须明写“补不了”与“target 高估”', () => {
    const idx = SRC.indexOf('passage_capacity_bound');
    expect(idx).toBeGreaterThan(-1);
    const block = SRC.slice(idx, idx + 300);
    expect(block).toContain('补不了');
    expect(block).toContain('target 高估');
  });

  it('⑤ 反证：真采集缺口存在时仍必须出现“待补”行（不许把功能关掉）', () => {
    expect(SRC).toContain('data-testid="passage_collection_gaps"');
    expect(SRC).toMatch(/ledger\.collectionGaps\.length > 0 && \(\s*<div data-testid="passage_collection_gaps">待补：/);
  });
});
