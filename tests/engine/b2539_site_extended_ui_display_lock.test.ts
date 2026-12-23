import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";

/**
 * B2539 选址扩展评分 UI 专项显示锁（B 方向⑥数据完整性：前端显示遗漏）
 *
 * 背景：B2533 将 evaluateShopSiteExtended 三通道（longmen/signColor/kongwang）
 * 接线进 designShopLayout → design.siteExtended + 建议文本；但结构化字段
 * （局名/评分/催财方/主色 hex/空亡档位/totalBonus）此前无专项 UI 卡片，仅散入建议文案。
 * 本轮在 FengshuiStoreLayoutPanel「综合风水建议」后补三通道卡片。
 *
 * 锁策略：静态结构锁（源码含渲染锚点）+ 数据面锁（shop_layout_engine 输出字段在案）。
 */

describe("B2539 选址扩展 UI 显示锁", () => {
  const panel = readFileSync("src/components/panels/FengshuiStoreLayoutPanel.tsx", "utf-8");

  it("锁1 三通道卡片渲染锚在案（龙门局名+评分/主色hex+评分/空亡档位）", () => {
    expect(panel).toContain("选址扩展评分（龙门八大局·五行配色·空亡）");
    expect(panel).toContain("design.siteExtended.longmen.juName");
    expect(panel).toContain("design.siteExtended.longmen.score");
    expect(panel).toContain("design.siteExtended.signColor.primaryColor.hex");
    expect(panel).toContain("design.siteExtended.signColor.signShape");
    expect(panel).toContain("design.siteExtended.kongwang.severity");
    expect(panel).toContain("design.siteExtended.kongwang.kongwangDirections");
  });

  it("锁2 totalBonus 校正行渲染在案（正负分色）", () => {
    expect(panel).toContain("design.siteExtended.totalBonus");
    expect(panel).toContain("扩展模块总校正");
  });

  it("锁3 数据面：shop_layout_engine 输出 siteExtended 字段+建议注入在案（B2533 接线不回退）", () => {
    const eng = readFileSync("src/engine/fengshui/yang/shop_layout_engine.ts", "utf-8");
    expect(eng).toContain("siteExtended");
    expect(eng).toContain("evaluateShopSiteExtended");
    // 建议注入锚（B2533 步骤 6.6 后置段）
    expect(eng).toContain("选址扩展评分");
  });
});
