/**
 * B1751 天月德系列补遗：月空+旌德煞+旌钺煞（《三命通会》卷三 论天月德 L573-579）
 *
 * 古籍要点：
 *  - 月空（L573）：「寅午戌月壬、亥卯未月庚、申子辰月丙、巳酉丑月甲」——月支三合组定干。
 *  - 旌德煞（L578）：「寅午戌丙日时、亥卯未甲日时、申子辰壬日时、巳酉丑庚日时」
 *    ——年支三合组×日或时干。「经云一神主旌徳五世不贫穷」。
 *  - 旌钺煞（L579）：「寅午戌寅时、亥卯未亥时、申子辰申时、巳酉丑巳时」
 *    ——年支组×时支；「又寅午戌见辛、亥卯未见己、申子辰见丁、巳酉丑见乙」=年支组×任柱干。
 *    「内有旌钺煞将相及三公，德钺相会不贵即富」——旌德+旌钺同会组合注记。
 *
 * 诚实登记（不实装/重叠登记）：
 *  - 天德/月德/天德合/月德合（L571-572）=主干 GAN_MAP tiande/tiandehe/yuede/yuedehe 在库；
 *  - 月厌（L574）=bazi_engine yueyanMap 在库；月煞（L575）=B264 马前表在库；
 *  - 岁干德（L576）=GAN_MAP suide 在库；天赦日（L577）=bazi_engine 在库；
 *  - 天喜神（L578 春戌夏丑秋辰冬未）=年命域季节神，bazi_annual_reading 有同名异域，
 *    命局柱位域未覆盖——登记不混装（同名异法纪律）。
 */

import { SANXING_GROUPS } from "../constants.ts";

/** 月空表：月支三合组首支 → 月空干 */
export const YUEKONG_MAP: Readonly<Record<string, string>> = {
  寅: "壬", 午: "壬", 戌: "壬",
  亥: "庚", 卯: "庚", 未: "庚",
  申: "丙", 子: "丙", 辰: "丙",
  巳: "甲", 酉: "甲", 丑: "甲",
};

/** 旌德煞：年支三合组首支 → 旌德干 */
export const JINGDE_MAP: Readonly<Record<string, string>> = {
  寅: "丙", 午: "丙", 戌: "丙",
  亥: "甲", 卯: "甲", 未: "甲",
  申: "壬", 子: "壬", 辰: "壬",
  巳: "庚", 酉: "庚", 丑: "庚",
};

/** 旌钺煞（时支式）：年支组首支 → 钺支 */
export const JINGYUE_SHI: Readonly<Record<string, string>> = {
  寅: "寅", 午: "寅", 戌: "寅",
  亥: "亥", 卯: "亥", 未: "亥",
  申: "申", 子: "申", 辰: "申",
  巳: "巳", 酉: "巳", 丑: "巳",
};

/** 旌钺煞（干式变体「又」）：年支组首支 → 钺干 */
export const JINGYUE_GAN: Readonly<Record<string, string>> = {
  寅: "辛", 午: "辛", 戌: "辛",
  亥: "己", 卯: "己", 未: "己",
  申: "丁", 子: "丁", 辰: "丁",
  巳: "乙", 酉: "乙", 丑: "乙",
};

export interface JingyueHit {
  yuekong: string;
  jingde: string;
  jingyue: string;
  combined: string;
}

/**
 * 月空+旌德+旌钺判定：月支定月空；年支组定旌德（日/时干）、旌钺（时支/任柱干）。
 */
export function assessJingyue(
  yearBranch: string,
  monthBranch: string,
  pillars: Array<{ gan: string; zhi: string }>,
): JingyueHit {
  const empty: JingyueHit = { yuekong: "", jingde: "", jingyue: "", combined: "" };
  if (pillars.length < 4) return empty;
  const groupKey = SANXING_GROUPS.find(g => (g as readonly string[]).includes(yearBranch))?.[0] ?? "";
  const dayHourGans = [pillars[2].gan, pillars[3].gan];
  const allGans = pillars.map(p => p.gan);
  const notes: string[] = [];

  // 月空：月支三合组 → 柱干见月空干
  const yk = YUEKONG_MAP[monthBranch] ?? "";
  if (yk && allGans.includes(yk)) {
    notes.push(`月空${yk}（寅午戌月壬亥卯未月庚申子辰月丙巳酉丑月甲，《三命通会》L573）`);
  }

  // 旌德煞：年支组 × 日/时干
  const jd = JINGDE_MAP[yearBranch] ?? "";
  const hasJd = jd && dayHourGans.includes(jd);

  // 旌钺煞：时支式 或 干式变体
  const jyShi = JINGYUE_SHI[yearBranch] ?? "";
  const jyGan = JINGYUE_GAN[yearBranch] ?? "";
  const hasJy = (jyShi && pillars[3].zhi === jyShi) || (jyGan && allGans.includes(jyGan));

  if (hasJd) notes.push(`旌德煞${jd}（一神主旌德五世不贫穷，《三命通会》L578）`);
  if (hasJy) notes.push(`旌钺煞（内有旌钺煞将相及三公，《三命通会》L579）`);
  if (hasJd && hasJy) notes.push(`德钺相会，不贵即富（《三命通会》L579）`);

  return { yuekong: yk, jingde: hasJd ? jd : "", jingyue: hasJy ? "钺" : "", combined: notes.join("；") };
}
