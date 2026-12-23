/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数「干支五年分断大运法」+ 流年卦法 —— TS 移植自交付包 DAYUN_CALC.js
 * 依据《陳搏神數祕旨》第二部分·断大运流年（PDF p5–p18 原文 + find_tables 提取附表）
 *
 * 锚点书例：男命 辛卯 戊戌 丁亥 己酉，天命=11522 地命=8552 人命=3744
 *   大运卦 = 雷火丰（上震下离），动爻 3
 *   大运 16 字条文 15/16 精确命中（庚运存疑，书 p9 刊误已标注）
 *   流年卦 = 火水未济（余 64），动爻 6
 *
 * ⚠️ 两套数表严禁混用：本文件的大运/流年计算与 dading_tables.ts 的 DADING_60 是不同体系。
 */

import { GAN, ZHI, NAYIN_WX } from "./dading_tables.ts";
import { HT_NAGAN, HT_NAJIA, HT_ZHI_WX } from "./huntian_tables.ts";

/* ====================== 附表20 天干地支大运起数表 ====================== */
/** 元（天干配数） */
const GAN_PEISHU: Record<string, number> = {
  甲: 294, 乙: 252, 丙: 294, 丁: 252, 戊: 252,
  己: 210, 庚: 168, 辛: 210, 壬: 210, 癸: 252,
};
/** 会（天干小数） */
const GAN_SMALL: Record<string, number> = {
  甲: 7, 乙: 10, 丙: 1, 丁: 6, 戊: 2,
  己: 5, 庚: 4, 辛: 3, 壬: 5, 癸: 2,
};
/** 运（地支配数） */
const ZHI_PEISHU: Record<string, number> = {
  子: 133, 丑: 88, 寅: 88, 卯: 88, 辰: 88, 巳: 120,
  午: 120, 未: 88, 申: 105, 酉: 105, 戌: 88, 亥: 133,
};
/** 世（地支小数） */
const ZHI_SMALL: Record<string, number> = {
  子: 2, 丑: 6, 寅: 5, 卯: 4, 辰: 2, 巳: 6,
  午: 5, 未: 4, 申: 2, 酉: 6, 戌: 5, 亥: 4,
};

/* ====================== 附表19 先天八卦数表 ====================== */
/** 数 → 卦（乾1兑2离3震4巽5坎6艮7坤8） */
const XIANTIAN: Record<number, string> = {
  1: "乾", 2: "兑", 3: "离", 4: "震", 5: "巽", 6: "坎", 7: "艮", 8: "坤",
};

/* ====================== 附表21 大运卦序数表 ====================== */
/** 卦 → 序（乾7兑6离5震4巽3坎2艮1坤0） */
const GUA_XU: Record<string, number> = {
  乾: 7, 兑: 6, 离: 5, 震: 4, 巽: 3, 坎: 2, 艮: 1, 坤: 0,
};

/* ====================== 附表22 干支爻位五音图 ====================== */
/** 天干五音（索引 0..5 = 初爻..六爻） */
const WY_GAN: Record<string, readonly string[]> = {
  甲: ["徵", "角", "羽", "羽", "宫", "商"],
  乙: ["宫", "商", "徵", "徵", "角", "羽"],
  丙: ["角", "羽", "宫", "商", "宫", "羽"],
  丁: ["羽", "宫", "商", "羽", "角", "徵"],
  戊: ["商", "宫", "羽", "徵", "角", "羽"],
  己: ["宫", "商", "徵", "羽", "角", "徵"],
  庚: ["宫", "商", "羽", "商", "宫", "羽"],
  辛: ["商", "徵", "角", "羽", "徵", "角"],
  壬: ["商", "徵", "角", "宫", "商", "羽"],
  癸: ["徵", "角", "羽", "角", "羽", "徵"],
};
/** 地支五音（索引 0..5 = 初爻..六爻） */
const WY_ZHI: Record<string, readonly string[]> = {
  子: ["徵", "角", "羽", "宫", "商", "角"],
  丑: ["角", "羽", "宫", "商", "徵", "角"],
  寅: ["宫", "角", "羽", "宫", "商", "徵"],
  卯: ["羽", "宫", "商", "徵", "角", "角"],
  辰: ["羽", "宫", "商", "徵", "角", "商"],
  巳: ["宫", "商", "徵", "角", "羽", "羽"],
  午: ["羽", "羽", "角", "徵", "商", "宫"],
  未: ["商", "角", "徵", "商", "宫", "羽"],
  申: ["角", "角", "羽", "商", "角", "羽"],
  酉: ["徵", "商", "宫", "羽", "角", "宫"],
  戌: ["角", "徵", "商", "宫", "羽", "角"],
  亥: ["角", "商", "宫", "羽", "角", "徵"],
};

