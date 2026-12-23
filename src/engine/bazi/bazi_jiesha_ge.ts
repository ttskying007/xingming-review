/**
 * B1756 劫煞十六般（选三格实装）：《三命通会》卷三 论劫煞亡神 L619-623
 *
 * 劫煞位（单源三合表.jiesha）：申子辰→巳、寅午戌→亥、巳酉丑→寅、亥卯未→申。
 *
 * ① 聚宝/琼珠（L619）【我克他】：「岁克劫有力与日主和谐者主富裕」——年干五行克劫支五行。
 * ② 奏号/旌旗（L622）【贵人同到】：「劫坐贵人贡助日主者凡事变难成易人自钦仰」——
 *    劫煞柱支=日干天乙贵人位（GAN_MAP.tianyi 单源）。
 * ③ 呈瑞/冕旒（L623）【真长生位】：「劫煞在长生位有日主之财官等禄主贵」——
 *    劫支=日干长生支且柱干带财官（克日干者官/日干克者财）。
 *
 * 诚实登记（不实装，判据模糊/多柱复杂）：吉凶总纲（L617-618 生旺贵煞并/死绝恶煞并/
 *   元辰空亡为盗/金神羊刃同克车马颠覆/生时得之子孙愚薄）；宜权（L620 临官空亡
 *   「十日夜推十日辰折」换算歧义）；嘉谟（L621 主强煞弱「他位之贵」模糊）；
 *   为霖（L624 与岁君干支互换见贵换算复杂）；生上/库堂（L625 两头冲破年时干合带煞破家）；
 *   类争（L626 火类煞有制无制）；造意/提孩（L627 岁去生煞孤刑来并）；非良/贪玩（L628 煞克我）。
 * 亡神（L615 临官位）=主干 zhenwangsha/B291 系在库（重叠登记）。
 */

import { SANHE_TABLE, GAN_MAP, groupKey } from "./shensha_calc.ts";

const GAN_WUXING: Readonly<Record<string, string>> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土",
  己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
};
const SHENG_KE: Readonly<Record<string, string>> = {
  金: "木", 木: "土", 土: "水", 水: "火", 火: "金",
}; // 我克者
const CHANGSHENG_ZHI: Readonly<Record<string, string>> = {
  甲: "亥", 乙: "午", 丙: "寅", 丁: "酉", 戊: "寅",
  己: "酉", 庚: "巳", 辛: "子", 壬: "申", 癸: "卯",
};

export interface JieshaGeResult {
  jubaobao: boolean;
  zouhao: boolean;
  chengrui: boolean;
  detail: string;
}

export function assessJieshaGe(
  yearGan: string,
  yearZhi: string,
  dayStem: string,
  pillars: Array<{ gan: string; zhi: string }>,
): JieshaGeResult {
  const r: JieshaGeResult = { jubaobao: false, zouhao: false, chengrui: false, detail: "" };
  if (pillars.length < 4) return r;
  const jieZhi = SANHE_TABLE.jiesha[groupKey(yearZhi)] ?? "";
  if (!jieZhi) return r;
  const jiePillars = pillars.filter(p => p.zhi === jieZhi);
  if (!jiePillars.length) return r;
  const notes: string[] = [`劫煞（${yearZhi}年劫在${jieZhi}，单源三合表）`];

  // ① 聚宝：年干五行克劫支五行
  const yWx = GAN_WUXING[yearGan] ?? "";
  const JIE_WX: Readonly<Record<string, string>> = { 巳: "火", 亥: "水", 寅: "木", 申: "金" };
  const jieWx = JIE_WX[jieZhi];
  if (yWx && jieWx && SHENG_KE[yWx] === jieWx) {
    r.jubaobao = true;
    notes.push(`聚宝劫煞（${yWx}命岁克劫${jieZhi}${jieWx}主富裕，《三命通会》L619）`);
  }

  // ② 奏号：劫坐贵人（天乙单源）
  const tianyi = GAN_MAP.tianyi[dayStem] ?? [];
  const tyList = Array.isArray(tianyi) ? tianyi : [tianyi];
  if (tyList.includes(jieZhi)) {
    r.zouhao = true;
    notes.push(`奏号劫煞（劫坐贵人凡事变难成易人自钦仰，《三命通会》L622）`);
  }

  // ③ 呈瑞：劫支=日干长生位 + 柱干带财官
  const cs = CHANGSHENG_ZHI[dayStem] ?? "";
  const dayWx = GAN_WUXING[dayStem] ?? "";
  const KE_WO: Readonly<Record<string, string>> = {
    木: "金", 火: "水", 土: "木", 金: "火", 水: "土",
  }; // 克我者=官
  const hasCaiguan = pillars.some(p => {
    const w = GAN_WUXING[p.gan];
    return w === (KE_WO[dayWx] ?? "") || w === (SHENG_KE[dayWx] ?? "");
  });
  if (cs && jieZhi === cs && hasCaiguan) {
    r.chengrui = true;
    notes.push(`呈瑞劫煞（劫在长生位带财官禄主贵，《三命通会》L623）`);
  }

  r.detail = notes.join("；");
  return r;
}
