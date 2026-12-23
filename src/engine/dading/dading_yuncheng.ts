/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 《大定新编》流年全周期引擎 —— TS 化移植自交付包 DADING_LIUNIAN_AUTO.js
 * 先天元数（体系①六十甲子表+错综数）→ 流年数（四位配春夏秋冬）→ 月数/日数 →
 * 中天会数/后天运数/寿终 → 80年全周期批算（八字式神煞+卦前后+冲合太岁）。
 * 校验锚点：甲子84+丙寅10+戊寅72+壬子84+720=970（doc 原例）。
 */

import {
  GAN, ZHI, DADING_60, DADING_60_GUA, SHU_GUA, NAYIN_WX, SHENG_SHU, CHENG_SHU,
  LU, YANG_REN, YI_MA, WANG_SHEN, TAO_HUA, TIAN_XI, YUE_JIE_YAO,
} from "./dading_tables.ts";
import type { ShenshaFullResult } from "./dading_shensha.ts";

const D60 = DADING_60 as Record<string, number>;
const D60_GUA = DADING_60_GUA as Record<string, string>;
const SHU_GUA_MAP = SHU_GUA as Record<number, string>;
const NAYIN_WX_MAP = NAYIN_WX as Record<string, string>;

// ---- 干支序号工具 ----
export function gzOf(index: number): string {
  return GAN[index % 10] + ZHI[index % 12];
}
export function gzIndex(gz: string): number {
  for (let i = 0; i < 60; i++) if (gzOf(i) === gz) return i;
  return -1;
}
/** 公历年 → 干支（立春近似按年首，1984=甲子） */
export function yearGz(year: number): string {
  return gzOf(((year - 1984) % 60 + 60) % 60);
}

// ---- 数位拆解 ----
export interface DadingDigits {
  qian: number;
  bai: number;
  shi: number;
  ge: number;
  gua: [string, string, string, string];
  label: [string, string, string, string];
}

export function digitsOf(n: number): DadingDigits {
  let s = String(Math.max(0, Math.floor(n)));
  while (s.length < 4) s = "0" + s;
  s = s.slice(-4);
  const d = [+s[0], +s[1], +s[2], +s[3]];
  return {
    qian: d[0], bai: d[1], shi: d[2], ge: d[3],
    gua: [SHU_GUA_MAP[d[0]], SHU_GUA_MAP[d[1]], SHU_GUA_MAP[d[2]], SHU_GUA_MAP[d[3]]],
    label: ["元(年·父母田宅)", "会(月·兄弟)", "运(日·己妻)", "世(时·子息)"],
  };
}

// ---- 八字式神煞 ----
export interface ShenshaHit {
  name: string;
  ji: boolean;
}

/** 三合局首索引：0申子辰 1巳酉丑 2寅午戌 3亥卯未 */
function sanHeIdx(zhi: string): number {
  const z = ZHI.indexOf(zhi);
  return z < 0 ? -1 : z % 4;
}

/** targetZhi（流年支/月支/日支）在此命上触发的八字式神煞 */
export function baziShensha(riGan: string, nianZhi: string, riZhi: string, targetZhi: string): ShenshaHit[] {
  const out: ShenshaHit[] = [];
  if ((LU as Record<string, string>)[riGan] === targetZhi) out.push({ name: "禄(日干临官)", ji: true });
  if ((YANG_REN as Record<string, string>)[riGan] === targetZhi) out.push({ name: "羊刃", ji: false });
  ([["年支", nianZhi], ["日支", riZhi]] as const).forEach(([label, base]) => {
    if (!base) return;
    const idx = sanHeIdx(base);
    if (idx < 0) return;
    if (YI_MA[idx] === targetZhi) out.push({ name: `驿马(${label})`, ji: true });
    if (WANG_SHEN[idx] === targetZhi) out.push({ name: `亡神(${label})`, ji: false });
    if (TAO_HUA[idx] === targetZhi) out.push({ name: `桃花·花柳(${label})`, ji: false });
  });
  if ((TIAN_XI as Record<string, string>)[nianZhi] === targetZhi) out.push({ name: "天喜(年支)", ji: true });
  return out;
}

