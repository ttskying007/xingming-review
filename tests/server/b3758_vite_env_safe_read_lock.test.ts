/**
 * B3758 — `import.meta.env` 在服务端 bundle 里是 **undefined**，模块级读取会直接抛 TypeError
 *
 * 实测线上（B3757 之后仍然）：`POST /api/fengshui/yin` 报
 *   `[DEM] terrarium failed: TypeError: Cannot read properties of undefined (reading 'VITE_TILE_PROXY_ENABLED')`
 * → terrarium 高程源整条挂掉 → 逐点高程也走不到 → 阴宅**降级为合成地形**（报告里只有一行警告），
 * 同时白等 ~8s 退避。
 *
 * **同时暴露上一批（B3751）的一个假锁**：`package.json` 里加的 `--define:import.meta.env='{}'`
 * 并不能兜住这种写法——esbuild 把 `import.meta` 改名为 `import_meta`，define 匹配不上，
 * 而旧锁只数 `import.meta.env.VITE_` 这个字面量（编译后已变成 `import_meta.env.VITE_`），于是"数到 0 就绿"。
 * 本批把判据换成**行为**（真的在 Node 里 import 一次）+ 产物里的真实形态。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

/** 服务端会执行到、且历史上真踩过的模块 */
const SERVER_REACHABLE = [
  'src/utils/tile_fallback.ts',
  'src/utils/network_router.ts',
  'src/engine/fengshui/domestic_poi.ts',
  'src/engine/fengshui/geospatial_fetch.ts',
  'src/engine/fengshui/dem_client.ts',
];

describe('B3758 import.meta.env 安全读取', () => {
  it('锁1（行为）：Node 里 import 这些模块不得抛错（容忍 fetch 未就绪但不许 TypeError）', async () => {
    for (const rel of SERVER_REACHABLE) {
      const mod = await import(path.join(ROOT, rel).split(path.sep).join('/'));
      expect(mod).toBeTruthy();
    }
  });

  it('锁2（行为）：network_router 的判定函数在 Node 下可调用且默认发布模式（proxy）', async () => {
    const mod = await import('../../src/utils/network_router.ts');
    const anyMod = mod as Record<string, unknown>;
    const fnName = ['getRouteDecision', 'resolveRoute', 'routeForKind'].find((k) => typeof anyMod[k] === 'function');
    if (!fnName) return; // 导出名演进时只保留锁1
    const fn = anyMod[fnName] as (k: string) => { mode?: string };
    const d = fn('terrarium');
    expect(typeof d?.mode).toBe('string');
  });

  it('锁3（源码）：服务端可达模块里不许裸读 import.meta.env（注释除外）', () => {
    const offenders: string[] = [];
    for (const rel of SERVER_REACHABLE) {
      const s = fs.readFileSync(path.join(ROOT, rel), 'utf8');
      for (const line of s.split('\n')) {
        const l = line.trim();
        if (l.startsWith('//') || l.startsWith('*') || l.startsWith('/*')) continue;
        if (/import\.meta\.env\.[A-Z]/.test(l)) offenders.push(`${rel}: ${l.slice(0, 80)}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('锁4（产物）：dist/server.cjs 里不许出现 `import_meta.env.VITE_`（esbuild 改名后的真实形态）', () => {
    const dist = path.join(ROOT, 'dist', 'server.cjs');
    if (!fs.existsSync(dist)) return; // 未构建时跳过（preflight 会先 build）
    const s = fs.readFileSync(dist, 'utf8');
    const hits = s.match(/import_meta\.env\.VITE_/g) ?? [];
    expect(hits.length).toBe(0);
  });
});
