/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定神数「断流年法诀」逻辑层 —— TS 化移植自交付包 LIUNIAN_FORMULA.js
 * 数据来源：《正宗大定神数函授讲义下册·高级大定数理断流年法诀》（马川，84页）。
 * 表数据全部见 dading_liunian_tables.ts；错综数表复用 dading_tables.ts 的 DADING_60
 * （已程序验证 CUO_ZONG_SHU 与 DADING_60 逐值相同）。
 *
 * ⚠️ 两套大定数表严禁混用：本文件的流年/流月起数用「体系②」8卦干支起数表
 * （DADING_LIUNIAN_SHU 480格 + 错综数 DADING_60），与本命大定数体系①无关。
 */

import { DADING_60 } from "./dading_tables.ts";
import {
  ZHI_PEI, WX_PEI, LIU_NIAN_GONG_WEI, GONG_CORRECT, DIGIT_TO_GAN,
  QIAN_GAN, GUA_TABLE, SHIFT_DIR, COL_SEQ, WUYIN_TABLE, WUYIN_WX,
  DADING_LIUNIAN_SHU, LIU_NIAN_SHU_YI, LIU_NIAN_SHU_ATTR,
  ZU_HE_JI, ZU_HE_XIONG, ZU_HE_TE_DING, KAO_HE_LI, XING_PEI, LIU_YUE_JUE,
} from "./dading_liunian_tables.ts";

const ZHI_PEI_MAP = ZHI_PEI as Record<string, number>;
const WX_PEI_MAP = WX_PEI as Record<string, number>;
const GONG_CORRECT_MAP = GONG_CORRECT as Record<string, number>;
const GAN_TBL = DIGIT_TO_GAN as readonly string[];
const QIAN_GAN_MAP = QIAN_GAN as Record<string, string>;
const GUA_TBL = GUA_TABLE as unknown as Record<string, Record<string, string>>;
const SHIFT_DIR_MAP = SHIFT_DIR as Record<string, number>;
const COL = COL_SEQ as readonly string[];
const WUYIN_TBL = WUYIN_TABLE as unknown as Record<string, Record<string, string>>;
const WUYIN_WX_MAP = WUYIN_WX as Record<string, string>;
const GONG_WEI = LIU_NIAN_GONG_WEI as unknown as Record<string, readonly number[]>;
const DADING_SHU = DADING_LIUNIAN_SHU as unknown as Record<string, Record<string, readonly number[]>>;
const SHU_YI = LIU_NIAN_SHU_YI as unknown as Record<string, string>;
const SHU_ATTR = LIU_NIAN_SHU_ATTR as unknown as Record<string, string>;
const CUO_ZONG = DADING_60 as Record<string, number>;
const XING_PEI_MAP = XING_PEI as unknown as Record<string, readonly number[]>;

// 我克者 / 我生者（五音配五行生克）
const WX_KE: Record<string, string> = { 木: "土", 土: "水", 水: "火", 火: "金", 金: "木" };
const WX_SHENG: Record<string, string> = { 木: "火", 火: "土", 土: "金", 金: "水", 水: "木" };

/* ====================== 第二章：世爻/动爻 地支数、五行数 ====================== */
export function zhiPeiShu(z: string): number {
  const v = ZHI_PEI_MAP[z];
  if (v == null) throw new Error("地支配数表无此支：" + z);
  return v;
}
export function wxPeiShu(wx: string): number {
  const v = WX_PEI_MAP[wx];
  if (v == null) throw new Error("五行配数表无此行：" + wx);
  return v;
}

/* ====================== 第三章：本命数 / 流命数 / 宫位 ====================== */
/** 本命数 = Σ四柱错综数 + 年支阴阳策 */
/**
 * **大定流年本命数**（`sum(四柱错数) + 阴阳策[年支]`，亥720/子360/丑360；交付包 `大定数排盘.html` L1281-1354）。
 *
 * B3934：原名 `benMingShu`，与铁板口径 `dading_tieban.tiebanBenMingShu` 同名不同义 ⇒ 改名区分。
 */
