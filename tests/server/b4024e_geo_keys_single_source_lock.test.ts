/**
 * B4024e — 高德 key 候选路径**单一真源** + `configWarnings` 不误报
 *
 * 实测根因：`/api/health.configWarnings` 一直报 `geo_keys_missing`，而本机
 * `server/data/geo_keys.json` **有 1 个 key**（反向地理编码走 amap 成功路径）。
 * 两条缺陷叠加：
 *   ① `tile_proxy.geoKeysCandidates()` 缺 `server/data/geo_keys.json`（红线6 私有化后没同步）；
 *   ② `health_extra` 用 `require('./routes/tile_proxy.ts')` —— ESM/vitest 下不可用（老坑 B3991/B4011），
 *      测试里被 catch 吞掉 ⇒ 等于没测；dist(CJS) 里却能跑 ⇒ 「测试绿 + 线上误报」同时成立。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { geoKeysCandidates, amapKeysConfigured } from '../../server/routes/tile_proxy.ts';
import { healthConfigWarnings } from '../../server/health_extra.ts';

describe('B4024e 高德 key 单一真源', () => {
  const prev = process.env.GEO_KEYS_FILE;
  let tmp = '';
  beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'b4024e-'));
  });
  afterEach(() => {
    if (prev === undefined) delete process.env.GEO_KEYS_FILE;
    else process.env.GEO_KEYS_FILE = prev;
    fs.rmSync(tmp, { recursive: true, force: true });
  });

  it('锁1：回退链含 server/data（红线6 的正式位置），顺序 server/data → public → dist', () => {
    delete process.env.GEO_KEYS_FILE;
    const c = geoKeysCandidates().map((p) => p.split(path.sep).join('/'));
    expect(c[0]).toContain('server/data/geo_keys.json');
    expect(c[1]).toContain('public/geo_keys.json');
    expect(c[2]).toContain('dist/geo_keys.json');
  });

  it('锁2（行为·本机有 key）：server/data 存在 key ⇒ amapKeysConfigured() 为 true，且不再报警', () => {
    delete process.env.GEO_KEYS_FILE;
    const real = path.join(process.cwd(), 'server', 'data', 'geo_keys.json');
    if (!fs.existsSync(real)) return; // 别的环境没有该文件时跳过（不伪造结论）
    expect(amapKeysConfigured()).toBe(true);
    expect(healthConfigWarnings().some((w) => w.startsWith('geo_keys_missing'))).toBe(false);
  });

  it('锁3（行为·隔离）：GEO_KEYS_FILE 指向空文件 ⇒ 判定未配置且报警（不因本机有 key 而误判）', () => {
    const f = path.join(tmp, 'geo_keys.json');
    fs.writeFileSync(f, JSON.stringify({ amap: [] }), 'utf8');
    process.env.GEO_KEYS_FILE = f;
    expect(amapKeysConfigured()).toBe(false);
    expect(healthConfigWarnings().some((w) => w.startsWith('geo_keys_missing'))).toBe(true);
  });

  it('锁4（不许再用 require）：health_extra 里静态 import 真源函数', () => {
    const NL = String.fromCharCode(10);
    // 剥注释再扫（本仓老坑：注释里提到旧写法也会被抓 —— 本锁第一版就是这么假红的）
    const RAW = fs.readFileSync('server/health_extra.ts', 'utf8');
    const src = RAW.split(NL)
      .filter((l) => !l.trim().startsWith('//') && !l.trim().startsWith('*'))
      .join(NL);
    expect(src).not.toContain("require('./routes/tile_proxy.ts')");
    expect(src).not.toMatch(/require\s*\(/);
    // 现在是一个多行 import 块（B4024e 把三个 require 一起改成静态 import）
    expect(src).toContain("} from './routes/tile_proxy.ts'");
    expect(src).toContain('amapKeysConfigured,');
    expect(src).toContain('elevationSourceStatus,');
    expect(src).toContain('tiandituThrottleStatus,');
    expect(src).toContain('tileServeStats,');
    expect(RAW).toContain('B4024e'); // 批次留痕在注释里（剥注释后自然没有）
  });
});
