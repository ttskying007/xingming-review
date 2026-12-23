/**
 * B2969 首屏 eager 图防回退锁
 *
 * 背景：tslib.es6 默认被 rollup 兜底归组进 cesium-vendor chunk（大 chunk 吸收），
 * 而 index 主 chunk（radix-ui/react-remove-scroll 链）仅需 tslib 的
 * __assign/__rest/__spreadArray 三个帮助函数 → index 静态 import cesium-vendor
 * → 整个 Cesium（11.7MB rendered / 2.7MB gzip）进 modulepreload 首屏关键路径。
 *
 * 修复：vite.config.ts manualChunks 首条规则 `tslib → tslib-vendor` 独立归组。
 * 修复后 cesium-vendor 无任何出边，仅卫星 3D 模式动态加载。
 *
 * 实测（prod 同口径，_tmp_b2969_prod_before/after.json）：
 *   eager 集 rendered 33.01MB → 15.12MB（-54%）
 *   navVisible 3701/3734ms → 2461/2010ms
 *   面板首开 ziwei 360→52ms / bazi 533→103ms / fengshui_yang 2446→1068ms
 */
import { describe, it, expect } from 'vitest';
import { requireLatestChunk } from '../fixtures/dist_chunk.ts'; // B4014：同名多份取最新
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const dist = resolve(__dirname, '../../dist');

function indexHtml(): string {
  return readFileSync(resolve(dist, 'index.html'), 'utf-8');
}

function chunkSrc(file: string): string {
  return readFileSync(resolve(dist, 'assets', file), 'utf-8');
}

function findChunk(prefix: string): string {
  // B4014：`readdirSync().find()` 会取到保留策略留下的旧副本（锁结果 = 目录顺序）⇒ 按 mtime 取最新
  return requireLatestChunk(prefix);
}

describe('B2969 首屏 eager 图防回退锁', () => {
  it('tslib-vendor chunk 存在（manualChunks 首条规则生效）', () => {
    const f = findChunk('tslib-vendor');
    expect(f).toBeTruthy();
    // tslib 本体极小（<4KB rendered）
    const size = readFileSync(resolve(dist, 'assets', f)).length;
    expect(size).toBeLessThan(4096);
  });

  it('index 主 chunk 不得静态 import cesium-vendor（B2969 核心断言）', () => {
    const idx = findChunk('index-');
    const src = chunkSrc(idx).slice(0, 20000); // 静态 import 必在文件头部
    expect(src).not.toMatch(/from\s*"\.\/cesium-vendor[^"]*"/);
  });

  it('index.html modulepreload 不得含 cesium-vendor（Cesium 须动态加载）', () => {
    const html = indexHtml();
    const preloads = [...html.matchAll(/modulepreload[^>]*href="\/assets\/([^"]+)"/g)].map(m => m[1]);
    expect(preloads.length).toBeGreaterThan(0);
    expect(preloads.some(f => f.startsWith('cesium-vendor'))).toBe(false);
  });

  it('cesium-vendor 出边不得超过 eager 集（否则仍会拖拽新 chunk 进首屏）', () => {
    const f = findChunk('cesium-vendor');
    const src = chunkSrc(f).slice(0, 4000); // 静态 import 必在头部
    const edges = [...src.matchAll(/from\s*"\.\/([^"]+)"/g)].map(m => m[1]);
    // 修复后仅剩 rollup cjs-interop 帮助函数边（cesium→react-vendor），目标本就在首屏
    // 若出现新的大 chunk 出边（如 engine-* / passages-data）说明归组规则被破坏
    const html = indexHtml();
    const eager = new Set(
      [...html.matchAll(/modulepreload[^>]*href="\/assets\/([^"]+)"/g)].map(m => m[1]),
    );
    const offending = edges.filter(e => !eager.has(e));
    expect(offending).toEqual([]);
  });

  it('eager 集总体积守门（防未来新增 eager 重依赖悄悄回归）', () => {
    const html = indexHtml();
    const preloads = [...html.matchAll(/modulepreload[^>]*href="\/assets\/([^"]+)"/g)].map(m => m[1]);
    const idx = findChunk('index-');
    const all = [...new Set([...preloads, idx])];
    let total = 0;
    for (const f of all) {
      total += readFileSync(resolve(dist, 'assets', f)).length;
    }
    // B2969 修复后 ≈15.12MB；B2970 断链后 ≈0.68MB——阈值收紧到 2MB（防新的 eager 边回归；
    // TRUE 静态链另有 b2970 锁用 BFS 图算法守门，此处守的是 HTML 实际注入面）
    expect(total).toBeLessThan(2 * 1024 * 1024);
  });
});
