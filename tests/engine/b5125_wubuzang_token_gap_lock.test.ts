/**
 * B5125 —— **五不葬条文里 3 个 token 无生产点**（实测，登记为已知缺口）
 *
 * `ZS_038`「山之不可葬者五」的 `rule.condition.keywords` 引用 5 个 token：
 * `barren_hill`(童山) / `pass_mountain`(过山) / `broken_mountain`(断山) /
 * `rocky_terrain`(石山) / `isolated_peak`(独山)。
 *
 * 实测（2026-11-26）：
 * - `barren_hill` 在 `TOKEN_REGISTRY` 里声明 `producer: yin/index.ts`（唯一有生产点的）；
 * - 另 4 个在 `feature_registry.ts` 与 `yin/index.ts` 里**都没有任何生产点**
 *   （词汇表里只有 `broken_army_shape` / `broken_sand_gap`，没有 `broken_mountain`/`rocky_terrain`/`isolated_peak`）。
 * ⇒ 该条 `scoreDelta −4` **只能由童山触发**，断山/石山/过山/独山四类**永不触发**。
 *
 * **本批不修**（补 token 需要权威可测信号，否则臆造 → 红线 4），只做两件事：
 * 1. 在审计报告里把这条缺口写明（含“为什么不修”）；
 * 2. 用锁把**这个事实**钉住 —— 4 个无生产点 token 的集合不许悄悄变化，
 *    也不许有人把另两个（有生产点的）当成同样处理。
 *
 * 另外记录一条**负结论**：想做“token 不可达”自动闸门，但本库 token 绝大多数是**动态生成**的
 * （`zeri_*`/`month_*`/`layout_*`… 数以千计），静态扫描会把它们全判成不可达 —— **分母不对**，不可做。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { allFengshuiPassages } from '../../src/engine/fengshui/passages/index.ts';

const REGISTRY = fs.readFileSync('src/engine/fengshui/feature_registry.ts', 'utf8');
const YIN = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const DOC = fs.readFileSync('docs/fengshui_rules_application_audit.md', 'utf8');

/** 已登记的“无生产点”token（改动必须同步改这里与审计报告） */
const KNOWN_UNWIRED = ['broken_mountain', 'rocky_terrain', 'isolated_peak', 'pass_mountain'];

function ruleOf(id: string) {
  return (allFengshuiPassages as unknown as {
    id: string;
    rule?: { condition?: { keywords?: string[] }; effect?: { recommendation?: string } };
  }[]).find((p) => p.id === id);
}

describe('B5125 五不葬条文的 token 生产点', () => {
  it('① 条文 ZS_038 存在，且条件恰好引用 5 个 token', () => {
    const p = ruleOf('ZS_038');
    expect(p?.rule?.condition?.keywords).toHaveLength(5);
  });

  it('② 已登记缺口准确：`KNOWN_UNWIRED` 里的 3 个在两处源码中确实没有生产点', () => {
    for (const t of KNOWN_UNWIRED) {
      expect(REGISTRY, `${t} 竟然出现在 feature_registry`).not.toContain(t);
      expect(YIN, `${t} 竟然出现在 yin/index`).not.toContain(t);
    }
  });

  it('③ 反证·5 个里**只有** `barren_hill` 有生产点（不能把 5 个一律当成无生产点）', () => {
    expect(REGISTRY).toContain("token: 'barren_hill'");
    expect(REGISTRY).toContain('yin/index.ts');           // 它的 producer 声明
    // 其余 4 个：两处源码都没有
    for (const t of ['pass_mountain', 'broken_mountain', 'rocky_terrain', 'isolated_peak']) {
      expect(REGISTRY).not.toContain(t);
      expect(YIN).not.toContain(t);
    }
  });

  it('③b（B5126）**文案不许比判据走得远**：recommendation 必须点名“童山”，不许写成“此山形犯五不葬之忌”', () => {
    const p = ruleOf('ZS_038') as unknown as { rule?: { effect?: { recommendation?: string } } };
    const rec = p?.rule?.effect?.recommendation ?? '';
    expect(rec).toContain('童山');
    // 旧文案会让人以为五类都被判过了
    expect(rec).not.toContain('此山形犯五不葬之忌');
  });

  it('④ 审计报告写明这条缺口 + 为什么不修 + 为什么不做自动闸门', () => {
    expect(DOC).toContain('ZS_038');
    for (const t of KNOWN_UNWIRED) expect(DOC).toContain(t);
    expect(DOC).toContain('红线 4');
    expect(DOC).toContain('分母不对');
  });
});
