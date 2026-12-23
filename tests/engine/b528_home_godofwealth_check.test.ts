/**
 * B528 守门：居家侧财神位落位检测 + alignGodOfWealth 双形状泛化。
 * 居家（FengshuiHomeLayoutPanel）：不擅改用户户型，在八宅综合分析区块内提示
 * god_of_wealth 家具是否落在生气财位（MarkerData type='wealth' 形状）。
 * 门店（B525）：模板导入自动对齐（ShopPositionMark kind='wealth' 形状）。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { PRESET_STORE_LAYOUTS, alignGodOfWealth } from "../../src/data/preset_store_layouts";

const panelSrc = readFileSync(resolve(__dirname, "../../src/components/panels/FengshuiHomeLayoutPanel.tsx"), "utf-8");

describe("B528 居家财神位落位检测", () => {
  it("alignGodOfWealth 兼容居家 MarkerData 形状（type='wealth'，无 auspicious 字段）", () => {
    const tpl = PRESET_STORE_LAYOUTS[0];
    const markerShape = { marks: [{ type: "wealth", worldX: 600, worldY: 400 }] };
    const out = alignGodOfWealth(tpl, markerShape as any);
    const gw = out.furniture!.find(f => f.kind === "god_of_wealth")!;
    expect(gw.x + gw.width / 2).toBeCloseTo(600, 0);
    // 原 shopPositions 形状（kind='wealth'）仍工作（B525 回归）
    const out2 = alignGodOfWealth(tpl, { marks: [{ kind: "wealth", auspicious: true, worldX: 600, worldY: 400 }] } as any);
    expect(out2.furniture!.find(f => f.kind === "god_of_wealth")!.x).toBe(out.furniture!.find(f => f.kind === "god_of_wealth")!.x);
  });

  it("居家面板：财神位落位检测提示存在（得位✓/未得位⚠ 双分支 + 生气财位锚定）", () => {
    expect(panelSrc).toContain("kind === 'god_of_wealth'");
    expect(panelSrc).toContain("m.type === 'wealth'");
    expect(panelSrc).toContain("财神位已落在生气财位");
    expect(panelSrc).toContain("财神位未在生气财位");
    // 提示不擅改户型：仅展示检测结论，无 setFloorPlan 写回
    const checkBlock = panelSrc.split("B528：财神位落位检测")[1]?.split("{/* 八宅八方位 */")[0] ?? "";
    expect(checkBlock).not.toContain("setFloorPlan");
  });
});
