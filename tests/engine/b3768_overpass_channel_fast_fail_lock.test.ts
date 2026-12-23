/**
 * B3768 — "通道级失败"与"这次查询失败"要分开
 *
 * 实测（2026-10-26 夜，Overpass 镜像全不可达）：一次阴宅分析 40.8s，日志里是
 * `Overpass 通道失败（HTTP 502）: 网络异常或查询超时（4 镜像：完整 0，网络错误 4）`——
 * 这是"所有镜像都不可达"的结论，再按半径/重试撞四五次只是把 10s 变 40s。
 */
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { fetchOSMWaterBodies, resetOsmFailureCooldownForTest, clearOsmInflightForTest, getOsmChannelCooldownState } from '../../src/engine/fengshui/dem_client';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/dem_client.ts'), 'utf8');

describe('B3768 通道级失败快速停链', () => {
  beforeEach(() => { resetOsmFailureCooldownForTest(); clearOsmInflightForTest(); });
  afterEach(() => { vi.unstubAllGlobals(); resetOsmFailureCooldownForTest(); });

  it('锁1（源码）：只认明确措辞（502 + 网络异常或查询超时 + 完整 0）', () => {
    expect(SRC).toContain('function isChannelLevelOverpassError(');
    expect(SRC).toContain("if (status !== 502) return false;");
    expect(SRC).toContain("e.includes('网络异常或查询超时（') && e.includes('完整 0')");
    expect(SRC).toContain('function markOsmChannelDead(');
    // 三个 prefix 一起冷却
    expect(SRC).toContain("for (const prefix of ['water', 'road', 'bridgetower'])");
  });

  /**
   * B4184 迁移：**能力不变，数字变了**。
   *
   * B3768 的原意是「通道级失败后**不再反复重试**」（修复前最坏 6 次：2 次重试 × 多级半径）。
   * B4181 加了 **half-open 探测**（冷却期内每 30s 放行 1 次真实探测，否则永远发现不了恢复）
   * ⇒ 单次调用里可能出现 **1 次原请求 + 1 次探测**。
   * 断言从 `toBe(1)` 改为 `≤ 2`，并额外断言**远小于修复前的 6**。
   */
  it('锁2（行为）：首个 502 通道级失败后不反复重试（出站 ≤2 次＝原请求＋最多一次探测，且三个 prefix 全进冷却）', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1;
      return new Response(JSON.stringify({ error: '网络异常或查询超时（4 镜像：完整 0，网络错误 4）' }), { status: 502 });
    }));
    const r = await fetchOSMWaterBodies(34.31, 109.31, 2000);
    expect(r).toBeNull();
    // 修复前 = 2 次重试 × 多级半径（实测最坏 6 次）；B4181 half-open 后最多 +1 次探测
    expect(calls).toBeGreaterThanOrEqual(1);
    expect(calls).toBeLessThanOrEqual(2);
    expect(calls).toBeLessThan(6);
    const st = getOsmChannelCooldownState();
    expect(Object.keys(st.failedUntil).sort()).toEqual(['bridgetower', 'road', 'water']);
  }, 60000);

  it('锁3（行为）：非通道级 502（如单镜像 504）仍走原重试链', async () => {
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1;
      return new Response(JSON.stringify({ error: 'Overpass 服务异常 (HTTP 504)，4 镜像：完整 0，HTTP 错误 4' }), { status: 502 });
    }));
    const r = await fetchOSMWaterBodies(34.32, 109.32, 2000);
    expect(r).toBeNull();
    expect(calls).toBeGreaterThan(1);   // 仍重试（不许把瞬时故障当通道死亡）
    expect(Object.keys(getOsmChannelCooldownState().failedUntil)).toEqual(['water']);
  }, 60000);
});
