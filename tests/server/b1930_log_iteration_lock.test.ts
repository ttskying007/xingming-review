/**
 * B1930 锁：日志批第 14 轮（user_activity-20261001.jsonl 扫描）
 * 本轮口径：1285 行（01:33~08:28 本地），4xx/5xx 全零（连续第 4 轮）；announcement 89 次全 200（B1866 收敛持续第 4 批）；
 * login 200×50 零 400；慢请求 3 条全 yin 全链 200（top 73.5s 设计口径）；elevation 363 次 p50 间隔 2.96s；
 * 夜间 02-05 批量阴宅作业第 4 次确认（30/50 yin 在 02-05 点）；calc 双口径（payload.kind=done 50 + engine 25）持续观察 P3；
 * geo 25 次全 yin 定点；ip 全 127.0.0.1（本地批量作业归因）。日志轮不改代码原则（P3 候选登记）。
 */
import { describe, it, expect } from 'vitest';
import { logExists } from '../fixtures/log_archive_reader.ts';
import { readFileSync, existsSync } from 'node:fs';

describe('B1930 日志批第 14 轮锁', () => {
  const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

  it('1.1 日志文件在盘', () => {
    expect(logExists('user_activity-20261001.jsonl')).toBe(true);   // B3487：已归档为 .gz
  });

  it('1.2 台账 B1930 条目在盘（采证值固化）', () => {
    expect(ledger).toContain('B1930（四百八十五');
    expect(ledger).toContain('1285 行');
    expect(ledger).toContain('4xx/5xx 全零');
  });

  it('1.3 B1866 公告收敛链持续观测记录', () => {
    expect(ledger).toContain('announcement 89 次全 200');
  });

  it('1.4 夜间批量作业第 4 次确认', () => {
    expect(ledger).toContain('02-05 点 yin 计算 30/50');
  });

  it('1.5 calc 双口径 P3 挂账与日志轮不改码原则', () => {
    expect(ledger).toContain('calc 双口径');
    expect(ledger).toContain('P3');
  });
});
