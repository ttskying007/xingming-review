/**
 * B525 守门：财神位坐向自适应对齐（alignGodOfWealth）。
 * 模板 god_of_wealth 家具原为固定坐标；导入模板时按八宅财位标记（kind='wealth'）
 * 自动对齐，钳制户型边界内；无财位标记时原样返回（不臆造方位）。
 */
import { describe, it, expect } from "vitest";
import { PRESET_STORE_LAYOUTS, alignGodOfWealth } from "../../src/data/preset_store_layouts";

const tpl = PRESET_STORE_LAYOUTS[0];

describe("B525 财神位坐向自适应对齐", () => {
  it("有财位标记时财神家具中心对准财位点且在户型边界内", () => {
    const marks = [{ kind: "wealth", auspicious: true, worldX: 600, worldY: 400 }];
    const out = alignGodOfWealth(tpl, { marks });
    const gw = out.furniture!.find(f => f.kind === "god_of_wealth")!;
    expect(gw.x + gw.width / 2).toBeCloseTo(600, 0);
    expect(gw.y + gw.height / 2).toBeCloseTo(400, 0);
    expect(gw.x).toBeGreaterThanOrEqual(0);
    expect(gw.y).toBeGreaterThanOrEqual(0);
    expect(gw.x + gw.width).toBeLessThanOrEqual(tpl.dimensions.width);
    // 其它家具不动
    const counter = out.furniture!.find(f => f.kind === "counter");
    expect(counter).toEqual(tpl.furniture!.find(f => f.kind === "counter"));
  });

  it("财位点越界时钳制在户型内", () => {
    const marks = [{ kind: "wealth", auspicious: true, worldX: 9999, worldY: -50 }];
    const out = alignGodOfWealth(tpl, { marks });
    const gw = out.furniture!.find(f => f.kind === "god_of_wealth")!;
    expect(gw.x + gw.width / 2).toBeLessThanOrEqual(tpl.dimensions.width);
    expect(gw.y + gw.height / 2).toBeGreaterThanOrEqual(0);
  });

  it("无财位标记时原样返回（不臆造方位）", () => {
    const marks = [{ kind: "wenchang", auspicious: true, worldX: 600, worldY: 400 }];
    const out = alignGodOfWealth(tpl, { marks });
    expect(out).toBe(tpl);
    expect(alignGodOfWealth(tpl, null)).toBe(tpl);
  });

  it("原地修改不影响模板库原对象（浅拷贝返回）", () => {
    const marks = [{ kind: "wealth", auspicious: true, worldX: 600, worldY: 400 }];
    const before = JSON.stringify(tpl.furniture);
    alignGodOfWealth(tpl, { marks });
    expect(JSON.stringify(tpl.furniture)).toBe(before);
  });
});
