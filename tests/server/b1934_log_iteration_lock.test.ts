/**
 * B1934 锁：日志批第 15 轮（user_activity-20261001.jsonl 增量段 09:00 后扫描）
 * 采证：增量 69 行（09:01~09:04 B1932 探针窗口）4xx/5xx 全零（连续第 5 轮）；yin 热路径 1.2~3.7s（vs 凌晨冷启动 53~73s）；
 * calc 双口径第 6 批观察；无代码改动。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { logExists } from '../fixtures/log_archive_reader.ts';

describe('B1934 日志批第 15 轮锁', () => {
  const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');

  it('1.1 日志文件在盘', () => {
    // B3487：日志证据已归档为 log-archive/*.gz（证据不删只压缩），存在性判定须归档感知
    expect(logExists('user_activity-20261001.jsonl')).toBe(true);
  });

  it('1.2 台账 B1934 条目在盘（采证值固化）', () => {
    expect(ledger).toContain('B1934（四百八十九');
    expect(ledger).toContain('连续第 5 轮零缺陷');
  });

  it('1.3 yin 热路径对比结论在盘', () => {
    expect(ledger).toContain('1.2~3.7s');
    expect(ledger).toContain('fengshui_cache 热路径有效');
  });

  it('1.4 calc 双口径第 6 批观察与不改码原则', () => {
    expect(ledger).toContain('双口径第 6 批观察');
    expect(ledger).toContain('P3 挂账持续');
  });
});
