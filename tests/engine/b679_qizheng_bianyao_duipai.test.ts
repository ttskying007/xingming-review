/**
 * B679 守门：七政化曜十曜表复核锁——十干禄星对变曜歌 + 禄位自等互锁
 * （正结论：B173 外部佐证基础上运行时复现原文例证「甲生人月化贵」）。
 */
import { describe, expect, it } from "vitest";
import { getBianYaoTable, GAN_LU_STAR, BIAN_YAO_NAMES } from "../../src/engine/qizheng/qizheng_bianyao";

describe("B679 化曜十曜表复核锁", () => {
  it("十干禄星对变曜歌首句（甲火乙孛丙木丁金戊土己月庚水辛气壬计癸罗）", () => {
    expect(GAN_LU_STAR).toEqual({
      甲: "火星", 乙: "月孛", 丙: "木星", 丁: "金星", 戊: "土星",
      己: "太阴", 庚: "水星", 辛: "紫气", 壬: "计都", 癸: "罗睺",
    });
  });

  it("原文例证：甲生人月化贵（禄暗福耗荫贵六位顺数）", () => {
    expect(getBianYaoTable("甲")).toEqual({
      禄: "火星", 暗: "月孛", 福: "木星", 耗: "金星", 荫: "土星",
      贵: "太阴", 刑: "水星", 印: "紫气", 囚: "计都", 权: "罗睺",
    });
  });

  it("互锁：每干十曜全表禄位=本干禄星（自等性）", () => {
    for (const gan of Object.keys(GAN_LU_STAR)) {
      const t = getBianYaoTable(gan);
      expect(t["禄"], `${gan}禄位`).toBe(GAN_LU_STAR[gan]);
      expect(Object.keys(t).sort()).toEqual([...BIAN_YAO_NAMES].sort());
    }
  });
});
