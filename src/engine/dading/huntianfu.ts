/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 太玄玉景混天图四类推演（财运/职业/流年/寿命）—— TS 化移植自交付包 HUNTIAN.js + HUNTIAN_CALC.js
 * 依据《陳搏神數祕旨》，经书中 4 组完整实例端到端验证。
 * 全部表数据见 huntian_tables.ts（HUNTIAN 729格 + 太玄配数 + 声音表 + 京房纳甲等）。
 *
 * 关键考据：财运口诀正文写「除以75」，书中两例均为 ÷81（75为刊误），故本引擎以 ÷81 为准。
 */

import {
  HUNTIAN, HUNTIAN_GUA, HUNTIAN_SYM, HUNTIAN_TAIXUAN,
  TX_GAN, TX_ZHI, HT_LETTERS36, HT_XIAN, HT_GUA_UD,
  CAI_POS, ZHI_POS, CAI_SOUND, CAI_WX_COL, ZHI_SOUND, MI36,
  HT_NAGAN, HT_NAJIA, HT_ZHI_WX, HT_GONG_WX, HT_WX_KE, HT_PURE,
} from "./huntian_tables.ts";

const HUNTIAN_MAP = HUNTIAN as unknown as Record<string, readonly number[]>;
const HUNTIAN_GUA_MAP = HUNTIAN_GUA as Record<string, string>;
const HUNTIAN_SYM_MAP = HUNTIAN_SYM as Record<string, string>;
const TAIXUAN = HUNTIAN_TAIXUAN as readonly string[];
const TX_GAN_MAP = TX_GAN as Record<string, number>;
const TX_ZHI_MAP = TX_ZHI as Record<string, number>;
const LETTERS36 = HT_LETTERS36 as readonly string[];
const XIAN = HT_XIAN as Record<string, number>;
const GUA_UD = HT_GUA_UD as unknown as Record<string, readonly [string, string]>;
const CAI_POS_MAP = CAI_POS as Record<string, string>;
const ZHI_POS_MAP = ZHI_POS as Record<string, string>;
const CAI_SOUND_MAP = CAI_SOUND as unknown as Record<string, Record<string, readonly string[]>>;
const CAI_WX_COL_MAP = CAI_WX_COL as Record<string, number>;
const ZHI_SOUND_MAP = ZHI_SOUND as unknown as Record<string, Record<string, string>>;
const MI36_ARR = MI36 as readonly (string | null)[];
const NAGAN = HT_NAGAN as unknown as Record<string, readonly [string, string]>;
const NAJIA = HT_NAJIA as unknown as Record<string, readonly string[]>;
const ZHI_WX = HT_ZHI_WX as Record<string, string>;
const GONG_WX = HT_GONG_WX as Record<string, string>;
const WX_KE = HT_WX_KE as Record<string, string>;
const PURE = HT_PURE as Record<string, string>;

/* ====================== 查表：混天图 729 格 ====================== */
export interface HuntianLookupResult {
  gua: string;
  guaNum: number;
  sym: string;
  taixuan: string;
}
/** 首序=总和%81(0→81)，动爻=商%9(0→9) */
export function huntianLookup(shouXu: number, dongYao: number): HuntianLookupResult | null {
  if (!(shouXu >= 1 && shouXu <= 81) || !(dongYao >= 1 && dongYao <= 9)) return null;
  const g = HUNTIAN_MAP[String(shouXu)][dongYao - 1];
  return { gua: HUNTIAN_GUA_MAP[String(g)], guaNum: g, sym: HUNTIAN_SYM_MAP[String(g)], taixuan: TAIXUAN[shouXu - 1] };
}

/* ====================== 96气数 / 64卦数 / 岁数声音 ====================== */
/** 96气数：组内序×1000 + [60,70,80] */
export function htQiShu(letter: string): number | null {
  const i = LETTERS36.indexOf(letter);
  if (i < 0) return null;
  return (i % 12 + 1) * 1000 + [60, 70, 80][Math.floor(i / 12)];
}

/** 64卦数（先天数公式：下卦×100+上卦） */
export function htGuaShu(name: string): number | null {
  const ud = GUA_UD[name];
  return ud ? XIAN[ud[0]] * 100 + XIAN[ud[1]] : null;
}

/** 流年岁数声音表：13-14 起，每 2 岁一字 */
export function htAgeSound(ageStart: number): string | null {
  const i = (ageStart - 13) / 2;
  return (i >= 0 && i < 36 && Number.isInteger(i)) ? LETTERS36[i] : null;
}

