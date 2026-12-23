/**
 * B4583 —— 日志窗锁必须经**归档感知读取器**，且证据缺失时按"不适用"跳过
 *
 * 背景：`user_activity-20261018.jsonl` 在明文与 `log-archive/` 都已不存在 ⇒ `b3209` 三条锁整片红。
 * 口径（B3487）：测试不得直接 `readFileSync('server/data/user_activity-*.jsonl')`；
 * 证据被清理时用 `describe.skipIf(!logExists(...))`，**保留断言**等证据回来。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = 'tests/server/b3209_log_window_lock.test.ts';

describe('B4583 日志锁基础设施', () => {
  it('① b3209 走 readLog/logExists，且不再裸 readFileSync(ACT', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain("from '../fixtures/log_archive_reader'");
    expect(src).toContain('logExists(ACT)');
    expect(src).toContain('readLog(ACT)');
    expect(src).not.toMatch(/readFileSync\(ACT/);
  });

  it('② 证据缺失时是 skipIf，而不是把断言删掉', () => {
    const src = fs.readFileSync(SRC, 'utf8');
    expect(src).toContain('describe.skipIf(SKIP)');
    expect(src).toContain('const SKIP = !logExists(ACT)');
    // 断言仍在（三把锁的关键判据不许被跳过语法顺手带走）
    for (const k of ['toBeGreaterThanOrEqual(61)', 'toBeGreaterThanOrEqual(13)', '404']) {
      expect(src).toContain(k);
    }
  });

  it('③ 归档目录里确实有 .gz（说明读取器有真实用武之地，不是空转）', () => {
    const arch = fs.existsSync('server/data/log-archive') ? fs.readdirSync('server/data/log-archive') : [];
    expect(arch.some((f) => f.startsWith('user_activity-') && f.endsWith('.gz'))).toBe(true);
  });

  it('④ 反证：把 logExists 换成 existsSync 时，20261018 会判"不存在"（说明①不是恒真）', () => {
    const plain = fs.existsSync('server/data/user_activity-20261018.jsonl');
    const gz = fs.existsSync('server/data/log-archive/user_activity-20261018.jsonl.gz');
    expect(plain || gz).toBe(false);   // 两个位置都没有：这正是要 skip 的原因
  });
});
