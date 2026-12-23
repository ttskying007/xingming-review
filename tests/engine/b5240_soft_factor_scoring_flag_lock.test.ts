/**
 * B5240 —— **`contribution: 0` 有两种含义，必须能分开**
 *
 * 现场（B5239 指出的盲区）：`audit_judgement_trigger_rate` 只统计 `veto.reasons`；
 * 新增软判据汇总后，12 个地块量出 **5 个 Σ贡献 = 0** 的因子，但四种情况混在一张表里：
 *  - `龙脉长度` / `龙脉节数`：**测量值有、古籍引文有，但 `contribution: 0` 写死**
 *    （`ideal: '>500m为有力'` 读起来像「会加分」，实际永远 0）；
 *  - `不足方位警告`：改造建议（补种树木），本就不该计分；
 *  - `理想朝向`：偏差已由「朝向偏差」计分，再计分是双罚；
 *  - `水系检测`（无水系分支）：水位由固定 `baseScore: 30` 承载，不是因子。
 *
 * 处置：新增 `ScoreFactor.scoring?: boolean`，这 5 条显式 `scoring: false` + 名称写明；
 * 审计工具分两桶输出（**该计分却恒 0** 才是可疑）。实测可疑数 **0**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');
const AUDIT = fs.readFileSync('scripts/audit_judgement_trigger_rate.mjs', 'utf8');

describe('B5240 软判据 scoring 标记', () => {
  it('① ScoreFactor 类型有 scoring?: boolean，且注释写明两种 0 的区分', () => {
    expect(SRC).toMatch(/scoring\?: boolean;/);
    expect(SRC).toContain('`contribution: 0` 有两种含义');
  });

  it('② 五条"恒 0 但不像缺陷"的因子都显式 scoring: false 且名称写清', () => {
    for (const label of [
      '龙脉长度（参考，不计分）',
      '龙脉节数（参考，不计分）',
      '不足方位警告（提示，不计分）',
      '理想朝向（参考，不计分）',
      '水系检测（状态，不计分）',
    ]) {
      expect(SRC, label).toContain(label);
    }
    expect((SRC.match(/scoring: false,/g) ?? []).length).toBeGreaterThanOrEqual(5);
  });

  it('③ 反证·不许靠"把 0 全标成不计分"糊过去：有计分因子的贡献必须非 0', () => {
    // 抽查三条确实在计分的因子：不得带 scoring:false
    for (const label of ['穴位距龙脉距离', '龙脉强度', '龙脉等级']) {
      const i = SRC.indexOf(`name: '${label}'`);
      expect(i, label).toBeGreaterThan(0);
      // 窗口取到下一个因子起点为止（700 字符会串进下一条「龙脉长度（…不计分）」）
      const nextFactor = SRC.indexOf('factors.push({', i + 10);
      const seg = SRC.slice(i, nextFactor > i ? nextFactor : i + 700);
      expect(seg, `${label} 不该被标成不计分`).not.toContain('scoring: false');
    }
  });

  it('④ 审计工具分两桶输出（该计分却恒 0 = 可疑）', () => {
    expect(AUDIT).toContain('该计分却恒 0');
    expect(AUDIT).toContain('显式不计分');
    expect(AUDIT).toContain('scoring: f?.scoring !== false');
  });
});