export function dadingLiunianBenMingShu(siZhuCuoShu: number[], nianZhi: string): number {
  const base = siZhuCuoShu.reduce((a, b) => a + b, 0);
  const yinYangCe: Record<string, number> = { 亥: 720, 子: 360, 丑: 360 };
  return base + (yinYangCe[nianZhi] || 0);
}
/** 流命数 = 本命数 − 5×世爻地支数 − 动爻地支数 + 流年错综数 */
export function liuMingShu(benMing: number, shiZhiShu: number, dongZhiShu: number, liuNianCuoShu: number): number {
  return benMing - 5 * shiZhiShu - dongZhiShu + liuNianCuoShu;
}
const GONG = ["元", "会", "运", "世"] as const;
export function digitSum(n: number): number {
  return String(n).split("").reduce((a, c) => a + (+c), 0);
}
/** 流命数 → 宫位：各数位和 ÷4 余0元/余1会/余2运/余3世 */
export function liuMingGong(liuMing: number): string {
  return GONG[digitSum(liuMing) % 4];
}

/* ====================== 第四章：流年秩数 ====================== */
export interface LiuNianZhiShuOpt {
  gong?: string;
  gongWei?: number;
}

export function liuNianZhiShu(
  liuMing: number, liuNianGanZhi: string, shiWx: string, dongWx: string, opt: LiuNianZhiShuOpt = {},
): number {
  const gong = opt.gong || liuMingGong(liuMing);
  const correct = GONG_CORRECT_MAP[gong];
  if (correct == null) throw new Error("宫位「" + gong + "」校正缺失");
  let gongWei: number;
  if (opt.gongWei != null) gongWei = opt.gongWei;
  else {
    const row = GONG_WEI[liuNianGanZhi];
    if (!row) throw new Error("流年宫位数表缺「" + liuNianGanZhi + "」");
    gongWei = row[GONG.indexOf(gong as typeof GONG[number])];
  }
  const offset = ({ 元: 20, 会: 0, 运: 40, 世: 0 } as Record<string, number>)[gong];
  const extra = ({ 元: 0, 会: -120, 运: 0, 世: -240 } as Record<string, number>)[gong];
  return liuMing + gongWei + 5 * (wxPeiShu(shiWx) + offset) + wxPeiShu(dongWx) + extra;
}

/* ====================== 秩数配天干表 ====================== */
export function zhiShuToGan(zhiShu: number): string {
  return String(zhiShu).split("").map((d) => GAN_TBL[+d]).join("");
}

/* ====================== 第五章：天干格局配卦 + 移干换卦 ====================== */
function neiAdj(g: string, dir: number): string {
  let i = COL.indexOf(g);
  i = (i + dir + COL.length) % COL.length;
  return COL[i];
}

export interface ZhiShuToGuaResult {
  ganzhi: string;
  gua: string;
}

/** 由流年秩数求流年卦（含移干换卦） */
export function zhiShuToGua(gong: string, zhiShu: number): ZhiShuToGuaResult {
  const gan = zhiShuToGan(zhiShu).split(""); // 高位到低位
  const dir = SHIFT_DIR_MAP[gong];
  const tbl = GUA_TBL[gong];

  let seq = gan.slice();
  let is4 = seq.length === 4;
  const trigger = ({
    元: { ge: ["癸"], shi: ["癸"] },
    运: { ge: ["甲", "癸"], shi: ["甲", "癸"] },
    会: { ge: ["辛"], shi: ["辛"] },
    世: { ge: ["己", "辛"], shi: ["己", "辛"] },
  } as Record<string, { ge: string[]; shi: string[] }>)[gong];

  const gi = seq.length - 1;   // 个位
  const shi = seq.length - 2;  // 十位
  const bai = seq.length - 3;  // 百位

  if (trigger.ge.includes(seq[gi])) seq[shi] = neiAdj(seq[shi], dir);
  if (trigger.shi.includes(seq[shi])) seq[bai] = neiAdj(seq[bai], dir);
  if (is4 && seq[0] === "甲" && trigger.shi.includes(seq[bai])) { seq = seq.slice(1); is4 = false; }
  if (is4 && seq[0] === "丙" && trigger.shi.includes(seq[bai])) seq[0] = "甲";

  let gua = "";
  seq.forEach((g, idx) => {
    if (idx === 0 && is4) {
      // B3968：乾坤纳甲特例表只有甲/丙两干；其它干说明上方 is4 规整失败 ⇒ 显式报错（不再兜乾）
      const qian = QIAN_GAN_MAP[g];
      if (!qian) throw new Error(`流年卦计算失败：四干序列首字「${g}」不在乾坤纳甲表（仅甲/丙）`);
      gua += qian;
    } else gua += (tbl[g] || "?");
  });
  return { ganzhi: seq.join(""), gua };
}

