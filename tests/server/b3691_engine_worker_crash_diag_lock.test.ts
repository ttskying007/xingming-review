/**
 * B3691 锁：worker **崩溃**要留下可诊断的原因（不只一句 `worker exit 1`）
 *
 * 由来（2026-10-24 真实日志，B3688 改口径后可见）：
 *   `[engine_pool] worker 异常，任务已退回主线程：Error: worker exit 1` —— **一天 9 条**，
 *   而日志里没有任何原因：worker 的 stderr 从来没被读取。功能没坏（退回主线程仍算得出），
 *   但"为什么崩"不可查，池在"有 worker / 没 worker"之间反复摆动也没人知道。
 *
 * 处置：接住 worker.stderr（尾部 4KB）+ 退出时拼原因落盘 + 计数进 `/api/health.enginePool`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import {
  attachWorkerDiagnostics, describeWorkerExit, enginePoolStats, resetEnginePoolStatsForTest,
} from '../../server/engine_pool.ts';

describe('B3691 worker 崩溃可诊断', () => {
  it('锁1：真 worker 往 stderr 写完再 exit(1) → 原因里能读到那段话', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3691-'));
    const file = path.join(dir, 'crash.mjs');
    fs.writeFileSync(file, [
      "process.stderr.write('boom: native addon segfault-ish' + String.fromCharCode(10));",
      "process.exit(1);",
    ].join('\n'), 'utf8');

    const w = new Worker(file);
    const reason = await new Promise<string>((resolve) => {
      attachWorkerDiagnostics(w, resolve);
      setTimeout(() => resolve('(timeout: 没收到退出事件)'), 5000);
    });
    fs.rmSync(dir, { recursive: true, force: true });

    expect(reason).toContain('exit 1');
    expect(reason).toContain('boom');       // 关键：stderr 尾部被带出来
  });

  it('锁2：正常退出（code 0）**不**触发原因回调（不许把正常退出算崩溃）', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3691b-'));
    const file = path.join(dir, 'ok.mjs');
    fs.writeFileSync(file, 'process.exit(0);', 'utf8');
    const w = new Worker(file);
    let called = 0;
    attachWorkerDiagnostics(w, () => { called++; });
    await new Promise((r) => setTimeout(r, 800));
    fs.rmSync(dir, { recursive: true, force: true });
    expect(called).toBe(0);
  });

  it('锁3：describeWorkerExit 纯函数 —— 有 stderr / 无 stderr / 被信号杀 三种都说清楚', () => {
    expect(describeWorkerExit(1, null, 'TypeError: x is undefined\n    at y')).toContain('TypeError');
    expect(describeWorkerExit(1, null, '')).toBe('worker exit 1（无 stderr 输出）');
    expect(describeWorkerExit(null, 'SIGKILL', '')).toContain('SIGKILL');
  });

  it('锁4：统计接口形状固定（crashes/fallbacks/lastCrash*），且可清零重来', () => {
    resetEnginePoolStatsForTest();
    const s = enginePoolStats();
    expect(s).toMatchObject({ crashes: 0, fallbacks: 0, lastCrashReason: null, lastCrashAt: null });
    expect(typeof s.workers).toBe('number');
    expect(typeof s.idle).toBe('number');
    expect(typeof s.inflight).toBe('number');
  });

  it('锁5：已接进 /api/health（能力锁：health 必须报 enginePool）', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    expect(src).toContain('enginePool: enginePoolStats()');
  });

  it('锁6：池内诊断在 spawn 时就挂上（能力锁：attachWorkerDiagnostics 必须被 spawnWorker 调用）', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'server', 'engine_pool.ts'), 'utf8');
    expect(src).toContain('attachWorkerDiagnostics(w,');
    // 顺序：先接 stderr 再接 exit（反过来拿不到尾部输出）
    const iDiag = src.indexOf('attachWorkerDiagnostics(w,');
    const iExit = src.indexOf("w.on('exit', (code) =>");
    expect(iDiag).toBeGreaterThan(0);
    expect(iExit).toBeGreaterThan(iDiag);
  });
});
