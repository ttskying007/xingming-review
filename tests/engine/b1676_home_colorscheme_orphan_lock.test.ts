/**
 * B1676 阳宅居家布局配色方案孤儿接通锁（⑥前端显示遗漏+布局 UI）
 *
 * 背景：RoomDesign.colorScheme（墙面/地板/强调色 3+3 hex，五行配色引擎
 * getColorSchemeForRoom 按房间功能+命主喜用五行计算）产出后前端全链零消费
 * （门店面板 ShopLayoutDesign.colorScheme 已消费 3 处，居家面板 0 处）。
 * B1676 在 FengshuiHomeLayoutPanel 房间卡展开区补配色色卡行（实机可见：
 * 色块+中文标签+hex 值），并固化居家面板设计字段消费审计。
 */
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

const PANEL = readFileSync("src/components/panels/FengshuiHomeLayoutPanel.tsx", "utf-8");
const ENGINE = readFileSync("src/engine/fengshui/yang/residential_layout_engine.ts", "utf-8");

describe("B1676 居家布局配色孤儿接通锁", () => {
  it("锁1 引擎产出 colorScheme（RoomDesign 字段+五行配色表 5 元素齐）", () => {
    expect(ENGINE).toContain("colorScheme: { wall: string; floor: string; accent: string; hexValues: string[] }");
    for (const el of ["金", "木", "水", "火", "土"]) {
      expect(ENGINE.includes(`'${el}': { wall: '#`), `WUXING_COLORS 缺 ${el}`).toBe(true);
    }
  });

  it("锁2 面板消费 colorScheme（色卡行在位：hex 色块+墙面/地板/强调标签）", () => {
    expect(PANEL).toContain("rd.colorScheme");
    expect(PANEL).toContain("配色方案");
    expect(PANEL).toContain("墙面");
    expect(PANEL).toContain("地板");
    expect(PANEL).toContain("强调");
  });

  it("锁3 居家面板设计字段无孤儿（引擎设计字段 ⊆ 面板消费 ∪ 已登记豁免）", () => {
    const m = ENGINE.match(/export interface ResidentialLayoutDesign \{([\s\S]*?)\n\}/);
    expect(m).toBeTruthy();
    const fields = [...m![1].matchAll(/^ {2}(\w+)\??:/gm)].map((x) => x[1]);
    const consumed = new Set(
      [...PANEL.matchAll(/design\??\.(\w+)/g)].map((x) => x[1])
        .concat([...PANEL.matchAll(/(?:rd|\w+Design)\.(\w+)/g)].map((x) => x[1])),
    );
    const missing = fields.filter((f) => !consumed.has(f));
    expect(missing, "居家布局设计孤儿字段: " + missing.join(",")).toEqual([]);
  });
});
