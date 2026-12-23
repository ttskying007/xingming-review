/**
 * 七政逆行判定测试（目标三「七政顺逆留伏」审计，B100）
 *
 * 背景：2026-09 发现 isRetrograde 采用单时刻历表标记，火星/木星在逆行窗口外
 * 仍报逆行（卡滞）——逆行断言错误。修正为优先用有限差分速度符号判定。
 *
 * 权威锚点（天文逆行窗口）：
 * - 火星逆行 2024-12-06 至 2025-02-23
 * - 木星逆行 2024-10-09 至 2025-02-04
 */
import { describe, it, expect } from "vitest";
import { calculateHighPrecisionOrbitalPositions } from "../../src/engine/astro_ephemeris.ts";

function posAt(dateStr: string) {
  const jd = Date.parse(dateStr) / 86400000 + 2440587.5;
  return calculateHighPrecisionOrbitalPositions(jd, 114.3, 30.6);
}

describe("火星逆行窗口（2024-12-06 至 2025-02-23）", () => {
  it("窗口外顺行（2024-11-01 / 2025-03-10）", () => {
    expect(posAt("2024-11-01T12:00:00Z")["火星"].isRetrograde).toBe(false);
    expect(posAt("2025-03-10T12:00:00Z")["火星"].isRetrograde).toBe(false);
  });
  it("窗口内逆行（2024-12-25 / 2025-01-20）", () => {
    expect(posAt("2024-12-25T12:00:00Z")["火星"].isRetrograde).toBe(true);
    expect(posAt("2025-01-20T12:00:00Z")["火星"].isRetrograde).toBe(true);
  });
});

describe("木星逆行窗口（2024-10-09 至 2025-02-04）", () => {
  it("窗口外顺行（2024-09-01 / 2025-03-01）", () => {
    expect(posAt("2024-09-01T12:00:00Z")["木星"].isRetrograde).toBe(false);
    expect(posAt("2025-03-01T12:00:00Z")["木星"].isRetrograde).toBe(false);
  });
  it("窗口内逆行（2024-11-15 / 2025-01-15）", () => {
    expect(posAt("2024-11-15T12:00:00Z")["木星"].isRetrograde).toBe(true);
    expect(posAt("2025-01-15T12:00:00Z")["木星"].isRetrograde).toBe(true);
  });
});

describe("太阴/太阳逆行判定", () => {
  it("太阳/太阴 isRetrograde 布尔可判（不抛错）", () => {
    const pos = posAt("2025-01-15T12:00:00Z");
    for (const s of ["太阳", "太阴"]) {
      expect(typeof (pos as any)[s]?.isRetrograde).toBe("boolean");
    }
  });
});

describe("黄经精度回归（B78 锚点）", () => {
  it("2025-01-15 火星黄经在合理范围（0-360）", () => {
    const lon = posAt("2025-01-15T12:00:00Z")["火星"].longitude;
    expect(lon).toBeGreaterThanOrEqual(0);
    expect(lon).toBeLessThan(360);
  });
});
