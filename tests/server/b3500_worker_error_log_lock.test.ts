import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3500 — worker 内异常也要留下栈（补 B3499 的差距）
 *
 * 背景：B3483 把整盘计算搬进 worker 后，主线程只看得到 `msg.error` 一句话；
 * B3498/B3499 的错误留痕只覆盖主线程（console.error / 进程级异常），
 * **worker 里的栈**既没落盘也没回传 —— 线上报了 500 也定位不到具体引擎函数。
 *
 * 实跑证据（dist :3114，`ERROR_LOG_FILE` 指向 docs/evidence 下的临时文件，合婚传非法时间触发）：
 *   status=500 → 日志 2 行：
 *     `[engine_worker] 计算失败` | `Error: Invalid time value / RangeError: Invalid time value`（含栈）
 *     `Couple Analysis Error:`    （路由 catch，主线程侧）
 */
const root = resolve(__dirname, '../..');
const EVIDENCE = resolve(root, 'docs/evidence/_tmp_b3500_worker_errors.jsonl');

describe('B3500 worker 异常留痕', () => {
  it('锁1：worker 回传 error 同时回传 stack', () => {
    const w = readFileSync(resolve(root, 'server/engine_worker.ts'), 'utf8');
    expect(w).toContain('stack: e instanceof Error ? (e.stack ?? \'\') : \'\'');
    expect(w).toContain('ok: false');
  });

  it('锁2：池收到失败时写 server_errors（不是只 console），且 worker 猝死用 console.error', () => {
    const pool = readFileSync(resolve(root, 'server/engine_pool.ts'), 'utf8');
    expect(pool).toContain("appendServerError('[engine_worker] 计算失败'");
    expect(pool).toContain('if (msg.stack) err.stack = msg.stack');
    // 猝死（error/exit）→ console.error（会被 console 捕获落盘），不是 console.warn
    // B3691 起这条日志变成模板串（末尾排队附加 `[原因：…]`），断言改为"能力"而不是逐字前缀
    expect(pool).toContain('console.error(`[engine_pool] worker 异常');
    expect(pool).toContain('lastCrashReason');   // 崩溃原因必须一起打出来
  });

  it('锁3：实跑证据在案——worker 栈确实落盘（含 RangeError 与帧）', () => {
    expect(existsSync(EVIDENCE)).toBe(true);
    const rows = readFileSync(EVIDENCE, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
    expect(rows.length).toBeGreaterThanOrEqual(1);
    const workerRow = rows.find((r) => r.text === '[engine_worker] 计算失败');
    expect(workerRow).toBeTruthy();
    expect(workerRow.extra).toContain('Invalid time value');
    expect(workerRow.extra).toMatch(/\bat\s/);   // 有栈帧
  });
});
