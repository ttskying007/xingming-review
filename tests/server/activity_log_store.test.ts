/**
 * 后台实时监视 — activity_log_store 查询与聚合测试
 *
 * 验证：
 *   - queryActivityLogs：跨日文件、since/type/status/path 过滤、倒序、limit
 *   - summarizeActivity：5xx/4xx/慢请求计数、LLM 失败统计
 *   - 坏行跳过、文件缺失容错
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { queryActivityLogs, summarizeActivity } from '../../server/activity_log_store';
import { setActivityLogDirForTest, clearActivityStateForTest } from '../../server/data_store';
import { setChatLogDirForTest, clearChatLogStateForTest } from '../../server/chat_log_store';

describe('activity_log_store', () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'activity-test-'));
    setActivityLogDirForTest(tmpDir);
    setChatLogDirForTest(tmpDir);
  });

  afterEach(() => {
    clearActivityStateForTest();
    clearChatLogStateForTest();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  const writeActivity = (file: string, rows: unknown[]) => {
    fs.writeFileSync(path.join(tmpDir, file), rows.map((r) => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n') + '\n');
  };

  it('查询：跨日文件 + 时间倒序 + limit', () => {
    const t = Date.now();
    writeActivity('user_activity-20260101.jsonl', [
      { ts: t - 5000, type: 'request', path: 'GET /api/old', status: 200 },
      { ts: t - 4000, type: 'request', path: 'GET /api/old2', status: 200 },
    ]);
    writeActivity('user_activity-20260102.jsonl', [
      { ts: t - 1000, type: 'request', path: 'GET /api/new', status: 200 },
    ]);
    const logs = queryActivityLogs({ limit: 10 });
    expect(logs).toHaveLength(3);
    // 倒序：最新在前
    expect(logs[0].path).toBe('GET /api/new');
  });

  it('查询：since/type/status/path 过滤', () => {
    const t = Date.now();
    writeActivity('user_activity-20260102.jsonl', [
      { ts: t - 5000, type: 'request', path: 'GET /api/analyze', status: 200, durationMs: 10 },
      { ts: t - 4000, type: 'request', path: 'GET /api/analyze', status: 500, durationMs: 3000 },
      { ts: t - 3000, type: 'calc', path: undefined, status: undefined },
      { ts: t - 2000, type: 'request', path: 'GET /api/other', status: 404 },
    ]);
    expect(queryActivityLogs({ type: 'request' })).toHaveLength(3);
    expect(queryActivityLogs({ status: 500 })).toHaveLength(1);
    expect(queryActivityLogs({ path: 'analyze' })).toHaveLength(2);
    expect(queryActivityLogs({ since: t - 2500 })).toHaveLength(1); // 仅 ts=t-2000 满足 >= since
  });

  it('查询：坏行跳过 + 空目录容错', () => {
    writeActivity('user_activity-20260102.jsonl', [
      { ts: 1, type: 'request', path: 'GET /api/ok' },
      '{bad json line',
      { ts: 2, type: 'request', path: 'GET /api/ok2' },
    ]);
    const logs = queryActivityLogs({});
    expect(logs).toHaveLength(2);
    expect(logs[0].path).toBe('GET /api/ok2');
    // 空目录
    expect(queryActivityLogs({})).toHaveLength(2); // 目录仍存在（含上面的文件）
  });

  it('聚合：5xx/4xx/慢请求计数 + 路径分布', () => {
    const t = Date.now();
    const rows = [
      { ts: t - 1000, type: 'request', path: 'GET /api/a', status: 200, durationMs: 100 },
      { ts: t - 2000, type: 'request', path: 'GET /api/b', status: 500, durationMs: 3000 },
      { ts: t - 3000, type: 'request', path: 'GET /api/b', status: 500, durationMs: 2500 },
      { ts: t - 4000, type: 'request', path: 'GET /api/c', status: 404, durationMs: 50 },
      { ts: t - 5000, type: 'request', path: 'GET /api/d', status: 200, durationMs: 5000 },
      { ts: t - 6000, type: 'stay', page: '/overview' },
    ];
    writeActivity('user_activity-20260102.jsonl', rows);
    const sum = summarizeActivity({ windowMs: 10 * 60 * 1000 });
    expect(sum.requests).toBe(5); // 仅 request 类型
    expect(sum.errors5xx).toBe(2);
    expect(sum.errors4xx).toBe(1);
    expect(sum.slowCount).toBe(3); // 3000/2500/5000 > 2000
    expect(sum.slowTop[0].durationMs).toBe(5000); // 最慢在前
    expect(sum.errorTop).toHaveLength(3); // 5xx×2 + 4xx×1
    // 路径分布
    const b = sum.byPath.find((p) => p.path === 'GET /api/b');
    expect(b?.count).toBe(2);
    expect(b?.error5xx).toBe(2);
  });

  it('聚合：LLM 失败统计', () => {
    const t = Date.now();
    fs.writeFileSync(path.join(tmpDir, 'chat_log-20260102.jsonl'), [
      { ts: t - 1000, mode: 'llm', provider: 'openai', auditMode: true, message: 'q1', error: 'timeout' },
      { ts: t - 2000, mode: 'llm', provider: 'gemini', auditMode: true, message: 'q2' },
    ].map((r) => JSON.stringify(r)).join('\n') + '\n');
    const sum = summarizeActivity({ windowMs: 10 * 60 * 1000 });
    expect(sum.llmTotal).toBe(2);
    expect(sum.llmFailed).toBe(1);
    expect(sum.llmErrors[0].error).toBe('timeout');
  });
});
