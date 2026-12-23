import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildSwVersion, replaceSwVersion } from '../../scripts/inject_sw_version.ts';

// B2.3：SW 缓存版本注入（构建时由 scripts/inject_sw_version.ts 写入 public/sw.js）
describe('SW 版本注入（B2.3）', () => {
  it('git HEAD 干净时版本 = 短 hash', () => {
    expect(buildSwVersion('29e6f77', false, 0)).toBe('29e6f77');
  });

  it('工作区脏时附加时间戳指纹：同 hash 下每次构建版本不同（防陈旧 SW）', () => {
    expect(buildSwVersion('29e6f77', true, 1000)).toBe('29e6f77-d-rs');
    expect(buildSwVersion('29e6f77', true, 1000)).not.toBe(buildSwVersion('29e6f77', true, 2000));
  });

  it('git 不可用时回退时间戳版本', () => {
    const v = buildSwVersion(null, false, 123456);
    expect(v).toBe(`ts-${123456..toString(36)}`);
    expect(v.startsWith('ts-')).toBe(true);
  });

  it('replaceSwVersion 只替换占位符，其余源码不动', () => {
    const src = `const CACHE_NAME = 'xmsy-__SW_VERSION__';\n// __SW_VERSION__ 出现多次时全部替换\nself.skipWaiting();`;
    const out = replaceSwVersion(src, 'abc123');
    expect(out).toBe(`const CACHE_NAME = 'xmsy-abc123';\n// abc123 出现多次时全部替换\nself.skipWaiting();`);
    expect(out).not.toContain('__SW_VERSION__');
  });

  it('public/sw.template.js 模板含占位符（保证构建注入不落空）', () => {
    const src = readFileSync(new URL('../../public/sw.template.js', import.meta.url), 'utf8');
    expect(src).toContain('__SW_VERSION__');
    // CACHE_NAME 声明处不得残留硬编码字面版本号（防注入遗漏导致缓存永不更新）
    const cacheLine = src.split('\n').find(l => l.includes('CACHE_NAME ='));
    expect(cacheLine).toMatch(/xmsy-__SW_VERSION__/);
    expect(cacheLine).not.toMatch(/xmsy-v\d+/);
  });

  it('public/sw.js 产物不残留旧字面版本（xmsy-v4 等）', () => {
    const src = readFileSync(new URL('../../public/sw.js', import.meta.url), 'utf8');
    // 产物允许两种状态：模板占位符（dev 未构建）或注入版本号（xmsy-<hash>）
    const cacheLine = src.split('\n').find(l => l.includes('CACHE_NAME ='));
    expect(cacheLine).toMatch(/xmsy-(__SW_VERSION__|[0-9a-f]{7}(-d-[0-9a-z]+)?|ts-[0-9a-z]+)/);
    expect(cacheLine).not.toMatch(/xmsy-v\d+/);
  });
});
