// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { calculateYangAdjustment } from '../../src/engine/fengshui/passage_rule_engine';

/**
 * B4864 —— 阳宅「古籍判据」把**不参与计分**的维度也显示成红/绿分数
 *
 * 事实：`calculateYangAdjustment()` 只累加 `dimension === 'overall'` 的 delta
 * （阳宅维度消费集 `CONSUMED_YANG_DIMS = {'overall'}`）；
 * 而面板对**每条** evidence 都渲染 `+5`/`-3` 的绿/红徽标 ⇒ 用户读成"这条朝向条文加了 5 分"。
 *
 * 实测规模：8075 条条文里 **5164 条** `applicableTo` 含 `yang`，其中
 * `facing 2266 / overall 2239 / water 581 / sand 74 / xue 3 / dragon 1`
 * ⇒ **只有 overall 那 2239 条真影响阳宅总分**，其余 2925 条是"引据"。
 *
 * 修：非 overall 维度显示灰色「引据」+ `title` 说明（`data-testid="yang_passage_evidence_ref"`）。
 */

const PANEL = fs.readFileSync('src/components/panels/yang/YangResultsPanel.tsx', 'utf8');
const ENGINE = fs.readFileSync('src/engine/fengshui/passage_rule_engine.ts', 'utf8');

describe('B4864 阳宅条文引据不计分', () => {
  it('① 引擎侧事实：只累加 overall（否则本批的"引据"标记就是错的）', () => {
    const idx = ENGINE.indexOf('export function calculateYangAdjustment');
    const body = ENGINE.slice(idx, idx + 400);
    expect(body).toContain("ev.dimension === 'overall'");
    // 反证：不许出现"所有维度都加"的写法
    expect(body).not.toContain('adjustment += ev.scoreDelta;\n  }\n  return');
  });

  it('② **行为**：overall +5 与 facing +5 混在一起 ⇒ 只算 overall', () => {
    const ev = (dimension: string, scoreDelta: number) => ({ dimension, scoreDelta } as never);
    expect(calculateYangAdjustment([ev('overall', 5), ev('facing', 5), ev('water', -3)])).toBe(5);
    expect(calculateYangAdjustment([ev('facing', 5)])).toBe(0);   // 单条朝向 ⇒ 零影响
    expect(calculateYangAdjustment([ev('overall', 999)])).toBeLessThanOrEqual(20); // 有上限
  });

  it('③ 面板：非 overall 维度必须显示「引据」而不是分数', () => {
    /**
     * B4865 —— 判据从"面板里硬编码 `ev.dimension === 'overall'`"迁移到
     * **单一真源 `isDimensionScored(dimension, scene)`**（能力不变：只有 overall 显示分数）。
     */
    expect(PANEL).toContain("isDimensionScored(ev.dimension, 'yang') ? (");
    expect(PANEL).toContain('引据');
    expect(PANEL).toContain('data-testid="yang_passage_evidence_ref"');
    expect(PANEL).toContain('不参与阳宅计分');
  });

  it('④ **反证**：overall 分支仍必须显示分数（别把该显示的也一起改成"引据"）', () => {
    const i = PANEL.indexOf("isDimensionScored(ev.dimension, 'yang') ? (");
    const window = PANEL.slice(i, i + 700);
    expect(window).toContain('{ev.scoreDelta > 0 ? \'+\' : \'\'}{ev.scoreDelta}');
  });

  it('⑤ 实数核对：阳宅含 facing 规则的条文远多于 overall（"引据"不是边缘情况）', async () => {
    const { getAllPassages } = await import('../../src/engine/fengshui/passages/passage_provider');
    const all = getAllPassages();
    const yang = all.filter((p) => p.rule?.applicableTo?.includes('yang'));
    const overall = yang.filter((p) => p.rule?.dimension === 'overall');
    expect(yang.length).toBeGreaterThan(4000);
    expect(overall.length).toBeGreaterThan(2000);
    expect(yang.length - overall.length).toBeGreaterThan(1000);   // 引据规模
  });
});
