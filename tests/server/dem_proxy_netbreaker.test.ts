/**
 * B526 守门：DEM 全局网络熔断（circuit breaker）。
 * 日志实录 20260911 21:22 burst：8 个不同瓦片 key 各打满重试共 24 次无效出站全 502；
 * in-flight 合并（B509）只覆盖同 key。本守门锁定：①熔断常量与快速失败分支存在；
 * ②成功归零/半开恢复逻辑；③数据类失败不触发熔断计数。
 * getImageCached 为模块内私有（含网络副作用），取源码级断言（同 B519/B521 风格）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const src = readFileSync(resolve(__dirname, "../../server/routes/dem_proxy.ts"), "utf-8");

describe("B526 DEM 全局网络熔断", () => {
  it("熔断状态与阈值常量存在（3 次 / 30s）", () => {
    expect(src).toContain("NET_BREAK_THRESHOLD = 3");
    expect(src).toContain("NET_BREAK_MS = 30 * 1000");
    expect(src).toContain("netBreakOpenUntil");
    expect(src).toContain("netFailStreak");
  });

  it("熔断开启期快速失败（不做出站）且成功归零恢复", () => {
    // B1137：快速失败语义保留（剩余 > NET_BREAK_WAIT_MS 立即返回），短瞬断改有界等待
    expect(src).toContain("if (breakRemain > NET_BREAK_WAIT_MS) return null;");
    expect(src).toContain("NET_BREAK_WAIT_MS = 4 * 1000");
    expect(src).toContain("netFailStreak = 0; // 成功归零（含半开探测恢复）");
    expect(src).toContain("if (netFailStreak >= NET_BREAK_THRESHOLD)");
  });

  it("仅网络类失败计入熔断（数据类分支不含计数）", () => {
    // 提取 networkError 分支与 else 数据类分支，确认计数只在网络分支
    const netBranch = src.split("if (result && 'networkError' in result)")[1]?.split("} else {")[0] ?? "";
    expect(netBranch).toContain("netFailStreak += 1");
    const dataBranch = src.split("failCoolDown.set(key, Date.now()); // 数据类")[0].split("} else {").pop() ?? "";
    expect(dataBranch).not.toContain("netFailStreak += 1");
  });
});
