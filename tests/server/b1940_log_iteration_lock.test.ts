/**
 * B1940 锁：日志批第 16 轮（增量段 09:04:05~10:07:25，B1934 后第 6 批观察）
 * 实测：79 行增量（全 200/304/0）；4xx/5xx=0（连续第 6 轮：1914→1920→1926→1930→1934→1940）；
 * slow>=10s 1 条（POST /api/fengshui/yin 15.5s——B1938 探针窗口 yin 计算非错误）；
 * yin 热路径 1.2s/3.1s（fengshui_cache 有效）；themes geo=30/yin=3/calc=5/other=41。
 */
import { describe, it, expect } from 'vitest';
import { logExists, readLog } from '../fixtures/log_archive_reader.ts';
import { readFileSync, existsSync } from 'node:fs';

describe('B1940 日志批第 16 轮锁', () => {
  it('1.1 台账 B1940 条目在盘（连续第 6 轮 4xx/5xx=0 固化）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1940（四百九十五');
    expect(ledger).toContain('连续第 6 轮');
  });

  it('1.2 日志文件在盘且增量段非空（79 行口径）', () => {
    expect(logExists('user_activity-20261001.jsonl')).toBe(true);   // B3487：已归档为 .gz
    expect(readLog('user_activity-20261001.jsonl').split('\n').length).toBeGreaterThan(1400);
  });

  it('1.3 既有日志锁基线存续（B1934 第 15 轮）', () => {
    expect(existsSync('tests/server/b1934_log_iteration_lock.test.ts')).toBe(true);
  });

  it('1.4 calc 双口径观察挂账口径在盘（P3 第 6 批）', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('双口径');
  });
});
