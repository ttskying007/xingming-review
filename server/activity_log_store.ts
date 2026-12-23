/**
 * 后台实时监视 — 运行时活动日志查询与聚合（请求/行为/LLM 调用）
 *
 * 数据源（均为既有 JSONL 按日轮转文件，零新依赖）：
 *   - user_activity-YYYYMMDD.jsonl：所有 /api/* 请求（activityLog 中间件）+ 行为采集（telemetry）；
 *   - chat_log-YYYYMMDD.jsonl：LLM 调用（含错误/耗时）。
 *
 * 设计决策（复刻 chat_log_store.ts / data_store.ts 范式）：
 *   - 尾读 + 行级过滤，坏行静默跳过，不整文件读入内存；
 *   - 只读不写，不改变既有落盘行为；
 *   - 查询端限 limit（1~1000），聚合端限 windowMs（1min~24h）。
 */

import fs from 'node:fs';
import path from 'node:path';
import { activityLogDir } from './data_store.ts';
import { chatLogDir } from './chat_log_store.ts';

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

/** 一条活动日志（user_activity JSONL 行） */
export interface ActivityLogRow {
  ts: number;
  type: 'request' | 'stay' | 'input' | 'calc' | 'map' | 'layout' | 'geo' | string;
  /** request 日志专用 */
  path?: string;
  status?: number;
  durationMs?: number;
  ip?: string;
  userId?: string;
  bodyDigest?: string;
  /** telemetry 行为日志专用 */
  page?: string;
  payload?: Record<string, unknown>;
  [k: string]: unknown;
}

/** 一条 LLM 调用日志（chat_log JSONL 行） */
export interface ChatLogView {
  ts: number;
  mode: 'local' | 'llm';
  provider?: string;
  auditMode: boolean;
  message?: string;
  reply?: string;
  error?: string;
  durationMs?: number;
  contextFingerprint?: string;
}

/** 聚合摘要（窗口内） */
export interface ActivitySummary {
  windowMs: number;
  requests: number;
  errors5xx: number;
  errors4xx: number;
  slowCount: number;
  llmTotal: number;
  llmFailed: number;
  slowTop: ActivityLogRow[];
  errorTop: ActivityLogRow[];
  llmErrors: ChatLogView[];
  byPath: { path: string; count: number; error5xx: number; error4xx: number; maxMs: number }[];
}

// ═══════════════════════════════════════
// 常量与工具
// ═══════════════════════════════════════

const QUERY_TAIL_BYTES = 8 * 1024 * 1024; // 查询尾读上限（防超大日文件全量读入）
const DEFAULT_LIMIT = 100;
const MAX_LIMIT = 1000;
const SLOW_MS = 2000; // 慢请求阈值（>2s 计入 slow）

/** 解析一行 JSONL，坏行返回 null（不抛错打断查询） */
function parseLine<T>(line: string): T | null {
  const s = line.trim();
  if (!s) return null;
  try {
    return JSON.parse(s) as T;
  } catch {
    return null;
  }
}

/** 尾读一个文件，返回解析后的行（按文件内时间顺序） */
function tailReadLines<T>(file: string, maxBytes: number): T[] {
  try {
    const stat = fs.statSync(file);
    if (!stat.isFile() || stat.size === 0) return [];
    const start = Math.max(0, stat.size - maxBytes);
    const buf = fs.readFileSync(file, { encoding: 'utf-8', flag: 'r' });
    // 从 start 截取；仅当确实截断了头部（start>0）才丢弃首行残片（可能被截断）
    const slice = start > 0 ? buf.slice(start) : buf;
    const firstNl = slice.indexOf('\n');
    const body = firstNl >= 0 && start > 0 ? slice.slice(firstNl + 1) : slice;
    const out: T[] = [];
    for (const line of body.split('\n')) {
      const row = parseLine<T>(line);
      if (row) out.push(row);
    }
    return out;
  } catch {
    return [];
  }
}

