/**
 * 紫微斗数全书卷二安星诀核对测试（B113 深度文献审计）
 *
 * 来源：《紫微斗数全书》清刊本卷二安星诀全文（zwds_full.txt，2026-09 深度检索）
 * 逐诀对照现行安星表，全部一致：
 * - 安禄存诀「甲生禄存在寅宫，乙生在卯丙戊巳，丁己禄存停午方，
 *   庚禄居申辛禄酉，壬禄在亥癸禄子」→ LUCUN_TABLE 一致
 * - 安擎羊陀罗诀「禄前擎羊后陀罗…前安擎羊禄后安陀罗」→ QINGYANG=禄+1/TUOLUO=禄-1 一致
 * - 安天马诀「申子辰人马居寅，巳酉丑人马居亥，寅午戌人马居申，亥卯未人马居巳」→ TIANMA 一致
 * - 安文昌文曲诀「文昌从戌上起子时逆到生时；文曲从辰上起子时顺到生时」→ 一致
 * - 安左辅右弼诀「左辅正月起于辰顺逢生月；右弼正月宫寻戌逆至正月」→ 一致
 * - 安火铃诀「寅午戌人丑卯方，申子辰人寅戌扬，巳酉丑人卯戌位，亥卯未人酉戌房」→ 一致
 * - 四化诀「壬梁紫府武宿是」→ 壬干化科=天府（批次59修正锚点）一致
 */
import { describe, it, expect } from "vitest";
import {
  LUCUN_TABLE, QINGYANG_TABLE, TUOLUO_TABLE,
  TIANMA_TABLE, WENCHANG_TABLE, WENQU_TABLE,
  ZUOFU_TABLE, YOUBI_TABLE, HUOXING_START, LINGXING_START,
  SIHUA_TABLE_BEIPAI,
} from "../../src/engine/ziwei/ziwei_stars.ts";

describe("安禄存诀（卷二原文）", () => {
  it("甲寅/乙卯/丙戊巳/丁己午/庚申/辛酉/壬亥/癸子", () => {
    expect(LUCUN_TABLE["甲"]).toBe(2);  // 寅
    expect(LUCUN_TABLE["乙"]).toBe(3);  // 卯
    expect(LUCUN_TABLE["丙"]).toBe(5);  // 巳
    expect(LUCUN_TABLE["戊"]).toBe(5);  // 巳
    expect(LUCUN_TABLE["丁"]).toBe(6);  // 午
    expect(LUCUN_TABLE["己"]).toBe(6);  // 午
    expect(LUCUN_TABLE["庚"]).toBe(8);  // 申
    expect(LUCUN_TABLE["辛"]).toBe(9);  // 酉
    expect(LUCUN_TABLE["壬"]).toBe(11); // 亥
    expect(LUCUN_TABLE["癸"]).toBe(0);  // 子
  });
});

describe("安擎羊陀罗诀（禄前擎羊后陀罗）", () => {
  it("擎羊=禄存+1、陀罗=禄存-1（mod12）", () => {
    for (const gan of ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"]) {
      const lu = LUCUN_TABLE[gan];
      expect(QINGYANG_TABLE[gan]).toBe((lu + 1) % 12);
      expect(TUOLUO_TABLE[gan]).toBe((lu - 1 + 12) % 12);
    }
  });
  it("癸禄在子：丑宫擎羊、亥宫陀罗（诀例）", () => {
    expect(QINGYANG_TABLE["癸"]).toBe(1);  // 丑
    expect(TUOLUO_TABLE["癸"]).toBe(11);   // 亥
  });
});

describe("安天马诀（三合局人马位）", () => {
  it("申子辰→寅、巳酉丑→亥、寅午戌→申、亥卯未→巳", () => {
    expect(TIANMA_TABLE[0]).toBe(2);   // 申子辰→寅
    expect(TIANMA_TABLE[1]).toBe(11);  // 巳酉丑→亥
    expect(TIANMA_TABLE[2]).toBe(8);   // 寅午戌→申
    expect(TIANMA_TABLE[3]).toBe(5);   // 亥卯未→巳
  });
});

describe("安文昌文曲诀", () => {
  it("文昌从戌起子时逆数；文曲从辰起子时顺数", () => {
    expect(WENCHANG_TABLE[0]).toBe(10); // 子时→戌
    expect(WENCHANG_TABLE[1]).toBe(9);  // 丑时→酉
    expect(WENQU_TABLE[0]).toBe(4);     // 子时→辰
    expect(WENQU_TABLE[1]).toBe(5);     // 丑时→巳
  });
});

describe("安左辅右弼诀", () => {
  it("左辅辰起顺；右弼戌起逆", () => {
    expect(ZUOFU_TABLE[0]).toBe(4);  // 正月→辰
    expect(ZUOFU_TABLE[1]).toBe(5);  // 二月→巳
    expect(YOUBI_TABLE[0]).toBe(10); // 正月→戌
    expect(YOUBI_TABLE[1]).toBe(9);  // 二月→酉
  });
});

describe("安火铃诀", () => {
  it("寅午戌丑卯、申子辰寅戌、巳酉丑卯戌、亥卯未酉戌", () => {
    expect(HUOXING_START[2]).toBe(1);  // 寅午戌→丑
    expect(LINGXING_START[2]).toBe(3); // 寅午戌→卯
    expect(HUOXING_START[0]).toBe(2);  // 申子辰→寅
    expect(LINGXING_START[0]).toBe(10);// 申子辰→戌
    expect(HUOXING_START[1]).toBe(3);  // 巳酉丑→卯
    expect(LINGXING_START[1]).toBe(10);// 巳酉丑→戌
    expect(HUOXING_START[3]).toBe(9);  // 亥卯未→酉
    expect(LINGXING_START[3]).toBe(10);// 亥卯未→戌
  });
});

describe("四化诀（卷二原文锚点）", () => {
  it("壬梁紫府武宿是 → 壬干化科=天府（批次59修正锚点）", () => {
    expect(SIHUA_TABLE_BEIPAI["壬"].ke).toBe("天府");
    expect(SIHUA_TABLE_BEIPAI["甲"].lu).toBe("廉贞");
  });
});
