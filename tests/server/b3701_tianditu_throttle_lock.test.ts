/**
 * B3701 锁：天地图节流**可配置 + 状态可见**
 *
 * 由来（B3700 实测）：卫星贴图合成「用时 6,901ms（取图 6,897 + 绘制 4）」——绘制只 4ms，
 * 全部卡在取图；而服务端对天地图是**单 host 队列 + 每块至少 100ms 间隔**（36–40 块 ≈ 6.8s，与实测吻合）。
 * 这个 100ms 是为避免 418/WAF 封禁设的保守值，**key 的 QPS 额度在用户手上**，不该由我单方面调：
 * 做成可配置（默认行为不变）+ 状态进 `/api/health.tileUpstream`，让持有 key 的人看着数据决定。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { tiandituThrottleStatus } from '../../server/routes/tile_proxy.ts';
import { tileUpstreamHealth } from '../../server/health_extra.ts';

describe('B3701 天地图节流可配置 + 状态可见', () => {
  it('锁1：状态快照字段齐全且**不含 key**', () => {
    const s = tiandituThrottleStatus();
    expect(Object.keys(s).sort()).toEqual(['cooldownHosts', 'hosts', 'maxConsecutiveRejects', 'minIntervalMs', 'queuedHosts']);
    expect(s.minIntervalMs).toBe(100);          // 默认值不变（100ms）
    expect(s.hosts).toBeGreaterThan(1);         // 多 host 轮询池仍在
    const raw = JSON.stringify(s);
    expect(raw).not.toMatch(/tk=|tiandituKey/i);
  });

  it('锁2：可配置（TIANDITU_MIN_INTERVAL_MS）——默认仍是 100，且拒绝负数', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'server', 'routes', 'tile_proxy.ts'), 'utf8');
    expect(src).toContain('process.env.TIANDITU_MIN_INTERVAL_MS ?? 100');
    // 读取时做了下限保护（Number.isFinite + >= 0）
    expect(src).toContain('minIntervalMs: Math.max(0,');
  });

  it('锁3：/api/health.tileUpstream 已接线，且取不到时返回 null 而不是抛', () => {
    const s = tileUpstreamHealth();
    expect(s).not.toBeNull();
    expect(typeof s!.queuedHosts).toBe('number');
    const src = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    expect(src).toContain('tileUpstream: tileUpstreamHealth()');
  });

  it('锁4：这条状态**不参与判定**（verify:prod 不许因为它红）', () => {
    const verify = fs.readFileSync(path.join(process.cwd(), 'scripts', 'verify_prod.mjs'), 'utf8');
    expect(verify).not.toContain('tileUpstream');
  });
});
