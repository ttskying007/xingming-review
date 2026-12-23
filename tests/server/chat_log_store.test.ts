/**
 * chat_log_store AI 对话日志测试（JSONL 按日轮转 / 队列 flush / 查询过滤 / 保留期清理）
 * 覆盖（对齐 data_store 活动日志测试范式）：
 *   - enqueueChatLog + flushChatLogQueue：批量落盘 JSONL，字段完整；queryChatLogs 倒序返回
 *   - 空 message 不落盘；CHAT_LOG_ENABLED=0 全停
 *   - 超长单行先裁 reply/message 再重序列化（≤8KB）
 *   - queryChatLogs：q 关键字过滤（大小写不敏感）/ from·to 范围 / limit 收敛 / 跨日文件枚举
 *   - cleanupOldChatLogs：30 天保留期清理
 *   - 当日文件 50MB 上限超限丢弃不追加
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  enqueueChatLog, flushChatLogQueue, chatLogFilePath, chatLogDir,
  queryChatLogs, cleanupOldChatLogs,
  setChatLogDirForTest, clearChatLogStateForTest,
} from '../../server/chat_log_store';

let tmpDir = '';

beforeEach(() => {
  // 先清状态（clearChatLogStateForTest 会把目录重定向置 null），再设测试目录
  clearChatLogStateForTest();
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'chat-log-'));
  setChatLogDirForTest(tmpDir);
});

afterEach(() => {
  clearChatLogStateForTest();
  delete process.env.CHAT_LOG_ENABLED;
  if (tmpDir && fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

// ═══════════════════════════════════════
// 入队 / flush 落盘
// ═══════════════════════════════════════

describe('enqueueChatLog / flushChatLogQueue 落盘', () => {
  it('批量落盘 JSONL 字段完整；queryChatLogs 按 ts 倒序返回', () => {
    enqueueChatLog({ ts: 1000, sessionId: 's-1', mode: 'llm', provider: 'openai', auditMode: false, message: '你好', reply: '你好！', durationMs: 500 });
    enqueueChatLog({ ts: 2000, mode: 'local', auditMode: true, message: '帮我审计', reply: '', durationMs: 1 });
    enqueueChatLog({ ts: 3000, mode: 'llm', auditMode: false, message: '再见', reply: '再见', durationMs: 2 });
    expect(flushChatLogQueue()).toBe(3);
    const rows = fs.readFileSync(chatLogFilePath(), 'utf8').trim().split('\n');
    expect(rows.length).toBe(3);
    const first = JSON.parse(rows[0]);
    expect(first.message).toBe('你好');
    expect(first.mode).toBe('llm');
    expect(first.provider).toBe('openai');
    expect(first.sessionId).toBe('s-1');
    expect(first.auditMode).toBe(false);
    expect(first.durationMs).toBe(500);
    expect(first.contextFingerprint).toBeUndefined();
    const recent = queryChatLogs({ limit: 10 });
    expect(recent.map(r => r.ts)).toEqual([3000, 2000, 1000]); // 倒序：最新在前
  });

  it('空 message 不落盘（无请求内容不记录）', () => {
    enqueueChatLog({ ts: Date.now(), mode: 'llm', auditMode: false, message: '', reply: 'x', durationMs: 1 });
    expect(flushChatLogQueue()).toBe(0);
    expect(fs.existsSync(chatLogFilePath())).toBe(false);
  });

  it('CHAT_LOG_ENABLED=0 全停（不入队不落盘）', () => {
    process.env.CHAT_LOG_ENABLED = '0';
    enqueueChatLog({ ts: Date.now(), mode: 'llm', auditMode: false, message: '测试', reply: '', durationMs: 1 });
    expect(flushChatLogQueue()).toBe(0);
    expect(fs.existsSync(chatLogFilePath())).toBe(false);
  });

  it('超长单行先裁 reply 再重序列化（≤8KB）', () => {
    const long = 'a'.repeat(9000); // 9000 字符 + 结构字段 > 8192 字符阈值 → 触发 slim 裁剪
    enqueueChatLog({ ts: Date.now(), mode: 'llm', auditMode: false, message: '短', reply: long, durationMs: 1 });
    expect(flushChatLogQueue()).toBe(1);
    const line = fs.readFileSync(chatLogFilePath(), 'utf8').trim();
    expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(8 * 1024);
    const row = JSON.parse(line);
    expect(row.reply.length).toBe(4000); // 裁剪到 4000 字符
    expect(row.message).toBe('短'); // 未超限字段不裁
  });

  it('当日文件超过 50MB 上限 → 本批丢弃不追加', () => {
    const file = chatLogFilePath();
    fs.mkdirSync(chatLogDir(), { recursive: true });
    fs.writeFileSync(file, Buffer.alloc(51 * 1024 * 1024)); // 51MB 占位
    const before = fs.statSync(file).size;
    enqueueChatLog({ ts: Date.now(), mode: 'llm', auditMode: false, message: '超限测试', reply: '', durationMs: 1 });
    expect(flushChatLogQueue()).toBe(0);
    expect(fs.statSync(file).size).toBe(before);
  });
});

// ═══════════════════════════════════════
// 查询过滤
// ═══════════════════════════════════════

describe('queryChatLogs 查询过滤', () => {
  it('q 关键字过滤 message/reply/error（大小写不敏感）', () => {
    enqueueChatLog({ ts: 1, mode: 'llm', auditMode: false, message: '帮我看看财运', reply: '今年财运不错', durationMs: 1 });
    enqueueChatLog({ ts: 2, mode: 'llm', auditMode: false, message: '你好', reply: 'Hello', durationMs: 1 });
    enqueueChatLog({ ts: 3, mode: 'llm', auditMode: false, message: '问题', reply: '', error: 'API Key 无效', status: 401, durationMs: 1 });
    expect(flushChatLogQueue()).toBe(3);
    expect(queryChatLogs({ q: '财运' })).toHaveLength(1);
    expect(queryChatLogs({ q: 'hello' })).toHaveLength(1); // 大小写不敏感
    expect(queryChatLogs({ q: 'API Key' })).toHaveLength(1); // error 字段命中
    expect(queryChatLogs({ q: '不存在' })).toHaveLength(0);
  });

  it('from/to 时间范围过滤', () => {
    // 用当日时间戳（queryChatLogs 按 from/to 的日期枚举按日文件）
    const base = new Date();
    base.setHours(12, 0, 0, 0);
    const t1 = base.getTime();
    const t2 = t1 + 1000;
    const t3 = t2 + 1000;
    enqueueChatLog({ ts: t1, mode: 'llm', auditMode: false, message: 'a', reply: '', durationMs: 1 });
    enqueueChatLog({ ts: t2, mode: 'llm', auditMode: false, message: 'b', reply: '', durationMs: 1 });
    enqueueChatLog({ ts: t3, mode: 'llm', auditMode: false, message: 'c', reply: '', durationMs: 1 });
    expect(flushChatLogQueue()).toBe(3);
    expect(queryChatLogs({ from: t1 + 500, to: t2 + 500 }).map(r => r.ts)).toEqual([t2]);
    expect(queryChatLogs({ from: t2 + 500 }).map(r => r.ts)).toEqual([t3]);
  });

  it('limit 默认 100 上限收敛；按 ts 倒序取最近', () => {
    for (let i = 1; i <= 105; i++) {
      enqueueChatLog({ ts: i, mode: 'local', auditMode: false, message: `m${i}`, reply: '', durationMs: 1 });
    }
    expect(flushChatLogQueue()).toBe(105);
    const rows = queryChatLogs({});
    expect(rows).toHaveLength(100);
    expect(rows[0].ts).toBe(105); // 倒序最新
    const capped = queryChatLogs({ limit: 5000 });
    expect(capped).toHaveLength(105); // 上限收敛 1000，但仅 105 条
  });

  it('缺省 from/to 仅查询当日文件；给定 from/to 跨日枚举按日文件', () => {
    // 今日文件（真实日期）
    const now = Date.now();
    enqueueChatLog({ ts: now, mode: 'local', auditMode: false, message: '今日', reply: '', durationMs: 1 });
    expect(flushChatLogQueue()).toBe(1);
    // 40 天前的文件（超出保留期，且不在今日查询范围）
    const old = new Date(now - 40 * 24 * 3600 * 1000);
    const oldFile = chatLogFilePath(old);
    fs.writeFileSync(oldFile, JSON.stringify({ ts: old.getTime(), mode: 'local', auditMode: false, message: '旧', reply: '', durationMs: 1 }) + '\n');
    expect(queryChatLogs({}).map(r => r.message)).toEqual(['今日']);

    // 给定 from/to → 跨日枚举（2026-08-01 / 2026-08-02 两个按日文件）
    const d1 = new Date('2026-08-01T12:00:00+08:00').getTime();
    const d2 = new Date('2026-08-02T12:00:00+08:00').getTime();
    fs.writeFileSync(chatLogFilePath(new Date(d1)), JSON.stringify({ ts: d1, mode: 'local', auditMode: false, message: '昨天', reply: '', durationMs: 1 }) + '\n');
    fs.writeFileSync(chatLogFilePath(new Date(d2)), JSON.stringify({ ts: d2, mode: 'local', auditMode: false, message: '今天', reply: '', durationMs: 1 }) + '\n');
    const cross = queryChatLogs({ from: d1, to: d2 });
    expect(cross.map(r => r.message).sort()).toEqual(['今天', '昨天']);
  });
});

// ═══════════════════════════════════════
// 保留期清理
// ═══════════════════════════════════════

describe('cleanupOldChatLogs 保留期清理', () => {
  it('删除超过 30 天的按日文件，保留近期文件与无关文件', () => {
    const now = Date.now();
    const oldFile = chatLogFilePath(new Date(now - 40 * 24 * 3600 * 1000));
    const recentFile = chatLogFilePath(new Date(now - 10 * 24 * 3600 * 1000));
    fs.writeFileSync(oldFile, '{}\n');
    fs.writeFileSync(recentFile, '{}\n');
    fs.writeFileSync(path.join(chatLogDir(), 'not-chat-log.txt'), 'x');
    const removed = cleanupOldChatLogs(now);
    expect(removed).toBe(1);
    expect(fs.existsSync(oldFile)).toBe(false);
    expect(fs.existsSync(recentFile)).toBe(true);
    expect(fs.existsSync(path.join(chatLogDir(), 'not-chat-log.txt'))).toBe(true);
  });
});