/* ====================== 附表23/24 四象表 ====================== */
/** 天干四象表（五音×纳音五行 → 日月星辰） */
const SX4_GAN: Record<string, Record<string, string>> = {
  宫: { 金: "月", 木: "月", 水: "星", 火: "辰", 土: "日" },
  商: { 金: "日", 木: "星", 水: "辰", 火: "月", 土: "辰" },
  角: { 金: "辰", 木: "日", 水: "辰", 火: "月", 土: "星" },
  徵: { 金: "星", 木: "辰", 水: "月", 火: "日", 土: "月" },
  羽: { 金: "辰", 木: "月", 水: "日", 火: "星", 土: "辰" },
};
/** 地支四象表（五音×纳音五行 → 水火土石） */
const SX4_ZHI: Record<string, Record<string, string>> = {
  宫: { 金: "火", 木: "火", 水: "土", 火: "石", 土: "水" },
  商: { 金: "水", 木: "土", 水: "石", 火: "火", 土: "石" },
  角: { 金: "石", 木: "水", 水: "石", 火: "火", 土: "土" },
  徵: { 金: "土", 木: "石", 水: "火", 火: "水", 土: "火" },
  羽: { 金: "石", 木: "火", 水: "水", 火: "土", 土: "石" },
};
/** 四象卦位表(一)：日/星/水/土→小畜(105)，月/辰/火/石→乾(101) */
const SX_GUA: Record<string, string> = {
  日: "小畜", 星: "小畜", 水: "小畜", 土: "小畜",
  月: "乾", 辰: "乾", 火: "乾", 石: "乾",
};
const GUA_NUM: Record<string, number> = { 小畜: 105, 乾: 101 };

/* ====================== 大运干支声音表（PDF p10）====================== */
const GAN_SOUND: Record<string, string> = {
  甲: "徹", 乙: "透", 丙: "安", 丁: "兌", 戊: "巽",
  己: "甲", 庚: "泥", 辛: "象", 壬: "娘", 癸: "玉",
};
const ZHI_SOUND: Record<string, string> = {
  子: "夫", 丑: "敷", 寅: "溪", 卯: "用", 辰: "走", 巳: "北",
  午: "法", 未: "疑", 申: "并", 酉: "内", 戌: "贤", 亥: "同",
};
const GAN_SND_XU = ["徹", "透", "安", "兌", "巽", "甲", "泥", "象", "娘", "玉"];
const ZHI_SND_XU = ["夫", "敷", "溪", "用", "走", "北", "法", "疑", "并", "内", "贤", "同"];

/* ====================== 卦爻线 / 64卦名 ====================== */
const TRI_LINES: Record<string, string> = {
  乾: "111", 兑: "110", 离: "101", 震: "100",
  巽: "011", 坎: "010", 艮: "001", 坤: "000",
};
const LINES_TRI: Record<string, string> = {
  "111": "乾", "110": "兑", "101": "离", "100": "震",
  "011": "巽", "010": "坎", "001": "艮", "000": "坤",
};
/** 64卦名（上卦→下卦→名） */
const HEX_NAME: Record<string, Record<string, string>> = {
  乾: { 乾: "乾为天", 兑: "天泽履", 离: "天火同人", 震: "天雷无妄", 巽: "天风姤", 坎: "天水讼", 艮: "天山遁", 坤: "天地否" },
  兑: { 乾: "泽天夬", 兑: "兑为泽", 离: "泽火革", 震: "泽雷随", 巽: "泽风大过", 坎: "泽水困", 艮: "泽山咸", 坤: "泽地萃" },
  离: { 乾: "火天大有", 兑: "火泽睽", 离: "离为火", 震: "火雷噬嗑", 巽: "火风鼎", 坎: "火水未济", 艮: "火山旅", 坤: "火地晋" },
  震: { 乾: "雷天大壮", 兑: "雷泽归妹", 离: "雷火丰", 震: "震为雷", 巽: "雷风恒", 坎: "雷水解", 艮: "雷山小过", 坤: "雷地豫" },
  巽: { 乾: "风天小畜", 兑: "风泽中孚", 离: "风火家人", 震: "风雷益", 巽: "巽为风", 坎: "风水涣", 艮: "风山渐", 坤: "风地观" },
  坎: { 乾: "水天需", 兑: "水泽节", 离: "水火既济", 震: "水雷屯", 巽: "水风井", 坎: "坎为水", 艮: "水山蹇", 坤: "水地比" },
  艮: { 乾: "山天大畜", 兑: "山泽损", 离: "山火贲", 震: "山雷颐", 巽: "山风蛊", 坎: "山水蒙", 艮: "艮为山", 坤: "山地剥" },
  坤: { 乾: "地天泰", 兑: "地泽临", 离: "地火明夷", 震: "地雷复", 巽: "地风升", 坎: "地水师", 艮: "地山谦", 坤: "坤为地" },
};

