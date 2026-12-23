/**
 * B3705 锁：**瓦片成败要能核验**（观察清单里"瓦片全 200"以前无法验证）
 *
 * 由来：活动日志把 `/api/tiles` 列进 `NOISE_PATHS`（秒级频率不写盘），
 * 于是"今天瓦片有没有失败"只能翻 `prod.log` —— 而那里**只在 miss 时打**。
 * 结果 B3680 白班观察清单第 3 项"瓦片全 200"没有数据支撑。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { tileServeStats, resetTileCountersForTest, tiandituThrottleStatus } from '../../server/routes/tile_proxy.ts';
import { tileServeHealth } from '../../server/health_extra.ts';

describe('B3705 瓦片服务计数', () => {
  it('锁1：快照形状固定，可按层区分 ok/bad400/miss404/errors 与 upstreamMiss', () => {
    resetTileCountersForTest();
    const s = tileServeStats();
    // B4352：新增自解释别名 `cacheMissServed`（= upstreamMiss）——锁"必含项"，不锁"恰好三项"
    const keys = Object.keys(s).sort();
    expect(keys).toContain('byLayer');
    expect(keys).toContain('total');
    expect(keys).toContain('upstreamMiss');
    expect(keys).toContain('cacheMissServed');
    expect(s.cacheMissServed).toBe(s.upstreamMiss);
    expect(s.total).toBe(0);
    expect(s.byLayer).toEqual({});
  });

  it('锁2：计数是**进程内只读**（不含凭据、不联网、不写盘）', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'server', 'routes', 'tile_proxy.ts'), 'utf8');
    expect(src).toContain('export function tileServeStats');
    expect(src).toMatch(/const tileCounters = new Map/);
    // 计数逻辑里不许出现写文件
    const block = src.slice(src.indexOf('interface TileCounter'), src.indexOf('function tileHandler'));
    expect(block).not.toMatch(/writeFile|appendFile|createWriteStream/);
  });

  it('锁3：三个出口都计数（400 / 404 upstream fail / 200）', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'server', 'routes', 'tile_proxy.ts'), 'utf8');
    const h = src.slice(src.indexOf('function tileHandler'), src.indexOf('// 地理编码代理'));
    expect(h).toContain('counter.bad400 += 1');
    expect(h).toContain('counter.miss404 += 1');
    expect(h).toContain('counter.ok += 1');
    expect(h).toContain('counter.upstreamMiss += 1');
  });

  it('锁4：/api/health.tiles 已接线，且**不参与判定**（verify:prod 不许因它红）', () => {
    const s = tileServeHealth();
    expect(s).not.toBeNull();
    const src = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    expect(src).toContain('tiles: tileServeHealth()');
    const verify = fs.readFileSync(path.join(process.cwd(), 'scripts', 'verify_prod.mjs'), 'utf8');
    expect(verify).not.toContain('tileServeHealth');
    expect(verify).not.toContain('health.tiles');
  });

  it('锁5：与节流状态是两个不同维度（节流=上游节奏，计数=服务结果）', () => {
    const a = tiandituThrottleStatus();
    const b = tileServeStats();
    expect(a).toHaveProperty('minIntervalMs');
    expect(b).toHaveProperty('byLayer');
  });
});
