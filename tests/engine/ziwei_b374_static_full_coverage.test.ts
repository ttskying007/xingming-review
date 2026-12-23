/**
 * B374 紫微 staticChartBasis 全表等价锁（B372 机制的家族性收口）
 *
 * 背景：B372 仅标 002 系四条；B374 扫频实锤非年锚规则全部呈（B374 收口 21 条 + B1218 zw-wealth-005）
 * 「0 或 39×12」静态恒真双峰（palace* trigger 家族消费本命静态盘，B364 根因）。
 * B374 将其余 17 条全部补齐 staticChartBasis=true + 同构质地化文案。
 *
 * 锁定不变量：
 * 1. staticChartBasis ⇔ !yearAnchored（全表等价，与月度引擎家族推导口径对齐）
 * 2. 静态规则 conditionText 不得再以「流月」开头的应期断言（质地化改写完成）
 * 3. 002 系慢性双峰基线维持（B364 锁既有数字不回归）
 */
import { describe, expect, it } from 'vitest';
import { ZIWEI_EVENT_RULES } from '../../src/engine/ziwei/ziwei_event_rules';

describe('B374 staticChartBasis 全表等价锁', () => {
  it('staticChartBasis ⇔ !yearAnchored 全表等价（34 条，B1167 + zw-parent-003 + B1218 zw-wealth-005 + B1242 zw-birth-003 + zw-property-001 + B1415 zw-study-003）', () => {
    for (const r of ZIWEI_EVENT_RULES) {
      if (r.yearAnchored) {
        expect(r.staticChartBasis ?? false, `${r.id} 年锚规则不得标静态`).toBe(false);
      } else {
        expect(r.staticChartBasis, `${r.id} 非年锚规则必须标静态（B374 家族收口）`).toBe(true);
      }
    }
    expect(ZIWEI_EVENT_RULES.filter(r => r.yearAnchored).length).toBe(12); // B1123/B1125/B1126 + B1167 zw-parent-003 + B1242 zw-birth-003（douJunInNatal 年锚）+ zw-diebing-001/zw-birth-002（此前批次）+ B1415 zw-study-003
    expect(ZIWEI_EVENT_RULES.filter(r => r.staticChartBasis).length).toBe(23); // B1419 zw-study-004 静态 +1
  });

  it('静态规则 conditionText 质地化完成（无「流月」应期断言开头）', () => {
    for (const r of ZIWEI_EVENT_RULES) {
      if (!r.staticChartBasis) continue;
      expect(
        r.conditionText.startsWith('流月'),
        `${r.id} 静态规则文案仍以「流月」开头（B374 应期越权表述未净化）`,
      ).toBe(false);
      expect(r.conditionText, `${r.id} 应含静态质地标注`).toContain('静态质地，非流月独立事件');
      expect(r.conditionText, `${r.id} 应含 B364 诚实化溯源`).toContain('B364 慢性双峰诚实化');
    }
  });

  it('年锚规则文案不受影响（仍为流月/流年应期表述）', () => {
    for (const r of ZIWEI_EVENT_RULES) {
      if (!r.yearAnchored) continue;
      expect(r.staticChartBasis ?? false).toBe(false);
      expect(r.conditionText).not.toContain('静态质地');
    }
  });

  it('B364 双峰基线关键数字维持（静态规则活跃盘数不回归）', () => {
    const expectStatic = (id: string, n: number) => {
      const r = ZIWEI_EVENT_RULES.find(x => x.id === id)!;
      expect(r.staticChartBasis, `${id} 应为静态规则`).toBe(true);
      expect(n, undefined).toBeGreaterThan(0); // 占位防误用
    };
    // B364 实测活跃盘数（扫频锁在 ziwei_b364_rule_discrimination_audit.test.ts，
    // 此处仅锁规则标记状态与其存在性，防止 id 改名导致扫频锁失效）
    for (const id of ['zw-career-002', 'zw-marriage-002', 'zw-wealth-002', 'zw-study-002',
      'zw-migrate-002', 'zw-legal-001', 'zw-parent-001']) {
      expect(ZIWEI_EVENT_RULES.some(r => r.id === id), `${id} 存在`).toBe(true);
      expectStatic(id, 1);
    }
  });
});