/** 按日枚举日志文件（user_activity-YYYYMMDD.jsonl），倒序（最新在前） */
function activityFiles(): string[] {
  const dir = activityLogDir();
  try {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir)
      .filter((name) => /^user_activity-\d{8}\.jsonl$/.test(name))
      .map((name) => path.join(dir, name))
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

/** chat_log 文件（倒序） */
function chatFiles(): string[] {
  const dir = chatLogDir();
  try {
    if (!fs.existsSync(dir)) return [];
    return fs.readdirSync(dir)
      .filter((name) => /^chat_log-\d{8}\.jsonl$/.test(name))
      .map((name) => path.join(dir, name))
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

// ═══════════════════════════════════════
// 查询
// ═══════════════════════════════════════

export interface ActivityQuery {
  /** 起始时间戳（含）；缺省不限制 */
  since?: number;
  /** 返回条数（1~1000，默认 100） */
  limit?: number;
  /** 类型过滤：request/stay/calc/...（缺省全类型） */
  type?: string;
  /** HTTP 状态码过滤（如 500/404，缺省全部） */
  status?: number;
  /** 路径关键字（子串匹配，如 /api/analyze） */
  path?: string;
}

/** 查询运行时活动日志（跨日文件，按 ts 倒序） */
export function queryActivityLogs(opts: ActivityQuery = {}): ActivityLogRow[] {
  const limit = Math.min(Math.max(opts.limit ?? DEFAULT_LIMIT, 1), MAX_LIMIT);
  const type = opts.type?.trim() || '';
  const pathKw = opts.path?.trim() || '';

  const rows: ActivityLogRow[] = [];
  for (const file of activityFiles()) {
    if (rows.length >= limit) break;
    const lines = tailReadLines<ActivityLogRow>(file, QUERY_TAIL_BYTES);
    for (const r of lines) {
      if (opts.since !== undefined && (r.ts ?? 0) < opts.since) continue;
      if (type && r.type !== type) continue;
      if (opts.status !== undefined && r.status !== opts.status) continue;
      if (pathKw && !(r.path ?? '').includes(pathKw)) continue;
      rows.push(r);
      if (rows.length >= limit) break;
    }
  }
  // 跨文件合并后按时间倒序
  rows.sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));
  return rows.slice(0, limit);
}

// ═══════════════════════════════════════
// 聚合摘要
// ═══════════════════════════════════════

export interface SummaryQuery {
  /** 窗口毫秒（1min~24h，默认 10min） */
  windowMs?: number;
  /** 慢请求阈值毫秒（默认 2000） */
  slowMs?: number;
}

/** 窗口内聚合摘要：错误/慢请求/LLM 失败/路径分布 */
export function summarizeActivity(opts: SummaryQuery = {}): ActivitySummary {
  const windowMs = Math.min(Math.max(opts.windowMs ?? 10 * 60 * 1000, 60_000), 24 * 3600 * 1000);
  const slowMs = opts.slowMs ?? SLOW_MS;
  const since = Date.now() - windowMs;

  const rows = queryActivityLogs({ since, limit: MAX_LIMIT });
  const summary: ActivitySummary = {
    windowMs,
    requests: 0,
    errors5xx: 0,
    errors4xx: 0,
    slowCount: 0,
    llmTotal: 0,
    llmFailed: 0,
    slowTop: [],
    errorTop: [],
    llmErrors: [],
    byPath: [],
  };

  const pathMap = new Map<string, { path: string; count: number; error5xx: number; error4xx: number; maxMs: number }>();
  const slowRows: ActivityLogRow[] = [];
  const errRows: ActivityLogRow[] = [];

  for (const r of rows) {
    if (r.type !== 'request') continue;
    summary.requests += 1;
    const st = r.status ?? 0;
    if (st >= 500) summary.errors5xx += 1;
    else if (st >= 400) summary.errors4xx += 1;
    const dur = r.durationMs ?? 0;
    if (dur > slowMs) { summary.slowCount += 1; slowRows.push(r); }
    if (st >= 400) errRows.push(r);

    const key = r.path ?? '(unknown)';
    const agg = pathMap.get(key) ?? { path: key, count: 0, error5xx: 0, error4xx: 0, maxMs: 0 };
    agg.count += 1;
    if (st >= 500) agg.error5xx += 1;
    else if (st >= 400) agg.error4xx += 1;
    if (dur > agg.maxMs) agg.maxMs = dur;
    pathMap.set(key, agg);
  }

  slowRows.sort((a, b) => (b.durationMs ?? 0) - (a.durationMs ?? 0));
  errRows.sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));
  summary.slowTop = slowRows.slice(0, 10);
  summary.errorTop = errRows.slice(0, 20);
  summary.byPath = [...pathMap.values()].sort((a, b) => b.count - a.count).slice(0, 20);

  // LLM 调用（窗口内）
  for (const file of chatFiles()) {
    const lines = tailReadLines<ChatLogView>(file, QUERY_TAIL_BYTES);
    for (const c of lines) {
      if ((c.ts ?? 0) < since) continue;
      summary.llmTotal += 1;
      if (c.error) {
        summary.llmFailed += 1;
        summary.llmErrors.push(c);
      }
    }
  }
  summary.llmErrors.sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));
  summary.llmErrors = summary.llmErrors.slice(0, 20);
  return summary;
}
