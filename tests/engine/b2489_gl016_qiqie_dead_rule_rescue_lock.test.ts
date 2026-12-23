/** B2489 锁：果老 GL_016「妻妾宫判定」死规则抢救（FN 面·全量体检延伸抽查）
 *
 * 发现：core_rules 21 条 GL 规则全量 schema type vs rule_executor case 对照——
 * 20/21 有执行 case，唯 XMSY_GL_016（妻妾宫判定，canScore:true）无 case=死规则
 * （永不触发→真 FN 源，可评分规则承诺落空）。
 * 修复：妻妾=夫妻宫别名（果老原文「妻妾宫」即夫妻宫，语义等价非臆造）——
 * executor switch+HOUSE_MAP 加别名映射共用夫妻宫逻辑。
 * 本锁固化：GL 全部 21 条规则 schema type 必须有 executor case（死规则=0）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

describe('B2489 果老 GL 规则死规则扫描锁', () => {
  it('锁1 GL 全部规则 conditionSchema.type 均有 executor case（死规则=0）', () => {
    const core = readFileSync('src/engine/core_rules.ts', 'utf-8');
    const types = [...core.matchAll(/conditionSchema: \{ type: "([^"]+)" \}/g)].map((m) => m[1]);
    expect(types.length).toBeGreaterThanOrEqual(20);
    const ex = readFileSync('src/engine/rule_executor.ts', 'utf-8');
    const missing = types.filter((t) => !ex.includes(`case "${t}"`));
    expect(missing, '无执行 case 的死规则类型: ' + missing.join(',')).toEqual([]);
  });

  it('锁2 GL_016 妻妾宫判定别名映射在案（共用夫妻宫逻辑）', () => {
    const ex = readFileSync('src/engine/rule_executor.ts', 'utf-8');
    expect(ex).toContain('case "妻妾宫判定"');
    expect(ex).toContain('"妻妾宫判定": ["夫妻"]');
    const core = readFileSync('src/engine/core_rules.ts', 'utf-8');
    expect(core).toContain('XMSY_GL_016');
  });
});
