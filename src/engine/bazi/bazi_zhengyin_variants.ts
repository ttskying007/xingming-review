/**
 * B1754 正印变体：贵人夹印+文章印（《三命通会》卷三 论正印 L601-603）
 *
 * ① 贵人夹印（L601）：「丙丁火命以甲戌为正印却得酉亥夹之，酉亥乃丙丁贵人；
 *    壬癸水命以壬辰为正印却得卯巳夹之，卯巳乃壬癸贵人」
 *    ——年柱纳音五行定命（火命/水命），柱见本家印柱（甲戌/壬辰），且四柱支
 *    同时含印支两侧夹贵支（戌被酉亥夹；辰被卯巳夹）。
 * ② 文章印（L603）：固定十组「纳音克身干神复制/干神制支神合」组合：
 *    戊寅见癸未、辛巳见甲戌、庚申见乙丑、癸亥见丙辰、乙亥见壬辰、
 *    戊午得癸未、庚子得乙丑、丁酉得壬辰、己卯得甲戌、辛酉得丙辰
 *    ——年柱（前五组）或日柱（后五组「得」）见指定印柱。
 *
 * 诚实登记（不实装）：
 *  - 正印本位五行正库（L600 金乙丑木癸未火甲戌水土壬辰丙辰）=纳音域本家印，
 *    年命纳音+多柱组合域，登记；
 *  - 华盖印（L602）/凤凰衔印（L604 虞尚书例）/福聚印（L605）/祸聚印（L606）/
 *    破福成祸印（L607）/带煞印（L608）/临空印（L609）/自刑印（L610）=纳音+
 *    胎元+评分联动域登记。
 */

import { getNayin, getNayinElement } from "./bazi_nayin.ts";

/** 本家正印柱：命五行 → 印柱干支（L600-601） */
export const BENJIA_YIN: Readonly<Record<string, string>> = {
  金: "乙丑", 木: "癸未", 火: "甲戌", 水: "壬辰",
};

/** 夹贵支对：印支 → [前夹支, 后夹支]（L601） */
export const JIA_GUI_PAIR: Readonly<Record<string, readonly [string, string]>> = {
  戌: ["酉", "亥"], // 火命：酉亥乃丙丁贵人
  辰: ["卯", "巳"], // 水命：卯巳乃壬癸贵人
};

/** 文章印固定十组（L603）：本柱 → 印柱 */
export const WENZHANG_YIN: Readonly<Record<string, string>> = {
  戊寅: "癸未", 辛巳: "甲戌", 庚申: "乙丑", 癸亥: "丙辰", 乙亥: "壬辰",
  戊午: "癸未", 庚子: "乙丑", 丁酉: "壬辰", 己卯: "甲戌", 辛酉: "丙辰",
};

export interface ZhengyinHit {
  jiayin: string;
  wenzhang: string;
  detail: string;
}

export function assessZhengyinVariants(
  yearGanzhi: string,
  pillars: Array<{ gan: string; zhi: string }>,
): ZhengyinHit {
  const empty: ZhengyinHit = { jiayin: "", wenzhang: "", detail: "" };
  if (pillars.length < 4) return empty;
  const notes: string[] = [];

  // ① 贵人夹印：年纳音五行 → 本家印 → 夹贵支对
  const nayinEl = getNayinElement(getNayin(yearGanzhi));
  const yin = BENJIA_YIN[nayinEl] ?? "";
  if (yin === "甲戌" || yin === "壬辰") {
    const yinZhi = yin[1];
    const pair = JIA_GUI_PAIR[yinZhi];
    const hasYin = pillars.some(p => `${p.gan}${p.zhi}` === yin);
    const zhis = pillars.map(p => p.zhi);
    if (hasYin && pair && zhis.includes(pair[0]) && zhis.includes(pair[1])) {
      notes.push(`贵人夹印（${nayinEl}命得${yin}正印${pair[0]}${pair[1]}夹之，主贵，《三命通会》L601）`);
    }
  }

  // ② 文章印：年柱/日柱 → 印柱同现
  const dayGanzhi = `${pillars[2].gan}${pillars[2].zhi}`;
  for (const base of [yearGanzhi, dayGanzhi]) {
    const yz = WENZHANG_YIN[base];
    if (yz && pillars.some(p => `${p.gan}${p.zhi}` === yz)) {
      notes.push(`文章印（${base}见${yz}，纳音克身干神复制主文章，《三命通会》L603）`);
      break;
    }
  }

  return {
    jiayin: notes.some(n => n.includes("夹印")) ? "夹" : "",
    wenzhang: notes.some(n => n.includes("文章印")) ? "文" : "",
    detail: notes.join("；"),
  };
}
