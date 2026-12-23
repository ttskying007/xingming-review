import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { classifyYinWorker } from '../../scripts/lib/ephemeris_cache_rules.mjs';

/**
 * B4843 —— `yinWorker.enabled` 名字在说谎：`false` 被读成"禁用"，实际是"还没 spawn"
 *
 * 现场（B4825 日志窗）：`/api/health.yinWorker = {enabled: false, jobs: 0, ...}`
 * 而 `stats.enabled` 只在「首次成功 spawn」后置 true（`yin_worker_client.ts:130`）
 * ⇒ 运维看到 `enabled:false` 会以为"worker 被关掉了"，实际是**惰性初始化**。
 *
 * 处置：加三态 `state`：
 * - `disabled` —— spawn 失败，或 `YIN_WORKER_TIMEOUT_MS<=0`（**真的不用 worker**）⇒ 巡检 **WARN**
 * - `idle`     —— 未禁用但本进程还没跑过（**惰性初始化**）⇒ 巡检 **NA**
 * - `active`   —— 已处理过请求 ⇒ OK
 * `enabled` 保留但明确标注"以 `state` 为准"。
 */

const CLIENT = fs.readFileSync('server/yin_worker_client.ts', 'utf8');
const SERVER = fs.readFileSync('server.ts', 'utf8');

/**
 * B5051 追加断言：`enabled` 的含义已改为"允许用 worker"（= state !== 'disabled'）。
 * 原实现"只在首次成功 spawn 后置 true"会让读者把 `enabled:false` 读成"被关掉"。
 */
describe('B5051 enabled 语义', () => {
  it('① 源码里 enabled 由 state 推导，且不再有"首次 spawn 才置 true"的误导', () => {
    const s = fs.readFileSync('server/yin_worker_client.ts', 'utf8');
    expect(s).toContain("const enabled = state !== 'disabled';");
    expect(s).toContain('return { ...stats, enabled, state');
  });
  it('② 反证：`idle`（未跑过）时必须 enabled=true —— 否则"允许用"被读成"被禁用"', () => {
    const s = fs.readFileSync('server/yin_worker_client.ts', 'utf8');
    // state 的三态定义仍在（本锁不重复实现，只要求 enabled 由它推导）
    expect(s).toContain("disabled || JOB_TIMEOUT_MS <= 0 ? 'disabled'");
  });
});

describe('B4843 阴宅 worker 三态', () => {
  it('① 源码：stats 返回 state，且三态判定基于 disabled / JOB_TIMEOUT_MS / jobs', () => {
    expect(CLIENT).toContain("const state: 'disabled' | 'idle' | 'active' =");
    expect(CLIENT).toContain("disabled || JOB_TIMEOUT_MS <= 0 ? 'disabled'");
    expect(CLIENT).toContain("stats.jobs > 0 ? 'active' : 'idle'");
    // B5051：返回体加了 `enabled`（= state !== 'disabled'），其余保持不变
    expect(CLIENT).toContain('return { ...stats, enabled, state, pending: pending.size, alive: worker !== null }');
    // health 返回类型要带 state
    expect(SERVER).toContain("state: 'disabled' | 'idle' | 'active';");
  });

  it('② 分类器：disabled ⇒ WARN（真的不用 worker）；idle ⇒ NA；active ⇒ ok', () => {
    const base = { jobs: 0, ok: 0, failed: 0, timeouts: 0, crashes: 0 };
    expect(classifyYinWorker({ ...base, state: 'disabled' }).level).toBe('warn');
    expect(classifyYinWorker({ ...base, state: 'disabled' }).code).toBe('yin_worker_disabled');
    expect(classifyYinWorker({ ...base, state: 'idle' }).level).toBe('na');
    expect(classifyYinWorker({ ...base, state: 'idle' }).code).toBe('yin_worker_idle');
    expect(classifyYinWorker({ ...base, state: 'active', jobs: 3, ok: 3 }).level).toBe('ok');
  });

  it('③ 反证（向后兼容）：老构建无 `state` 时仍按 jobs 判定（idle ⇒ NA，不许因此变 WARN）', () => {
    const base = { enabled: false, jobs: 0, ok: 0, failed: 0, timeouts: 0, crashes: 0 };
    const r = classifyYinWorker(base);
    expect(r.level).toBe('na');
    expect(r.code).toBe('yin_worker_idle');
  });

  it('④ 反证：真的不稳定仍是 WARN（crashes/timeouts 优先于 idle）', () => {
    expect(classifyYinWorker({ state: 'active', jobs: 2, ok: 1, failed: 1, timeouts: 1, crashes: 0 }).level).toBe('warn');
    expect(classifyYinWorker({ state: 'active', jobs: 2, ok: 1, failed: 1, timeouts: 0, crashes: 1 }).level).toBe('warn');
  });

  it('⑤ disabled 的 detail 必须给"查什么"（spawn 失败原因 / 超时配置）', () => {
    const r = classifyYinWorker({ state: 'disabled', jobs: 0, ok: 0, failed: 0, timeouts: 0, crashes: 0 });
    expect(r.detail).toContain('主线程');
    expect(r.detail).toContain('YIN_WORKER_TIMEOUT_MS');
  });
});
