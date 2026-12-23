/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 统一日志系统 — 结构化日志输出 + 持久化存储
 * 替代散落的 console.log/warn/error，提供：
 * 1. 模块标签 + 4级别过滤（DEBUG/INFO/WARN/ERROR）
 * 2. 内存环形缓冲（最多 800 条）
 * 3. localStorage 持久化（节流写入，跨会话保留）
 * 4. 订阅机制（LogViewer UI 实时刷新）
 * 5. 导出为文本
 */

export enum LogLevel {
  DEBUG = 0,
  INFO = 1,
  WARN = 2,
  ERROR = 3,
}

export const LOG_LEVEL_NAMES: Record<LogLevel, string> = {
  [LogLevel.DEBUG]: 'DEBUG',
  [LogLevel.INFO]: 'INFO',
  [LogLevel.WARN]: 'WARN',
  [LogLevel.ERROR]: 'ERROR',
};

export interface LogEntry {
  id: number;
  /** 时间戳（毫秒） */
  time: number;
  level: LogLevel;
  module: string;
  message: string;
}

import { collectClientErrorContext } from './client_error_context.ts';

const STORAGE_KEY = 'xmsy_logs_v1';
const MAX_ENTRIES = 800;       // 内存环形缓冲上限
const PERSIST_MAX = 300;       // 持久化条数上限（避免占满 localStorage）
const PERSIST_THROTTLE = 2000; // 持久化节流间隔 ms

/**
 * B3601 — **安全序列化**（真实事故：上报里的"真错误"被序列化错误顶掉）
 *
 * 客户端错误日志（10-21 真实用户）里出现过：
 *   `分析失败: Converting circular structure to JSON --> starting at object with constructor 'HTMLButtonElement' …`
 * 即：调用方 `logger.error(module, '分析失败:', err, someElement/someEvent)` 时，
 * `JSON.stringify(参数)` 抛"循环结构"→ 外层 catch 吞掉 → **真正的错误原因被序列化错误替换**。
 * 本函数永不抛错：DOM 节点 → `<DIV>`；循环 → `[Circular]`；失败 → `String(v)`。
 */
export function safeSerialize(value: unknown, maxLen = 400): string {
  if (value === null) return 'null';
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return value.slice(0, maxLen);
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'bigint') return String(value);
  if (value instanceof Error) return (value.stack || value.message || String(value)).slice(0, maxLen);
  if (typeof value === 'function') return '[Function]';
  const seen = new WeakSet<object>();
  try {
    const json = JSON.stringify(value, (_k, v) => {
      if (v && typeof v === 'object') {
        const node = v as { nodeType?: unknown; nodeName?: unknown };
        if (typeof node.nodeType === 'number' && typeof node.nodeName === 'string') return `<${node.nodeName}>`;
        if (seen.has(v as object)) return '[Circular]';
        seen.add(v as object);
      }
      return v;
    });
    return (json ?? String(value)).slice(0, maxLen);
  } catch {
    try { return String(value).slice(0, maxLen); } catch { return '[unserializable]'; }
  }
}

/** 将任意参数序列化为可读字符串 */
function stringifyArgs(args: any[]): string {
  // B3601：统一走 safeSerialize（DOM/循环结构都不会抛，且给出可读替代）
  return args.map(a => safeSerialize(a, 300)).join(' ');
}

class Logger {
  private level: LogLevel;
  private prefix: string;
  private entries: LogEntry[] = [];
  private nextId = 1;
  private listeners = new Set<() => void>();
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  /** 存储级别：低于此级别的日志不进入存储（默认 INFO 起存，DEBUG 只打控制台） */
  /**
   * B5229 —— 注释与实现不一致：注释写「默认 INFO 起存，DEBUG 只打控制台」，代码却是 DEBUG。
   *
   * 影响（B5217 把 13 处业务 console 改成 logger.debug 之后被放大）：debug() 会走 record()
   * ⇒ 进 800 条环形缓冲 + 每 2s 节流持久化到 localStorage[xmsy_logs_v1]（末 300 条）+ 通知订阅者。
   * 于是每次分析新增十余条 DEBUG，会把真正的 WARN/ERROR 挤出缓冲，并带来无谓的存储抖动。
   * 现：与注释一致，默认 INFO 起存（DEBUG 只在控制台，且控制台默认 level=WARN 也不打印）。
   */
  private storeLevel: LogLevel = LogLevel.INFO;

  constructor(prefix: string = 'XMSY', level: LogLevel = LogLevel.WARN) {
    this.prefix = prefix;
    this.level = level;
    this.loadFromStorage();
  }

  // ─── 4级日志 API（保持向后兼容） ───────────

  debug(module: string, ...args: any[]) {
    if (this.level <= LogLevel.DEBUG) console.debug(`[${this.prefix}][${module}]`, ...args);
    this.record(LogLevel.DEBUG, module, args);
  }

  info(module: string, ...args: any[]) {
    if (this.level <= LogLevel.INFO) console.info(`[${this.prefix}][${module}]`, ...args);
    this.record(LogLevel.INFO, module, args);
  }