/* ====================== 京房纳甲：卦名→六爻干支 + 六亲定位 ====================== */
export interface HtYao {
  pos: number;
  gz: string;
  gan: string;
  zhi: string;
  wx: string;
  trigram: string;
  triPos: string;
}

/** 六爻干支：pos 1..6 */
export function htSixYao(upGua: string, dnGua: string): HtYao[] {
  const out: HtYao[] = [];
  for (let i = 0; i < 6; i++) {
    const inner = i < 3;
    const tri = inner ? dnGua : upGua;
    const gan = NAGAN[tri][inner ? 0 : 1];
    const zhi = NAJIA[tri][i];
    out.push({
      pos: i + 1, gz: gan + zhi, gan, zhi,
      wx: ZHI_WX[zhi], trigram: tri, triPos: ["下", "中", "上"][i % 3],
    });
  }
  return out;
}

export interface HtFindRelResult {
  yao: HtYao | null;
  all: HtYao[];
}
/** 在六爻中找六亲爻（妻财|官鬼），多候选取高位优先 */
export function htFindRel(upGua: string, dnGua: string, gongWx: string, rel: "妻财" | "官鬼"): HtFindRelResult {
  const yaos = htSixYao(upGua, dnGua);
  const hits: HtYao[] = [];
  for (const y of yaos) {
    const isCai = WX_KE[gongWx] === y.wx;
    const isGui = WX_KE[y.wx] === gongWx;
    if ((rel === "妻财" && isCai) || (rel === "官鬼" && isGui)) hits.push(y);
  }
  if (!hits.length) return { yao: null, all: [] };
  hits.sort((a, b) => b.pos - a.pos);
  return { yao: hits[0], all: hits };
}

/** 伏神法：本卦六亲不备时取本宫首卦同位之伏神 */
export function htFindFushen(_upGua: string, _dnGua: string, gong: string, gongWx: string, rel: "妻财" | "官鬼"): HtYao | null {
  const pure = PURE[gong];
  if (!pure) return null;
  const yaos = htSixYao(pure, pure);
  const hits: HtYao[] = [];
  for (const y of yaos) {
    const isCai = WX_KE[gongWx] === y.wx;
    const isGui = WX_KE[y.wx] === gongWx;
    if ((rel === "妻财" && isCai) || (rel === "官鬼" && isGui)) hits.push(y);
  }
  if (!hits.length) return null;
  hits.sort((a, b) => b.pos - a.pos);
  return hits[0];
}

/* ====================== 核心推演：用神爻 + 人命数 → 条文序数 ====================== */
export interface HtDeduceInput {
  gan: string;
  zhi: string;
  wx?: string;
  triPos?: string;
}
export interface HtDeduceResult {
  err?: string;
  gan?: string;
  zhi?: string;
  g?: number;
  z?: number;
  sum?: number;
  shang?: number;
  yu?: number;
  dong?: number;
  taixuan?: string;
  sym?: string;
  gua?: string;
  guaNum?: number;
  pos?: string;
  guaShu?: number | null;
  sound?: string | null;
  soundVia?: string;
  qiShu?: number | null;
  tiaowen?: number | null;
  note?: string;
}

/** type: 'cai'(财运,查妻财爻,需 wx) | 'zhi'(职业,查官鬼爻,需 triPos) */
export function htDeduce(type: "cai" | "zhi", yao: HtDeduceInput, renMingNum: number): HtDeduceResult {
  const g = TX_GAN_MAP[yao.gan], z = TX_ZHI_MAP[yao.zhi];
  if (g == null || z == null || !renMingNum) return { err: "干支或人命数无效" };
  const sum = renMingNum + g + z;
  let shang = Math.floor(sum / 81), yu = sum % 81;
  if (yu === 0) { yu = 81; shang -= 1; }
  let dong = shang % 9; if (dong === 0) dong = 9;
  const lk = huntianLookup(yu, dong);
  if (!lk) return { err: "HUNTIAN 查表失败" };
  const pos = (type === "cai" ? CAI_POS_MAP : ZHI_POS_MAP)[String(lk.guaNum)];
  const guaShu = htGuaShu(pos);
  let sound: string | null = null, soundVia = "";
  if (type === "cai") {
    const row = CAI_SOUND_MAP[pos] && CAI_SOUND_MAP[pos][lk.gua];
    sound = row ? row[CAI_WX_COL_MAP[yao.wx!]] : null;
    soundVia = "财运声音表[" + pos + "块·" + lk.gua + "×" + yao.wx + "]";
  } else {
    sound = (ZHI_SOUND_MAP[yao.triPos!] && ZHI_SOUND_MAP[yao.triPos!][yao.zhi]) ?? null;
    soundVia = "职业声音表[" + yao.zhi + "×" + yao.triPos + "爻]";
  }
  const qiShu = sound ? htQiShu(sound) : null;
  const note = (type === "cai" && pos === "臨" && lk.gua === "巽" && yao.wx === "木")
    ? "注：此格原表作「老」(11060)，从书例端到端勘为「欠」(8060)。" : "";
  return {
    gan: yao.gan, zhi: yao.zhi, g, z, sum,
    shang, yu, dong,
    taixuan: lk.taixuan, sym: lk.sym, gua: lk.gua, guaNum: lk.guaNum,
    pos, guaShu, sound, soundVia, qiShu,
    tiaowen: (guaShu != null && qiShu != null) ? guaShu + qiShu : null,
    note,
  };
}

