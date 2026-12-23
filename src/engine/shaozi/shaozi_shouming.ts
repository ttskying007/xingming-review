/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子混天四推二期收口：流年（36·死位）/ 寿元 全段扫描
 *
 * 权威基准：交付包 HUNTIAN_CALC.js（htLiuNian/htShouMing）+ DAYUN_CALC.js
 * （dayunChain/dayunPairByAge/liunianChain）+ 大定数排盘.html 自动推演卡原文调用语义：
 *
 *   dyc = dayunChain(pillars, sex, 天命, 地命, 人命)
 *   ch  = liunianChain(pillars, 天命, 地命, 人命)              // 流年卡：默认 nHex=6（13–84 岁）
 *   chS = liunianChain(pillars, 天命, 地命, 人命, {nHex:9})    // 寿命卡：扫至 120 岁
 *   逐段：pr = dayunPairByAge(dyc, row.ageStart, qiyun)
 *         流年：res = htLiuNian(row.gz, row.yang, pr.ganTW, pr.zhiTW, row.ageStart)
 *               res.si → 「36·死位」标注（交付包原文仅此一档，无凶卦分级）
 *         寿元：s = htShouMing(row.gz, row.yang, pr.ganTW, pr.zhiTW, row.ageStart)
 *               s.exact → 寿年命中（逢阳爻取奇数岁/逢阴爻取偶数岁，岁段 [ageStart, ageStart+1]）
 *   无命中 → 「13–120 岁逐段扫描完毕，无被 36 除尽之岁段——寿数不在此限内，
 *             逐爻续查或以流年凶段参断。」（交付包原文）
 *
 * 诚实化登记：
 * - 起运虚岁 qiyun：交付包 UI 为手输参数（默认 3），非推演值；本引擎同默认、可传参覆盖。
 * - 大运 8 步覆盖 qiyun 起 80 岁，越界岁段 dayunPairByAge 截于第 8 步（交付包同款 clamp）。
 * - 流年条诗文经条文表尽力回查（getClauseById），未收录时为 null（交付包「未收录」同义）。
 */

import {
  dayunChain,
  dayunPairByAge,
  liunianChain,
  type LiunianChainRow,
} from "../dading/dayun_calc.ts";
import { htLiuNian, htShouMing } from "../dading/huntianfu.ts";
import { getClauseById } from "./shaozi_clause_index.ts";

/** 默认起运虚岁（交付包 UI 默认值，非推演值） */
export const SHAOZI_QIYUN_DEFAULT = 3;

/** 混天扫描公共输入 */
export interface ShaoziHuntianScanInput {
  /** 四柱干支 [年, 月, 日, 时]（邵子大运链输入，标准八字顺逆排） */
  pillars: readonly string[];
  /** 性别（大运顺逆：阳男阴女顺、余逆） */
  sex: "男" | "女";
  /** 天命数 */
  tianMing: number;
  /** 地命数 */
  diMing: number;
  /** 人命数 */
  renMing: number;
  /** 起运虚岁（默认 3，交付包 UI 默认值） */
  qiyunAge?: number;
  /** 流年链卦数（默认 6 = 13–84 岁；寿元扫描固定 9 = 扫至 120 岁） */
  nHex?: number;
  /** 条文诗回查开关（默认 true，经条文表尽力回查） */
  withVerse?: boolean;
}

/* ====================== 寿元全段扫描 ====================== */

/** 寿元扫描单段结果 */
export interface ShaoziShoumingRow {
  /** 岁段起始（奇数，13 起） */
  ageStart: number;
  /** 岁段结束（ageStart+1） */
  ageEnd: number;
  /** 所在卦名 */
  hexName: string;
  /** 爻位 1-6 */
  line: number;
  /** 爻干支（纳甲） */
  gz: string;
  /** 爻阴阳 */
  yang: boolean;
  /** 所值大运干支 */
  dayunGz: string;
  /** 配数和（太玄干+太玄支+阳25/阴30+大运条文各位和） */
  sum: number;
  /** sum%36==0（寿元命中） */
  exact: boolean;
  /** 寿年（exact 时：逢阳取奇数岁/逢阴取偶数岁） */
  shouYear: number | null;
  /** 寿元条文号（exact 时） */
  tiaowen: number | null;
  /** 条文诗（尽力回查，未收录 null） */
  verse: string | null;
}

/** 寿元全段扫描结果 */
export interface ShaoziShoumingScanResult {
  rows: ShaoziShoumingRow[];
  /** exact 命中段（寿元候选） */
  hits: ShaoziShoumingRow[];
  qiyunAge: number;
  /** 无命中时交付包原文提示 */
  note: string;
}

/**
 * 寿元全段扫描（交付包寿命卡语义）：
 * liunianChain(nHex=9) 13–119 岁逐段 → 所值大运条文对 → htShouMing → exact 段即寿年命中。
 */
