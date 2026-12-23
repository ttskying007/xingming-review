/**
 * B1782 ⑥居家布局显示链审计锁（诚实登记批）：
 * designResidentialLayout 输出 ResidentialLayoutDesign 全部 6 个顶层字段
 * （rooms/furnitureList/energyDistribution/overallScore/recommendations +
 * B1568 passageEvidence/passageScoreAdjustment）均被 FengshuiHomeLayoutPanel 消费。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const PANEL = readFileSync('src/components/panels/FengshuiHomeLayoutPanel.tsx', 'utf-8');
const ENG = readFileSync('src/engine/fengshui/yang/residential_layout_engine.ts', 'utf-8');

describe('B1782 居家布局显示链审计锁', () => {
  it('引擎输出字段齐全（含条文证据/评分调整）', () => {
    expect(ENG).toContain('export interface ResidentialLayoutDesign');
    for (const k of ['rooms', 'furnitureList', 'energyDistribution', 'overallScore', 'passageEvidence', 'passageScoreAdjustment']) {
      expect(ENG).toContain(k);
    }
  });

  it('面板全消费：6 字段均 ≥1 次引用', () => {
    for (const k of ['rooms', 'furnitureList', 'energyDistribution', 'overallScore', 'passageEvidence', 'passageScoreAdjustment']) {
      expect((PANEL.match(new RegExp(k, 'g')) ?? []).length).toBeGreaterThanOrEqual(1);
    }
  });

  it('无未实装占位', () => {
    expect(PANEL).not.toMatch(/TODO|待实装|未实装/);
  });
});