/* ====================== 附表29 混天五行配数表 ====================== */
const HTWX_SHU: Record<string, number> = { 水: 7, 火: 9, 木: 11, 金: 13, 土: 15 };
const GAN_WX: Record<string, string> = {
  甲: "木", 乙: "木", 丙: "火", 丁: "火", 戊: "土",
  己: "土", 庚: "金", 辛: "金", 壬: "水", 癸: "水",
};
// ZHI_WX 复用 HT_ZHI_WX（huntian_tables.ts）

/* ====================== 附表30 六十四卦序数表 ====================== */
/** 周易卦序 1..64 → [卦名, 上卦, 下卦]（索引 0 为 null 占位）
 *  B1211 导出供邵子流年卦法复用（÷64 余数查卦，单一数据源） */
export const GUA64: readonly (readonly [string, string, string] | null)[] = [
  null,
  ["乾", "乾", "乾"], ["坤", "坤", "坤"], ["屯", "坎", "震"], ["蒙", "艮", "坎"],
  ["需", "坎", "乾"], ["讼", "乾", "坎"], ["师", "坤", "坎"], ["比", "坎", "坤"],
  ["小畜", "巽", "乾"], ["履", "乾", "兑"], ["泰", "坤", "乾"], ["否", "乾", "坤"],
  ["同人", "乾", "离"], ["大有", "离", "乾"], ["谦", "坤", "艮"], ["豫", "震", "坤"],
  ["随", "兑", "震"], ["蛊", "艮", "巽"], ["临", "坤", "兑"], ["观", "巽", "坤"],
  ["噬嗑", "离", "震"], ["贲", "艮", "离"], ["剥", "艮", "坤"], ["复", "坤", "震"],
  ["无妄", "乾", "震"], ["大畜", "艮", "乾"], ["颐", "艮", "震"], ["大过", "兑", "巽"],
  ["坎", "坎", "坎"], ["离", "离", "离"], ["咸", "兑", "艮"], ["恒", "震", "巽"],
  ["遁", "乾", "艮"], ["大壮", "震", "乾"], ["晋", "离", "坤"], ["明夷", "坤", "离"],
  ["家人", "巽", "离"], ["睽", "离", "兑"], ["蹇", "坎", "艮"], ["解", "震", "坎"],
  ["损", "艮", "兑"], ["益", "巽", "震"], ["夬", "兑", "乾"], ["姤", "乾", "巽"],
  ["萃", "兑", "坤"], ["升", "坤", "巽"], ["困", "兑", "坎"], ["井", "坎", "巽"],
  ["革", "兑", "离"], ["鼎", "离", "巽"], ["震", "震", "震"], ["艮", "艮", "艮"],
  ["渐", "巽", "艮"], ["归妹", "震", "兑"], ["丰", "震", "离"], ["旅", "离", "艮"],
  ["巽", "巽", "巽"], ["兑", "兑", "兑"], ["涣", "巽", "坎"], ["节", "坎", "兑"],
  ["中孚", "巽", "兑"], ["小过", "震", "艮"], ["既济", "坎", "离"], ["未济", "离", "坎"],
];

/* ====================== 工具函数 ====================== */
const NAYIN = NAYIN_WX as unknown as Record<string, string>;

