/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 大定数神煞总表查询 —— TS 化移植自交付包 DADING_SHENSHA.js
 * 来源：《大定神数.doc》神煞总表。注意：表中「干」字代表乾卦。
 * 特殊规则：天合（干干配对）/三煞（按三合局）/喝散（按季）/五鬼·词馆（按五行）；
 * 六虚/耗星为诗诀原文，保留展示待公式化。
 */

import {
  SS_GAN_LIST, SS_ZHI_LIST, SS_MONTH_LIST,
  GAN_JI, GAN_XIONG, ZHI_JI, ZHI_XIONG, MONTH_JI, MONTH_XIONG,
  JI_NAMES, XIONG_NAMES,
} from "./dading_shensha_tables.ts";

export interface ShenshaEntry {
  name: string;
  gua: string;
  kind: "吉" | "凶";
}

export interface ShenshaFullResult {
  吉: ShenshaEntry[];
  凶: ShenshaEntry[];
  全部: ShenshaEntry[];
}

type ShenshaTable = Record<string, unknown>;

const GAN_ARR = SS_GAN_LIST as readonly string[];
const ZHI_ARR = SS_ZHI_LIST as readonly string[];
const MONTH_ARR = SS_MONTH_LIST as readonly string[];

// 通用：煞名 → 十干/十二支/十二月数组表，命中位取卦；对象形态（天合/三煞等）单独处理
function resolve(table: ShenshaTable, key: string, srcArr: readonly string[], kind: "吉" | "凶"): ShenshaEntry[] {
  const out: ShenshaEntry[] = [];
  const i = srcArr.indexOf(key);
  if (i < 0) return out;
  for (const name of Object.keys(table)) {
    const cell = table[name];
    if (Array.isArray(cell)) {
      const g = cell[i];
      if (g != null) out.push({ name, gua: g as string, kind });
    }
  }
  return out;
}

/** 天合（仅天干）：返回配对卦或配对天干 */
export function tianHe(gan: string): string | null {
  const m = (GAN_JI as ShenshaTable)["天合"] as Record<string, string | null>;
  return m[gan] ?? null;
}

/** 地支 → 三合局名 */
export function sanHeJu(zhi: string): string | null {
  if ("申子辰".includes(zhi)) return "申子辰";
  if ("寅午戌".includes(zhi)) return "寅午戌";
  if ("亥卯未".includes(zhi)) return "亥卯未";
  if ("巳酉丑".includes(zhi)) return "巳酉丑";
  return null;
}

/** 三煞（仅地支，按三合局）：{天劫, 三煞} */
export function sanSha(zhi: string): { 天劫: string; 三煞: string } | null {
  const tbl = (ZHI_XIONG as ShenshaTable)["三煞"] as Record<string, { 天劫: string; 三煞: string }>;
  const ju = sanHeJu(zhi);
  return ju ? tbl[ju] : null;
}

/** 喝散（按季：春巽夏坤秋乾冬艮） */
export function heSan(season: string): string | null {
  return ((MONTH_JI as ShenshaTable)["喝散"] as Record<string, string>)[season] ?? null;
}

/** 五鬼（按五行） */
export function wuGui(wuxing: string): string | null {
  return ((MONTH_JI as ShenshaTable)["五鬼"] as Record<string, string>)[wuxing] ?? null;
}

/**
 * 词馆（按五行查神煞表）。
 *
 * @unwired 已知未接线（B4849）：词馆由 `byGan`/`byZhi` 合并产出，单查入口无读者。
 */
export function ciGuan(wuxing: string): string | null {
  return ((MONTH_JI as ShenshaTable)["词馆"] as Record<string, string>)[wuxing] ?? null;
}

/** 按天干查（吉+凶，含天合） */
export function byGan(gan: string): ShenshaEntry[] {
  const r = resolve(GAN_JI as ShenshaTable, gan, GAN_ARR, "吉");
  const th = tianHe(gan);
  if (th) r.push({ name: "天合", gua: th, kind: "吉" });
  return r.concat(resolve(GAN_XIONG as ShenshaTable, gan, GAN_ARR, "凶"));
}

/** 按地支查（吉+凶，含三煞） */
export function byZhi(zhi: string): ShenshaEntry[] {
  const r = resolve(ZHI_JI as ShenshaTable, zhi, ZHI_ARR, "吉");
  const x = resolve(ZHI_XIONG as ShenshaTable, zhi, ZHI_ARR, "凶");
  const ss = sanSha(zhi);
  if (ss) r.push({ name: "三煞", gua: `天劫${ss.天劫}·三煞${ss.三煞}`, kind: "凶" });
  return r.concat(x);
}

/** 按月令查（正..腊） */
export function byMonth(month: string): ShenshaEntry[] {
  const r = resolve(MONTH_JI as ShenshaTable, month, MONTH_ARR, "吉");
  return r.concat(resolve(MONTH_XIONG as ShenshaTable, month, MONTH_ARR, "凶"));
}

function dedup(arr: ShenshaEntry[]): ShenshaEntry[] {
  const seen = new Set<string>();
  return arr.filter((x) => {
    const k = `${x.name}|${x.gua}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

/** 合并查询：给定干/支/月，返回 {吉, 凶, 全部}（同名同卦去重） */
export function shenshaFull(gan?: string | null, zhi?: string | null, month?: string | null): ShenshaFullResult {
  let all: ShenshaEntry[] = [];
  if (gan) all = all.concat(byGan(gan));
  if (zhi) all = all.concat(byZhi(zhi));
  if (month) all = all.concat(byMonth(month));
  const ji = all.filter((x) => x.kind === "吉" || (JI_NAMES as readonly string[]).includes(x.name));
  const xiong = all.filter((x) => x.kind === "凶" || (XIONG_NAMES as readonly string[]).includes(x.name));
  return { 吉: dedup(ji), 凶: dedup(xiong), 全部: dedup(all) };
}

/**
 * 把神煞条目格式化成名称列表（含卦）。
 *
 * @unwired 已知未接线（B4849）：面板/建议各自拼名称；这条格式化无读者。
 */
export function namesOf(list: ShenshaEntry[]): string[] {
  return list.map((x) => x.name + (x.gua ? `(${x.gua})` : ""));
}
