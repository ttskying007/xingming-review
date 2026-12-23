/**
 * B4312 —— 阴宅 worker「开机预热」被实测**否证**，已回退（本锁防它无声复活）
 *
 * 假设：重启后首个阴宅请求 41.9s，同一 worker 第二个 5.0s ⇒ 推断 ~36s 是冷模块加载/JIT。
 * 反证（同机、同一请求、同样重启后立刻打）：
 * ```
 * 开预热（warmMs 仅 5ms）：首请求 7.99s
 * 关预热（YIN_WORKER_WARM=0）：首请求 6.16s   ← 更快（差异在噪声内）
 * ```
 * ⇒ 41.9s **不是冷启动**，是当时机器繁忙（同批还在跑 headless 探针，B4304 同族）。
 * 按"没有可测收益的优化要回退"的纪律：预热代码已删除，只留这条否证与数字。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const WORKER = fs.readFileSync('server/engine_worker.ts', 'utf8');
const CLIENT = fs.readFileSync('server/yin_worker_client.ts', 'utf8');
const SERVER = fs.readFileSync('server.ts', 'utf8');

describe('B4312 预热方案已被否证并回退', () => {
  it('① 三处都不再存在预热代码（worker 分支 / 客户端函数 / 开机调用）', () => {
    expect(WORKER).not.toContain("'yin-warm'");
    expect(CLIENT).not.toContain('warmYinWorker');
    expect(SERVER).not.toContain('warmYinWorker');
    expect(CLIENT).not.toContain('YIN_WORKER_WARM');
  });

  it('② 但 B4311 的观测面仍在（回退不能把观测一起回退）', async () => {
    expect(SERVER).toContain('yinWorker: yinWorkerHealth()');
    const { yinWorkerStats } = await import('../../server/yin_worker_client.ts');
    const st = yinWorkerStats();
    expect(st).toHaveProperty('jobs');
    expect(st).toHaveProperty('crashes');
    expect(st).not.toHaveProperty('warmMs');   // 预热的字段也一起退掉，不留死字段
  });

  it('③ 行为：worker 仍支持 yin 任务（回退的是预热，不是功能）', () => {
    expect(WORKER).toContain("if (msg?.type === 'yin') {");
    expect(CLIENT).toContain('export function runYinAnalysisInWorker');
  });
});