interface Hex {
  up: string;
  dn: string;
  name: string;
}

function hexOf(up: string, dn: string): Hex {
  return { up, dn, name: HEX_NAME[up][dn] };
}

function linesOf(up: string, dn: string): number[] {
  return (TRI_LINES[dn] + TRI_LINES[up]).split("").map(Number);
}

function guaFromLines(lines: number[]): Hex {
  const dn = LINES_TRI[lines.slice(0, 3).join("")];
  const up = LINES_TRI[lines.slice(3, 6).join("")];
  return { up, dn, name: HEX_NAME[up][dn] };
}

/** 京房纳甲：pos 1..6 → 干支（复用 HT_NAGAN + HT_NAJIA）*/
function najiaOf(hex: Hex, pos: number): string {
  const tri = pos <= 3 ? hex.dn : hex.up;
  const ganIdx = pos <= 3 ? 0 : 1;
  const gan = (HT_NAGAN as Record<string, readonly string[]>)[tri][ganIdx];
  const zhi = (HT_NAJIA as unknown as Record<string, readonly string[]>)[tri][pos - 1];
  return gan + zhi;
}

const GAN10 = GAN.split("") as string[];
const ZHI12 = ZHI.split("") as string[];

/* ====================== 1+2. 大运卦与动爻 ====================== */
export interface DayunGuaResult {
  up: string;
  dn: string;
  name: string;
  dong: number;
  yuan: number;
  hui: number;
  yun: number;
  shi: number;
  upSum: number;
  dnSum: number;
  upN: number;
  dnN: number;
}

export function dayunGua(
  pillars: readonly string[],
  tianMingNum: number,
  diMingNum: number,
  renMingNum: number,
): DayunGuaResult {
  const g = [pillars[0][0], pillars[1][0], pillars[2][0], pillars[3][0]];
  const z = [pillars[0][1], pillars[1][1], pillars[2][1], pillars[3][1]];
  let yuan = 0, hui = 0, yun = 0, shi = 0;
  for (let i = 0; i < 4; i++) {
    yuan += GAN_PEISHU[g[i]];
    hui += GAN_SMALL[g[i]];
    yun += ZHI_PEISHU[z[i]];
    shi += ZHI_SMALL[z[i]];
  }
  let upN = (tianMingNum + yuan + yun) % 8; if (upN === 0) upN = 8;
  let dnN = (diMingNum + hui + shi) % 8; if (dnN === 0) dnN = 8;
  const up = XIANTIAN[upN], dn = XIANTIAN[dnN];
  let dong = (GUA_XU[up] + GUA_XU[dn] + renMingNum) % 6; if (dong === 0) dong = 6;
  return {
    up, dn, name: HEX_NAME[up][dn], dong,
    yuan, hui, yun, shi,
    upSum: tianMingNum + yuan + yun,
    dnSum: diMingNum + hui + shi,
    upN, dnN,
  };
}

/* ====================== 大运干支 8 步 ====================== */
export interface DayunSeqResult {
  seq: string[];
  forward: boolean;
}

export function dayunSeq(pillars: readonly string[], sex: "男" | "女"): DayunSeqResult {
  const yYang = "甲丙戊庚壬".indexOf(pillars[0][0]) >= 0;
  const forward = (yYang && sex === "男") || (!yYang && sex === "女");
  const gi = GAN10.indexOf(pillars[1][0]);
  const zi = ZHI12.indexOf(pillars[1][1]);
  const seq: string[] = [];
  for (let k = 1; k <= 8; k++) {
    const d = forward ? k : -k;
    seq.push(GAN10[((gi + d) % 10 + 10) % 10] + ZHI12[((zi + d) % 12 + 12) % 12]);
  }
  return { seq, forward };
}

/* ====================== 3-5. 完整大运链（16 字）====================== */
export interface DayunChainItem {
  char: string;
  isGan: boolean;
  dayunGz: string;
  posQ: number;
  posP: number;
  hex: string;
  naGz: string;
  naWx: string;
  wy: string;
  sx: string;
  guaPos: string;
  guaShu: number;
  sound: string;
  soundXu: number;
  qiShu: number;
  tiaowen: number;
}

