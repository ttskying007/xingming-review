/**
 * B3766 — 通道整体不可用时，每个查询都重烧一遍完整重试链
 *
 * 实测（2026-10-26 晚 Overpass 镜像大面积不可达）：一次阴宅分析 **81s**
 * —— 扇出 40.1s + 扇出之后逐候选点取数又 40.7s，而日志里只有一句
 * `Overpass 通道失败（HTTP 502）: 网络异常或查询超时（4 镜像：完整 0，网络错误 4）`。
 * 「这个通道现在不通」是通道属性，不是某个经纬度的属性 → 失败后按 prefix 冷却。
 */
import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = fs.readFileSync(path.join(process.cwd(), 'src/engine/fengshui/dem_client.ts'), 'utf8');

describe('B3766 OSM 通道冷却', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  it('锁1（源码）：失败记冷却、冷却期内直接返回 null、且冷却有上限不是永久', () => {
    expect(SRC).toContain('OSM_FAIL_COOLDOWN_MS');
    expect(SRC).toContain('OSM_CHANNEL_FAILED_UNTIL.set(');
    expect(SRC).toContain('osmChannelInCooldown(');
    expect(SRC).toContain('getOsmChannelCooldownState');
    // 冷却到期必须能恢复（不许永久关闭）—— B4181 迁移：不锁字面量，锁"到点删除 + 返回 false"这个能力
    // （原断言写死 `if (Date.now() >= until)`；B4181 引入 `const now` 后字面量变化，能力不变）
    const cd = SRC.slice(SRC.indexOf('function osmChannelInCooldown'), SRC.indexOf('function osmChannelInCooldown') + 1600);
    expect(cd).toMatch(/>= until\)[\s\S]{0,120}OSM_CHANNEL_FAILED_UNTIL\.delete\(prefix\)/);
    expect(cd).toMatch(/OSM_CHANNEL_FAILED_UNTIL\.delete\(prefix\); return false;/);
  });

  it('锁2（行为）：第一次失败后，第二个不同坐标不再出站（只烧一次重试链）', async () => {
    const mod = await import('../../src/engine/fengshui/dem_client');
    mod.resetOsmFailureCooldownForTest();
    mod.clearOsmInflightForTest();
    let calls = 0;
    vi.stubGlobal('fetch', vi.fn(async () => {
      calls += 1;
      return new Response('{"error":"网络异常或查询超时（4 镜像：完整 0，网络错误 4）"}', { status: 502 });
    }));
    const r1 = await mod.fetchOSMWaterBodies(34.30, 109.30, 2000);
    const callsAfterFirst = calls;
    expect(r1).toBeNull();
    expect(callsAfterFirst).toBeGreaterThan(0);
    // 不同坐标（缓存键不同）→ 修复前会再烧一遍重试链
    const r2 = await mod.fetchOSMWaterBodies(34.50, 109.50, 2000);
    expect(r2).toBeNull();
    expect(calls).toBe(callsAfterFirst);          // 关键：冷却期内零出站
    expect(mod.getOsmChannelCooldownState().failedUntil.water).toBeGreaterThan(Date.now());
    mod.resetOsmFailureCooldownForTest();
  }, 60000);

  it('锁3（行为）：成功结果不受冷却影响（有缓存/有数据时照常返回）', async () => {
    const mod = await import('../../src/engine/fengshui/dem_client');
    mod.resetOsmFailureCooldownForTest();
    mod.clearOsmInflightForTest();
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({
      elements: [{ type: 'way', id: 7, tags: { natural: 'water', name: '河' }, geometry: [{ lat: 34.4, lon: 109.4 }, { lat: 34.401, lon: 109.401 }] }],
    }), { status: 200, headers: { 'content-type': 'application/json' } })));
    const a = await mod.fetchOSMWaterBodies(34.4001, 109.4001, 2000);
    expect(Array.isArray(a) && a.length).toBeGreaterThan(0);
    // 成功不应写入冷却
    expect(mod.getOsmChannelCooldownState().failedUntil.water).toBeUndefined();
    mod.resetOsmFailureCooldownForTest();
  }, 60000);
});

describe('B3766 冷却可观测', () => {
  it('锁4：/api/health 暴露 osmChannel（含 cooldownMs / failedUntil / skipped）', async () => {
    const { osmChannelHealth } = await import('../../server/health_extra');
    const h = osmChannelHealth();
    // 模块没被加载过时允许 null（require 失败路径），但一旦拿到就必须有这三项
    if (h !== null) {
      expect(typeof h.cooldownMs).toBe('number');
      expect(typeof h.skipped).toBe('number');
      expect(typeof h.failedUntil).toBe('object');
    }
    const srv = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    expect(srv).toContain('osmChannel: osmChannelHealth()');
  });
});
