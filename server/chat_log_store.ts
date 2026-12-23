/**
 * AI 对话服务端日志（JSONL 按日轮转，复刻 data_store.ts 活动日志范式）
 *
 * 决策记录（延续 data_store.ts「JSON 文件起步、零新依赖」）：
 * - 文件 `server/data/chat_log-YYYYMMDD.jsonl`，按日轮转、30 天保留、50MB 日上限；
 * - 异步队列批量 flush（100 条/1s，失败回填重试），写盘不阻塞请求路径；
 * - 单行上限 8KB：超长先裁剪 reply/message 再重序列化，极端情况 slice 兜底（查询端坏行跳过）；
 * - context 只存 sha1 指纹（防 PII 冗余），message/reply 完整记录（用户明确要求）；
 * - 开关 env `CHAT_LOG_ENABLED`（缺省开启，设 '0' 关闭）；目录 env `CHAT_LOG_DIR` / 测试注入可覆盖。
 */

import fs from 'node:fs';
import path from 'node:path';

// ═══════════════════════════════════════
// 常量
// ═══════════════════════════════════════

const MAX_QUEUE_BATCH = 100;                 // 队列满即触发立即 flush
const FLUSH_INTERVAL_MS = 1000;              // 定时批量 flush / 清理周期
const MAX_LINE_BYTES = 8 * 1024;             // 单行上限（超长先瘦身再截断）
const DAILY_FILE_CAP_BYTES = 50 * 1024 * 1024; // 当日文件上限（超限丢弃并每日告警一次）
const RETENTION_DAYS = 30;                   // 按日文件保留期
const QUERY_TAIL_BYTES = 4 * 1024 * 1024;    // 查询尾读上限（防止 50MB 日文件全量读入内存）

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

/** 一条对话日志（对齐「对话内容、请求、回复」要求） */
export interface ChatLogRow {
  ts: number;
  /** 客户端会话（无 PII 关联时缺省） */
  sessionId?: string;
  /** 本地降级 / LLM */
  mode: 'local' | 'llm';
  /** llm.provider（mode='llm' 时） */
  provider?: string;
  auditMode: boolean;
  /** 用户请求内容（完整） */
  message: string;
  /** AI 回复（SSE 流式在 done 时聚合全文） */
  reply: string;
  /** 失败时的错误文案 */
  error?: string;
  /**
   * B3566：失败**归类**（`not_configured` / `upstream_auth` / `upstream_unavailable` / `timeout` / `quota` / `other`）。
   * 由来：10-23 06:17 连续 4 次 500 都是 **1–43ms 的快失败**（不是超时），可旧日志只有一句
   * 「AI对话服务暂时不可用」，**从日志里无法统计"到底为什么"** —— 日志要能直接回答这个问题。
   */
  errorKind?: string;
  /** 错误状态码 */
  status?: number;
  durationMs: number;
  /** sha1(context 摘要) —— 追溯快照复用，不存全量 context（防 PII 冗余） */
  /** B5143：这条对话是否**带盘**（有 analysisResult）—— 独立字段，便于统计与归因 */
  hasReport?: boolean;
  contextFingerprint?: string;
}

export interface ChatLogQuery {
  q?: string;
  from?: number;
  to?: number;
  limit?: number;
}

// ═══════════════════════════════════════
// 目录 / 文件路径（env 可覆盖、测试注入）
// ═══════════════════════════════════════

let overrideChatLogDir: string | null = null;

/** 对话日志目录（默认 server/data，env CHAT_LOG_DIR 或测试注入可覆盖） */
export function chatLogDir(): string {
  return overrideChatLogDir
    ?? process.env.CHAT_LOG_DIR
    ?? path.resolve(process.cwd(), 'server', 'data');
}

/** 按日轮转的文件名（chat_log-YYYYMMDD.jsonl） */
export function chatLogFilePath(date = new Date()): string {
  return path.join(chatLogDir(), `chat_log-${ymdOf(date)}.jsonl`);
}

