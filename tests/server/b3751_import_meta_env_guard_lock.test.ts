/**
 * B3751 — 服务端 bundle 里 `import.meta.env` 为 undefined
 *
 * 实测线上：OSM 拉取整块抛
 *   `TypeError: Cannot read properties of undefined (reading 'VITE_TILE_PROXY_ENABLED')`
 * 位置在 `tile_fallback.ts` 的**模块级常量** → 一级初始化即抛 → `dem_client` 动态导入失败
 * → DEM/水体/道路/桥塔全挂，却被上层 catch 吞成"OSM 全部失败"（只报现象不报原因）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

describe('B3751 import.meta.env 安全读取', () => {
  it('锁1：tile_fallback 不再直接读 import.meta.env（必须走安全壳）', () => {
    const s = fs.readFileSync(path.join(ROOT, 'src', 'utils', 'tile_fallback.ts'), 'utf8');
    // B3758 迁移：安全壳收口到 utils/vite_env（tile_fallback 只 import）
    expect(s).toContain("import { viteEnv } from './vite_env';");
    expect(s).toContain('viteEnv().VITE_TILE_PROXY_ENABLED');
    const helper = fs.readFileSync(path.join(ROOT, 'src', 'utils', 'vite_env.ts'), 'utf8');
    expect(helper).toContain('export function viteEnv()');
    // 反证：不许再出现无保护的直接访问
    expect(s).not.toContain('import.meta.env.VITE_');
  });

  it('锁2：服务端 esbuild 必须 define import.meta.env（第二道保险）', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
    const build = String(pkg.scripts['build:inplace'] ?? '');
    expect(build).toContain("--define:import.meta.env='{}'");
    // 主服务与引擎 worker 两处都要（worker 也跑引擎代码）
    expect(build.split("--define:import.meta.env='{}'").length - 1).toBeGreaterThanOrEqual(2);
  });

  it('锁3：构建产物里不得再出现裸的 import.meta.env 访问（否则线上还会抛）', () => {
    const dist = path.join(ROOT, 'dist', 'server.cjs');
    if (!fs.existsSync(dist)) return; // 未构建时跳过（preflight 会先 build）
    const s = fs.readFileSync(dist, 'utf8');
    // esbuild define 之后应被替换为字面量 {}，不应残留 `import.meta.env`
    const bare = s.match(/import\.meta\.env\.VITE_/g) ?? [];
    expect(bare.length).toBe(0);
  });

  it('锁4：OSM 异常必须打日志（否则只剩"全部失败"这个现象）', () => {
    const s = fs.readFileSync(path.join(ROOT, 'src', 'engine', 'fengshui', 'yin', 'index.ts'), 'utf8');
    expect(s).toContain('[OSM] 水系/道路/桥塔获取异常');
    expect(s).toContain('catch (osmErr)');
  });
});
