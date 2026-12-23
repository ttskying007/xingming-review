/**
 * B680 守门：紫微四化三表逐干复核锁——北派《全书》标准 10 干全对固化，
 * 流派变体（中州/钦天）差异注记锁（合法分野，B628 同名异法裁定延伸）。
 */
import { describe, expect, it } from "vitest";
import { SIHUA_TABLE_BEIPAI, SIHUA_TABLE_ZHONGZHOU, SIHUA_TABLE_QINTIAN } from "../../src/engine/ziwei/ziwei_stars";

const BEIPAI_CANON: Record<string, [string, string, string, string]> = {
  甲: ["廉贞", "破军", "武曲", "太阳"],
  乙: ["天机", "天梁", "紫微", "太阴"],
  丙: ["天同", "天机", "文昌", "廉贞"],
  丁: ["太阴", "天同", "天机", "巨门"],
  戊: ["贪狼", "太阴", "右弼", "天机"],
  己: ["武曲", "贪狼", "天梁", "文曲"],
  庚: ["太阳", "武曲", "太阴", "天同"],
  辛: ["巨门", "太阳", "文曲", "文昌"],
  壬: ["天梁", "紫微", "天府", "武曲"], // 全书原文「壬梁紫府武宿是」
  癸: ["破军", "巨门", "太阴", "贪狼"],
};

describe("B680 四化三表复核锁", () => {
  it("北派十干逐干对拍《全书》标准（禄权科忌）", () => {
    for (const [gan, [lu, quan, ke, ji]] of Object.entries(BEIPAI_CANON)) {
      const r = SIHUA_TABLE_BEIPAI[gan];
      expect(r.lu, `${gan}禄`).toBe(lu);
      expect(r.quan, `${gan}权`).toBe(quan);
      expect(r.ke, `${gan}科`).toBe(ke);
      expect(r.ji, `${gan}忌`).toBe(ji);
    }
  });

  it("中州派差异注记锁：戊科太阳/庚科天府/壬科天府", () => {
    expect(SIHUA_TABLE_ZHONGZHOU["戊"].ke).toBe("太阳");
    expect(SIHUA_TABLE_ZHONGZHOU["庚"].ke).toBe("天府");
    expect(SIHUA_TABLE_ZHONGZHOU["壬"].ke).toBe("天府");
    // 其余七干与北派相同
    for (const gan of ["甲", "乙", "丙", "丁", "己", "辛", "癸"]) {
      expect(SIHUA_TABLE_ZHONGZHOU[gan]).toEqual(SIHUA_TABLE_BEIPAI[gan]);
    }
  });

  it("钦天门差异注记锁：庚科天府", () => {
    expect(SIHUA_TABLE_QINTIAN["庚"].ke).toBe("天府");
  });
});
