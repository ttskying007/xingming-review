/**
 * B1633 箭头密度实测算术审计锁（spec① 硬验收「4000→12000+」）
 *
 * 发现（B1633）：主网格 count 公式 count≈D²（D=除数）与 DEM 分辨率无关——B1343 除数 42
 * 时恒 ~1764，旧注释「典型 DEM 达 6000~12000」虚标；加穴周加密总 count≈2800，未达 4000 底线。
 *
 * 修复：除数 42→100（B1633）。本锁用数值探针重算 step 公式验证各分辨率 count 落区间。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

const SRC = readFileSync("src/engine/fengshui/yin/yin_terrain_3d_engine.ts", "utf-8");

// 与引擎 step 公式一致：step=max(2,round(sqrt(W*H)/D))；cols=floor((W-1)/step)
function gridCount(W: number, H: number, D: number) {
  const step = Math.max(2, Math.round(Math.sqrt(W * H) / D));
  return Math.floor((W - 1) / step) * Math.floor((H - 1) / step);
}

describe("B1633 箭头密度实测算术审计锁", () => {
  it("锁1 除数已提至 100 + 诚实注释（修正 B1343 虚标）", () => {
    expect(SRC).toContain("Math.sqrt(width * height) / 100");
    expect(SRC).toContain("虚标");
  });

  it("锁2 数值探针：主网格 count 各分辨率 ≥4000（spec① 硬底线）", () => {
    for (const [W, H] of [[129, 129], [257, 257], [513, 513], [257, 513], [1025, 1025]] as const) {
      expect(gridCount(W, H, 100)).toBeGreaterThanOrEqual(4000);
    }
  });

  it("锁3 数值探针：大 DEM 主网格 ≥10000（穴周加密后冲击 12000+）", () => {
    expect(gridCount(513, 513, 100)).toBeGreaterThanOrEqual(10000);
    expect(gridCount(1025, 1025, 100)).toBeGreaterThanOrEqual(10000);
  });

  it("锁4 穴周加密链在位（halfStep 加密 + 穴周减速汇聚）", () => {
    expect(SRC).toContain("const halfStep = Math.max(1, Math.floor(step / 2))");
    expect(SRC).toContain("slows.push(1); // B1342：穴周加密段箭头全程减速");
  });
});
