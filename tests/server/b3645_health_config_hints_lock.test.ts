/**
 * B3645 锁：`/api/health` 要报出**可动作的配置缺口**（缺高德 key → 地名恒 404）
 *
 * 由来（B3637 实测）：`GET /api/geo/reverse` 每次白等 8s 再 404，根因是 `public/geo_keys.json`
 * **不存在**（仓库里只有 `.example`）→ 高德 key 列表为空；nominatim 本机又不通。
 * 这种"配置缺失"只在日志里表现为一串 404，得翻代码才明白；放进健康检查才能一眼看到。
 *
 * 本锁：①有 key → 不报警；②无 key → 报警且文案说清"缺什么、会降级成什么"；
 * ③`GEO_KEYS_FILE` 覆盖生效（测试隔离/私有部署）；④字段只读无凭据（不许把 key 本身写进响应）。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { geoKeysCandidates, amapKeysConfigured } from '../../server/routes/tile_proxy.ts';
import { healthConfigWarnings } from '../../server/health_extra.ts';

let tmpDir = '';

describe('B3645 健康检查配置缺口', () => {
  const prevEnv = process.env.GEO_KEYS_FILE;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3645-'));
    process.env.GEO_KEYS_FILE = path.join(tmpDir, 'geo_keys.json');
  });

  afterEach(() => {
    if (prevEnv === undefined) delete process.env.GEO_KEYS_FILE;
    else process.env.GEO_KEYS_FILE = prevEnv;
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it('锁1：没有任何 key 文件 → 判定未配置，且健康检查给出可动作的提示', () => {
    expect(amapKeysConfigured()).toBe(false);
    const w = healthConfigWarnings();
    expect(w.some((x) => x.startsWith('geo_keys_missing'))).toBe(true);
    expect(w.join(' ')).toContain('地名不显示'); // 说清"降级成什么"，不是含糊的"配置有误"
  });

  it('锁2：配了 key → 不再报警（不许永远报警）', () => {
    fs.writeFileSync(process.env.GEO_KEYS_FILE!, JSON.stringify({ amap: ['k-1234567890'] }), 'utf8');
    expect(amapKeysConfigured()).toBe(true);
    expect(healthConfigWarnings().some((x) => x.startsWith('geo_keys_missing'))).toBe(false);
  });

  it('锁3：GEO_KEYS_FILE 覆盖优先（私有部署/测试隔离不再依赖 cwd 布局）', () => {
    const cands = geoKeysCandidates();
    expect(cands[0]).toBe(process.env.GEO_KEYS_FILE);
    // B4024e：`GEO_KEYS_FILE` 现在的语义是**显式独占**（设了就只读它）——
    // 否则测试无法隔离（本机 server/data/geo_keys.json 存在会让「未配置」用例恒真/恒假）。
    expect(cands).toEqual([process.env.GEO_KEYS_FILE]);
    // 未设 env 时才走 cwd 回退链（server/data → public → dist）
    delete process.env.GEO_KEYS_FILE;
    const fallback = geoKeysCandidates();
    expect(fallback[0].split(path.sep).join('/')).toContain('server/data/geo_keys.json');
    expect(fallback.length).toBe(3);
    process.env.GEO_KEYS_FILE = cands[0];
  });

  it('锁4：凭据不外泄——提示文案里不许出现 key 值', () => {
    const secret = 'SECRET-AMAP-KEY-abc';
    fs.writeFileSync(process.env.GEO_KEYS_FILE!, JSON.stringify({ amap: [secret] }), 'utf8');
    const joined = healthConfigWarnings().join(' ');
    expect(joined).not.toContain(secret);
  });

  it('锁5：坏 JSON 不抛（健康检查不能因为配置文件坏了 500）', () => {
    fs.writeFileSync(process.env.GEO_KEYS_FILE!, '{ not json', 'utf8');
    expect(() => amapKeysConfigured()).not.toThrow();
    expect(() => healthConfigWarnings()).not.toThrow();
  });
});
