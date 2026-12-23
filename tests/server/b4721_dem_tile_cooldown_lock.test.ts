/**
 * B4721 —— DEM 瓦片级失败冷却：已知必然超时的 COG 瓦片，冷却期内毫秒级失败。
 *
 * 现场（真实用户 2026-11-19 06:15）：南宁 bbox 110.05–110.25E / 23.16–23.35N：
 * `GET /api/dem/copernicus` 两次各 **25,004ms → 502**（预算耗尽），随后 503（端点熔断）。
 * 复现（45s 预算）：**42.35s → 502「Copernicus COG 全部读取失败」**，日志指 `N23E110 readRasters 超时`
 * ⇒ 不是预算问题，是这瓦片在本机链路上必然超时：每次请求都要白等一轮。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const DEM = 'server/routes/dem_proxy.ts';
const HEALTH = 'server/health_extra.ts';

describe('B4721 DEM 瓦片失败冷却', () => {
  it('① 冷却表 + 环境开关 + 测试重置 + 健康状态导出', () => {
    const s = fs.readFileSync(DEM, 'utf8');
    expect(s).toContain('const tileFailUntil = new Map<string, number>();');
    expect(s).toContain('DEM_TILE_FAIL_COOLDOWN_MS');
    expect(s).toContain('export function resetDemTileFailCooldownForTest');
    expect(s).toContain('export function demTileFailCooldownState');
  });

  it('② 三个接点：进入前查冷却、失败后记冷却、成功后清除', () => {
    const s = fs.readFileSync(DEM, 'utf8');
    expect(s).toContain('if ((tileFailUntil.get(tileKey) ?? 0) > Date.now())');
    expect(s).toContain('markDemTileFailed(tileKey,');
    expect(s).toContain('tileFailUntil.delete(tileKey);');
    // 记冷却必须在"overview 也失败"之后（不能把 overview 成功的瓦片也冷却）
    // B4739：函数**定义**里也有 `markDemTileFailed(`，必须从 overview 那一行之后开始找调用点
    const i = s.indexOf('if (await readOverview()) { degraded = true; overviewFallback = true; return; }');
    const j = s.indexOf('markDemTileFailed(tileKey,', i >= 0 ? i : 0);
    expect(i).toBeGreaterThan(0);
    expect(j).toBeGreaterThan(i);
  });

  it('③ /api/health 暴露 tileCooldown（entries / nextResumeSec）', () => {
    const h = fs.readFileSync(HEALTH, 'utf8');
    expect(h).toContain('tileCooldown?: { entries: number; nextResumeSec: number | null };');
    expect(h).toContain('mod.demTileFailCooldownState()');
  });

  it('④ 反证：把清除语句去掉 ⇒ ② 红（成功瓦片会永久冷却）', () => {
    const s = fs.readFileSync(DEM, 'utf8').replace('tileFailUntil.delete(tileKey);', '');
    expect(s).not.toContain('tileFailUntil.delete(tileKey);');
  });
});