function ymdOf(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}${m}${d}`;
}

// ═══════════════════════════════════════
// 队列 / 定时器
// ═══════════════════════════════════════

const chatLogQueue: ChatLogRow[] = [];
let flushTimer: NodeJS.Timeout | null = null;
let dailyCapWarnedDate = '';

/** 入队一条对话日志（不阻塞请求路径；队列达 100 条立即 flush，否则 1s 定时批量 flush） */
export function enqueueChatLog(row: ChatLogRow): void {
  if (process.env.CHAT_LOG_ENABLED === '0') return;
  if (!row.message) return; // 无请求内容的记录不落盘
  if (!Number.isFinite(row.ts) || row.ts <= 0) row.ts = Date.now();
  chatLogQueue.push(row);
  ensureChatLogTimers();
  if (chatLogQueue.length >= MAX_QUEUE_BATCH) {
    setImmediate(() => { void flushChatLogQueue(); });
  }
}

/**
 * 批量 flush：合并拼接单次追加写，返回实际写入条数。
 * 单条 >8KB 时先裁 reply/message/error 再重序列化（与 flushActivityQueue 同策略）；
 * 当日文件 >50MB 时丢弃并每日告警一次。
 */
export function flushChatLogQueue(): number {
  if (chatLogQueue.length === 0) return 0;
  const batch = chatLogQueue.splice(0, chatLogQueue.length);
  const lines: string[] = [];
  for (const row of batch) {
    let line = JSON.stringify(row);
    if (line.length > MAX_LINE_BYTES) {
      const slim: ChatLogRow = {
        ...row,
        message: row.message.slice(0, 4000),
        reply: row.reply.slice(0, 4000),
        error: row.error?.slice(0, 500),
        errorKind: row.errorKind,
      };
      line = JSON.stringify(slim);
      if (line.length > MAX_LINE_BYTES) line = line.slice(0, MAX_LINE_BYTES); // 极端兜底（查询端坏行跳过）
    }
    lines.push(line);
  }
  if (lines.length === 0) return 0;
  const dir = chatLogDir();
  const file = chatLogFilePath();
  try {
    fs.mkdirSync(dir, { recursive: true });
    const stat = fs.existsSync(file) ? fs.statSync(file) : null;
    const overCap = !!stat && stat.size > DAILY_FILE_CAP_BYTES;
    if (overCap) {
      const day = path.basename(file);
      if (dailyCapWarnedDate !== day) {
        dailyCapWarnedDate = day;
        console.warn(`[chat-log] ${day} 已达 50MB 上限，今日对话日志已丢弃`);
      }
      return 0;
    }
    fs.appendFileSync(file, lines.join('\n') + '\n', 'utf8');
    return lines.length;
  } catch (err) {
    // 出队后写盘失败 → 整批回填队列头部，下轮定时/批量 flush 重试，不丢明细
    console.warn('[chat-log] 对话日志写入失败，已回填队列稍后重试:', err);
    chatLogQueue.unshift(...batch);
    return 0;
  }
}

/** 清理超过保留期（30 天）的按日对话日志；返回删除文件数 */
export function cleanupOldChatLogs(now = Date.now()): number {
  const dir = chatLogDir();
  let removed = 0;
  try {
    if (!fs.existsSync(dir)) return 0;
    const cutoff = new Date(now - RETENTION_DAYS * 24 * 3600 * 1000);
    const cutoffYmd = ymdOf(cutoff);
    for (const name of fs.readdirSync(dir)) {
      const m = /^chat_log-(\d{8})\.jsonl$/.exec(name);
      if (!m) continue;
      if (m[1] < cutoffYmd) {
        fs.rmSync(path.join(dir, name), { force: true });
        removed++;
      }
    }
  } catch (err) {
    console.warn('[chat-log] 对话日志清理失败:', err);
  }
  return removed;
}

// ═══════════════════════════════════════
// 查询（admin chat-logs 端点）
// ═══════════════════════════════════════

/** 读取单个按日文件（超大文件只读尾部，防全量载入）；返回解析后的行数组 */
function readDayFile(file: string): ChatLogRow[] {
  try {
    if (!fs.existsSync(file)) return [];
    const stat = fs.statSync(file);
    let content: string;
    if (stat.size > QUERY_TAIL_BYTES) {
      const fd = fs.openSync(file, 'r');
      try {
        const buf = Buffer.alloc(QUERY_TAIL_BYTES);
        const bytesRead = fs.readSync(fd, buf, 0, QUERY_TAIL_BYTES, Math.max(0, stat.size - QUERY_TAIL_BYTES));
        content = buf.subarray(0, bytesRead).toString('utf8');
      } finally {
        fs.closeSync(fd);
      }
    } else {
      content = fs.readFileSync(file, 'utf8');
    }
    const rows: ChatLogRow[] = [];
    for (const line of content.split('\n')) {
      if (!line.trim()) continue;
      try {
        rows.push(JSON.parse(line) as ChatLogRow);
      } catch {
        /* 坏行跳过（截断兜底） */
      }
    }
    return rows;
  } catch (err) {
    console.warn('[chat-log] 对话日志读取失败:', err);
    return [];
  }
}

/**
 * 查询对话日志（admin chat-logs 端点）：
 * - q：message/reply/error 关键字过滤（大小写不敏感）；
 * - from/to：ts 毫秒范围过滤；给定任一时即按日期范围枚举对应按日文件，否则仅当日文件；
 * - limit：默认 100，上限 1000；按 ts 倒序返回最近 limit 条。
 */
export function queryChatLogs(opts: ChatLogQuery = {}): ChatLogRow[] {
  const { q, from, to, limit: rawLimit = 100 } = opts;
  const limit = Math.min(Math.max(rawLimit, 1), 1000);
  const dir = chatLogDir();
  const keyword = typeof q === 'string' && q.trim() ? q.trim().toLowerCase() : '';
  let files: string[];
  try {
    if (!fs.existsSync(dir)) return [];
    if (from === undefined && to === undefined) {
      files = [chatLogFilePath()];
    } else {
      const fromDay = from !== undefined ? ymdOf(new Date(from)) : '00000000';
      const toDay = to !== undefined ? ymdOf(new Date(to)) : ymdOf(new Date());
      files = fs.readdirSync(dir)
        .filter(name => {
          const m = /^chat_log-(\d{8})\.jsonl$/.exec(name);
          return !!m && m[1] >= fromDay && m[1] <= toDay;
        })
        .map(name => path.join(dir, name));
    }
  } catch (err) {
    console.warn('[chat-log] 对话日志目录读取失败:', err);
    return [];
  }
  const rows: ChatLogRow[] = [];
  for (const file of files) {
    for (const row of readDayFile(file)) {
      if (from !== undefined && row.ts < from) continue;
      if (to !== undefined && row.ts > to) continue;
      if (keyword) {
        const hay = `${row.message}\n${row.reply}\n${row.error ?? ''}`.toLowerCase();
        if (!hay.includes(keyword)) continue;
      }
      rows.push(row);
    }
  }
  return rows.sort((a, b) => b.ts - a.ts).slice(0, limit);
}

// ═══════════════════════════════════════
// 定时器 / 测试注入
// ═══════════════════════════════════════

function ensureChatLogTimers(): void {
  if (flushTimer == null) {
    flushTimer = setInterval(() => {
      try {
        void flushChatLogQueue();
        cleanupOldChatLogs();
      } catch {
        /* 定时器异常不冒泡 */
      }
    }, FLUSH_INTERVAL_MS);
    flushTimer.unref?.();
  }
}

/** 测试注入：重定向对话日志目录 */
export function setChatLogDirForTest(dir: string): void {
  overrideChatLogDir = dir;
}

/** 停止定时器（测试隔离；生产进程退出由 unref 保证不悬挂） */
export function stopChatLogTimers(): void {
  if (flushTimer) {
    clearInterval(flushTimer);
    flushTimer = null;
  }
}

/** 测试清理：清空队列/定时器与目录重定向（不删磁盘文件） */
export function clearChatLogStateForTest(): void {
  stopChatLogTimers();
  overrideChatLogDir = null;
  chatLogQueue.length = 0;
  dailyCapWarnedDate = '';
}