/* ====================== 流年 ====================== */
export interface HtLiuNianResult {
  err?: string;
  g?: number;
  z?: number;
  add?: number;
  sum?: number;
  yu?: number;
  gua?: string | null;
  si?: boolean;
  guaShu?: number | null;
  sound?: string | null;
  qiShu?: number | null;
  tiaowen?: number | null;
}
/** 爻干支+阳/阴 + 两大运条文序数(整数直加) → ÷36余 → 36秘数卦 → +岁数声音气数 */
export function htLiuNian(gz: string, isYang: boolean, dayun1: number, dayun2: number, ageStart: number): HtLiuNianResult {
  const g = TX_GAN_MAP[gz[0]], z = TX_ZHI_MAP[gz[1]];
  if (g == null || z == null) return { err: "爻干支无效" };
  const sum = g + z + (dayun1 || 0) + (dayun2 || 0) + (isYang ? 25 : 30);
  let yu = sum % 36; const yu0 = yu; if (yu === 0) yu = 36;
  const gua = MI36_ARR[yu];
  const guaShu = gua ? htGuaShu(gua) : null;
  const sound = htAgeSound(ageStart);
  const qiShu = sound ? htQiShu(sound) : null;
  return {
    g, z, add: isYang ? 25 : 30, sum, yu: yu0 === 0 ? 36 : yu,
    gua, si: (yu === 36), guaShu, sound, qiShu,
    tiaowen: (guaShu != null && qiShu != null) ? guaShu + qiShu : null,
  };
}

/* ====================== 寿命 ====================== */
export interface HtShouMingResult {
  err?: string;
  g?: number;
  z?: number;
  add?: number;
  d1?: number;
  d2?: number;
  sum?: number;
  exact?: boolean;
  shouYear?: number | null;
  shang?: number;
  yuS?: number;
  tiaowen?: number | null;
}
/** 爻干支+阳/阴 + 两大运条文序数(按位拆加) → ÷36整除→寿年；(岁-10)÷12→条文公式 */
export function htShouMing(gz: string, isYang: boolean, dayun1: number, dayun2: number, agePairStart: number): HtShouMingResult {
  const g = TX_GAN_MAP[gz[0]], z = TX_ZHI_MAP[gz[1]];
  if (g == null || z == null) return { err: "爻干支无效" };
  const ds = (n: number) => String(n || 0).split("").reduce((a, b) => a + +b, 0);
  const sum = g + z + (isYang ? 25 : 30) + ds(dayun1) + ds(dayun2);
  const exact = (sum % 36 === 0);
  const res: HtShouMingResult = {
    g, z, add: isYang ? 25 : 30, d1: ds(dayun1), d2: ds(dayun2),
    sum, exact, shouYear: null, tiaowen: null,
  };
  if (!exact) return res;
  const odd = agePairStart % 2 === 1 ? agePairStart : agePairStart + 1;
  const even = agePairStart % 2 === 0 ? agePairStart : agePairStart + 1;
  const age = isYang ? odd : even;
  res.shouYear = age;
  const n = age - 10, shang = Math.floor(n / 12), yu = n % 12;
  res.shang = shang; res.yuS = yu;
  res.tiaowen = (yu > 0) ? yu * 1000 + shang * 10 + 307 : (shang - 1) * 10 + 12307;
  return res;
}

/** 卦所属宫（京房八宫五行）与我克关系工具，供面板 */
export { GONG_WX as HT_GONG_WX, HUNTIAN, HUNTIAN_GUA, HUNTIAN_TAIXUAN };
