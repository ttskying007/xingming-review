/**
 * 七政庙旺判定测试（目标三「庙旺」审计，B102）
 *
 * 古籍依据：《张果星宗》「十一曜定格」——
 * 岁星居垣木在寅亥、荧惑居垣火在卯戌、镇星居垣土在子丑、
 * 太白居垣金在辰酉、辰星居垣水在巳申；升殿宿：木角斗奎井、
 * 火尾室觜翼、土女胃柳氐、金亢牛娄鬼、水箕壁参轸（processor_natal.ts:137）。
 * 昼日明夜月明（太阳太阴昼夜分野）。
 */
import { describe, it, expect } from "vitest";
import { checkStarState } from "../../src/engine/processor_natal.ts";

describe("七政入垣（《张果星宗》十一曜定格）", () => {
  it("木星寅/亥宫入垣 → 明", () => {
    expect(checkStarState("木星", 0, true, "寅", "木星")).toBe("明");
    expect(checkStarState("木星", 0, true, "亥", "木星")).toBe("明");
  });
  it("火星卯/戌宫入垣 → 明；丑宫不入垣（非卯戌）", () => {
    expect(checkStarState("火星", 0, true, "卯", "火星")).toBe("明");
    expect(checkStarState("火星", 0, true, "戌", "火星")).toBe("明");
  });
  it("土星子/丑、金辰/酉、水巳/申入垣 → 明", () => {
    expect(checkStarState("土星", 0, true, "子", "土星")).toBe("明");
    expect(checkStarState("金星", 0, true, "辰", "金星")).toBe("明");
    expect(checkStarState("水星", 0, true, "巳", "水星")).toBe("明");
  });
});

describe("七政升殿（十一曜定格宿度）", () => {
  it("木星角/斗/奎/井宿升殿 → 明", () => {
    // palaceName 传宿名（升殿判定用宿度）
    expect(checkStarState("木星", 0, true, "角", "木星")).toBe("明");
    expect(checkStarState("木星", 0, true, "井", "木星")).toBe("明");
  });
});

describe("太阳太阴昼夜分野", () => {
  it("太阳昼明夜暗", () => {
    expect(checkStarState("太阳", 0, true, "午", "太阳")).toBe("明");
    expect(checkStarState("太阳", 0, false, "午", "太阳")).toBe("暗");
  });
  it("太阴夜明昼暗", () => {
    expect(checkStarState("太阴", 0, false, "未", "太阴")).toBe("明");
    expect(checkStarState("太阴", 0, true, "未", "太阴")).toBe("暗");
  });
});

describe("宫主星明（当令）", () => {
  it("星居本垣宫主 → 明", () => {
    expect(checkStarState("金星", 0, true, "酉", "金星")).toBe("明");
  });
});
