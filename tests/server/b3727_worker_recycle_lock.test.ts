/**
 * B3727 锁：**worker 跑够任务数要换新的**（RSS 不回落，只能靠回收把进程内存封顶）
 *
 * 依据（B3726 的观测）：worker 自报 RSS 随任务数单调爬升 900MB → 1,634MB（12 个任务），
 * 而 heapUsed 在 306–661MB 之间振荡 —— 不是 JS 泄漏，是 V8 不把已释放页还给 OS。
 * 长驻进程的常规解：跑 N 个任务后终止并重新 spawn（对用户无感，只是多一次冷启动）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { enginePoolStats, resetEnginePoolStatsForTest } from '../../server/engine_pool.ts';

const POOL = () => fs.readFileSync(path.join(process.cwd(), 'server', 'engine_pool.ts'), 'utf8');

describe('B3727 worker 回收', () => {
  it('锁1：有任务计数与上限（默认 20，可用 ENGINE_WORKER_MAX_JOBS 覆盖）', () => {
    const p = POOL();
    expect(p).toContain('ENGINE_WORKER_MAX_JOBS');
    expect(p).toContain('MAX_JOBS_PER_WORKER');
    expect(p).toContain('jobsPerWorker');
  });

  it('锁2：回收走"故意终止"（不计崩溃、不写错误日志）', () => {
    const p = POOL();
    const block = p.slice(p.indexOf('function maybeRecycle'), p.indexOf('function spawnWorker'));
    expect(block).toContain('terminateIntentionally');
    expect(block).not.toContain('stats.crashes');
    expect(block).toContain('stats.recycled += 1');
  });

  it('锁3：只在**成功返回**后计数（失败/超时不算跑过一个任务）', () => {
    const p = POOL();
    const idxOk = p.indexOf('maybeRecycle(w)');
    const idxResolve = p.indexOf('ent.job.resolve(attachSegments');
    expect(idxResolve).toBeGreaterThan(0);
    expect(idxOk).toBeGreaterThan(idxResolve);
  });

  it('锁4：统计里能看到回收次数，且初始 0（不做假数据）', () => {
    resetEnginePoolStatsForTest();
    expect(enginePoolStats().recycled).toBe(0);
  });
});
