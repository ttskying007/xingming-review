/**
 * B4234 — **预热要按"冷/暖差值"覆盖到真正贵的那几段**（开机 full / 回收 bazi）
 *
 * ## 冷/暖逐段实测（同进程两张盘，2026-11-10）
 * ```
 * calculateMonthlyTriggers  2,042 →   99   (−1,943ms ← 星历 972 个 JD)
 * runBazi                   1,575 → 1,010  (−565ms)
 * bazi综合报告              1,368 →  880   (−488ms)
 * 本命排盘                    190 →   63   (−127ms)
 * compileFullReport 总计     8,098 → 4,493  (−3,605ms)
 * ```
 * B4232 的预热只跑 bazi 三件套 ⇒ 盖不住星历/七政/紫微，开机后第一个用户请求仍要付 ~2s 的星历冷启动。
 *
 * ## 处置
 * `warm` 消息带 `depth`：
 * - **开机**：`ENGINE_WARM_DEPTH=full` 时跑完整 `compileFullReport`（实测预热 8,938ms，
 *   之后首个请求 `compile 4,787ms`，比冷启 8,098ms 省 3.5s）；默认仍 `bazi`（1,286ms，
 *   但首个请求仍付星历冷启动）——**因为 full 预热期间到达的请求要排队**（B3482 的教训）；
 * - **回收后（`drain()` → `spawnWorker` 默认）恒用 `bazi`**：那时新 worker 正等着接请求。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const WORKER = readFileSync(new URL('../../server/engine_worker.ts', import.meta.url), 'utf8');
const POOL = readFileSync(new URL('../../server/engine_pool.ts', import.meta.url), 'utf8');

describe('B4234 锁1：worker 支持两种深度', () => {
  it('warm 消息按 depth 分派；full 会跑完整 compileFullReport', () => {
    expect(WORKER).toContain("function runWarmup(depth: 'bazi' | 'full' = 'bazi'): void");
    expect(WORKER).toContain("if (depth === 'full') {");
    expect(WORKER).toContain('compileFullReport(\'1990-05-12 08:30:00\'');
    expect(WORKER).toContain("if (msg?.type === 'warm') { runWarmup(");
  });

  it('回传里带 depth（可核对"这一次是哪种深度"）', () => {
    expect(WORKER).toContain("type: 'warmed', ms: Date.now() - t0, depth");
  });

  it('bazi 深度仍覆盖三件套（弱深度不是空跑）', () => {
    const body = WORKER.slice(WORKER.indexOf('function runWarmup'), WORKER.indexOf("parentPort?.on('message'"));
    expect(body).toContain('calculateBazi(');
    expect(body).toContain('calculateBaziScoring(');
    expect(body).toContain('generateComprehensiveReport(');
  });
});

describe('B4234 锁2：池子侧——开机 full、回收 bazi', () => {
  it('spawnWorker 接受 depth，并透传给 requestWarm', () => {
    expect(POOL).toContain("function spawnWorker(file: string, warmDepth: 'bazi' | 'full' = 'bazi'): Worker | null {");
    expect(POOL).toContain('requestWarm(w, warmDepth);');
    expect(POOL).toContain("function requestWarm(w: Worker, depth: 'bazi' | 'full' = 'bazi'): void {");
  });

  it('warmEnginePool（开机）按 `ENGINE_WARM_DEPTH` 取深度，默认 bazi', () => {
    const at = POOL.indexOf('export function warmEnginePool()');
    const seg = POOL.slice(at, at + 1400);
    expect(seg).toContain("process.env.ENGINE_WARM_DEPTH === 'full' ? 'full' : 'bazi'");
    expect(seg).toContain('spawnWorker(file, bootDepth)');
    // 反证：不许再把 'full' 写死在开机路径（会把首个请求拖进 9s 预热队列）
    expect(seg).not.toContain("spawnWorker(file, 'full')");
  });

  it('反证：默认值必须是 bazi（回收后的按需 spawn 不许无声变成深预热）', () => {
    expect(POOL).toContain("warmDepth: 'bazi' | 'full' = 'bazi'");
  });
});