export function shaoziShoumingScan(input: ShaoziHuntianScanInput): ShaoziShoumingScanResult {
  const qiyunAge = input.qiyunAge ?? SHAOZI_QIYUN_DEFAULT;
  const withVerse = input.withVerse ?? true;
  const dyc = dayunChain(input.pillars, input.sex, input.tianMing, input.diMing, input.renMing);
  const chS = liunianChain(input.pillars, input.tianMing, input.diMing, input.renMing, { nHex: 9 });
  const rows: ShaoziShoumingRow[] = [];
  for (const row of chS.rows) {
    const pr = dayunPairByAge(dyc, row.ageStart, qiyunAge);
    const s = htShouMing(row.gz, row.yang, pr.ganTW, pr.zhiTW, row.ageStart);
    const shouRow: ShaoziShoumingRow = {
      ageStart: row.ageStart,
      ageEnd: row.ageStart + 1,
      hexName: row.hexName,
      line: row.line,
      gz: row.gz,
      yang: row.yang,
      dayunGz: pr.dayunGz,
      sum: s.sum ?? 0,
      exact: !!s.exact,
      shouYear: s.shouYear ?? null,
      tiaowen: s.tiaowen ?? null,
      verse: null,
    };
    if (shouRow.exact && shouRow.tiaowen != null && withVerse) {
      shouRow.verse = getClauseById(shouRow.tiaowen)?.clause ?? null;
    }
    rows.push(shouRow);
  }
  const hits = rows.filter((r) => r.exact);
  return {
    rows,
    hits,
    qiyunAge,
    note: hits.length
      ? ""
      : "13–120 岁逐段扫描完毕，无被 36 除尽之岁段——寿数不在此限内，逐爻续查或以流年凶段参断。",
  };
}

/* ====================== 流年全段扫描（36·死位） ====================== */

/** 流年扫描单段结果 */
export interface ShaoziLiunianRow {
  ageStart: number;
  ageEnd: number;
  hexName: string;
  line: number;
  /** 动爻段（每卦首段） */
  isDong: boolean;
  gz: string;
  yang: boolean;
  dayunGz: string;
  /** ÷36 余数（0 已折为 36） */
  yu: number;
  /** 36 秘数卦 */
  gua: string | null;
  /** 36=死位（交付包唯一凶档标注） */
  si: boolean;
  tiaowen: number | null;
  /** 条文诗（尽力回查，未收录 null） */
  verse: string | null;
}

/** 流年全段扫描结果 */
export interface ShaoziLiunianScanResult {
  rows: ShaoziLiunianRow[];
  /** 36·死位段 */
  deathPositions: ShaoziLiunianRow[];
  qiyunAge: number;
}

/**
 * 流年全段扫描（交付包流年卡语义）：
 * liunianChain(默认 nHex=6) 13–83 岁逐段 → 所值大运条文对 → htLiuNian → 条文 + 36·死位标注。
 * 诚实化：交付包原文对非死位岁段无吉凶分级（本函数同口径，不按卦名臆造吉凶）。
 */
export function shaoziLiunianScan(input: ShaoziHuntianScanInput): ShaoziLiunianScanResult {
  const qiyunAge = input.qiyunAge ?? SHAOZI_QIYUN_DEFAULT;
  const withVerse = input.withVerse ?? true;
  const nHex = input.nHex ?? 6;
  const dyc = dayunChain(input.pillars, input.sex, input.tianMing, input.diMing, input.renMing);
  const ch = liunianChain(input.pillars, input.tianMing, input.diMing, input.renMing, { nHex });
  const rows: ShaoziLiunianRow[] = [];
  for (const row of ch.rows) {
    const pr = dayunPairByAge(dyc, row.ageStart, qiyunAge);
    const res = htLiuNian(row.gz, row.yang, pr.ganTW, pr.zhiTW, row.ageStart);
    const lnRow: ShaoziLiunianRow = {
      ageStart: row.ageStart,
      ageEnd: row.ageStart + 1,
      hexName: row.hexName,
      line: row.line,
      isDong: row.isDong,
      gz: row.gz,
      yang: row.yang,
      dayunGz: pr.dayunGz,
      yu: res.yu ?? 0,
      gua: res.gua ?? null,
      si: !!res.si,
      tiaowen: res.tiaowen ?? null,
      verse: null,
    };
    if (lnRow.tiaowen != null && withVerse) {
      lnRow.verse = getClauseById(lnRow.tiaowen)?.clause ?? null;
    }
    rows.push(lnRow);
  }
  return { rows, deathPositions: rows.filter((r) => r.si), qiyunAge };
}

/** 供 runner/面板复用：流年链行 → 展示行（透传类型收敛） */
export type ShaoziLiunianChainRow = LiunianChainRow;