export interface DayunChainResult {
  gua: DayunGuaResult;
  seq: string[];
  forward: boolean;
  hexes: Hex[];
  dongs: number[];
  items: DayunChainItem[];
}

export function dayunChain(
  pillars: readonly string[],
  sex: "男" | "女",
  tianMingNum: number,
  diMingNum: number,
  renMingNum: number,
): DayunChainResult {
  const g = dayunGua(pillars, tianMingNum, diMingNum, renMingNum);
  const sq = dayunSeq(pillars, sex);
  // 三卦：大运卦 + 两变卦（动爻递增）
  const hexes: Hex[] = [];
  const dongs: number[] = [];
  let lines = linesOf(g.up, g.dn);
  let dong = g.dong;
  hexes.push({ up: g.up, dn: g.dn, name: g.name });
  dongs.push(dong);
  for (let b = 0; b < 2; b++) {
    lines = lines.slice();
    lines[dong - 1] = lines[dong - 1] ? 0 : 1;
    const hx = guaFromLines(lines);
    dong = dong % 6 + 1;
    hexes.push(hx);
    dongs.push(dong);
  }
  // 16 字推演
  const chars: string[] = [];
  for (let i = 0; i < 8; i++) {
    chars.push(sq.seq[i][0]);
    chars.push(sq.seq[i][1]);
  }
  const items: DayunChainItem[] = [];
  for (let k = 0; k < 16; k++) {
    const ch = chars[k];
    const isGan = (k % 2 === 0);
    const posQ = (g.dong - 1 + k) % 6 + 1;       // 五音查询爻位（连续螺旋）
    const which = Math.floor(k / 6);              // 所在卦 0/1/2
    const posP = (posQ - 1 + which) % 6 + 1;     // 物理落位（变卦动爻递增补偿）
    const hx = hexes[which];
    const naGz = najiaOf(hx, posP);
    const naWx = NAYIN[naGz];
    const wy = (isGan ? WY_GAN[ch] : WY_ZHI[ch])[posQ - 1];
    const sx = (isGan ? SX4_GAN : SX4_ZHI)[wy][naWx];
    const guaPos = SX_GUA[sx];
    const guaShu = GUA_NUM[guaPos];
    const snd = isGan ? GAN_SOUND[ch] : ZHI_SOUND[ch];
    const xu = isGan ? GAN_SND_XU.indexOf(snd) + 1 : ZHI_SND_XU.indexOf(snd) + 1;
    const qiShu = xu * 1000 + (isGan ? 70 : 80);
    items.push({
      char: ch, isGan, dayunGz: sq.seq[Math.floor(k / 2)],
      posQ, posP, hex: hx.name, naGz, naWx, wy, sx,
      guaPos, guaShu, sound: snd, soundXu: xu, qiShu,
      tiaowen: guaShu + qiShu,
    });
  }
  return { gua: g, seq: sq.seq, forward: sq.forward, hexes, dongs, items };
}

/* ====================== 按虚岁取大运条文对 ====================== */
export interface DayunPairResult {
  dayunGz: string;
  ganTW: number;
  zhiTW: number;
  idx: number;
}

export function dayunPairByAge(
  chain: DayunChainResult,
  age: number,
  qiyunAge: number,
): DayunPairResult {
  let idx = Math.floor((age - qiyunAge) / 10);
  if (idx < 0) idx = 0;
  if (idx > 7) idx = 7;
  return {
    dayunGz: chain.seq[idx],
    ganTW: chain.items[idx * 2].tiaowen,
    zhiTW: chain.items[idx * 2 + 1].tiaowen,
    idx,
  };
}

/* ====================== 流年卦法（断流年·两年一断）======================
 * 1. 八字配数（附表29 混天五行配数表 水7火9木11金13土15）：
 *    四柱天干正五行 + 四柱地支正五行 + 四柱纳音五行，共12项求和；
 * 2. 流年卦 = (配数和+天命数+地命数)%64 → 附表30 六十四卦序数表；
 *    动爻 = (配数和+人命数)%6，除尽取六爻；
 * 3. 变卦动爻递增；岁数自动爻起 13-14，逐爻向上循环每爻2岁，每卦12岁；
 * 4. 每岁段：爻干支太玄配数 + 所值大运干/支两条文 + 阳25/阴30 → ÷36
 *    → 36秘数卦位表 → 64卦数 + 岁数声音气数 = 流年条文（htLiuNian 已实现）。
 * 刊误说明：书例第1步明细（正五行+纳音=150，其自印明细148）与其总和(138)
 *          三者互不一致，本实现从附表29+正五行+纳音之原理值。 */

