/**
 * B657 守门：斗首法诚实化注记锁——协纪辨伪在案+表值待考标注
 *
 * 协纪辨方书存目辨伪逐字（xieji_bianfang.txt L7435）：斗首五行「為偽托可知…
 * 觀者知其無稽」——本仓维持民间三僚法实装（通书通行）但必须诚实标注：
 * ①源码含协纪辨伪逐字锚+「未经语料逐字校勘」注记；②协纪语料含辨伪原文。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { DOUSHOU_WUXING } from "../../src/engine/date_selection/doushou";

describe("B657 斗首诚实化锁", () => {
  it("源码注记：协纪辨伪锚+B666 取证修复注记在案（B666 合法更新）", () => {
    const src = readFileSync(new URL("../../src/engine/date_selection/doushou.ts", import.meta.url), "utf8");
    expect(src, "协纪辨伪引用").toContain("其為偽托可知");
    expect(src, "取证修复").toContain("B666 取证修复");
    expect(src, "化气修复").toContain("B666 修复");
  });

  it("协纪语料辨伪原文在档（L7435）", () => {
    const t = readFileSync(new URL("../../docs/gj/txt/xieji_bianfang.txt", import.meta.url), "utf8");
    expect(t).toContain("按斗首五行不知其所自起");
    expect(t).toContain("觀者知其無稽");
  });

  it("B903 表值对拍收口：DOUSHOU_WUXING 24 山与多源口诀逐字全对（土6/金4/水4/木4/火6）", () => {
    // 口诀（南虚子/易先生炉传/福山堂/threetong/天玉宫五源一致）：
    // 壬子巽巳辛戌土，乙庚辰酉是金神。坤申甲卯原属水，艮寅丁未木成林。
    // 癸丑丙午山属火，乾亥两山火同宗。
    expect(DOUSHOU_WUXING).toEqual({
      '壬': '土', '子': '土', '巽': '土', '巳': '土', '辛': '土', '戌': '土',
      '癸': '火', '丑': '火', '丙': '火', '午': '火', '乾': '火', '亥': '火',
      '艮': '木', '寅': '木', '丁': '木', '未': '木',
      '甲': '水', '卯': '水', '坤': '水', '申': '水',
      '乙': '金', '辰': '金', '庚': '金', '酉': '金',
    });
    expect(Object.keys(DOUSHOU_WUXING)).toHaveLength(24);
  });
});
