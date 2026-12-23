/**
 * B3887 — 时间窗夹具必须相对 `now`（否则"过一天就假红"）
 *
 * 事故：`b3793`（进程日志巡检）用写死的 `[2026-10-27T02:00:00Z]` 造 prod.log，而巡检默认 `--hours 24`。
 * 10-28 下午再跑时，10-27 02:00 已落在窗口外 ⇒ 会话配对为空 ⇒ **5 条锁同时假红**（"正在运行不算非优雅"等）。
 * 这与既有纪律"时间相关断言要么覆盖边界、要么别断言精确值"是同一件事的**夹具版**。
 *
 * 判据：`b3793` 的夹具基址必须由 `Date.now()` 推出；且不得再出现写死的 `2026-10-27T…` 时间戳字面量。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('tests/server/b3793_prod_log_patrol_lock.test.ts', 'utf8');

describe('B3887 时间窗夹具相对化', () => {
  it('锁1：基址来自 Date.now()，偏移以毫秒表达', () => {
    expect(SRC).toContain('const baseMs = Date.now() - 60 * 60 * 1000;');
    expect(SRC).toContain('const T = (offsetMs: number) =>');
  });

  it('锁2：夹具里不再有写死日期（注释里提到历史值不算）', () => {
    const codeLines = SRC.split(String.fromCharCode(10)).filter((l) => {
      const t = l.trim();
      return !t.startsWith('*') && !t.startsWith('//');
    });
    const hardcoded = codeLines.filter((l) => /2026-\d\d-\d\dT/.test(l));
    expect(hardcoded).toEqual([]);
  });

  it('锁3：阈值类用例仍覆盖两侧（70s ⇒ FAIL / 20s ⇒ WARN）', () => {
    expect(SRC).toContain('T(70000)');
    expect(SRC).toContain('T(20000)');
  });
});