export interface LiunianBaseItem {
  gz: string;
  gan: string;
  ganWx: string;
  ganShu: number;
  zhi: string;
  zhiWx: string;
  zhiShu: number;
  naWx: string;
  naShu: number;
}

export interface LiunianBaseResult {
  items: LiunianBaseItem[];
  sum: number;
}

/** 第1步：八字混天五行配数明细 */
export function liunianBase(pillars: readonly string[]): LiunianBaseResult {
  const items: LiunianBaseItem[] = [];
  let sum = 0;
  for (let i = 0; i < 4; i++) {
    const gz = pillars[i];
    const g = gz[0], z = gz[1];
    const ganWx = GAN_WX[g];
    const zhiWx = (HT_ZHI_WX as Record<string, string>)[z];
    const naWx = NAYIN[gz];
    const ganShu = HTWX_SHU[ganWx];
    const zhiShu = HTWX_SHU[zhiWx];
    const naShu = HTWX_SHU[naWx];
    items.push({ gz, gan: g, ganWx, ganShu, zhi: z, zhiWx, zhiShu, naWx, naShu });
    sum += ganShu + zhiShu + naShu;
  }
  return { items, sum };
}

export interface LiunianChainHex {
  name: string;
  up: string;
  dn: string;
  dong: number;
}

export interface LiunianChainRow {
  ageStart: number;
  hexName: string;
  hexIdx: number;
  line: number;
  gz: string;
  yang: boolean;
  isDong: boolean;
}

export interface LiunianChainResult {
  err?: string;
  base: LiunianBaseResult;
  yuGua: number;
  guaName: string;
  dong: number;
  hexes: LiunianChainHex[];
  rows: LiunianChainRow[];
  sumGua: number;
  sumDong: number;
}

export interface LiunianChainOpts {
  yuGua?: number;
  dong?: number;
  nHex?: number;
}

/** 第2/3步：流年卦+动爻+连环变卦+逐爻岁段（默认6卦×6爻=36段，覆盖13-84岁）*/
export function liunianChain(
  pillars: readonly string[],
  tianMingNum: number,
  diMingNum: number,
  renMingNum: number,
  opts?: LiunianChainOpts,
): LiunianChainResult {
  const base = liunianBase(pillars);
  let yuGua = (base.sum + tianMingNum + diMingNum) % 64;
  if (yuGua === 0) yuGua = 64;
  let dong = (base.sum + renMingNum) % 6;
  if (dong === 0) dong = 6;
  if (opts?.yuGua) yuGua = opts.yuGua;
  if (opts?.dong) dong = opts.dong;
  const g0 = GUA64[yuGua];
  if (!g0) return { err: "流年卦余数无效:" + yuGua, base, yuGua, guaName: "", dong, hexes: [], rows: [], sumGua: 0, sumDong: 0 };
  const nHex = opts?.nHex ?? 6;
  let curHex = hexOf(g0[1], g0[2]);
  let curLines = linesOf(g0[1], g0[2]);
  let curDong = dong;
  const hexes: LiunianChainHex[] = [];
  const rows: LiunianChainRow[] = [];
  for (let j = 0; j < nHex; j++) {
    hexes.push({ name: curHex.name, up: curHex.up, dn: curHex.dn, dong: curDong });
    for (let t = 0; t < 6; t++) {
      const line = (curDong - 1 + t) % 6 + 1;
      rows.push({
        ageStart: 13 + j * 12 + t * 2,
        hexName: curHex.name,
        hexIdx: j,
        line,
        gz: najiaOf(curHex, line),
        yang: curLines[line - 1] === 1,
        isDong: t === 0,
      });
    }
    curLines = curLines.slice();
    curLines[curDong - 1] = curLines[curDong - 1] ? 0 : 1;
    curHex = guaFromLines(curLines);
    curDong = curDong % 6 + 1;
  }
  return {
    base, yuGua, guaName: g0[0], dong,
    hexes, rows,
    sumGua: base.sum + tianMingNum + diMingNum,
    sumDong: base.sum + renMingNum,
  };
}