/* ====================== 第六章：三元五音 + 大定流年数 ====================== */
export function wuYinOf(tianYuanGua: string, diYuanGua: string): string {
  const row = WUYIN_TBL[diYuanGua];
  if (!row) throw new Error("三元五音表无此卦：" + diYuanGua);
  const v = row[tianYuanGua];
  if (v == null) throw new Error("三元五音表无此卦：" + tianYuanGua);
  return v;
}

/** 取某干支、某流年卦（可含多卦字符串）对应的大定流年数集合（去重升序） */
export function daDingLiuNianShu(ganZhi: string, guaStr: string): number[] {
  const gz = DADING_SHU[ganZhi];
  if (!gz) return [];
  const out: number[] = [];
  for (const g of String(guaStr)) {
    if (gz[g]) out.push(...gz[g]);
  }
  return [...new Set(out)].sort((a, b) => a - b);
}

export interface SanYuanResult {
  tian: string;
  di: string | null;
  ren: string | null;
}
/** 三元划分：流年卦字符串 → 天元/地元/人元 卦 */
export function sanYuan(guaStr: string): SanYuanResult {
  const s = String(guaStr);
  if (s.length >= 3) return { tian: s[0], di: s[1], ren: s[2] };
  if (s.length === 2) return { tian: s[0], di: s[1], ren: null };
  return { tian: s[0], di: null, ren: null };
}

/* ====================== 第七章：二十四位含义 + 组合诀 + 吉凶作用 ====================== */
export function liuNianShuYi(n: number): string {
  return SHU_YI[String(n)] || "未知";
}
export function isJi(n: number): boolean {
  return n % 2 === 0; // 偶吉奇凶
}
export function liuNianShuAttr(n: number): string {
  return SHU_ATTR[String(n)] || SHU_YI[String(n)] || "未知";
}

/**
 * 组合成立判定（通用规则）。
 *
 * @unwired 已知未接线（B4849）：主链按各格自己的判据直接算；这是通用兜底式判定，无读者。
 *
 * **B4849 修**：原实现未知 `kind` 时 `return true`（= 成立）⇒ **缺数据给吉**（B3864/B3875 同族）⇒
 * 改为 `false`（不成立），并让调用方（若有）自己对未知 kind 做显式判定。
 */
export function zuHeChengLi(kind: "ji" | "xiong" | string, renYuanHas: boolean, shengRen: boolean, keRen: boolean): boolean {
  if (kind === "ji") return renYuanHas || shengRen;
  if (kind === "xiong") return renYuanHas || keRen;
  return false;   // B4849：未知 kind ⇒ 不成立（不再默认 true）
}

/** 五音生克：from 对 to 的作用（生/克/被生/被克/同/无关） */
export function wuXingGuanXi(fromWy: string, toWy: string): string {
  const a = WUYIN_WX_MAP[fromWy], b = WUYIN_WX_MAP[toWy];
  if (a == null || b == null) return "无关";
  if (a === b) return "同";
  if (WX_SHENG[a] === b) return "生";
  if (WX_KE[a] === b) return "克";
  if (WX_SHENG[b] === a) return "被生";
  if (WX_KE[b] === a) return "被克";
  return "无关";
}

export interface JiXiongZuoYong {
  tian: { wuyin: string; guanxi: string };
  di: { wuyin: string; guanxi: string };
}
/** 天元/地元对人元的作用 */
/**
 * 天元/地元对人元的作用（吉凶作统）。
 *
 * @unwired 已知未接线（B4849）：大定流年主链用 `wuXingGuanXi` 逐对判；这条三元汇总无读者。
 */
