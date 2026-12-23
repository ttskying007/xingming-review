/**
 * B2584 守门：紫微四化变体两表（中州/钦天）十干逐干对拍锁——闭环 B2582 诚实差距。
 *
 * 考证定案（2026-10，本批检索裁定）：
 * - 中州派（王亭之）：B149 双源定案（ziweifu.com 四派对照表 + pixnet 博客/bose131）——
 *   左辅右弼属辅曜不入四化，戊科太阳/庚科天府/壬科天府代之，余七干与通行本同。
 * - 钦天表（本仓 SIHUA_TABLE_QINTIAN）：十干四十项与《全书》通行本逐句一致
 *   （xingge.tw《安祿權科忌四化訣》底本原文+白话全句：戊贪月弼机/庚日武阴同/壬梁紫府武/癸破巨阴贪），
 *   唯二差异：庚科 太阴→天府、壬科 天府→左辅；与 pixnet 派别一览表「欽天門」列（陽武府同）吻合。
 *   starnum.com.tw 三派表钦天列（戊科天机/壬干禄权错位）经双源裁定不采信。
 * - 通行本基准：xingge.tw 维基文库底本 + shunshi.ai 通行本表 + tianjiyao 速查表三源一致。
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import {
  SIHUA_TABLE_BEIPAI,
  SIHUA_TABLE_ZHONGZHOU,
  SIHUA_TABLE_QINTIAN,
} from "../../src/engine/ziwei/ziwei_stars";

/** 通行本《全书》十干四化（禄权科忌）——b680 BEIPAI_CANON 同源再固化 */
const TONGXING_CANON: Record<string, [string, string, string, string]> = {
  甲: ["廉贞", "破军", "武曲", "太阳"],
  乙: ["天机", "天梁", "紫微", "太阴"],
  丙: ["天同", "天机", "文昌", "廉贞"],
  丁: ["太阴", "天同", "天机", "巨门"],
  戊: ["贪狼", "太阴", "右弼", "天机"],
  己: ["武曲", "贪狼", "天梁", "文曲"],
  庚: ["太阳", "武曲", "太阴", "天同"],
  辛: ["巨门", "太阳", "文曲", "文昌"],
  壬: ["天梁", "紫微", "天府", "武曲"],
  癸: ["破军", "巨门", "太阴", "贪狼"],
};

const row = (t: Record<string, { lu: string; quan: string; ke: string; ji: string }>, g: string) =>
  [t[g].lu, t[g].quan, t[g].ke, t[g].ji] as const;

describe("B2584 中州派四化表十干逐干对拍锁（B149 定案固化）", () => {
  it("差异三干：戊科太阳/庚科天府/壬科天府（辅弼不入四化，太阳天府代科）", () => {
    expect(SIHUA_TABLE_ZHONGZHOU["戊"].ke).toBe("太阳");
    expect(SIHUA_TABLE_ZHONGZHOU["庚"].ke).toBe("天府");
    expect(SIHUA_TABLE_ZHONGZHOU["壬"].ke).toBe("天府");
    // 差异干其余三化与通行本一致（科位替换不牵动禄权忌）
    expect(row(SIHUA_TABLE_ZHONGZHOU, "戊")).toEqual(["贪狼", "太阴", "太阳", "天机"]);
    expect(row(SIHUA_TABLE_ZHONGZHOU, "庚")).toEqual(["太阳", "武曲", "天府", "天同"]);
    expect(row(SIHUA_TABLE_ZHONGZHOU, "壬")).toEqual(["天梁", "紫微", "天府", "武曲"]);
  });

  it("其余七干与通行本逐项一致（三十项零差异）", () => {
    for (const gan of ["甲", "乙", "丙", "丁", "己", "辛", "癸"]) {
      expect(row(SIHUA_TABLE_ZHONGZHOU, gan), `${gan} 中州=通行本`).toEqual(TONGXING_CANON[gan]);
    }
  });
});

describe("B2584 钦天表十干逐干对拍锁（B2584 考证定谳）", () => {
  it("与通行本《全书》诀逐干逐句一致：甲乙丙丁戊己辛癸八干零差异", () => {
    for (const gan of ["甲", "乙", "丙", "丁", "戊", "己", "辛", "癸"]) {
      expect(row(SIHUA_TABLE_QINTIAN, gan), `${gan} 钦天=通行本`).toEqual(TONGXING_CANON[gan]);
    }
  });

  it("唯二差异干：庚科天府（pixnet 派别表欽天門列 陽武府同）/壬科左辅", () => {
    expect(row(SIHUA_TABLE_QINTIAN, "庚")).toEqual(["太阳", "武曲", "天府", "天同"]);
    expect(row(SIHUA_TABLE_QINTIAN, "壬")).toEqual(["天梁", "紫微", "左辅", "武曲"]);
  });

  it("北派表未被本轮改动波及（十干仍等通行本 canon）", () => {
    for (const [gan, canon] of Object.entries(TONGXING_CANON)) {
      expect(row(SIHUA_TABLE_BEIPAI, gan), `${gan} 北派`).toEqual(canon);
    }
  });
});

describe("B2584 源码锚：考证注释落盘", () => {
  const src = readFileSync(
    fileURLToPath(new URL("../../src/engine/ziwei/ziwei_stars.ts", import.meta.url)),
    "utf-8",
  );

  it("钦天表注释含 B2584 考证标记与来源锚（xingge.tw 底本/pixnet 派别表/starnum 不采信裁定/飞星秘仪原书为准）", () => {
    expect(src).toContain("B2584 考证定谳");
    expect(src).toContain("xingge.tw");
    expect(src).toContain("pixnet");
    expect(src).toContain("不采信");
    expect(src).toContain("飞星秘仪");
  });

  it("中州表 B149 双源定案注释仍在位", () => {
    expect(src).toContain("B149 定案");
    expect(src).toContain("WTZ005");
  });
});
