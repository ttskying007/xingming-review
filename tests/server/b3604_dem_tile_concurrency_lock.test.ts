/**
 * B3604 锁：DEM 瓦片**有界并发** + 覆盖率**不许假警报**
 *
 * 证据（真实用户最慢请求全在 `/api/dem/copernicus`：10-20 20.6s、10-22 **77s/73s/93s**，多次 502）。
 * 本地冷缓存 A/B（同一 bbox、同一网格，只改 `DEM_TILE_CONCURRENCY`）：
 *   · 小 bbox（4 个相交瓦片）：串行 7,486ms → 并发 3 7,010ms → 并发 6 6,867ms（收益有限，说明瓶颈不是解码）
 *   · 大 bbox（2°，跨多瓦片）：串行 **42,546ms** → 并发 3 **26,330ms** → 并发 6 **19,635ms**（结果像素一致）
 * → 瓶颈是「瓦片数 × 单瓦片出站往返」，所以按 B3573 的同一原则做**有界并发**（默认 3，上限 6）。
 *
 * 另修一个**数据质量**问题：首版把"候选瓦片"全算进分母，于是 9 个候选里 5 个其实落在量化 bbox 之外，
 * 被记成失败 → 完整数据被标 `partial:true`。**假警报比不报更糟**（寻龙点穴会以为地形缺块）。
 * 现在只统计**与 bbox 真正相交**的瓦片（`tileKeyIntersectsBbox`），失败瓦片再补一轮重试。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { tileKeyIntersectsBbox } from '../../server/routes/dem_proxy.ts';

const ROOT = process.cwd();
const SRC = fs.readFileSync(path.join(ROOT, 'server', 'routes', 'dem_proxy.ts'), 'utf8');

describe('B3604 DEM 瓦片并发与覆盖率', () => {
  it('锁1：瓦片键与 bbox 相交判定（边界外不算、跨边界算重叠）', () => {
    const key = (lat: string, lng: string) => `Copernicus_DSM_COG_10_${lat}_00_${lng}_00_DEM/Copernicus_DSM_COG_10_${lat}_00_${lng}_00_DEM.tif`;
    // 瓦片 [25,26]×[103,104] 与 bbox [103.2,25.1,103.8,25.7] 相交
    expect(tileKeyIntersectsBbox(key('N25', 'E103'), [103.2, 25.1, 103.8, 25.7])).toBe(true);
    // 同 bbox 与相邻瓦片 [26,27]×[103,104] 只在边界相切 → 不算相交（这正是首版假报警的来源）
    expect(tileKeyIntersectsBbox(key('N26', 'E103'), [103.2, 25.1, 103.8, 25.7])).toBe(false);
    expect(tileKeyIntersectsBbox(key('N25', 'E104'), [103.2, 25.1, 103.8, 25.7])).toBe(false);
    // 南半球/西经符号不能被忽略
    // B3788：度带号 = floor（实测 S25 → [-25,-24]、W070 → [-70,-69]，见 dem_proxy 注释）。
    // 旧断言按 `S25 → [-26,-25]` 写，编码的正是被修掉的那个 off-by-one。
    expect(tileKeyIntersectsBbox(key('S26', 'W104'), [-103.8, -25.7, -103.2, -25.1])).toBe(true);
    expect(tileKeyIntersectsBbox(key('S25', 'W103'), [-103.8, -25.7, -103.2, -25.1])).toBe(false);
    expect(tileKeyIntersectsBbox(key('N25', 'W103'), [-103.8, -25.7, -103.2, -25.1])).toBe(false);
    // 无法解析的键保守算相交（宁可多算不漏报）
    expect(tileKeyIntersectsBbox('garbage', [0, 0, 1, 1])).toBe(true);
  });

  it('锁2：并发上限受控（默认 3、范围 1..6），且逐批推进而不是全量并发', () => {
    expect(SRC).toContain('DEM_TILE_CONCURRENCY');
    expect(SRC).toContain('Math.min(6, Math.floor(n))');
    expect(SRC).toContain('for (let i = 0; i < tileKeyList.length; i += TILE_CONCURRENCY)');
    expect(SRC).toContain('await Promise.all(tileKeyList.slice(i, i + TILE_CONCURRENCY).map((k: string) => loadTile(k)))');
  });

  it('锁3：失败瓦片补一轮重试（仍受总预算约束，不许把慢请求拖成超时）', () => {
    const retryAt = SRC.indexOf('对失败瓦片**补一轮**');
    expect(retryAt).toBeGreaterThan(-1);
    const seg = SRC.slice(retryAt, retryAt + 700);
    expect(seg).toContain('Date.now() < requestDeadline');
    expect(seg).toContain('loadTile(k)');
  });

  it('锁4：覆盖率口径——只统计相交瓦片，失败才标 partial（假警报比不报更糟）', () => {
    // B3788：`complete` 改以「实际取到的块数」判定（预算耗尽跳过的瓦片也要算失败），
    // 失败清单不再等同于失败数（`gridCoverage.failed` 取两者较大值）
    // B3788 二轮：口径改为「ok + failed + emptyWindow = 相交总数」（互斥且穷尽），
    // 不再用 `Math.max(...)` 掩盖"既没成功也没失败"的瓦片
    // B3788 三轮：neededTiles 去重（tileKeyList 可能含重复 key），tilesTotal 统一用三方相加口径
    expect(SRC).toContain('const neededTiles = Array.from(new Set(tileKeyList.filter((k) => tileKeyIntersectsBbox(k, [qw, qs, qe, qn]))));');
    expect(SRC).toContain('const tilesTotal = gridCoverage.tilesTotal;');
    expect(SRC).toContain('const failedNeeded = Array.from(new Set(failedTiles.filter((k) => neededSet.has(k))));');
    expect(SRC).toContain('tilesTotal: tilesOk + failedNeeded.length + emptyWindowNeeded.length,');
    expect(SRC).toContain('complete: gridCoverage.failed === 0,');
    expect(SRC).toContain('partial: (partial || failedTiles.length > 0) || undefined');
    // 反证：不得再用"候选总数"当分母
    expect(SRC).not.toContain('coverage: { tilesOk, tilesTotal, complete: tilesOk >= tilesTotal }');
  });

  it('锁5：证据在库（A/B 数值 + 覆盖率实测）', () => {
    const ev = path.join(ROOT, 'docs', 'evidence', '_tmp_b3604_dem_tile_concurrency.json');
    expect(fs.existsSync(ev)).toBe(true);
    const j = JSON.parse(fs.readFileSync(ev, 'utf8'));
    expect(j.large_bbox.serial_ms).toBeGreaterThan(j.large_bbox.c3_ms);
    expect(j.large_bbox.c3_ms).toBeGreaterThan(j.large_bbox.c6_ms);
    expect(j.after_coverage_change.coverage.complete).toBe(true);
    expect(j.after_coverage_change.partial).toBeNull();
  });
});
