/**
 * B3990 — DEM 端点级熔断：整请求全败时不再「每个新 bbox 都烧满 25s」
 *
 * 日志实证（2026-11-07 日志窗）：`/api/dem/copernicus` **502×6**，耗时 25.0 / 25.1 / 25.2 / 27.7s ——
 * 每次都打满 `DEM_REQUEST_BUDGET_MS`（25s）。原因：
 * - 单瓦片失败会累加 `netFailStreak` 并触发 30s 熔断（B526/B1001）；
 * - 但「**全部**瓦片都超时」时，出口是「预算耗尽 ⇒ `tileData.size === 0` ⇒ 502」，**这条路从不计数**
 *   ⇒ 跨 bbox（不同 key）时熔断永不打开 ⇒ 每个新区域都要再等 25 秒才拿到 502。
 *
 * 处置：新增**端点级**熔断（与单瓦片级不同粒度）
 * - 连续 `DEM_ENDPOINT_BREAK_THRESHOLD`（默认 2）次整请求全败 ⇒ 打开 `DEM_ENDPOINT_BREAK_MS`（默认 60s）；
 * - 窗口内新请求**立即 503 + Retry-After**（不烧预算）；
 * - 任一成功响应（含缓存命中 / serve-stale / 降级）⇒ `res.on('finish')` 归零。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SRC = fs.readFileSync('server/routes/dem_proxy.ts', 'utf8');

describe('B3990 DEM 端点级熔断', () => {
  it('锁1：状态与阈值就位（可 env 覆盖），且默认阈值 ≤ 2（全败代价是 25s，阈值不该高）', () => {
    expect(SRC).toContain('ENDPOINT_BREAK_THRESHOLD');
    expect(SRC).toContain('ENDPOINT_BREAK_MS');
    expect(SRC).toMatch(/DEM_ENDPOINT_BREAK_THRESHOLD \?\? 2/);
    expect(SRC).toMatch(/DEM_ENDPOINT_BREAK_MS \?\? 60_000/);
    expect(SRC).toContain('let endpointFailStreak = 0;');
    expect(SRC).toContain('let endpointBreakUntil = 0;');
  });

  it('锁2：入口在熔断窗口内**立即 503 + Retry-After**（不进入 COG 读取、不烧预算）', () => {
    const i = SRC.indexOf("demRouter.get('/api/dem/copernicus'");
    expect(i).toBeGreaterThan(-1);
    const body = SRC.slice(i, i + 4000);
    expect(body).toContain('const breakRemainMs = endpointBreakUntil - Date.now();');
    expect(body).toContain("res.set('Retry-After', String(Math.ceil(breakRemainMs / 1000)))");
    expect(body).toContain('res.status(503)');
    // 必须在参数校验之后、try 之前（否则参数错误也会被熔断吞掉）
    expect(body.indexOf('res.status(503)')).toBeLessThan(body.indexOf('let cacheKeyForStale'));
  });

  it('锁3：全败出口计数并开熔断；成功响应统一归零', () => {
    expect(SRC).toContain('endpointFailStreak += 1;');
    expect(SRC).toContain('endpointBreakUntil = Date.now() + ENDPOINT_BREAK_MS;');
    expect(SRC).toContain("res.on('finish', () => {");
    expect(SRC).toContain('if (res.statusCode < 400) endpointFailStreak = 0;');
  });

  it('锁4（反证）：全败出口仍在（未被熔断改写掉），且带 endpointFailStreak 供观测', () => {
    expect(SRC).toContain("error: 'Copernicus COG 全部读取失败'");
    // B4834 扩展了 502 响应体（加 failedTiles/timedOut/cooling/allCooling/cooldownResumeMs）
    // ⇒ 不再断言 `endpointFailStreak }` 的紧邻 `}`，改为「字段仍在响应体里」的能力断言
    expect(SRC).toMatch(/endpointFailStreak\s*[,}]/);
    // 熔断不是“永久拒绝”：窗口过后仍会重试（未把 502 改成永久 503）
    expect(SRC).toContain('breakRemainMs > 0');
  });
});
