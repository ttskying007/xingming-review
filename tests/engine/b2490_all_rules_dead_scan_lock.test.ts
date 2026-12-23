/** B2490 锁：全规则库死规则扫描（B2489 方法推广，纯审计批）
 *
 * 扫描面：rule_base 拼接的全部规则库（expansion_rules/core_rules/star_palace_rules/
 * rule_data）中 canScore:true 规则的 conditionSchema.type vs rule_executor case 全集。
 * 实测：223 条可评分规则 100% 有执行 case（B2489 修复 GL_016 后死规则=0）。
 * 本锁固化全库不变式：任何新增 canScore 规则若无 executor case 即红。
 * 注：十一曜定格 184 条为解释型数据本体（不计分红线 5），不属 canScore 面。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const LIBS = [
  'src/engine/expansion_rules.ts',
  'src/engine/core_rules.ts',
  'src/engine/star_palace_rules.ts',
  'src/engine/rule_data.ts',
];

describe('B2490 全规则库死规则扫描锁', () => {
  it('锁1 全部 canScore 规则的 schema type 均有 executor case（死规则=0 全库不变式）', () => {
    const ex = readFileSync('src/engine/rule_executor.ts', 'utf-8');
    let total = 0;
    const dead: string[] = [];
    for (const f of LIBS) {
      const c = readFileSync(f, 'utf-8');
      const rules = c.split(/\n  \{/);
      for (const r of rules) {
        if (!r.includes('canScore: true')) continue;
        total++;
        const m = r.match(/conditionSchema: \{[^}]*type: "([^"]+)"/);
        if (!m) continue;
        if (!ex.includes(`case "${m[1]}"`)) {
          const rid = r.match(/ruleId: "([^"]+)"/);
          dead.push(`${f}:${rid ? rid[1] : '?'}→${m[1]}`);
        }
      }
    }
    expect(total, '可评分规则总数').toBeGreaterThanOrEqual(200);
    expect(dead, '死规则清单').toEqual([]);
  });

  it('锁2 执行 case 分派器覆盖四族判定（果老星曜/十二宫/月触发/其它）', () => {
    const ex = readFileSync('src/engine/rule_executor.ts', 'utf-8');
    for (const fn of ['executeGuolaoAstral', 'executeTwelveHouseTopic', 'executeMonthlyTrigger']) {
      expect(ex.includes(fn), `${fn} 在案`).toBe(true);
    }
    expect(ex).toContain('妻妾宫判定'); // B2489 别名修复持续在案
  });
});
