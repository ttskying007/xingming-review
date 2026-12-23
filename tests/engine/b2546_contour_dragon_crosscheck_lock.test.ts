/**
 * B2546 龙脉 × 等高线形态第三特征源交叉校验锁（B 方向·寻龙精准度）
 *
 * 用户诉求（2026-10-10）：多源相互校验——OSM/卫星图片/等高线/地图路名。
 * 本批落地等高线形态源（DEM 派生海拔带穿越率判据，advisory-only）：
 *   · 龙脉沿脊行进 → 相邻采样点海拔带缓变（穿越率低 → 顺脊）
 *   · 走向抖动 → 频繁穿越海拔带（穿越率高 → 震荡）
 * 诚实化：等高线与脊线同为 DEM 派生（同源不同特征：梯度骨架 vs 标量切面），
 * 校验对象是龙脉追踪算法的自洽性，非独立外部源——头注已标注。
 */
import { describe, it, expect } from "vitest";
import { crosscheckDragonWithContours } from "../../src/engine/fengshui/yin/contour_dragon_crosscheck";
import type { DEMGrid } from "../../src/engine/fengshui/yin/terrain";
import type { DragonVein } from "../../src/engine/fengshui/types";

/** 合成 DEM：64×64，沿对角线山脊（脊线海拔 100m，向两侧线性衰减） */
function makeRidgeDEM(): DEMGrid {
  const N = 64;
  const data = new Float32Array(N * N);
  for (let r = 0; r < N; r++) {
    for (let c = 0; c < N; c++) {
      // 脊线在 c === r；海拔 = 100 - |r-c|*3（每格降 3m），山脚 clamp 至 0（真实山体无负海拔）
      data[r * N + c] = Math.max(0, 100 - Math.abs(r - c) * 3);
    }
  }
  return { width: N, height: N, data, bbox: [116.0, 39.5, 116.08, 39.58], resolution: 14 };
}

/** 沿脊龙脉（c=r 对角线从西北到东南：lat 降 lng 升，主脉非 synthetic） */
function makeOnRidgeVein(): DragonVein[] {
  const path: Array<[number, number]> = [];
  for (let i = 0; i <= 20; i++) {
    const t = i / 20;
    const lng = 116.0 + t * 0.08;
    const lat = 39.58 - t * 0.08; // r 增大方向（maxLat-lat 反演）→ 与脊线 r=c 同步
    path.push([lat, lng]); // b2771：B2758 契约 path=[lat,lng]（dragon_vein.ts L798 权威），fixture 同步
  }
  return [{ path, level: "main", strength: 0.9 } as unknown as DragonVein];
}

/** 锯齿抖动脉：沿脊线正弦横跳（|r-c| 周期性摆动 → 海拔折返，带序频繁反转） */
function makeZigzagVein(): DragonVein[] {
  const path: Array<[number, number]> = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const lng = 116.0 + t * 0.08;
    const lat = 39.58 - t * 0.08;
    // 垂直脊线方向（lng+δ, lat+δ 同向偏移 → r,c 同减 → |r-c| 不变？不——
    // 法向取 (lng+δ, lat+δ)：c 与 r 同时减小 → r-c 差不变；
    // 真法向是改变 r 与 c 反向：lat+δ（r−）不动 lng（c 不变）→ |r-c| 摆动 ✓
    const offset = 7 * Math.sin((i / 8) * Math.PI * 2) * 0.00125; // ±7 格（±21m，带 5↔9 折返）
    path.push([lat + offset, lng]); // b2771：契约同步 [lat,lng]
  }
  return [{ path, level: "main", strength: 0.9 } as unknown as DragonVein];
}

describe("B2546 龙脉×等高线形态校验", () => {
  it("锁1 沿脊龙脉 → 低穿越率 → 顺脊", () => {
    const r = crosscheckDragonWithContours(makeOnRidgeVein(), makeRidgeDEM());
    expect(r).not.toBeNull();
    expect(r!.crossingRatio).toBeLessThanOrEqual(0.18);
    expect(r!.level).toBe("顺脊");
    expect(r!.sampledPoints).toBeGreaterThanOrEqual(12);
  });

  it("锁2 锯齿抖动脉 → 高穿越率 → 震荡", () => {
    const r = crosscheckDragonWithContours(makeZigzagVein(), makeRidgeDEM());
    expect(r).not.toBeNull();
    // 阈值以合成形态实测分布校准（沿脊 0.00-0.02 / 抖动 0.26+，见 contour_dragon_crosscheck 头注）
    expect(r!.crossingRatio).toBeGreaterThan(0.25);
    expect(r!.level).toBe("震荡");
    expect(r!.crossingCount).toBeGreaterThanOrEqual(8);
    // 对照：显著高于沿脊例的量级
    const smooth = crosscheckDragonWithContours(makeOnRidgeVein(), makeRidgeDEM())!;
    expect(r!.crossingRatio).toBeGreaterThan(smooth.crossingRatio + 0.15);
  });

  it("锁3 null 安全：无主脉/synthetic 主脉/空 DEM 均返回 null", () => {
    const dem = makeRidgeDEM();
    expect(crosscheckDragonWithContours([], dem)).toBeNull();
    // 全 synthetic
    const syn = makeOnRidgeVein();
    (syn[0] as any).synthetic = true;
    expect(crosscheckDragonWithContours(syn, dem)).toBeNull();
    // 空 DEM
    const empty: DEMGrid = { width: 2, height: 2, data: new Float32Array(4), bbox: [116, 39.5, 116.01, 39.51], resolution: 30 };
    expect(crosscheckDragonWithContours(makeOnRidgeVein(), empty)).toBeNull();
  });
});
