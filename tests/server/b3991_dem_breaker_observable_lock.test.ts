/**
 * B3991 — 端点级熔断（B3990）必须**可观测**：`/api/health.demProxy.endpointBreakRemainSec`
 *
 * 为什么：B3990 的收益是「上游全败时从 25s 降到 7ms」。但若运维看不到熔断剩余秒数，
 * 就无法区分「上游已经恢复」与「熔断窗口还没到期」—— 观测不到等于没有（B3791 口径）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { getDemEndpointBreakerState } from '../../server/routes/dem_proxy';
import { demProxyHealth } from '../../server/health_extra';

const HEALTH = fs.readFileSync('server/health_extra.ts', 'utf8');
const SMOKE = fs.readFileSync('scripts/smoke_prod.mjs', 'utf8');

describe('B3991 DEM 熔断可观测', () => {
  it('锁1：状态导出就位（未熔断时为 0，且阈值/窗口可读）', () => {
    const st = getDemEndpointBreakerState();
    expect(st.breakRemainSec).toBe(0); // 测试进程内未触发
    expect(st.failStreak).toBeGreaterThanOrEqual(0);
    expect(st.threshold).toBeGreaterThan(0);
    expect(st.windowSec).toBeGreaterThan(0);
  });

  it('锁2：/api/health.demProxy 透出四个字段（源码契约；生产由 smoke_prod 实测）', () => {
    // 注意：`demProxyHealth()` 内部用 CJS `require`（生产 dist 是 CJS 包），在 vitest 的 ESM 下会落到 catch ⇒ null。
    // 因此这里锁**源码契约**，真实响应由 `smoke_prod` 的 health 子字段检查（锁3）在生产验证。
    for (const k of ['endpointBreakRemainSec', 'endpointFailStreak', 'endpointBreakThreshold', 'endpointBreakWindowSec']) {
      expect(HEALTH, `${k} 未透出`).toContain(k);
    }
    expect(HEALTH).toContain('br?.breakRemainSec ?? 0'); // 未熔断时必须给 0 而不是省略字段
    void demProxyHealth;
  });

  it('锁3：smoke_prod 的 health 契约把新子字段列为必需（防止改名后静默失去判据）', () => {
    expect(SMOKE).toContain('demProxy.endpointBreakRemainSec');
    expect(HEALTH).toContain('getDemEndpointBreakerState');
  });
});
