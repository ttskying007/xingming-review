/**
 * B4232 — **worker 回收后首个请求不该替我们付冷启动**
 *
 * ## 现场（2026-11-10）
 * `generateComprehensiveReport` **冷 1,061ms / 暖 174–175ms** —— `[perf] bazi综合报告` 在生产段里
 * 804ms/次，几乎全是**首调用**的懒加载 + JIT。
 * 而 `warmEnginePool()` 的注释写着「**只加载模块，不做计算**」，且 `ENGINE_WORKER_MAX_JOBS=20`
 * 回收后新 worker 是冷的 ⇒ **每 20 个任务就有一个用户请求替我们付这 ~1 秒**。
 *
 * ## 处置
 * worker 支持 `{ type: 'warm' }`：跑一次最小真实链（排盘 + 评分 + 综合报告）再回 `{ type:'warmed', ms }`。
 * 主线程 spawn 后**立即**发，不占队列、不算任务数（`jobsPerWorker` 不动）、失败只留痕。
 * 完成数/耗时/失败原因进 `enginePoolStats()`（`/api/health.enginePool`），"预热没预热"可查。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const WORKER = readFileSync(new URL('../../server/engine_worker.ts', import.meta.url), 'utf8');
const POOL = readFileSync(new URL('../../server/engine_pool.ts', import.meta.url), 'utf8');

describe('B4232 锁1：worker 侧支持 warm', () => {
  it('收到 {type:"warm"} 就跑最小真实链并回 warmed', () => {
    // B4234 迁移：warm 消息带 depth（'bazi' | 'full'），不再是无参调用；**能力不变**（跑真实链 + 回 warmed）
    expect(WORKER).toMatch(/if \(msg\?\.type === 'warm'\) \{ runWarmup\(/);
    expect(WORKER).toContain('function runWarmup(depth');
    expect(WORKER).toMatch(/parentPort\?\.postMessage\(\{ type: 'warmed', ms: Date\.now\(\) - t0/);
  });

  it('预热链覆盖真正的热点（排盘 → 评分 → 综合报告），不是只 import', () => {
    const body = WORKER.slice(WORKER.indexOf('function runWarmup('), WORKER.indexOf("parentPort?.on('message'"));
    expect(body).toContain('calculateBazi(');
    expect(body).toContain('calculateBaziScoring(');
    expect(body).toContain('generateComprehensiveReport(');
  });

  it('用静态 import（`require()` 在 ESM/vitest 下不可用，B4025 闸门）', () => {
    expect(WORKER).toContain("import { calculateBazi } from '../src/engine/bazi/bazi_engine.ts';");
    expect(WORKER).not.toContain("require('./src/engine/bazi");
  });
});

describe('B4232 锁2：池子侧接线与可观测', () => {
  it('spawn 后立即 requestWarm（不等第一个任务）', () => {
    // B4234 迁移：requestWarm 带 depth，消息体也带 depth；**能力不变**（spawn 后立即发）
    expect(POOL).toMatch(/requestWarm\(w, warmDepth\)/);
    expect(POOL).toMatch(/w\.postMessage\(\{ type: 'warm', depth \}\)/);
    const spawnAt = POOL.indexOf('function spawnWorker(file: string)');
    const warmAt = POOL.indexOf('requestWarm(w', spawnAt);
    expect(warmAt).toBeGreaterThan(spawnAt);
  });

  it('warmed 消息单独处理：不算任务、不影响 pending', () => {
    const at = POOL.indexOf("if (msg?.type === 'warmed')");
    const idCheck = POOL.indexOf('if (typeof msg?.id !== \'number\') return;', at);
    expect(at).toBeGreaterThan(-1);
    expect(idCheck).toBeGreaterThan(at);            // warmed 必须在 id 检查之前返回
    expect(POOL.slice(at, idCheck)).toContain('return;');
  });

  it('可观测：warmed 计数 / 最近耗时 / 失败原因进 stats', () => {
    expect(POOL).toContain('warmed?: number');
    expect(POOL).toContain('lastWarmMs?: number | null');
    expect(POOL).toContain('lastWarmError?: string');
    expect(POOL).toContain("stats.warmed = (stats.warmed ?? 0) + 1;");
  });

  it('预热失败不许抛（不影响服务）', () => {
    expect(POOL).toContain('} catch { /* 预热失败不影响服务 */ }');
    // 失败原因由**池子**记账（worker 只负责上报 error 字段）
    expect(POOL).toContain("if (msg.error) stats.lastWarmError = String(msg.error).slice(0, 200);");
    expect(WORKER).toContain("parentPort?.postMessage({ type: 'warmed', ms: Date.now() - t0, error:");
  });
});
