/**
 * B4088 — 缓存旁路开关（B4087 的遗留）
 *
 * "同地块两条件"实验做不了，根因是服务端 `fengshuiCache` 必然命中。
 * 设计取舍：用**进程级环境变量** `FS_NO_CACHE=1` 而非 URL 参数 ——
 * URL 参数会被外部请求滥用（每次绕过 = 每次全量算 5–16s）。
 */
import { describe, it, expect, afterEach } from 'vitest';
import fs from 'node:fs';
import { isFengshuiCacheBypassed } from '../../server/fengshui_cache';

const SERVER = fs.readFileSync('server.ts', 'utf8');
const orig = process.env.FS_NO_CACHE;
afterEach(() => {
  if (orig === undefined) delete process.env.FS_NO_CACHE; else process.env.FS_NO_CACHE = orig;
});

describe('B4088 缓存旁路', () => {
  it('锁1：默认关闭', () => {
    delete process.env.FS_NO_CACHE;
    expect(isFengshuiCacheBypassed()).toBe(false);
  });

  it('锁2：`FS_NO_CACHE=1` 才打开（其它值不算）', () => {
    process.env.FS_NO_CACHE = '1';
    expect(isFengshuiCacheBypassed()).toBe(true);
    process.env.FS_NO_CACHE = 'true';
    expect(isFengshuiCacheBypassed()).toBe(false);
  });

  it('锁3：所有 get 站点都接了旁路（4 处，一处不落）', () => {
    const bypassed = (SERVER.match(/isFengshuiCacheBypassed\(\) \? null : fengshuiCache\.get\(/g) || []).length;
    const plain = (SERVER.match(/const cached = fengshuiCache\.get\(/g) || []).length;
    expect(plain).toBe(0);
    expect(bypassed).toBeGreaterThanOrEqual(4);
  });

  it('锁4：/api/health 暴露 bypass 状态（否则实验实例看起来和普通实例一样）', () => {
    expect(SERVER).toContain('bypass: isFengshuiCacheBypassed()');
  });

  it('锁5（安全）：不提供 URL 参数形式的旁路（防外部滥用）', () => {
    expect(SERVER).not.toContain('noCache');
    expect(SERVER).not.toContain('no_cache');
  });
});
