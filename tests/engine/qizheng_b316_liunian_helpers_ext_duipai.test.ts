/**
 * B316 — 七政流年辅助函数补测（qizheng_liunian_helpers.ts 剩余未覆盖函数）
 *
 * B310 已对拍：桃花（三命通会沐浴宫）、文昌（果老食神禄地）、天刑天姚
 * （《全书》安星诀）、红鸾、孤辰寡宿、驿马、劫煞、天乙贵人全表。
 * B316 补测剩余三类：
 *
 * 1. calculateProgressedMingduRuler：大限命度主 progression——限度所躔宿
 *    之度主星为 progressed 命度主（果老以限度躔宿论，见 zhangguo_xingzong
 *    L1428「止从纳音生克与命宫限度有情无情冲守」限度框架）；
 *    无宿名时降级返回 period.palaceName。
 * 2. getMansionRulerByName：28 宿度主全表（角木亢金氐土房日心月尾火箕水 /
 *    斗木牛金女土虚日危月室火壁水 / 奎木娄金胃土昴日毕月觜火参水 /
 *    井木鬼金柳土星日张月翼火轸水，探针 B316 全 28 宿实证 0 不一致），
 *    未知宿名 fallback 太阳。
 * 3. branchRelation：临（同支）/冲（六冲）/合（六合）/无 四态，
 *    六合表：子丑、寅亥、卯戌、辰酉、巳申、午未。
 */
import { describe, it, expect } from "vitest";
import {
  calculateProgressedMingduRuler,
  getMansionRulerByName,
  branchRelation,
} from "../../src/engine/qizheng/qizheng_liunian_helpers.ts";
import type { TimingPeriod } from "../../src/engine/types.ts";

const period = (mansionName?: string, palaceName = "命宫"): TimingPeriod =>
  ({ mansionName, palaceName } as unknown as TimingPeriod);

describe("B316 二十八宿度主全表（七政宿度主）", () => {
  it("东方七宿：角木亢金氐土房日心月尾火箕水", () => {
    expect(getMansionRulerByName("角宿")).toBe("木星");
    expect(getMansionRulerByName("亢宿")).toBe("金星");
    expect(getMansionRulerByName("氐宿")).toBe("土星");
    expect(getMansionRulerByName("房宿")).toBe("太阳");
    expect(getMansionRulerByName("心宿")).toBe("太阴");
    expect(getMansionRulerByName("尾宿")).toBe("火星");
    expect(getMansionRulerByName("箕宿")).toBe("水星");
  });

  it("北方七宿：斗木牛金女土虚日危月室火壁水", () => {
    expect(getMansionRulerByName("斗宿")).toBe("木星");
    expect(getMansionRulerByName("牛宿")).toBe("金星");
    expect(getMansionRulerByName("女宿")).toBe("土星");
    expect(getMansionRulerByName("虚宿")).toBe("太阳");
    expect(getMansionRulerByName("危宿")).toBe("太阴");
    expect(getMansionRulerByName("室宿")).toBe("火星");
    expect(getMansionRulerByName("壁宿")).toBe("水星");
  });

  it("西方七宿：奎木娄金胃土昴日毕月觜火参水", () => {
    expect(getMansionRulerByName("奎宿")).toBe("木星");
    expect(getMansionRulerByName("娄宿")).toBe("金星");
    expect(getMansionRulerByName("胃宿")).toBe("土星");
    expect(getMansionRulerByName("昴宿")).toBe("太阳");
    expect(getMansionRulerByName("毕宿")).toBe("太阴");
    expect(getMansionRulerByName("觜宿")).toBe("火星");
    expect(getMansionRulerByName("参宿")).toBe("水星");
  });

  it("南方七宿：井木鬼金柳土星日张月翼火轸水 + 未知宿 fallback 太阳", () => {
    expect(getMansionRulerByName("井宿")).toBe("木星");
    expect(getMansionRulerByName("鬼宿")).toBe("金星");
    expect(getMansionRulerByName("柳宿")).toBe("土星");
    expect(getMansionRulerByName("星宿")).toBe("太阳");
    expect(getMansionRulerByName("张宿")).toBe("太阴");
    expect(getMansionRulerByName("翼宿")).toBe("火星");
    expect(getMansionRulerByName("轸宿")).toBe("水星");
    expect(getMansionRulerByName("不存在的宿")).toBe("太阳");
  });
});

describe("B316 大限命度主 progression", () => {
  it("有宿名 → 以限度所躔宿之度主星为 progressed 命度主", () => {
    expect(calculateProgressedMingduRuler(period("角宿"))).toBe("木星");
    expect(calculateProgressedMingduRuler(period("心宿"))).toBe("太阴");
    expect(calculateProgressedMingduRuler(period("毕宿"))).toBe("太阴");
  });

  it("无宿名 → 降级返回宫位名", () => {
    expect(calculateProgressedMingduRuler(period(undefined, "迁移"))).toBe("迁移");
  });
});

describe("B316 地支关系四态", () => {
  it("临（同支）/冲（六冲对称）", () => {
    expect(branchRelation("子", "子")).toBe("临");
    expect(branchRelation("子", "午")).toBe("冲");
    expect(branchRelation("午", "子")).toBe("冲");
    expect(branchRelation("巳", "亥")).toBe("冲");
    expect(branchRelation("亥", "巳")).toBe("冲");
  });

  it("合（六合全表：子丑寅亥卯戌辰酉巳申午未）", () => {
    expect(branchRelation("子", "丑")).toBe("合");
    expect(branchRelation("寅", "亥")).toBe("合");
    expect(branchRelation("卯", "戌")).toBe("合");
    expect(branchRelation("辰", "酉")).toBe("合");
    expect(branchRelation("巳", "申")).toBe("合");
    expect(branchRelation("午", "未")).toBe("合");
    // 对称
    expect(branchRelation("丑", "子")).toBe("合");
    expect(branchRelation("申", "巳")).toBe("合");
  });

  it("无（非临冲合）", () => {
    expect(branchRelation("子", "卯")).toBe("无");
    expect(branchRelation("寅", "巳")).toBe("无");
  });
});
