/**
 * B3726 锁：**worker 自己的内存也要能被看见**
 *
 * 盲区：`/api/health.memory` 读的是 `process.memoryUsage()`（主线程）；而 worker 是长驻线程，
 * 实测整进程 RSS 1.6–1.9GB 里有一部分在 worker 堆上。没有这个数字，判断"内存涨到哪了"
 * 只能靠整体 RSS 猜——分不清是主线程缓存还是 worker 累积。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { enginePoolStats, resetEnginePoolStatsForTest } from '../../server/engine_pool.ts';

const WORKER = () => fs.readFileSync(path.join(process.cwd(), 'server', 'engine_worker.ts'), 'utf8');
const POOL = () => fs.readFileSync(path.join(process.cwd(), 'server', 'engine_pool.ts'), 'utf8');

describe('B3726 worker 内存观测', () => {
  it('锁1：worker 回传 mem{rssMb,heapUsedMb}（取的是 worker 线程自己的 process.memoryUsage）', () => {
    const w = WORKER();
    expect(w).toContain('mem: { rssMb:');
    expect(w).toContain('heapUsedMb');
    expect(w).toContain('process.memoryUsage()');
  });

  it('锁2：池统计带 workerMemMb，且初始为 null（没跑过就没有数字，不编造 0）', () => {
    resetEnginePoolStatsForTest();
    const s = enginePoolStats();
    expect(s).toHaveProperty('workerMemMb');
    expect(s.workerMemMb).toBeNull();
  });

  it('锁3：收到消息时记录，且**取整**（避免抖动）', () => {
    const p = POOL();
    expect(p).toContain('stats.workerMemMb = {');
    expect(p).toMatch(/Math\.round\(msg\.mem\.rssMb\)/);
  });

  it('锁4：不参与判定（health 只读；verify:prod 不看它）', () => {
    const verify = fs.readFileSync(path.join(process.cwd(), 'scripts', 'verify_prod.mjs'), 'utf8');
    expect(verify).not.toContain('workerMemMb');
  });
});
