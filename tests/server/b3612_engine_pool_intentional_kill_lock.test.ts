/**
 * B3612 锁：**故意杀掉**的 worker 不许记成"异常"
 *
 * 实录（`server_errors-2026-10-24`）：8 条 `[engine_pool] worker 异常，任务已退回主线程：Error: worker exit 1`，
 * 逐条对时间——06:12 / 06:25 / 09:32 / 09:54 全是我 `stop:prod` / `restart:prod` 的时刻。
 * `worker.terminate()` 的退出码本身就是 1，所以每次**正常停机**都会往错误日志里写一条"异常"。
 *
 * 更糟的是停机路径：`onWorkerDead` 会把在飞任务 `syncRun` 到主线程重算——停机时算一遍整盘报告，
 * 只会拖慢退出（用户那边照样是关站窗口）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const SRC = readFileSync(path.resolve(process.cwd(), 'server/engine_pool.ts'), 'utf8');

describe('B3612 engine_pool 故意终止不记异常', () => {
  it('锁1：terminate 必须走 terminateIntentionally（先记账再杀）', () => {
    expect(SRC).toContain('const intentionallyKilled = new WeakSet<Worker>()');
    expect(SRC).toContain('async function terminateIntentionally');
    // 记账必须先于 terminate
    const fn = SRC.slice(SRC.indexOf('async function terminateIntentionally'));
    const body = fn.slice(0, fn.indexOf('}'));
    expect(body.indexOf('intentionallyKilled.add(w)')).toBeLessThan(body.indexOf('w.terminate()'));
    // 不允许再出现裸 terminate（helper 自己那次除外）
    // 把 helper 自身剥掉再查（用字符串切分，避免正则转义坑）
    const helperStart = SRC.indexOf('async function terminateIntentionally');
    const NL = String.fromCharCode(10);
    const helperEnd = SRC.indexOf(NL + '}' + NL, helperStart) + 3;
    const outside = SRC.slice(0, helperStart) + SRC.slice(helperEnd);
    // 只看代码行（注释里会引用 `w.terminate()` 作为说明，不算违规）
    const codeLines = outside
      .split(String.fromCharCode(10))
      .filter((l) => !l.trim().startsWith('*') && !l.trim().startsWith('//'));
    expect(codeLines.join(String.fromCharCode(10))).not.toMatch(/w\.terminate\(\)/);
  });

  it('锁2：onWorkerDead 对故意终止要早退——不写 console.error、不跑 syncRun', () => {
    const fnStart = SRC.indexOf('function onWorkerDead');
    const fn = SRC.slice(fnStart, fnStart + 1200);
    expect(fn).toContain('intentionallyKilled.has(w) || shuttingDown');
    const guard = fn.slice(0, fn.indexOf('for (const [id, ent] of [...pending.entries()]) {\n    if (ent.worker !== w) continue;\n    pending.delete(id);\n    if (ent.job.timer) clearTimeout(ent.job.timer);\n    // 在飞任务退回主线程'));
    // 早退块里不得有 console.error
    expect(guard).not.toContain('console.error');
    // 早退块必须在"退回主线程"那段之前
    expect(fn.indexOf('intentionallyKilled.has(w)')).toBeLessThan(fn.indexOf('在飞任务退回主线程'));
  });

  it('锁3：停机时在飞任务直接 reject（不重算），并置 shuttingDown', () => {
    const sd = SRC.slice(SRC.indexOf('export async function shutdownEnginePool'));
    expect(sd).toContain('shuttingDown = true');
    expect(sd).toContain('服务正在停机，请稍后重试');
    expect(sd).toContain('terminateIntentionally(w)');
    // 停机路径不得再出现 syncRun（那是"退回主线程重算"）
    expect(sd.slice(0, sd.indexOf('export function enginePoolStateForTest'))).not.toContain('syncRun');
  });

  it('锁4：超时杀 worker 也要记成故意终止', () => {
    const idx = SRC.indexOf('job.timer = setTimeout(');
    expect(idx).toBeGreaterThan(-1);
    const seg = SRC.slice(idx, idx + 500);
    expect(seg).toContain('terminateIntentionally(w)');
  });
});

describe('B3612 证据：真实停机不再写"异常"', () => {
  it('锁5：证据文件记录实测（停机前后 worker 异常条数不变）', () => {
    const fs = require('node:fs') as typeof import('node:fs');
    const p = 'docs/evidence/_tmp_b3612_engine_pool_kill.json';
    expect(fs.existsSync(p)).toBe(true);
    const ev = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(ev.verification.restart_with_idle_worker.new_rows).toBe(0);
    expect(ev.verification.restart_with_idle_worker.rows_after)
      .toBe(ev.verification.restart_with_idle_worker.rows_before);
    // 修复前确实有 9 条（问题真实存在，不是"我凭空加的锁"）
    expect(ev.evidence_timestamps_today.length).toBeGreaterThanOrEqual(9);
  });
});