// ---- 先天元数 ----
const CUO_ZHI = "子寅辰未酉亥"; // 加错数720
const ZONG_ZHI = "丑卯巳午申戌"; // 加综数360

export interface YuanShuDetail {
  gz: string;
  dading: number;
  gua: string;
}

export interface XianTianYuanShu {
  detail: YuanShuDetail[];
  sum: number;
  extra: number;
  extraName: string;
  total: number;
  digits: DadingDigits;
  missing: string[];
}

/** 先天元数 = 四柱大定数之和 + 错数720/综数360 */
export function xianTianYuanShu(nianGz: string, yueGz: string, riGz: string, shiGz: string): XianTianYuanShu {
  const parts = [nianGz, yueGz, riGz, shiGz];
  const detail: YuanShuDetail[] = [];
  const missing: string[] = [];
  let sum = 0;
  for (const gz of parts) {
    let v = D60[gz];
    if (v === undefined) { missing.push(gz); v = 0; }
    detail.push({ gz, dading: v, gua: D60_GUA[gz] ?? "?" });
    sum += v;
  }
  const nianZhi = nianGz.charAt(1);
  let extra = 0, extraName = "";
  if (CUO_ZHI.includes(nianZhi)) { extra = 720; extraName = `错数720(年支${nianZhi}∈子寅辰未酉亥)`; }
  else if (ZONG_ZHI.includes(nianZhi)) { extra = 360; extraName = `综数360(年支${nianZhi}∈丑卯巳午申戌)`; }
  const total = sum + extra;
  return { detail, sum, extra, extraName, total, digits: digitsOf(total), missing };
}

// ---- 流年数 ----
export interface LiuNianSeasons {
  春: number;
  夏: number;
  秋: number;
  冬: number;
  note: string;
}

export interface LiuNianResult {
  taiSuiGz: string;
  taiSuiDading: number;
  taiSuiGua: string;
  value: number;
  digits: DadingDigits;
  seasons: LiuNianSeasons;
}

/** 流年数 = 先天元数 + 太岁大定数；四位配春夏秋冬（无千→百管春夏，无个→十管秋冬） */
export function liuNian(yuanShuTotal: number, taiSuiGz: string): LiuNianResult | null {
  const dd = D60[taiSuiGz];
  if (dd === undefined) return null;
  const n = yuanShuTotal + dd;
  const dg = digitsOf(n);
  let seasons: LiuNianSeasons;
  if (dg.qian === 0 && dg.ge === 0) seasons = { 春: dg.bai, 夏: dg.bai, 秋: dg.shi, 冬: dg.shi, note: "无千无个：百管春夏，十管秋冬" };
  else if (dg.qian === 0) seasons = { 春: dg.bai, 夏: dg.bai, 秋: dg.shi, 冬: dg.ge, note: "无千位：百位管春夏" };
  else if (dg.ge === 0) seasons = { 春: dg.qian, 夏: dg.bai, 秋: dg.shi, 冬: dg.shi, note: "无个位：十位管秋冬" };
  else seasons = { 春: dg.qian, 夏: dg.bai, 秋: dg.shi, 冬: dg.ge, note: "" };
  return { taiSuiGz, taiSuiDading: dd, taiSuiGua: D60_GUA[taiSuiGz], value: n, digits: dg, seasons };
}

/** 卦前后断：坤(8)在乾(9)前 / 兑(2)在离(4)前 → 其年作事反复 */
export function guaQianHou(dg: DadingDigits): string[] {
  const notes: string[] = [];
  const g = [dg.qian, dg.bai, dg.shi, dg.ge];
  for (let i = 0; i < 3; i++) {
    if (g[i] === 8 && g[i + 1] === 9) notes.push("坤在乾前 → 其年作事反复");
    if (g[i] === 2 && g[i + 1] === 4) notes.push("兑在离前 → 其年作事反复");
  }
  return notes;
}