export function jiXiongZuoYong(tianYuanGua: string, diYuanGua: string, renYuanGua: string): JiXiongZuoYong {
  const renWy = wuYinOf(tianYuanGua, renYuanGua);
  const diWy = wuYinOf(diYuanGua, renYuanGua);
  const renSelf = wuYinOf(renYuanGua, renYuanGua);
  return {
    tian: { wuyin: renWy, guanxi: wuXingGuanXi(renWy, renSelf) },
    di: { wuyin: diWy, guanxi: wuXingGuanXi(diWy, renSelf) },
  };
}

/* ====================== 第八章：数理推死年 + 考合数 ====================== */
/** 死数 = 数理和 ÷9 余数（余0作9） */
export function siNianShu(shuLiHe: number): number {
  const r = ((shuLiHe % 9) + 9) % 9;
  return r === 0 ? 9 : r;
}
export function siNianJi(sex: "男" | "女", n: number): boolean {
  const ji = sex === "男" ? [2, 8] : [3, 7];
  return ji.includes(n);
}
/** 考合数 = 地支考数 + 纳音考数 */
export function kaoHeShu(diZhiKao: number, naYinKao: number): number {
  return diZhiKao + naYinKao;
}

/* ====================== 第九章：数理断流月法诀 ====================== */
export function cuoZongShu(gz: string): number {
  const v = CUO_ZONG[gz];
  if (v == null) throw new Error("错综数表缺：" + gz);
  return v;
}

export interface LiuYueResult {
  liuYueZhiShu: number;
  gan: string;
  gua: string;
  liuYueShu: number[];
  cuoZongShu: number;
}
export interface LiuYueOpt {
  cuoZongShu?: number;
}

/** 数理断流月：流月秩数 = 流年秩数 + 流月错综数，复用流年配卦/大定流年数表 */
export function liuYue(gong: string, liuNianZhiShuVal: number, liuYueGanZhi: string, opt: LiuYueOpt = {}): LiuYueResult {
  const cuo = (opt.cuoZongShu != null) ? opt.cuoZongShu : cuoZongShu(liuYueGanZhi);
  const zhiShu = liuNianZhiShuVal + cuo;
  const gan = zhiShuToGan(zhiShu);
  const gua = zhiShuToGua(gong, zhiShu).gua;
  const shu = daDingLiuNianShu(liuYueGanZhi, gua);
  return { liuYueZhiShu: zhiShu, gan, gua, liuYueShu: shu, cuoZongShu: cuo };
}

/** 简易断流月：扫描一组流月数，返回命中的关键诀条文 */
export function liuYueJue(shuList: number[]): string[] {
  const s = (shuList || []).slice().sort((a, b) => a - b);
  const hit: string[] = [];
  const has = (x: number) => s.includes(x);
  if (has(20) || has(24)) hit.push("人元有20/24：最吉");
  if (has(11) && has(21)) hit.push("11与21同来：此月必病");
  if (has(12)) hit.push("有12：逢卦主动（乾象两卦主不安；见17损财）");
  if (has(17)) hit.push("有17：为凶，遇吉数解之亦主退财");
  if (has(75) || has(95)) hit.push("有75/95：20/24本吉亦转为不吉");
  if (has(13) || has(15)) hit.push("有13/15：诗词艺术相会");
  if (has(10) || has(19)) hit.push("有10/19：主忧愁或打扑伤损");
  if (has(21) && has(23)) hit.push("21与23同来：事无头绪");
  return hit;
}

/** 诸星配数 */
export function xingPei(xing: string): readonly number[] {
  const v = XING_PEI_MAP[xing];
  if (!v) throw new Error("诸星配数表无此星：" + xing);
  return v;
}

// re-export 表以便面板消费
export {
  LIU_NIAN_GONG_WEI, DADING_LIUNIAN_SHU, LIU_NIAN_SHU_YI, LIU_NIAN_SHU_ATTR,
  ZU_HE_JI, ZU_HE_XIONG, ZU_HE_TE_DING, KAO_HE_LI, XING_PEI, LIU_YUE_JUE,
};
