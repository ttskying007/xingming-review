/**
 * B1450 零规则来源治理锁
 *
 * 背景：fengshui_coverage_audit 的 zeroRuleSources 基线为 3，B1430-B1449 新入库 14 本古籍
 * 未挂任何 PassageRule，导致 zeroRuleSources 涨到 14（红线：新入库书必须至少带 1 条规则）。
 * 本轮为 14 本各从已落表条文中提取挂 1 条真实 PassageRule（行级锚定原文、温和 effect）。
 *
 * 锁定内容：
 * 1. 十四本 zero-rule 书目各 withRule >= 1；
 * 2. 全库 zeroRuleSources 数 <= 3（回基线）；
 * 3. 新挂规则均为 keyword_present / feature_match / direction_match / always 真实条件类型，
 *    不允许 "conditionSchema": "true" 式伪规则；
 * 4. 新挂规则含古籍语义 aspect + recommendation，scoreDelta 在 ±10 单条上限内。
 */
import { describe, it, expect } from 'vitest';
import { allFengshuiPassages } from '../../src/engine/fengshui/passages/index';

const B1450_SOURCES: Array<{ source: string; id: string }> = [
  { source: '平砂玉尺经', id: 'PSCJ_002' },
  { source: '地理辨惑', id: 'DBH_002' },
  { source: '阳宅指南', id: 'YZZN_001' },
  { source: '二十四山罗经', id: 'ESSLJ_001' },
  { source: '平沙玉尺辨伪', id: 'PSBW_005' },
  { source: '催官篇续', id: 'CGXC_002' },
  { source: '雪心赋补遗', id: 'XQBY_003' },
  { source: '青囊序', id: 'QNX_002' },
  { source: '宅法举隅', id: 'ZFJY_004' },
  { source: '蒋公字字金', id: 'ZIZIJIN_003' },
  { source: '地理古镜歌', id: 'DGJ_006' },
  { source: '青乌经', id: 'QWJ_002' },
  { source: '太极图说', id: 'QNJ_015' },
  { source: '地理醒心录', id: 'DXL_001' },
];

const VALID_CONDITION_TYPES = new Set([
  'keyword_present',
  'feature_match',
  'direction_match',
  'score_range',
  'negation',
  'always',
]);

describe('B1450 零规则来源治理锁', () => {
  it('十四本新入库古籍各挂 >= 1 条真实 PassageRule', () => {
    for (const { source, id } of B1450_SOURCES) {
      const list = allFengshuiPassages.filter(p => p.source === source);
      expect(list.length, `${source} 应有落表条文`).toBeGreaterThan(0);
      const withRule = list.filter(p => p.rule);
      expect(
        withRule.length,
        `${source} 应至少挂 1 条规则（红线：新入库书必须至少带 1 条规则）`,
      ).toBeGreaterThanOrEqual(1);
      // B1450 挂规则的那条条文必须在库中
      const anchor = list.find(p => p.id === id);
      expect(anchor, `${source} 锚条文 ${id} 应在库中`).toBeTruthy();
      expect(anchor!.rule, `${source} 锚条文 ${id} 应带 rule`).toBeTruthy();
    }
  });

  it('全库 zeroRuleSources 回到基线（<= 3）', () => {
    const sources = new Set(allFengshuiPassages.map(p => p.source));
    const zeroRule = [...sources].filter(
      s => allFengshuiPassages.filter(p => p.source === s && p.rule).length === 0,
    );
    expect(zeroRule.length).toBeLessThanOrEqual(3);
  });

  it('新挂规则条件类型真实、效果温和且有古籍语义', () => {
    for (const { source, id } of B1450_SOURCES) {
      const anchor = allFengshuiPassages.find(p => p.source === source && p.id === id)!;
      const rule = anchor.rule!;
      expect(VALID_CONDITION_TYPES.has(rule.condition.type), `${id} 条件类型须真实`).toBe(true);
      expect(
        Math.abs(rule.effect.scoreDelta),
        `${id} 单条 scoreDelta 上限 10`,
      ).toBeLessThanOrEqual(10);
      expect(rule.effect.confidence).toBeGreaterThan(0);
      expect(rule.effect.confidence).toBeLessThanOrEqual(1);
      expect(rule.effect.aspect.length).toBeGreaterThan(0);
      expect(rule.effect.recommendation?.length ?? 0).toBeGreaterThan(0);
      expect(rule.applicableTo.length).toBeGreaterThan(0);
      // 规则须锚定原文：条文文本非空且与新规则同条文
      expect(anchor.text.length).toBeGreaterThan(0);
    }
  });
});
