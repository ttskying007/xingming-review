/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定神数移植校验测试 —— 断言 TS 引擎输出与交付包原 JS 一致。
 * 覆盖：8 锚点干支大定数 + 木匠命命例(970) + 六十甲子表值
 *      + 两套表严格隔离(体系①DADING_60 vs 体系②DADING_LIUNIAN_SHU)
 *      + 断流年法诀自测 + 混天图书例端到端(财运例1/例2)。
 */

import { describe, it, expect } from "vitest";
import {
  dadingNum,
  calcDading,
  type DadingPillars,
} from "../../src/engine/dading/dading_engine.ts";
import {
  zhiShuToGan,
  daDingLiuNianShu,
  cuoZongShu,
  liuYue,
  isJi,
} from "../../src/engine/dading/liunian_formula.ts";
import { huntianLookup, htDeduce } from "../../src/engine/dading/huntianfu.ts";
import { DADING_60 } from "../../src/engine/dading/dading_tables.ts";
import { DADING_LIUNIAN_SHU } from "../../src/engine/dading/dading_liunian_tables.ts";

describe("大定数核心引擎（体系①）", () => {
  // 交付包 engine.js 已验证的 8 组锚点：dadingNum 公式重算须与 DADING_60 单值表逐值吻合
  const ANCHORS: [string, number][] = [
    ["甲子", 84],
    ["丙寅", 10],
    ["戊寅", 72],
    ["壬子", 84],
    ["庚寅", 108],
    ["己卯", 81],
    ["庚子", 48],
    ["丙戌", 100],
  ];

  it.each(ANCHORS)("干支大定数 dadingNum(%s).n === %i（公式重算 == 单值表）", (gz, n) => {
    expect(dadingNum(gz).n).toBe(n);
    expect((DADING_60 as Record<string, number>)[gz]).toBe(n);
  });

  it("木匠命命例：甲子/丙寅/戊寅/壬子 → 错数720 + 250 = 970", () => {
    const pillars: DadingPillars = { year: "甲子", month: "丙寅", day: "戊寅", hour: "壬子" };
    const r = calcDading(pillars);
    expect(r.base).toBe(720); // 年支子 ∈ 阳支 → 错数
    expect(r.baseName).toBe("错数");
    expect(r.total).toBe(970);
    // 元会运世四宫 = total 各数位 → 数转卦
    expect(r.guas).toHaveLength(4);
    expect(r.guas.map((g) => g.seat)).toEqual(["元", "会", "运", "世"]);
  });

  it("六十甲子表值抽查（体系①）", () => {
    const t = DADING_60 as Record<string, number>;
    expect(t["癸亥"]).toBe(289);
    expect(t["丙辰"]).toBe(63);
    expect(t["丁未"]).toBe(180);
  });
});

describe("两套大定数表严格隔离", () => {
  it("丁未：体系① 单值 180 vs 体系② 8卦对象，不可混用", () => {
    expect((DADING_60 as Record<string, number>)["丁未"]).toBe(180);
    const sys2 = (DADING_LIUNIAN_SHU as Record<string, unknown>)["丁未"];
    expect(typeof sys2).toBe("object");
    expect(sys2).not.toBe(180);
  });

  it("全量 60 甲子：体系①恒为 number，体系②恒为 object", () => {
    const t60 = DADING_60 as Record<string, number>;
    const tLN = DADING_LIUNIAN_SHU as Record<string, unknown>;
    const GAN = ['甲','乙','丙','丁','戊','己','庚','辛','壬','癸'];
    const ZHI = ['子','丑','寅','卯','辰','巳','午','未','申','酉','戌','亥'];
    let count = 0;
    for (let gi = 0; gi < 10; gi++) {
      for (let zi = 0; zi < 12; zi++) {
        if ((gi % 2) !== (zi % 2)) continue; // 只取有效干支对
        const gz = GAN[gi] + ZHI[zi];
        expect(typeof t60[gz]).toBe("number");
        expect(typeof tLN[gz]).toBe("object");
        expect(tLN[gz]).not.toBe(t60[gz]);
        count++;
      }
    }
    expect(count).toBe(60); // 确保检查了全部 60 组
  });

  it("cuoZongShu 走体系① DADING_60（错综数表逐值复用已验证）", () => {
    expect(cuoZongShu("丁未")).toBe(180);
    expect(cuoZongShu("癸亥")).toBe(289);
    expect(cuoZongShu("甲辰")).toBe(195);
  });
});

describe("断流年法诀（体系②）自测", () => {
  it("秩数配天干：1230 → 甲丙戊癸", () => {
    expect(zhiShuToGan(1230)).toBe("甲丙戊癸");
  });

  it("大定流年数：癸未/乾 → [11,17,18,19,21,22,23]（去重升序）", () => {
    expect(daDingLiuNianShu("癸未", "乾")).toEqual([11, 17, 18, 19, 21, 22, 23]);
  });

  it("流月秩数 = 流年秩数 + 流月错综数：会宫 1284 + 甲辰(195) = 1479", () => {
    expect(liuYue("会", 1284, "甲辰").liuYueZhiShu).toBe(1479);
  });

  it("吉凶奇偶：偶吉奇凶", () => {
    expect(isJi(20)).toBe(true);
    expect(isJi(17)).toBe(false);
  });
});

describe("太玄玉景混天图（书例端到端）", () => {
  it("查表 729 格：首序 79 / 动爻 9 命中有效卦", () => {
    const lk = huntianLookup(79, 9);
    expect(lk).not.toBeNull();
    expect(lk?.gua).toBeTruthy();
    expect(lk?.guaNum).toBeGreaterThanOrEqual(1);
  });

  it("财运例1：妻财丁卯(木) + 人命数9544 → 条文序数 8268", () => {
    const r = htDeduce("cai", { gan: "丁", zhi: "卯", wx: "木" }, 9544);
    expect(r.err).toBeUndefined();
    expect(r.sum).toBe(9556);
    expect(r.yu).toBe(79);
    expect(r.dong).toBe(9);
    expect(r.tiaowen).toBe(8268);
  });

  it("财运例2：妻财己未(土) + 人命数3534 → 条文序数 8178", () => {
    const r = htDeduce("cai", { gan: "己", zhi: "未", wx: "土" }, 3534);
    expect(r.err).toBeUndefined();
    expect(r.sum).toBe(3551);
    expect(r.tiaowen).toBe(8178);
  });
});