const CHONG: Record<string, string> = { 子: "午", 丑: "未", 寅: "申", 卯: "酉", 辰: "戌", 巳: "亥", 午: "子", 未: "丑", 申: "寅", 酉: "卯", 戌: "辰", 亥: "巳" };
const LIU_HE: Record<string, string> = { 子: "丑", 丑: "子", 寅: "亥", 亥: "寅", 卯: "戌", 戌: "卯", 辰: "酉", 酉: "辰", 巳: "申", 申: "巳", 午: "未", 未: "午" };

/** 太岁与本命年支相应（冲/合/还元） */
export function xiangYing(nianZhiBen: string, taiSuiZhi: string): string[] {
  const notes: string[] = [];
  if (CHONG[nianZhiBen] === taiSuiZhi) notes.push("太岁与本命年支相冲（凶星相应祸不可言）");
  if (LIU_HE[nianZhiBen] === taiSuiZhi) notes.push("太岁与本命年支六合（吉星相应福自天来）");
  if (nianZhiBen === taiSuiZhi) notes.push("太岁还元（值本命年支，主相应）");
  return notes;
}

// ---- 全周期流年批算 ----
export type ZongBiaoShensha = ShenshaFullResult;

export interface FullLifeRow {
  age: number;
  year: number;
  taiSui: string;
  liuNianShu: number;
  digits: DadingDigits;
  seasons: LiuNianSeasons;
  baziSha: ShenshaHit[];
  guaQianHou: string[];
  xiangYing: string[];
  zongBiao: ZongBiaoShensha | null;
  verdict: string;
}

export interface FullLifeOptions {
  nianGz: string;
  yueGz: string;
  riGz: string;
  shiGz: string;
  birthYear: number;
  years?: number;
  gender?: "男" | "女";
  /** 大定数神煞总表查询（可选注入 dading_shensha.ts 的 shenshaFull） */
  shenshaFull?: (gan: string, zhi: string, month: string | null) => ZongBiaoShensha;
}

export interface FullLifeResult {
  yuanShu: XianTianYuanShu;
  gender: "男" | "女";
  genderNote: string;
  rows: FullLifeRow[];
}

/** 全周期流年批算（虚岁1起，默认80年） */
export function fullLife(opts: FullLifeOptions): FullLifeResult {
  const yts = xianTianYuanShu(opts.nianGz, opts.yueGz, opts.riGz, opts.shiGz);
  const years = opts.years ?? 80;
  const riGan = opts.riGz.charAt(0);
  const nianZhiBen = opts.nianGz.charAt(1);
  const riZhi = opts.riGz.charAt(1);
  const rows: FullLifeRow[] = [];
  for (let age = 1; age <= years; age++) {
    const y = opts.birthYear + age - 1;
    const tsGz = yearGz(y);
    const ln = liuNian(yts.total, tsGz);
    if (!ln) continue;
    const tsGan = tsGz.charAt(0), tsZhi = tsGz.charAt(1);
    const bz = baziShensha(riGan, nianZhiBen, riZhi, tsZhi);
    const qh = guaQianHou(ln.digits);
    const xy = xiangYing(nianZhiBen, tsZhi);
    let zb: ZongBiaoShensha | null = null;
    if (typeof opts.shenshaFull === "function") {
      try { zb = opts.shenshaFull(tsGan, tsZhi, null); } catch { zb = null; }
    }
    const jiN = bz.filter((s) => s.ji).length + (zb ? zb.吉.length : 0);
    const xiongN = bz.filter((s) => !s.ji).length + (zb ? zb.凶.length : 0) + qh.length;
    const chong = xy.some((t) => t.includes("相冲"));
    const he = xy.some((t) => t.includes("六合"));
    const verdict = chong ? "凶(冲太岁)" : he ? "吉(合太岁)" : jiN > xiongN ? "偏吉" : jiN < xiongN ? "偏凶" : "平";
    rows.push({ age, year: y, taiSui: tsGz, liuNianShu: ln.value, digits: ln.digits, seasons: ln.seasons, baziSha: bz, guaQianHou: qh, xiangYing: xy, zongBiao: zb, verdict });
  }
  return {
    yuanShu: yts,
    gender: opts.gender ?? "男",
    genderNote: opts.gender === "女" ? "女命先阳后阴，从显着微" : "男命先阴后阳，从微着显",
    rows,
  };
}

