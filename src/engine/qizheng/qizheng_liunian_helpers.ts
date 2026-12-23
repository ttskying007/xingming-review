/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 七政四余大运流年辅助函数
 * - 大限命度主 progression
 * - 神煞查表（红鸾、天喜、孤辰、寡宿、天刑、天姚、驿马、桃花、文昌、天乙、劫煞）
 * - 地支关系判定
 */

import type { TimingPeriod } from "../types.ts";
import { BRANCHES, CLASH_MAP } from "../constants.ts";
import { MANSION_CONFIG } from "../mansion_config.ts";

/** 地支关系类型 */
export type BranchRelation = "临" | "冲" | "合" | "无";

/** 由宿名取宿度主星（去“宿”字） */
export function getMansionRulerByName(mansionName: string): string {
  const name = mansionName.replace("宿", "").trim();
  const system = "CLASSICAL_LIMIT" as const;
  const list = MANSION_CONFIG[system];
  const match = list.find((m) => m.name === name);
  return match?.ruler || "太阳";
}

/** 计算大限行进后的命度主星：以限度所躔宿度之主星为 progressed 命度主 */
export function calculateProgressedMingduRuler(period: TimingPeriod): string {
  if (period.mansionName) {
    return getMansionRulerByName(period.mansionName);
  }
  return period.palaceName;
}

/** 红鸾：以年支起卯逆行 */
export const HONGLUAN_TABLE: Record<string, string> = {
  子: "卯", 丑: "寅", 寅: "丑", 卯: "子",
  辰: "亥", 巳: "戌", 午: "酉", 未: "申",
  申: "未", 酉: "午", 戌: "巳", 亥: "辰",
};

/** 孤辰寡宿按年支三合局 */
export function getGuchenGuasu(natalYearZhi: string): { guchen: string; guasu: string } {
  const group = [
    ["亥", "子", "丑"],
    ["寅", "卯", "辰"],
    ["巳", "午", "未"],
    ["申", "酉", "戌"],
  ].find((g) => g.includes(natalYearZhi));
  if (!group) return { guchen: "寅", guasu: "戌" };
  if (group[0] === "亥") return { guchen: "寅", guasu: "戌" };
  if (group[0] === "寅") return { guchen: "巳", guasu: "丑" };
  if (group[0] === "巳") return { guchen: "申", guasu: "辰" };
  return { guchen: "亥", guasu: "未" };
}

/** 天刑/天姚：以生月支论，均正月起顺行——《紫微斗数全书》安星诀：「天刑从酉上起正月顺至本生月；天姚从丑上起正月顺至本生月」（《全书》卷一安天刑天姚星诀；道藏本「天姚在丑顺行，天刑在酉顺行」同证，B310 校勘） */
export function getTianxingTianyao(monthZhi: string): { tianxing: string; tianyao: string } {
  const monthIndex = (BRANCHES.indexOf(monthZhi) - 2 + 12) % 12; // 寅=0
  const tianxing = BRANCHES[(BRANCHES.indexOf("酉") + monthIndex) % 12];
  // B310 修复：天姚从丑起正月**顺**行（原误作逆行），《全书》安星诀明文
  const tianyao = BRANCHES[(BRANCHES.indexOf("丑") + monthIndex) % 12];
  return { tianxing, tianyao };
}

/** 驿马：申子辰马在寅，寅午戌马在申，巳酉丑马在亥，亥卯未马在巳 */
export function getYimaBranch(natalYearZhi: string): string {
  const groups: Record<string, string> = {
    子: "寅", 申: "寅", 辰: "寅",
    寅: "申", 午: "申", 戌: "申",
    巳: "亥", 酉: "亥", 丑: "亥",
    亥: "巳", 卯: "巳", 未: "巳",
  };
  return groups[natalYearZhi] || "";   // B3967：年支缺表 ⇒ 空串（不再兜寅/酉/巳/巳）
}

/** 桃花（咸池）：长生沐浴之地——申子辰鸡（酉），寅午戌兔（卯），巳酉丑马（午），亥卯未鼠（子）。
 * B310 校勘：三命通会卷三明文「寅午戌卯、巳酉丑午、申子辰酉、亥卯未子，即长生第二位沐浴之宫」（原误作巳酉丑→丑、亥卯未→未，系误取三合墓库） */
export function getTaohuaBranch(natalYearZhi: string): string {
  const groups: Record<string, string> = {
    子: "酉", 申: "酉", 辰: "酉",
    寅: "卯", 午: "卯", 戌: "卯",
    巳: "午", 酉: "午", 丑: "午",
    亥: "子", 卯: "子", 未: "子",
  };
  return groups[natalYearZhi] || "";   // B3967：年支缺表 ⇒ 空串
}

/** 天乙贵人：甲戊庚牛羊，乙己鼠猴乡，丙丁猪鸡位，壬癸蛇兔藏，六辛逢马虎 */
export function getTianyiNobles(dayGan: string): string[] {
  const table: Record<string, string[]> = {
    甲: ["丑", "未"], 戊: ["丑", "未"], 庚: ["丑", "未"],
    乙: ["子", "申"], 己: ["子", "申"],
    丙: ["亥", "酉"], 丁: ["亥", "酉"],
    壬: ["巳", "卯"], 癸: ["巳", "卯"],
    辛: ["午", "寅"],
  };
  return table[dayGan] || [];
}

/** 文昌：天干生地支所藏人元（食神禄地）——张果星宗卷二文昌篇明文：「甲生丙在巳，乙生丁在午，丙生戊、戊生庚在申，丁生己、己生辛在酉，庚生壬在亥，壬生甲在寅，癸生乙在卯，独辛不以生而以戌为文昌，戌在辛之方位」（十干序列巳午申酉申酉亥戌寅卯互证；辛戌为果老正文特例，与子平通用表辛子异，B310 校勘，原表戊亥己子庚寅辛卯壬辰癸亥无一有据） */
export function getWenchangBranch(dayGan: string): string {
  const table: Record<string, string> = {
    甲: "巳", 乙: "午", 丙: "申", 丁: "酉",
    戊: "申", 己: "酉", 庚: "亥", 辛: "戌",
    壬: "寅", 癸: "卯",
  };
  return table[dayGan] || "";   // B3967：日干缺表 ⇒ 空串（不再兜巳）
}

/** 劫煞：申子辰劫煞在巳，寅午戌在亥，巳酉丑在寅，亥卯未在申 */
export function getJieshaBranch(natalYearZhi: string): string {
  const groups: Record<string, string> = {
    子: "巳", 申: "巳", 辰: "巳",
    寅: "亥", 午: "亥", 戌: "亥",
    巳: "寅", 酉: "寅", 丑: "寅",
    亥: "申", 卯: "申", 未: "申",
  };
  return groups[natalYearZhi] || "";   // B3967：年支缺表 ⇒ 空串
}

/** 地支关系：临、冲、合、无 */
export function branchRelation(a: string, b: string): BranchRelation {
  if (a === b) return "临";
  if (CLASH_MAP[a] === b) return "冲";
  const liuhe: Record<string, string> = {
    子: "丑", 丑: "子", 寅: "亥", 亥: "寅",
    卯: "戌", 戌: "卯", 辰: "酉", 酉: "辰",
    巳: "申", 申: "巳", 午: "未", 未: "午",
  };
  if (liuhe[a] === b) return "合";
  return "无";
}
