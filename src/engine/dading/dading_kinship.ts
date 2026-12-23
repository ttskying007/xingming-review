/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定神数 · 混天图六亲推演（轻量版）
 *
 * 以身卦（运宫卦）的京房纳甲六爻为骨架，按五行生克把六爻归入五类六亲用神：
 *   妻财（我克者）/ 官鬼（克我者）/ 子孙（我生者）/ 父母（生我者）/ 兄弟（同我者）
 * 并按爻位高低与出现与否给出缘分强弱与断语。
 *
 * 说明：本模块只做六亲缘分定性论断，属九域详批（数理·神煞路径）之外的
 * 六爻用神补充视角，参照 tieban_kinship_engine 的「宫位定位→生克→论断」三段式，
 * 但不引入铁板的刻分/条文匹配，保持轻量。身卦上下取同卦（纯卦），与
 * dading_runner.buildHuntian 的取卦口径一致。
 */

import { htSixYao, type HtYao } from "./huntianfu.ts";

/** 五行相生（我生者） */
const WX_SHENG: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };
/** 五行相克（我克者） */
const WX_KE: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };

/** 六亲类别（不含世爻自身，用神五类） */
export type KinRelation = "妻财" | "官鬼" | "子孙" | "父母" | "兄弟";

export const KIN_RELATIONS: KinRelation[] = ["父母", "兄弟", "妻财", "官鬼", "子孙"];

/** 判定某爻五行相对身宫五行属何六亲；不匹配返回 null */
function classify(gongWx: string, yaoWx: string): KinRelation | null {
  if (yaoWx === gongWx) return "兄弟";
  if (WX_KE[gongWx] === yaoWx) return "妻财";
  if (WX_KE[yaoWx] === gongWx) return "官鬼";
  if (WX_SHENG[gongWx] === yaoWx) return "子孙";
  if (WX_SHENG[yaoWx] === gongWx) return "父母";
  return null;
}

/** 六亲称谓（性别相关） */
function labelOf(rel: KinRelation, sex: "男" | "女"): string {
  switch (rel) {
    case "妻财": return sex === "男" ? "妻室·财帛" : "财帛·资产";
    case "官鬼": return sex === "男" ? "事业·官贵" : "丈夫·官贵";
    case "子孙": return "子女·福寿";
    case "父母": return "父母·长辈";
    case "兄弟": return "兄弟·朋辈";
  }
}

export type KinStrength = "strong" | "weak" | "absent";

export interface KinshipReading {
  relation: KinRelation;
  /** 性别相关称谓 */
  label: string;
  present: boolean;
  strength: KinStrength;
  /** 用神爻干支（多现取高位） */
  yaoGz: string | null;
  /** 用神爻位 1-6 */
  pos: number | null;
  /** 用神爻五行 */
  wx: string | null;
  /** 命中爻数（越多缘分越显） */
  count: number;
  lines: string[];
}

export interface DadingKinship {
  /** 身卦（运宫卦） */
  gongGua: string;
  /** 身卦宫五行 */
  gongWx: string;
  gender: "男" | "女";
  /** 身卦六爻 */
  yaos: HtYao[];
  readings: KinshipReading[];
  /** 一句话总述 */
  summary: string;
}

function readingLines(rel: KinRelation, label: string, hits: HtYao[]): { strength: KinStrength; lines: string[] } {
  if (!hits.length) {
    return {
      strength: "absent",
      lines: [`身卦六爻不见【${rel}】爻——${label}缘分较薄，宜取伏神补应，或以修德积福厚其缘。`],
    };
  }
  const top = hits[0];
  const strong = top.pos >= 4 || hits.length >= 2;
  const lines: string[] = [];
  lines.push(`【${rel}】用神现于第${top.pos}爻（${top.gz}·${top.wx}），主${label}。`);
  if (hits.length >= 2) {
    lines.push(`${rel}爻两现（${hits.map((h) => h.gz).join("、")}），${label}之缘反复或多应，宜辨真假用神。`);
  }
  lines.push(strong
    ? `用神居上卦得位，${label}缘分深厚、助力可期。`
    : `用神居下卦，${label}缘分尚可，多在近身细务中显应。`);
  return { strength: strong ? "strong" : "weak", lines };
}

/**
 * 混天图六亲推演：身卦（纯卦）六爻 → 五类六亲用神 → 缘分强弱与断语。
 * @param gongGua 身卦名（运宫卦）
 * @param gongWx  身卦宫五行
 * @param gender  性别
 */
export function analyzeDadingKinship(gongGua: string, gongWx: string, gender: "男" | "女"): DadingKinship {
  const yaos = htSixYao(gongGua, gongGua);
  const buckets: Record<KinRelation, HtYao[]> = { 妻财: [], 官鬼: [], 子孙: [], 父母: [], 兄弟: [] };
  for (const y of yaos) {
    const rel = classify(gongWx, y.wx);
    if (rel) buckets[rel].push(y);
  }
  // 每类内按爻位从高到低（上爻优先为用神）
  (Object.keys(buckets) as KinRelation[]).forEach((k) => buckets[k].sort((a, b) => b.pos - a.pos));

  const readings: KinshipReading[] = KIN_RELATIONS.map((rel) => {
    const hits = buckets[rel];
    const label = labelOf(rel, gender);
    const { strength, lines } = readingLines(rel, label, hits);
    const top = hits[0] ?? null;
    return {
      relation: rel,
      label,
      present: hits.length > 0,
      strength,
      yaoGz: top ? top.gz : null,
      pos: top ? top.pos : null,
      wx: top ? top.wx : null,
      count: hits.length,
      lines,
    };
  });

  const present = readings.filter((r) => r.present).map((r) => r.relation);
  const absent = readings.filter((r) => !r.present).map((r) => r.relation);
  const summary = `身卦【${gongGua}】(${gongWx})六爻：`
    + (present.length ? `具${present.join("、")}` : "六亲用神多缺")
    + (absent.length ? `，缺${absent.join("、")}（宜取伏神）。` : "，六亲用神俱全。");

  return { gongGua, gongWx, gender, yaos, readings, summary };
}
