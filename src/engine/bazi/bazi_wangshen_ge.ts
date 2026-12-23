/**
 * B1758 亡神选格+劫头见财鬼+旌旗英雄煞：《三命通会》卷三 论劫煞亡神 L637-655
 *
 * 亡神位（单源三合表.wangshen）：申子辰→亥、寅午戌→巳、巳酉丑→申、亥卯未→寅。
 *
 * ① 亡神富藏/亡神贵驿（L637）：「岁去克煞亡神受岁之克……主大富贵」——年干五行克亡支五行。
 * ② 亡神长生/珪玉亡神（L638）：「亡神在长生位兼带日辰别位贵禄飞腾早发」——
 *    亡支=日干长生支且柱干带财官（复用 B1756 判官财链）。
 * ③ 劫头见财（L653）：劫煞柱头干=年干所克之财，主蓄积大富；两重反贫寒。
 * ④ 劫头见鬼（L654）：劫煞柱头干克年干，主无官/聚散。
 * ⑤ 旌旗煞/英雄煞（L655）：劫柱与日柱（旌旗）或时柱（英雄）干合+支六合，主武。
 *
 * 诚实登记（不实装）：亡神吉凶总纲（L636）；临官/銮舆/自如/生本/义门/锦里/未降/妄作/
 *   啸宅/舞羣/薄恶/迷溺/乖张（L639-651 判据模糊或多柱复杂）；真亡劫独者主防（L652，
 *   B291 真亡杀域重叠）；分劫聚劫（L656 劫受重分配）；生气劫煞强弱互衡（L657 评分域）。
 */

import { SANHE_TABLE, GAN_MAP, groupKey } from "./shensha_calc.ts";
import { GAN_HE } from "./event_rule_common.ts";
import { LIU_HE } from "../constants.ts";

const GAN_WUXING: Readonly<Record<string, string>> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土",
  己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
};
const KE: Readonly<Record<string, string>> = { 金: "木", 木: "土", 土: "水", 水: "火", 火: "金" };
const KE_WO: Readonly<Record<string, string>> = { 木: "金", 火: "水", 土: "木", 金: "火", 水: "土" };
const ZHI_WX: Readonly<Record<string, string>> = {
  巳: "火", 亥: "水", 寅: "木", 申: "金",
};
const CHANGSHENG_ZHI: Readonly<Record<string, string>> = {
  甲: "亥", 乙: "午", 丙: "寅", 丁: "酉", 戊: "寅",
  己: "酉", 庚: "巳", 辛: "子", 壬: "申", 癸: "卯",
};

export interface WangshenGeResult {
  fucang: boolean;
  changsheng: boolean;
  jietouCai: boolean;
  jietouGui: boolean;
  jingqiYingxiong: string; // 旌旗|英雄|''
  detail: string;
}

function hasCaiguan(dayStem: string, pillars: Array<{ gan: string; zhi: string }>): boolean {
  const dw = GAN_WUXING[dayStem] ?? "";
  return pillars.some(p => {
    const w = GAN_WUXING[p.gan];
    return w === (KE_WO[dw] ?? "") || w === (KE[dw] ?? "");
  });
}

export function assessWangshenGe(
  yearGan: string,
  yearZhi: string,
  dayStem: string,
  pillars: Array<{ gan: string; zhi: string }>,
): WangshenGeResult {
  const r: WangshenGeResult = {
    fucang: false, changsheng: false, jietouCai: false,
    jietouGui: false, jingqiYingxiong: "", detail: "",
  };
  if (pillars.length < 4) return r;
  const wsZhi = SANHE_TABLE.wangshen[groupKey(yearZhi)] ?? "";
  const jieZhi = SANHE_TABLE.jiesha[groupKey(yearZhi)] ?? "";
  if (!wsZhi) return r;
  const notes: string[] = [`亡神（${yearZhi}年亡在${wsZhi}，单源三合表）`];
  const wsPillars = pillars.filter(p => p.zhi === wsZhi);
  const jiePillars = pillars.filter(p => p.zhi === jieZhi);
  const yWx = GAN_WUXING[yearGan] ?? "";

  // ① 富藏：岁干克亡支五行
  if (wsPillars.length && yWx && KE[yWx] === ZHI_WX[wsZhi]) {
    r.fucang = true;
    notes.push(`亡神富藏（${yWx}命岁克亡${wsZhi}主大富贵，《三命通会》L637）`);
  }
  // ② 长生：亡支=日干长生+带财官
  if (wsPillars.length && CHANGSHENG_ZHI[dayStem] === wsZhi && hasCaiguan(dayStem, pillars)) {
    r.changsheng = true;
    notes.push(`珪玉亡神（亡在长生位带贵禄飞腾早发，《三命通会》L638）`);
  }
  // ③④ 劫头见财/见鬼：财=年干所克五行之干；鬼=克年干五行之干
  const caiWx = yWx ? KE[yWx] : "";
  const guiWx = yWx ? KE_WO[yWx] : "";
  if (jiePillars.length && caiWx && jiePillars.some(p => GAN_WUXING[p.gan] === caiWx)) {
    r.jietouCai = true;
    const dup = jiePillars.filter(p => GAN_WUXING[p.gan] === caiWx).length >= 2;
    notes.push(`劫头见财（主蓄积大富${dup ? "，两重反主贫寒" : ""}，《三命通会》L653）`);
  }
  if (jiePillars.length && yWx && jiePillars.some(p => GAN_WUXING[p.gan] === guiWx)) {
    r.jietouGui = true;
    notes.push(`劫头见鬼（主无官纵有因事罢平生聚散，《三命通会》L654）`);
  }
  // ⑤ 旌旗/英雄：劫柱与日柱/时柱干合+支六合
  if (jiePillars.length) {
    const dayP = pillars[2];
    const hourP = pillars[3];
    for (const jp of jiePillars) {
      if (GAN_HE[dayP.gan] === jp.gan && LIU_HE[dayP.zhi] === jp.zhi) {
        r.jingqiYingxiong = "旌旗";
        break;
      }
      if (GAN_HE[hourP.gan] === jp.gan && LIU_HE[hourP.zhi] === jp.zhi) {
        r.jingqiYingxiong = "英雄";
        break;
      }
    }
    if (r.jingqiYingxiong) notes.push(`${r.jingqiYingxiong}煞（劫柱与${r.jingqiYingxiong === "旌旗" ? "日" : "时"}柱天地合主武，《三命通会》L655）`);
  }

  r.detail = notes.join("；");
  return r;
}

// 天乙贵人位校验导出（供锁测试与未来「义门/贵人同到」扩展）
export const TIANYI_REF = GAN_MAP.tianyi;
