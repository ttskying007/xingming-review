/**
 * B1302 子平七煞关（偏官为关/偏才为杀·生时数断）——排布层标注
 *
 * 语源：《新刻星平總會命海全編》卷六「論小兒旺弱」（識典古籍 HY1442，
 * B1297 jina 代理整卷落盘 docs/gj/txt/minghai_quanbian_juan6.txt）：
 *   「偏官爲關，偏才爲殺，取生時數斷。如關殺屬木，忌三𡻕關，屬金，四九𡻕
 *    水，一六火、二七土，五十𡻕關也。論命細法，此子平要訣。」
 *
 * 判据链（归纳注记，非逐字判定）：偏官（七杀）为关、偏才（偏财）为杀，
 * 以**时柱天干**十神受查——时干透偏官或偏财者，以其五行查河洛生成数关岁表：
 * 木三、金四九、水一六、火二七、土五十。
 *
 * 诚实边界：
 * - 河洛生成数体系注记（天一生水/地二生火/天三生木/地四生金/天五生土各配
 *   生成对）：水一六/火二七/金四九/土五十四句与三命通会河洛体例互证（B1299
 *   已登记双源）；**木句原文仅「忌三岁」**，河洛体例当为三八，照录不补八。
 * - 「取生時數斷」的受查对象（时干十神 vs 时柱纳音/整体五行）原文未明，
 *   本实现取时干十神（与「偏官/偏才」语义直接衔接）；另一读法照录不仲裁。
 * - 排布层标注（B1243 体例）：仅输出关岁标注，不触发事件判级（无本真值
 *   TP 检验例）。
 * - 单源约束：十神判定用 bazi_engine.getTenGod（B1015 单源），五行用
 *   bazi_wuxing_utils.getElement——本模块仅塑形，不重复实现干支逻辑。
 */

import { getElement } from "./bazi_wuxing_utils.ts";

/** 五行→关岁表（照录：木三/金四九/水一六/火二七/土五十） */
export const SHA_GUAN_AGE_TABLE: Record<string, number[]> = {
  木: [3],
  金: [4, 9],
  水: [1, 6],
  火: [2, 7],
  土: [5, 10],
};

export const SHA_GUAN_CLAUSE =
  "偏官为关，偏才为杀，取生时数断。如关杀属木，忌三岁关；属金四九岁、水一六、火二七、土五十岁关也";

export interface ShaGuanSuiResult {
  /** 时干是否透偏官/偏财（受查命中） */
  hit: boolean;
  /** 关杀五行（时干五行；未命中为 ""） */
  element: string;
  /** 时干十神（'七杀' | '偏财' | 其他十神原文） */
  shishen: string;
  /** 关岁数组（照录） */
  guanSui: number[];
  /** 原文引证 */
  clause: string;
  /** 诚实注记 */
  note: string;
}

/**
 * 子平七煞关塑形（纯函数）。
 * @param shishen 时干十神（调用方以 bazi_engine.getTenGod(dayGan, hourGan) 取单源值）
 * @param hourGan 时干（取五行）
 */
export function resolveShaGuanSui(shishen: string, hourGan: string): ShaGuanSuiResult {
  const note =
    "据《命海全编》卷六论小儿旺弱归纳（非逐字引文判定）：时干透偏官/偏财以其五行断关岁；" +
    "河洛生成数体系（与三命通会互证）；木句原文仅「忌三岁」，照录不补八；" +
    "「取生时数断」受查对象另一读法（时柱整体/纳音五行）原文未明不仲裁；" +
    "排布层标注，不触发事件判级。";
  if (shishen !== "七杀" && shishen !== "偏财") {
    return { hit: false, element: "", shishen, guanSui: [], clause: SHA_GUAN_CLAUSE, note };
  }
  const element = getElement(hourGan);
  return {
    hit: true,
    element,
    shishen,
    guanSui: SHA_GUAN_AGE_TABLE[element] ?? [],
    clause: SHA_GUAN_CLAUSE,
    note,
  };
}
