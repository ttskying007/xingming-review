/**
 * B3411：maplibre worker URL 显式注入锁
 *
 * B3410 只修了 dev（optimizeDeps.exclude），**生产构建仍报 Worker failed to load**
 * （`/assets/maplibre-gl-*.js` 内的相对 worker 路径）。根因是 maplibre v6 用
 * `new Worker(new URL('./maplibre-gl-worker.mjs', import.meta.url))` 自解析，
 * 经 Vite 拆包/预打包后该相对路径指向不含 worker 的目录。
 *
 * 修复：用 Vite `?worker&url` 让构建器把 worker 及其依赖一起打包，再通过官方
 * `setWorkerUrl()` 注入（`src/utils/maplibre_worker.ts` 提供幂等封装）。
 *
 * 实机：dev 与 **production（PORT=3100 node dist/server.cjs）** 双环境 14 面板冒烟均 0 error。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');

describe('B3411 maplibre worker 注入', () => {
  it('锁1：worker 以 ?worker&url 打包并调 setWorkerUrl', () => {
    const util = read('src/utils/maplibre_worker.ts');
    expect(util).toContain("?worker&url");
    expect(util).toContain('setWorkerUrl');
    expect(util).toContain("import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'");
  });

  it('锁2：两个 maplibre 入口（门店地图 / Terrain3DView）均调用注入', () => {
    expect(read('src/components/panels/FengshuiStoreLayoutPanel.tsx')).toContain('installMaplibreWorker(maplibregl)');
    expect(read('src/components/visualizations/Terrain3DView.tsx')).toContain('installMaplibreWorker(lib)');
  });

  it('锁3：ambient 声明存在（否则 tsc 不认 ?worker&url 模块）', () => {
    expect(read('src/ambient.d.ts')).toContain("maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url");
  });
});
