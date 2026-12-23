/**
 * B4586 —— 七政「限运神煞」**报告级摘要**（供报告模式 / PDF 使用，面板之外的第二、三面）
 *
 * 由来：22 条限运神煞（空中空 / 太岁冲 / 鬼见鬼 / 三灭关 / 煞迭煞 + 逐年滚动，B3360–B3365）
 * 此前**只在面板**逐年计算（`qizheng_liunian_engine` 在客户端跑），报告与 PDF 都没有 ——
 * 用户导出后看不到这块最"有原文锚"的判据。
 *
 * 做法：复用面板同一条引擎（`generateQizhengLiunianReport`），但把 `startYear/endYear` 收窄成
 * **出生年..出生年**（面板注释：这样只算大限步，跳过 100 年天象推算的 1.5–2s）。
 * 每个大限取前 6 条注记（真实盘一般 0–3 条），并透出总数 —— **截断可见**（B4571 口径）。
 */

import type { AstroChart } from '../types';
import { generateQizhengLiunianReport } from './qizheng_liunian_engine';
import type { XianShenshaNote } from './qizheng_xianlun_shensha';

export interface XianlunStep {
  startYear: number;
  endYear: number;
  startAge: number;
  endAge: number;
  ganzhi: string;
  palace: string;
  /** 本大限内的注记（最多 6 条；`total` 是真实条数） */
  notes: Array<{ rule: string; verdict: string; quote: string }>;
  total: number;
}

export interface XianlunSummary {
  steps: XianlunStep[];
  /** 有注记的大限数 / 总大限数 */
  stepsWithNotes: number;
  totalSteps: number;
  totalNotes: number;
}

const MAX_NOTES_PER_STEP = 6;

/** 纯函数：把引擎的 dayunSteps 折成"限运神煞摘要"（供测试直接驱动） */
export function summarizeFromSteps(steps: ReadonlyArray<any> | undefined | null): XianlunSummary {
  const list = Array.isArray(steps) ? steps : [];
  let totalNotes = 0;
  let stepsWithNotes = 0;
  const out: XianlunStep[] = list.map((s) => {
    const all: XianShenshaNote[] = Array.isArray(s?.xianShenshaNotes) ? s.xianShenshaNotes : [];
    totalNotes += all.length;
    if (all.length) stepsWithNotes += 1;
    return {
      startYear: Number(s?.startYear ?? 0),
      endYear: Number(s?.endYear ?? 0),
      startAge: Number(s?.startAge ?? 0),
      endAge: Number(s?.endAge ?? 0),
      ganzhi: String(s?.ganzhi ?? ''),
      palace: String(s?.palace ?? ''),
      total: all.length,
      notes: all.slice(0, MAX_NOTES_PER_STEP).map((n) => ({
        rule: String(n?.rule ?? ''),
        verdict: String(n?.verdict ?? ''),
        quote: String(n?.quote ?? ''),
      })),
    };
  });
  return { steps: out, stepsWithNotes, totalSteps: out.length, totalNotes };
}

/** 从星盘算出摘要；失败返回 null（**不阻断报告**） */
export function buildXianlunSummary(chart: AstroChart | null | undefined): XianlunSummary | null {
  try {
    if (!chart?.birthTime) return null;
    const birthYear = new Date(chart.birthTime).getFullYear();
    if (!Number.isFinite(birthYear)) return null;
    const rpt = generateQizhengLiunianReport(chart, { startYear: birthYear, endYear: birthYear });
    const sum = summarizeFromSteps(rpt?.dayunSteps);
    return sum.totalSteps > 0 ? sum : null;
  } catch {
    return null;
  }
}

/**
 * B4632 —— 七政**近 N 年流年**摘要（导出侧此前完全没有；面板里在「流年详批」页签）。
 *
 * 实测成本：10 年 **49ms**（`generateQizhengLiunianReport` 只算指定年份区间，不动 100 年）。
 * 每行给：年 / 干支 / 行年小限支 / 大限宫 / 分数 / 神煞名（最多 3 个 + 总数）。
 */
export interface RecentYearRow {
  year: number;
  ganZhi: string;
  xiaoxianBranch?: string;
  limitPalace: string;
  score: number;
  shenshaNames: string[];
  shenshaCount: number;
}

export function summarizeRecentYears(rep: unknown): RecentYearRow[] {
  const yearly = (rep as { yearly?: unknown })?.yearly;
  if (!Array.isArray(yearly)) return [];
  return yearly.slice(0, 12).map((y) => {
    const o = y as {
      year?: number; ganZhi?: string; xiaoxianBranch?: string; limitPalace?: string; score?: number;
      shensha?: Array<{ name?: string }>;
    };
    const sha = Array.isArray(o.shensha) ? o.shensha.map((s) => String(s?.name ?? '')).filter(Boolean) : [];
    return {
      year: Number(o.year ?? 0),
      ganZhi: String(o.ganZhi ?? ''),
      xiaoxianBranch: o.xiaoxianBranch ? String(o.xiaoxianBranch) : undefined,
      limitPalace: String(o.limitPalace ?? ''),
      score: Number(o.score ?? 0),
      shenshaNames: sha.slice(0, 3),
      shenshaCount: sha.length,
    };
  });
}

/** 从星盘算"从 fromYear 起 N 年"的摘要；失败返回 null（**不阻断报告**） */
export function buildRecentYears(chart: AstroChart | null | undefined, fromYear: number, count = 10): RecentYearRow[] | null {
  try {
    if (!chart?.birthTime) return null;
    const start = Number.isFinite(fromYear) ? Math.trunc(fromYear) : new Date().getFullYear();
    const rep = generateQizhengLiunianReport(chart, { startYear: start, endYear: start + Math.max(1, count) - 1 });
    const rows = summarizeRecentYears(rep);
    return rows.length ? rows : null;
  } catch {
    return null;
  }
}
