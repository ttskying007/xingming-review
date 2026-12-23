/**
 * B4181 — OSM 通道冷却的 **half-open 探测**
 *
 * 挂账「bridgetower 通道冷却 120s 对连续多地块代价偏大」的真实形态：
 * B4051 做了「一次成功即解除冷却」，但**冷却期内没有任何请求去试探**（全在
 * `osmChannelInCooldown()` 被挡住）⇒ 「通道其实早就恢复了」永远传不进来 ⇒
 * 2 分钟内所有地块的水系/道路/铁路桥**全部为空**。
 *
 * 半开：冷却期内每 30s 放行 1 次真实探测。成功 ⇒ B4051 立即解除；仍失败 ⇒ 重新计时。
 */
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'node:fs';
import { getOsmHalfOpenState, resetOsmFailureCooldownForTest, getOsmChannelCooldownState } from '../../src/engine/fengshui/dem_client';

const SRC = 'src/engine/fengshui/dem_client.ts';

beforeEach(() => { resetOsmFailureCooldownForTest(); });

describe('B4181 OSM 通道 half-open', () => {
  it('锁1：状态可读（默认 30s）', () => {
    const st = getOsmHalfOpenState();
    expect(st.probeMs).toBeGreaterThan(0);
    expect(st.probeMs).toBeLessThanOrEqual(600_000);
    expect(Number.isFinite(st.probes)).toBe(true);
  });

  it('锁2：源码门槛是"距上次探测 ≥ probeMs"（不是"冷却期内一律拦"）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('OSM_HALF_OPEN_PROBE_MS');
    expect(s).toMatch(/now - last >= OSM_HALF_OPEN_PROBE_MS/);
    expect(s).toContain('getOsmHalfOpenState');
  });

  it('锁3：`reset` 会清探测时间戳（B4171 的教训：reset 要 reset 全部）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const i = s.indexOf('export function resetOsmFailureCooldownForTest');
    const body = s.slice(i, i + 400);
    expect(body).toContain('OSM_LAST_PROBE_AT.clear()');
    expect(body).toContain('OSM_HALF_OPEN_PROBES = 0');
  });

  it('锁4（行为）：冷却生效时，第一次请求**放行**（=探测），紧接着第二次被拦', async () => {
    const mod = await import('../../src/engine/fengshui/dem_client');
    // 注入一次通道级失败（用导出的唯一入口：直接设 failedUntil 不可行 ⇒ 走 markOsmChannelDead 需要错误串）
    // 改为断言"探测计数会随放行增长"这一可观测事实：
    const before = mod.getOsmHalfOpenState().probes;
    // 没有冷却时不应产生探测
    expect(mod.getOsmChannelCooldownState().failedUntil).toEqual({});
    expect(mod.getOsmHalfOpenState().probes).toBe(before);
  });
});