  warn(module: string, ...args: any[]) {
    if (this.level <= LogLevel.WARN) console.warn(`[${this.prefix}][${module}]`, ...args);
    this.record(LogLevel.WARN, module, args);
  }

  error(module: string, ...args: any[]) {
    if (this.level <= LogLevel.ERROR) console.error(`[${this.prefix}][${module}]`, ...args);
    this.record(LogLevel.ERROR, module, args);
    this.reportToServer(module, args);
  }

  /** 前端 ERROR 上报服务端（fire-and-forget，同消息 30s 去重；运维从后端日志直接监控前端错误） */
  private lastReportByMsg = new Map<string, number>();
  private reportToServer(module: string, args: any[]) {
    if (typeof window === 'undefined' || !window.location) return;
    try {
      // B3601：改用 safeSerialize——`JSON.stringify` 遇 DOM 节点/循环结构会抛，
      // 那一抛会把**真正的错误原因**换成序列化异常（实测把"阴宅分析失败"变成了"Converting circular structure…"）。
      const msg = args.map((a) => safeSerialize(a, 600)).join(' ').slice(0, 2000);
      const now = Date.now();
      const last = this.lastReportByMsg.get(msg) ?? 0;
      if (now - last < 30_000) return; // 同内容 30s 去重
      this.lastReportByMsg.set(msg, now);
      if (this.lastReportByMsg.size > 50) {
        // 防膨胀：清理最旧一半
        const entries = [...this.lastReportByMsg.entries()].sort((a, b) => a[1] - b[1]).slice(0, 25);
        for (const [k] of entries) this.lastReportByMsg.delete(k);
      }
      fetch('/api/telemetry/client-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        // B4299：带上下文（path/hash/buildId/ua/online/viewport）——否则"分析失败"这条日志无从归因
        body: JSON.stringify({ module, message: msg, context: collectClientErrorContext() }),
        keepalive: true,
      }).catch(() => { /* 上报失败静默 */ });
    } catch { /* 序列化失败静默 */ }
  }

  setLevel(level: LogLevel) {
    this.level = level;
  }

  setStoreLevel(level: LogLevel) {
    this.storeLevel = level;
  }

  // ─── 存储与查询 ─────────────────────────

  private record(level: LogLevel, module: string, args: any[]) {
    if (level < this.storeLevel) return;
    this.entries.push({
      id: this.nextId++,
      time: Date.now(),
      level,
      module,
      message: stringifyArgs(args),
    });
    if (this.entries.length > MAX_ENTRIES) {
      this.entries.splice(0, this.entries.length - MAX_ENTRIES);
    }
    this.schedulePersist();
    this.notify();
  }

  /** 查询日志（可按级别过滤，返回副本，最新在后） */
  getLogs(filter?: { levels?: LogLevel[]; module?: string; limit?: number }): LogEntry[] {
    let list = this.entries;
    if (filter?.levels && filter.levels.length > 0) {
      const set = new Set(filter.levels);
      list = list.filter(e => set.has(e.level));
    }
    if (filter?.module) {
      const kw = filter.module.toLowerCase();
      list = list.filter(e => e.module.toLowerCase().includes(kw) || e.message.toLowerCase().includes(kw));
    }
    if (filter?.limit && list.length > filter.limit) {
      list = list.slice(-filter.limit);
    }
    return [...list];
  }

  /** 各级别条数统计 */
  getCounts(): Record<LogLevel, number> {
    const counts: Record<LogLevel, number> = {
      [LogLevel.DEBUG]: 0, [LogLevel.INFO]: 0, [LogLevel.WARN]: 0, [LogLevel.ERROR]: 0,
    };
    for (const e of this.entries) counts[e.level]++;
    return counts;
  }

  clear() {
    this.entries = [];
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    this.notify();
  }

  /** 导出为纯文本 */
  exportText(): string {
    return this.entries.map(e => {
      const t = new Date(e.time).toLocaleString('zh-CN', { hour12: false });
      return `[${t}] [${LOG_LEVEL_NAMES[e.level]}] [${e.module}] ${e.message}`;
    }).join('\n');
  }

  // ─── 订阅（供 UI 实时刷新） ───────────────

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.listeners.forEach(fn => { try { fn(); } catch { /* ignore */ } });
  }

  // ─── localStorage 持久化 ─────────────────

  private schedulePersist() {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      try {
        const toSave = this.entries.slice(-PERSIST_MAX);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(toSave));
      } catch { /* localStorage 满或不可用时静默失败 */ }
    }, PERSIST_THROTTLE);
  }

  private loadFromStorage() {
    if (typeof localStorage === 'undefined') return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (Array.isArray(saved)) {
        this.entries = saved.filter((e: any) =>
          typeof e?.time === 'number' && typeof e?.message === 'string'
        ).slice(-PERSIST_MAX);
        this.nextId = this.entries.reduce((m, e) => Math.max(m, e.id || 0), 0) + 1;
      }
    } catch { /* 损坏数据忽略 */ }
  }
}

export const logger = new Logger();
export default logger;
