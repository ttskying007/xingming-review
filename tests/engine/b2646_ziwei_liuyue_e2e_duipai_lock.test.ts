import { describe, it, expect } from "vitest";
import { compileFullReport } from "../../src/engine/processor";
import { calcLiunianMingGong, calcLiuyueMingGong } from "../../src/engine/ziwei/ziwei_transit";
import { calcLiuyueFlyingStar } from "../../src/engine/ziwei/ziwei_flying_star";
import type { ZiweiChart } from "../../src/engine/types";

/**
 * B2646 紫微流年链·流月层端到端真值抽查锁（四层之流月层首次端到端对拍）
 *
 * 语证锚：
 * ①《紫微斗数全书》安斗君诀（B2537 已锁）：「于流年太岁宫起正月逆至本生月，
 *    又从本生月起子顺数至本生时安斗君」→ 斗君 = 太岁宫−(生月−1)+生时
 * ②五虎遁月（《全书》起寅诀通行口径）：甲己年丙寅头、乙庚年戊寅头、
 *    丙辛年庚寅头、丁壬年壬寅头、戊癸年甲寅头——流月干由流年干五虎遁得
 * ③流月干四化 = 与本命/流年同源 SIHUA_TABLE（北派），落宫由全星索引（含辅星）定位
 *
 * 独立复算不 import 引擎内部：斗君/五虎遁/落宫均在锁内手写参考实现，对拍引擎输出。
 */

const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

/** 五虎遁参考表：年干 → 正月天干 */
function wuhuDunFirstMonthGanRef(yearGan: string): string {
  const first: Record<string, string> = {
    "甲": "丙", "己": "丙", "乙": "戊", "庚": "戊",
    "丙": "庚", "辛": "庚", "丁": "壬", "壬": "壬",
    "戊": "甲", "癸": "甲",
  };
  return first[yearGan];
}

const TG = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];

function liuyueGanRef(yearGan: string, lunarMonth: number): string {
  const start = TG.indexOf(wuhuDunFirstMonthGanRef(yearGan));
  return TG[(start + ((lunarMonth - 1) % 12)) % 10];
}

/** 北派四化表（锁内独立常量，与 ziwei_stars.ts 对拍） */
const SIHUA_REF: Record<string, { lu: string; ji: string }> = {
  "甲": { lu: "廉贞", ji: "太阳" }, "乙": { lu: "天机", ji: "太阴" },
  "丙": { lu: "天同", ji: "廉贞" }, "丁": { lu: "太阴", ji: "巨门" },
  "戊": { lu: "贪狼", ji: "天机" }, "己": { lu: "武曲", ji: "文曲" },
  "庚": { lu: "太阳", ji: "天同" }, "辛": { lu: "巨门", ji: "文昌" },
  "壬": { lu: "天梁", ji: "武曲" }, "癸": { lu: "破军", ji: "贪狼" },
};

function findStarPalace(chart: ZiweiChart, star: string): string | null {
  for (const p of chart.palaces) {
    const all = [...(p.mainStars ?? []), ...(p.auxStars ?? []), ...(p.miscStars ?? []), ...(p.borrows ?? []), ...(p.adjStars ?? [])];
    if (all.includes(star)) return p.name;
  }
  return null;
}

describe("B2646 紫微流月层端到端真值抽查（斗君+五虎遁+流月四化落宫）", () => {
  const report = compileFullReport("1990-07-14T14:00:00", 121.5, 31.2, { useTrueSolarTime: false });
  const chart = report.ziweiChart!;

  it("锁1 五虎遁月干独立对拍：2026 丙午年 12 个月干 = 庚寅起正月顺行", () => {
    expect(chart.birthLunarMonth).toBe(6);
    for (let m = 1; m <= 12; m++) {
      const ly = calcLiuyueMingGong(chart, 6, m, "丙"); // 午宫=太岁宫 idx 6
      const ref = liuyueGanRef("丙", m);
      expect(ly.sourceGan, `丙年${m}月干`).toBe(ref);
    }
    // 逐月真值快照：1月庚 5月甲 12月辛（丙辛年庚寅头：庚寅辛壬癸甲乙丙丁戊己庚辛）
    expect(liuyueGanRef("丙", 1)).toBe("庚");
    expect(liuyueGanRef("丙", 5)).toBe("甲");
    expect(liuyueGanRef("丙", 12)).toBe("辛");
  });

  it("锁2 斗君流月宫独立对拍：午年(6) 生月6 生时7 → 斗君申(8)，m月宫=(8+m-1)%12", () => {
    const douJunRef = (((6 - (chart.birthLunarMonth! - 1) + chart.birthHourIdx!) % 12) + 12) % 12;
    expect(douJunRef).toBe(8); // 申
    for (let m = 1; m <= 12; m++) {
      const ly = calcLiuyueMingGong(chart, 6, m, "丙");
      const refPalace = (douJunRef + m - 1) % 12;
      expect(ly.mingGong, `${m}月命宫`).toBe(refPalace);
      expect(ly.dizhi).toBe(DIZHI[refPalace]);
    }
    // 真值快照：1月申(财帛)、5月子(命宫)
    expect(calcLiuyueMingGong(chart, 6, 1, "丙").dizhi).toBe("申");
    expect(calcLiuyueMingGong(chart, 6, 5, "丙").dizhi).toBe("子");
  });

  it("锁3 流月干四化落宫独立复算（全星索引含辅星）：逐月禄/忌两化全对拍", () => {
    for (let m = 1; m <= 12; m++) {
      const ly = calcLiuyueMingGong(chart, 6, m, "丙");
      const fs = calcLiuyueFlyingStar(chart, ly.sourceGan);
      const ref = SIHUA_REF[ly.sourceGan];
      // 化曜星与参考表一致
      expect(fs.sihua.lu, `${m}月(${ly.sourceGan})禄星`).toBe(ref.lu);
      expect(fs.sihua.ji, `${m}月(${ly.sourceGan})忌星`).toBe(ref.ji);
      // 落宫独立复算（buildHuaEntry 走全星索引）
      expect(fs.palaceMap["化禄"].palaceName, `${m}月禄落宫`).toBe(findStarPalace(chart, ref.lu));
      expect(fs.palaceMap["化忌"].palaceName, `${m}月忌落宫`).toBe(findStarPalace(chart, ref.ji));
    }
  });

  it("锁4 实证真值快照（B2646 探针固定锚）：1月庚干 忌=天同@福德、2月辛干 忌=文昌@田宅", () => {
    const ly1 = calcLiuyueMingGong(chart, 6, 1, "丙");
    const fs1 = calcLiuyueFlyingStar(chart, ly1.sourceGan);
    expect(ly1.sourceGan).toBe("庚");
    expect(fs1.sihua.ji).toBe("天同");
    expect(fs1.palaceMap["化忌"].palaceName).toBe("福德");

    const ly2 = calcLiuyueMingGong(chart, 6, 2, "丙");
    const fs2 = calcLiuyueFlyingStar(chart, ly2.sourceGan);
    expect(ly2.sourceGan).toBe("辛");
    expect(fs2.sihua.ji).toBe("文昌"); // 辅星四化经全星索引落宫
    expect(fs2.palaceMap["化忌"].palaceName).toBe("田宅");
  });
});
