/**
 * B691 守门：七政化曜落宫消费面锁（B679 表锁延伸）——
 * 果老《张果星宗》「欲推天嗣者即其变曜中化贵者是也」：
 * 天嗣十干表 ≡ getBianYaoTable 化贵列 10/10 运行时全等。
 */
import { describe, expect, it } from "vitest";
import { getBianYaoTable } from "../../src/engine/qizheng/qizheng_bianyao";

const TIANSHI_STAR: Record<string, string> = {
  甲: "太阴", 乙: "水星", 丙: "紫气", 丁: "计都", 戊: "罗睺",
  己: "火星", 庚: "月孛", 辛: "木星", 壬: "金星", 癸: "土星",
};

describe("B691 化曜消费面锁", () => {
  it("天嗣 ≡ 变曜化贵列（十干运行时全等，果老诀消费面互锁）", () => {
    for (const g of ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"]) {
      const t = getBianYaoTable(g) as Record<string, string>;
      expect(t["贵"], `${g}干化贵`).toBe(TIANSHI_STAR[g]);
    }
  });
});
