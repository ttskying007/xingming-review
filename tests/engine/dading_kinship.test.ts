/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定神数 · 混天图六亲推演校验测试
 * 以身卦纯卦六爻（京房纳甲）为基准，断言五类六亲用神爻的分类与缘分强弱。
 * 黄金用例：乾纯卦（宫五行金），六爻甲子/甲寅/甲辰/壬午/壬申/壬戌。
 */

import { describe, it, expect } from "vitest";
import {
  analyzeDadingKinship,
  KIN_RELATIONS,
  type KinRelation,
} from "../../src/engine/dading/dading_kinship.ts";

function reading(k: ReturnType<typeof analyzeDadingKinship>, rel: KinRelation) {
  return k.readings.find((r) => r.relation === rel)!;
}

describe("大定六亲推演（乾宫金 · 男命黄金用例）", () => {
  const k = analyzeDadingKinship("乾", "金", "男");

  it("身卦与宫五行透传正确", () => {
    expect(k.gongGua).toBe("乾");
    expect(k.gongWx).toBe("金");
    expect(k.gender).toBe("男");
    expect(k.yaos).toHaveLength(6);
  });

  it("五类六亲用神齐备", () => {
    expect(k.readings).toHaveLength(5);
    expect(k.readings.map((r) => r.relation).sort()).toEqual([...KIN_RELATIONS].sort());
    expect(k.readings.every((r) => r.present)).toBe(true);
    expect(k.summary).toContain("俱全");
  });

  it("妻财爻=甲寅(木·第2爻)——金克木为财", () => {
    const r = reading(k, "妻财");
    expect(r.yaoGz).toBe("甲寅");
    expect(r.pos).toBe(2);
    expect(r.wx).toBe("木");
    expect(r.label).toBe("妻室·财帛"); // 男命
  });

  it("官鬼爻=壬午(火·第4爻)——火克金为官", () => {
    const r = reading(k, "官鬼");
    expect(r.yaoGz).toBe("壬午");
    expect(r.pos).toBe(4);
    expect(r.strength).toBe("strong"); // 上卦得位
  });

  it("子孙爻=甲子(水·第1爻)——金生水为子孙", () => {
    const r = reading(k, "子孙");
    expect(r.yaoGz).toBe("甲子");
    expect(r.pos).toBe(1);
    expect(r.wx).toBe("水");
  });

  it("父母爻两现取高位=壬戌(土·第6爻)——土生金为父母", () => {
    const r = reading(k, "父母");
    expect(r.yaoGz).toBe("壬戌");
    expect(r.pos).toBe(6);
    expect(r.count).toBe(2); // 辰(3)、戌(6)
    expect(r.strength).toBe("strong");
  });

  it("兄弟爻=壬申(金·第5爻)——同我为兄弟", () => {
    const r = reading(k, "兄弟");
    expect(r.yaoGz).toBe("壬申");
    expect(r.pos).toBe(5);
    expect(r.wx).toBe("金");
  });
});

describe("大定六亲推演（性别相关称谓）", () => {
  it("女命官鬼称谓=丈夫·官贵", () => {
    const k = analyzeDadingKinship("乾", "金", "女");
    expect(reading(k, "官鬼").label).toBe("丈夫·官贵");
  });

  it("坎宫水身卦六亲用神齐备", () => {
    const k = analyzeDadingKinship("坎", "水", "男");
    expect(k.readings.every((r) => r.present)).toBe(true);
    // 坎纯卦 gongWx=水：妻财=火(午)、官鬼=土、子孙=木(寅)、父母=金(申)、兄弟=水(子)
    expect(reading(k, "子孙").wx).toBe("木");
    expect(reading(k, "妻财").wx).toBe("火");
  });
});
