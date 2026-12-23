/**
 * B1316 永久测试：dem_proxy 请求级总预算 + readRasters 限时（日志驱动）
 * 语证：server/data/user_activity-20260918..21 实录 GET /api/dem/copernicus
 * 单请求最长 240s / POST /api/dem/elevation 82s——逐瓦片串行无请求级上限。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(__dirname, '../../server/routes/dem_proxy.ts'), 'utf-8');

describe('B1316 dem_proxy 请求级预算锁', () => {
  it('总预算与 readRasters 限时常量存在且注释含日志实录出处', () => {
    expect(src).toContain('REQUEST_TOTAL_BUDGET_MS');
    expect(src).toContain('READ_TIMEOUT_MS');
    expect(src).toContain('20260918-21 实录');
  });

  it('预算超时后部分覆盖返回并带 partial 标记（诚实化）', () => {
    expect(src).toContain('partial = true');
    // B3604：`partial` 的语义扩为「预算超时 **或** 相交瓦片真的失败」——锁能力不锁字面
    expect(src).toMatch(/partial: \(partial \|\| failedTiles\.length > 0\) \|\| undefined/);
    // B3788：`coverage` 扩展为「tilesOk + failed + emptyWindow = tilesTotal」的互斥穷尽口径，
    // 且预算耗尽跳过的瓦片要计入 failed/timedOut（旧字面量 `failed: failedTiles.length` 已废）
    expect(src).toContain('tilesTotal: tilesOk + failedNeeded.length + emptyWindowNeeded.length,');
    expect(src).toContain('complete: gridCoverage.failed === 0,');
    expect(src).toContain('timedOutTiles.push(tileKey);');
  });

  it('readRasters 限时以 Promise.race 包裹（失败跳过该瓦片不中断整请求）', () => {
    expect(src).toContain("reject(new Error('readRasters 超时'))");
    expect(src.indexOf('Promise.race')).toBeGreaterThan(-1);
    expect(src).toContain('readRasters 失败/超时');
  });

  it('B1454：竞速限时收敛到剩余请求预算（readTimeoutFor），保证总响应 ≤ 90s+ε', () => {
    // 0924 实录：单请求 104s——预算 90s 后仍被已开扇 readRasters 的 20s 固定限时拖超
    expect(src).toContain('readTimeoutFor');
    expect(src).toContain('Math.min(READ_TIMEOUT_MS, requestDeadline - Date.now())');
    // race 内必须用收敛后的动态限时，不得再用固定 READ_TIMEOUT_MS
    expect(src).toContain('readTimeoutFor()');
  });
});
