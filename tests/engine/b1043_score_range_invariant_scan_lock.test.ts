/**
 * B1043 永久测试：分数/概率**区间不变量**扫描（八字/七政侧）——「调整后未重截断」模式审计
 *
 * 由来：B1042 在紫微流月层发现「clamp 之后再做 `*= / +=` 调整却**不再截断**，导致跌破
 * 声明区间」的真实缺陷。本批把该模式**扫描到八字/七政侧**（脚本：识别「变量先被
 * Math.max/min 截断 → 随后 40 行内被 *= / += / -= 修改」），得 33 处初筛 / **7 处**
 * 「20 行内未见再次截断」。逐一核对后**均为良性**：
 *   · 部分在 **return 语句内**完成最终截断（扫描器启发式未覆盖该形态）——如
 *     `qizheng_monthly_transit.ts`（`score: Math.max(0, Math.min(1, score))`）；
 *   · 部分调整分属**互斥分支**、且分数**按对象/六亲独立初始化**——如 `bazi_liuqin_deep.ts`
 *     （`let score = 60` 在每个六亲分支内重建，「金寒水冷 cap 40」与「官生印 +12」不重叠）；
 *   · `bazi_scoring.ts` 已在交互加成后**显式重新应用上限**（源码注释「重新应用上限」）。
 *
 * 本测试**锁定这些最终截断点**：任何后续编辑若移除它们，将直接失败（防止同类缺陷回归）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B1043 区间不变量（调整后重截断）', () => {
  it('bazi_scoring：神煞交互加成后**显式重新应用上限**（同一上限常量）', () => {
    const s = read('src/engine/bazi/bazi_scoring.ts');
    // 首次截断 + 加成 + 重新截断 三要素齐备
    expect(s).toContain('rawScore = Math.max(-SHENSHA_SCORE_CAP, Math.min(SHENSHA_SCORE_CAP, rawScore));');
    expect(s).toContain('rawScore += interaction.bonus;');
    expect(s).toContain('// 重新应用上限');
    const occurrences = s.split('rawScore = Math.max(-SHENSHA_SCORE_CAP, Math.min(SHENSHA_SCORE_CAP, rawScore));').length - 1;
    expect(occurrences, '该截断应出现≥2 次（首算 + 交互后）').toBeGreaterThanOrEqual(2);
  });

  it('qizheng_monthly_transit：最终截断在 **return 语句内**（成分评分 0..1）', () => {
    const s = read('src/engine/qizheng/qizheng_monthly_transit.ts');
    expect(s).toContain('score: Math.max(0, Math.min(1, score)),');
    // 先调整后返回
    expect(s).toContain('let score = 0.5 + 0.18 * 吉 - 0.15 * 凶;');
    expect(s).toContain('if (合 > 0) score += (adverse ? -0.1 : 0.08) * Math.min(2, 合);');
  });

  it('bazi_liuqin_deep：每个六亲分支**独立初始化** score（跨分支 cap 不互相影响）', () => {
    const s = read('src/engine/bazi/bazi_liuqin_deep.ts');
    expect(s).toContain('let score = 60;');
    // 子女「金寒水冷」cap 与 父母「官生印」加分分属不同分支
    expect(s).toContain("score = Math.min(score, 40);");
    expect(s).toContain("score += 12;");
    // 初始化点唯一（分支内），确保各六亲互不干扰
    expect(s.split('let score = 60;').length - 1).toBe(1);
  });

  it('bazi_wangshuai_4d：finalScore 仅设上限，但 rawScore **构造性非负**（无需下截断）', () => {
    const s = read('src/engine/bazi/bazi_wangshuai_4d.ts');
    // 两个维度的最终映射（仅 Math.min 上限）
    expect(s).toContain('const finalScore = Math.min(15, Math.round(rawScore * 15 / 25));');
    expect(s).toContain('const finalScore = Math.min(10, Math.round(rawScore * 10 / 20));');
    // 非负构造保证：初值 0 + 扣减均 Math.max(0, …) 且带 >0 守卫
    expect(s).toContain('let rawScore = 0;');
    expect(s).toContain('rawScore = Math.max(0, rawScore - 5);');
    expect(s).toContain('rawScore = Math.max(0, rawScore - 4);');
    expect(s).toContain('rawScore > 0) {');
    // 无裸扣减（未加 max(0) 守卫的 -= 不存在）
    expect(/rawScore\s*-=/.test(s)).toBe(false);
  });

  it('扫描方法学登记：模式与启发式局限（return 内截断 / 互斥分支）已记录', () => {
    const ledger = read('docs/问题发现台账.md');
    expect(ledger).toContain('B1043');
    expect(ledger).toContain('调整后未重截断');
    expect(ledger).toContain('return 语句内');
  });
});