// ---- 月数 / 日数 ----
export interface YueShuResult {
  yueJianGz: string;
  yueJianDading: number;
  value: number;
  digits: DadingDigits;
  xun: { 上旬: string; 中旬: string; 下旬: string };
}

/** 月数 = 流年数 + 月建大定数（千百上旬/十中旬/个下旬） */
export function yueShu(liuNianValue: number, yueJianGz: string): YueShuResult | null {
  const dd = D60[yueJianGz];
  if (dd === undefined) return null;
  const n = liuNianValue + dd;
  const dg = digitsOf(n);
  return { yueJianGz, yueJianDading: dd, value: n, digits: dg, xun: { 上旬: `${dg.qian}${dg.bai}`, 中旬: `${dg.shi}`, 下旬: `${dg.ge}` } };
}

/** 日数 = 月数 + 日建大定数 */
export function riShu(yueShuValue: number, riJianGz: string): { riJianGz: string; riJianDading: number; value: number; digits: DadingDigits } | null {
  const dd = D60[riJianGz];
  if (dd === undefined) return null;
  const n = yueShuValue + dd;
  return { riJianGz, riJianDading: dd, value: n, digits: digitsOf(n) };
}

// ---- 中天会数 / 后天运数 / 寿终 ----
export interface TianShuResult {
  add: number;
  detail: { gz: string; nayin: string; num: number }[];
  value: number;
  digits: DadingDigits;
}

/** 中天会数 = 先天元数 + Σ四柱纳音生数（水7火14木21金28土35） */
export function zhongTian(yuanShuTotal: number, gzArr: string[]): TianShuResult {
  let add = 0;
  const detail = gzArr.map((gz) => {
    const wx = NAYIN_WX_MAP[gz];
    const v = wx ? (SHENG_SHU as Record<string, number>)[wx] : 0;
    add += v;
    return { gz, nayin: wx, num: v };
  });
  const total = yuanShuTotal + add;
  return { add, detail, value: total, digits: digitsOf(total) };
}

/** 后天运数 = 中天会数 + Σ四柱纳音成数（水49火98木147金196土245） */
/**
 * **后天数**（大定：中天数 + 四柱纳音成数之和，返回 `TianShuResult`）。
 *
 * B3935：原名 `houTian`，与 `dading_shaozi.houTianGua`（**后天命卦**）同名不同义 ⇒ 改名 `houTianShu`。
 */
export function houTianShu(zhongTianValue: number, gzArr: string[]): TianShuResult {
  let add = 0;
  const detail = gzArr.map((gz) => {
    const wx = NAYIN_WX_MAP[gz];
    const v = wx ? (CHENG_SHU as Record<string, number>)[wx] : 0;
    add += v;
    return { gz, nayin: wx, num: v };
  });
  const total = zhongTianValue + add;
  return { add, detail, value: total, digits: digitsOf(total) };
}

/** 寿终推算：男除9女除8，商数再减一倍数为寿终之年候选 */
export function shouZhong(shuValue: number, gender: "男" | "女"): { div: number; shang: number; note: string } {
  const div = gender === "女" ? 8 : 9;
  const shang = Math.floor(shuValue / div);
  const candidates = [shang, shang - div, shang - 2 * div].filter((x) => x > 0).join(" / ");
  return { div, shang, note: `商数${shang}，再减一倍数候选：${candidates}（结合长生之气取用）` };
}

export { YUE_JIE_YAO };
