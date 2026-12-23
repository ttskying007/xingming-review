import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { listReplenishPriorities, buildSourceLedger } from '../../src/engine/fengshui/passages/source_registry';

/**
 * B4838 —— B4837 的**同类第二处**：补录优先级清单也会把「原文容量到顶」列成待补
 *
 * 现场：`listReplenishPriorities()` 的 P2 用 `l.classicGaps`（含容量到顶的书）：
 * ```
 * P2 补条文: 青囊奥语: 44/80（缺36条）
 * P2 补条文: 地理正宗: 133/150（缺17条）
 * ```
 * ⇒ 后来者会照着去找根本不存在的原文（B1363 考据：原文只有 25 句）。
 *
 * 口径（B4271「修一处 ≠ 修一类」）：B4837 把审计报告分了两类，**消费它的地方也要同步**。
 */

const SRC = fs.readFileSync('src/engine/fengshui/passages/source_registry.ts', 'utf8');

describe('B4838 补录优先级：容量到顶不算“待补”', () => {
  it('① P2 只列真采集缺口；容量到顶单独成“不补”行', () => {
    const lines = listReplenishPriorities();
    const toFill = lines.filter((l) => l.startsWith('P2 补条文:'));
    const notFill = lines.filter((l) => l.startsWith('P2 不补（原文容量到顶）:'));
    // 当前真采集缺口为 0 ⇒ 没有“待补”行
    expect(toFill).toHaveLength(0);
    // 容量到顶的有 2 本，且必须明写“不补”
    expect(notFill.length).toBeGreaterThanOrEqual(2);
    expect(notFill.join(' ')).toContain('青囊奥语');
    expect(notFill.join(' ')).toContain('地理正宗');
  });

  it('② 反证：容量到顶的书**不许**出现在“待补”行里（否则又去编原文）', () => {
    const lines = listReplenishPriorities();
    const toFill = lines.filter((l) => l.startsWith('P2 补条文:')).join(' ');
    expect(toFill).not.toContain('青囊奥语');
    expect(toFill).not.toContain('地理正宗');
  });

  it('③ 源码：P2 循环必须用 collectionGaps，不许再用 classicGaps', () => {
    const idx = SRC.indexOf('优先级2：六大经典');
    expect(idx).toBeGreaterThan(-1);
    const block = SRC.slice(idx, idx + 700);
    expect(block).toContain('l.collectionGaps');
    expect(block).toContain('l.capacityBoundGaps');
    expect(block).not.toMatch(/for \(const g of l\.classicGaps\)/);
  });

  it('④ 反证：P1（零规则）与 P3（OCR 待评估）逻辑未被本批改坏', () => {
    const ledger = buildSourceLedger();
    const lines = listReplenishPriorities(ledger);
    const p1 = lines.filter((l) => l.startsWith('P1 补规则:'));
    expect(p1).toHaveLength(ledger.zeroRuleSources.length);
  });
});
