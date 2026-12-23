/**
 * B1629 永久锁：天地图出站节流（QPS 限制+WAF 拦截指数退避）
 * 源码结构锁（先例：b1199/b1201 等）：节流器挂接+参数落锁+退避语义。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';

const SRC = readFileSync('server/routes/tile_proxy.ts', 'utf-8');
// B3701：节流状态快照（读默认间隔用）
import { tiandituThrottleStatus as srcStatus } from '../../server/routes/tile_proxy.ts';

describe('B1629 天地图节流锁', () => {
  it('锁1 节流器挂接 fetchTileRaw（冷却跳过+响应打点）', () => {
    expect(SRC).toContain('isTiandituUrl(url) && !(await tiandituAcquire(url))');
    expect(SRC).toContain('tiandituRecord(url, resp.status)');
  });

  it('锁2 QPS 节流参数落锁（100ms 间隔≈10QPS/host）', () => {
    // B3701：间隔改为可配置（默认仍 100ms）——锁"默认值不变"而不是锁写法
    expect(SRC).toContain('process.env.TIANDITU_MIN_INTERVAL_MS ?? 100');
    expect(srcStatus().minIntervalMs).toBe(100);
    expect(SRC).toContain('TIANDITU_BASE_COOLDOWN_MS = 60_000');
    expect(SRC).toContain('TIANDITU_MAX_COOLDOWN_MS = 600_000');
  });

  it('锁3 418/403 识别+WAF 退避语义（指数退避+2xx 清零）', () => {
    expect(SRC).toContain('if (status === 418 || status === 403)');
    expect(SRC).toContain('2 ** (st.consecutiveRejects - 1)');
    expect(SRC).toContain('st.consecutiveRejects = 0;');
  });

  it('锁4b 418 WAF 事件 ID 诊断在档（B1630：IP 级拦截非 key 问题）', () => {
    expect(SRC).toContain('天地图 WAF 拦截（IP 级，非 key 问题）事件ID');
    expect(SRC).toContain('TILE_OUTBOUND_PROXY_URL');
  });

  it('锁4 每 host 排队串行（消并发尖峰）+作用域限定', () => {
    expect(SRC).toContain('const tiandituHostState = new Map<string, TiandituHostState>();');
    expect(SRC).toContain('.tianditu.gov.cn/');
    expect(SRC).toContain('仅作用于 *.tianditu.gov.cn');
  });
});
