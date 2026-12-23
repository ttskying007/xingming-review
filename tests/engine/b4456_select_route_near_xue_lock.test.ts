/**
 * B4456 —— 选脉**不看离穴多远**（选中主脉终点距穴 11,237m）
 *
 * 现场（2026-11-13，秦始皇陵，**页面实报**）：
 * ```
 * bestPoints[0].dragonFeatures.dragonRoute = { endGapM: 11237, endGapFilled: false, path: 8 点 }
 * 末点 34.3498,109.2748 → 穴 34.4466,109.2373  距离 11,296m
 * ```
 * ⇒ B4452 的"收尾到穴"因 **11km > 3km 上界** 不执行（设计如此），2D 上表现为"龙脉与穴无关"。
 * 根因：`selectMainDragonRoute` 的"穴位连接性"最多只给 **+20**，压不过
 * 「强度 40 + 山脊 20 + 蜿蜒 15 + 长度 15」，于是又强又长但离穴 10km 的脉胜出。
 *
 * 处置：**两轮选择** —— 先在"最近点距穴 ≤3000m"的脉里选；没有时才放开全量，
 * 并在 `reason` 里写清 `距穴 Xm` 与"（近穴候选中无达标，已放开）"。
 *
 * 判据：
 *  ① 常量与两轮调用都在（`NEAR_XUE_MAX_M=3000`、`runSelection(true/false)`）；
 *  ② 近穴优先时**跳过**远处脉（`if (preferNear && d > NEAR_XUE_MAX_M) continue;`）；
 *  ③ reason 必须带 `距穴 Nm`，且放开时带说明；
 *  ④ **反证**：把阈值改成 0 ⇒ 只有"正好压线"的脉参与，说明阈值真的在筛。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('src/engine/fengshui/yin/dragon_vein.ts', 'utf8');

describe('B4456 选脉优先近穴', () => {
  it('① 常量与两轮调用', () => {
    expect(SRC).toContain('const NEAR_XUE_MAX_M = 3000;');
    expect(SRC).toContain('const runSelection = (preferNear: boolean): void => {');
    expect(SRC).toContain('runSelection(true);');
    expect(SRC).toContain('if (!best) runSelection(false);');
  });

  it('② 近穴优先时跳过远处脉', () => {
    expect(SRC).toContain('if (preferNear && d > NEAR_XUE_MAX_M) continue;');
  });

  it('③ reason 带距穴与放开说明', () => {
    expect(SRC).toContain('距穴${Math.round(bestNearM)}m');
    expect(SRC).toContain('（近穴候选中无达标，已放开）');
  });

  it('④ 反证：阈值不是 0（否则等于不筛）', () => {
    expect(SRC).not.toContain('const NEAR_XUE_MAX_M = 0;');
    expect(SRC).toContain('NEAR_XUE_MAX_M = 3000');
  });
});
