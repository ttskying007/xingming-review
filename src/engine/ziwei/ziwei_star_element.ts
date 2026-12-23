/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微星曜五行属性与生克制化（B117 深度文献补全）
 *
 * 古籍来源：《紫微斗数全书》卷二「论星辰生克制化」（zwds_full.txt）：
 * 「星曜全明生克制化之机，次看落于何宫，如廉真属火在寅宫，乃木乡能生廉真
 *  之火，若武曲金星与廉真同度，则武曲为财而无用也」——
 * 廉贞属火、武曲属金；星居生宫（寅木生廉贞火）得力，金火同度金被火克则失用。
 *
 * 十四主星五行（通行古籍口径，与全书生克例一致）：
 * 紫微土、天机木、太阳火、武曲金、天同水、廉贞火、天府土、
 * 太阴水、贪狼木、巨门水、天相水、天梁土、七杀金、破军水。
 *
 * 差异化：现行紫微无星曜五行映射——补全供宫位生克/星曜组合判定。
 */

/** 十四主星五行（全书论星辰生克制化口径） */
export const ZIWEI_STAR_ELEMENT: Record<string, string> = {
  "紫微": "土", "天机": "木", "太阳": "火", "武曲": "金", "天同": "水",
  "廉贞": "火", "天府": "土", "太阴": "水", "贪狼": "木", "巨门": "水",
  "天相": "水", "天梁": "土", "七杀": "金", "破军": "水",
};

/** 十二宫五行（地支本气） */
export const ZHI_ELEMENT: Record<string, string> = {
  "子": "水", "丑": "土", "寅": "木", "卯": "木", "辰": "土", "巳": "火",
  "午": "火", "未": "土", "申": "金", "酉": "金", "戌": "土", "亥": "水",
};

/** 五行相生（木→火→土→金→水→木） */
const SHENG: Record<string, string> = { "木": "火", "火": "土", "土": "金", "金": "水", "水": "木" };
/** 五行相克 */
const KE: Record<string, string> = { "木": "土", "土": "水", "水": "火", "火": "金", "金": "木" };

/**
 * 星曜五行（未收录星名返回 undefined）。
 *
 * @unwired 已知未接线（B4851）：**一行查表**；同文件的 `starPalaceRelation` 内部用同一张表且有引用，
 * 按星名单查的入口无读者。
 */
export function ziweiStarElement(starName: string): string | undefined {
  return ZIWEI_STAR_ELEMENT[starName];
}

/** 星居宫支的生克关系（全书「次看落于何宫」）：'得生'|'泄气'|'克宫'|'受克'|'比和' */
export function starPalaceRelation(starName: string, palaceZhi: string): string {
  const sEl = ZIWEI_STAR_ELEMENT[starName];
  const zEl = ZHI_ELEMENT[palaceZhi];
  if (!sEl || !zEl) return "未知";
  if (SHENG[zEl] === sEl) return "得生";      // 宫支生星（寅木生廉贞火）
  if (SHENG[sEl] === zEl) return "泄气";      // 星生宫支
  if (KE[sEl] === zEl) return "克宫";         // 星克宫支
  if (KE[zEl] === sEl) return "受克";         // 宫支克星
  return "比和";
}

/** 两星同度的生克关系（全书「武曲金星与廉真同度」）：星 A 对星 B 生克 */
export function twoStarRelation(starA: string, starB: string): string {
  const aEl = ZIWEI_STAR_ELEMENT[starA];
  const bEl = ZIWEI_STAR_ELEMENT[starB];
  if (!aEl || !bEl) return "未知";
  if (aEl === bEl) return "比和";
  if (SHENG[aEl] === bEl) return "生";
  if (KE[aEl] === bEl) return "克";
  return "被生/被克";
}
