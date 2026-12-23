/**
 * 紫微星曜五行生克制化测试（B117 深度文献补全）
 *
 * 古籍来源：《紫微斗数全书》卷二「论星辰生克制化」（zwds_full.txt）：
 * 「星曜全明生克制化之机，次看落于何宫，如廉真属火在寅宫，乃木乡能生廉真
 *  之火，若武曲金星与廉真同度，则武曲为财而无用也」
 */
import { describe, it, expect } from "vitest";
import {
  ZIWEI_STAR_ELEMENT, starPalaceRelation, twoStarRelation,
} from "../../src/engine/ziwei/ziwei_star_element.ts";
import { readFileSync } from "node:fs";
import path from "node:path";

describe("十四主星五行（全书论星辰生克制化口径）", () => {
  it("廉贞火/武曲金/紫微土/天机木/太阴水等", () => {
    expect(ZIWEI_STAR_ELEMENT["廉贞"]).toBe("火");
    expect(ZIWEI_STAR_ELEMENT["武曲"]).toBe("金");
    expect(ZIWEI_STAR_ELEMENT["紫微"]).toBe("土");
    expect(ZIWEI_STAR_ELEMENT["天机"]).toBe("木");
    expect(ZIWEI_STAR_ELEMENT["太阴"]).toBe("水");
    expect(ZIWEI_STAR_ELEMENT["贪狼"]).toBe("木");
    expect(ZIWEI_STAR_ELEMENT["七杀"]).toBe("金");
    expect(ZIWEI_STAR_ELEMENT["太阳"]).toBe("火");
  });
  it("十四主星全收录", () => {
    expect(Object.keys(ZIWEI_STAR_ELEMENT)).toHaveLength(14);
  });
});

describe("星居宫支生克（全书「次看落于何宫」）", () => {
  it("廉贞火居寅（木乡）→ 得生（全书例）", () => {
    expect(starPalaceRelation("廉贞", "寅")).toBe("得生");
  });
  it("武曲金居午（火乡）→ 受克", () => {
    expect(starPalaceRelation("武曲", "午")).toBe("受克");
  });
  it("紫微土居未（土）→ 比和", () => {
    expect(starPalaceRelation("紫微", "未")).toBe("比和");
  });
});

describe("同度生克（全书「武曲金星与廉真同度」）", () => {
  it("武曲金克廉贞火 → 廉贞火被金克？反查：火克金", () => {
    // 廉贞火克武曲金 → twoStarRelation(廉贞, 武曲) = 克
    expect(twoStarRelation("廉贞", "武曲")).toBe("克");
  });
  it("天机木生廉贞火", () => {
    expect(twoStarRelation("天机", "廉贞")).toBe("生");
  });
});

describe("接入本命强度分层（源码溯源）", () => {
  it("ziwei_yearly_strength 引用星辰生克制化并含全书注释", () => {
    const src = readFileSync(path.resolve(process.cwd(), "src/engine/ziwei/ziwei_yearly_strength.ts"), "utf-8");
    expect(src).toContain("starPalaceRelation");
    expect(src).toContain("论星辰生克制化");
    expect(src).toContain("廉真属火在寅宫");
  });
});
