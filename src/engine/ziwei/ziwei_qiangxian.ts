/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微十二宫弱强与星辰落闲（B115 深度文献补全）
 *
 * 古籍来源：《紫微斗数全书》卷二「定十二宫弱强」「定十二宫星辰落闲」
 * （zwds_full.txt，2026-09 深度检索）：
 * - 男命强宫：财帛、官禄、福德、迁移、田宅（弱：子女、奴仆、兄弟、父母）
 * - 女命强宫：夫君（夫妻）、子息（子女）、财帛、田宅、福德（余皆弱）
 * - 星辰落闲：紫微在子辰亥、贪狼在寅辰、天相在辰戌、七杀在辰亥、
 *   天梁在巳酉、天机在巳、破军在巳申、武曲在申
 *
 * 差异化：现行紫微无强宫/弱宫/闲宫判定——补全供星曜强度/格局分层引用。
 * 注：全书「定十二宫弱强」为宫位本身强弱（非星曜庙陷），与 12 宫序无关。
 */

/** 男命强宫（全书定十二宫弱强） */
export const MALE_STRONG_PALACES = ["财帛", "官禄", "福德", "迁移", "田宅"];
/** 男命弱宫（全书原文） */
export const MALE_WEAK_PALACES = ["子女", "奴仆", "兄弟", "父母"];
/** 女命强宫（全书原文） */
export const FEMALE_STRONG_PALACES = ["夫妻", "子女", "财帛", "田宅", "福德"];

/** 星辰落闲（全书定十二宫星辰落闲）——宫位索引 0=子…11=亥 */
export const XIAN_PALACE: Record<string, number[]> = {
  "紫微": [0, 4, 11],   // 子辰亥
  "贪狼": [2, 4],       // 寅辰
  "天相": [4, 10],      // 辰戌
  "七杀": [4, 11],      // 辰亥
  "天梁": [5, 9],       // 巳酉
  "天机": [5],          // 巳
  "破军": [5, 8],       // 巳申
  "武曲": [8],          // 申
};

/** 判宫位强弱（男女命口径，全书原文） */
export function isStrongPalace(palaceName: string, gender: "男" | "女"): boolean {
  const strong = gender === "男" ? MALE_STRONG_PALACES : FEMALE_STRONG_PALACES;
  return strong.includes(palaceName);
}

/** 判星曜是否落闲（全书落闲表；未收录星名返回 false） */
export function isXianStar(starName: string, palaceIdx: number): boolean {
  const list = XIAN_PALACE[starName];
  return !!list && list.includes(palaceIdx);
}
