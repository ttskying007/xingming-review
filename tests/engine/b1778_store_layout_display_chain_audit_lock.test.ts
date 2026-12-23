/**
 * B1778 ⑥店铺布局显示链审计锁（诚实登记批）：
 * designShopLayout 输出的 ShopLayoutDesign 全部 10 个顶层字段（含 B1568 条文证据/评分调整）
 * 均被 FengshuiStoreLayoutPanel 消费，无孤儿字段、无 TODO 占位。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const PANEL = readFileSync('src/components/panels/FengshuiStoreLayoutPanel.tsx', 'utf-8');
const ENG = readFileSync('src/engine/fengshui/yang/shop_layout_engine.ts', 'utf-8');

describe('B1778 店铺布局显示链审计锁', () => {
  it('引擎输出字段齐全（含条文证据/评分调整）', () => {
    expect(ENG).toContain('export interface ShopLayoutDesign');
    for (const k of ['cashRegister', 'displays', 'altar', 'colorScheme', 'frontDesign', 'openingDates', 'lubanDimensions', 'passageEvidence', 'passageScoreAdjustment']) {
      expect(ENG).toContain(k);
    }
  });

  it('面板全消费：10 字段均 ≥1 次引用', () => {
    for (const k of ['cashRegister', 'displays', 'altar', 'colorScheme', 'frontDesign', 'openingDates', 'lubanDimensions', 'passageEvidence', 'passageScoreAdjustment', 'recommendations']) {
      expect((PANEL.match(new RegExp(k, 'g')) ?? []).length).toBeGreaterThanOrEqual(1);
    }
  });

  it('无未实装占位', () => {
    expect(PANEL).not.toMatch(/TODO|待实装|未实装/);
  });
});
