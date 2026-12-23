/**
 * B3411：maplibre-gl v6 Worker URL 显式注入
 *
 * 问题：maplibre v6 内部用 `new Worker(new URL('./maplibre-gl-worker.mjs', import.meta.url))`
 * 自解析 worker。开发期依赖预打包（`.vite/deps`）与生产构建（rollup 拆分 / manualChunks）
 * 都可能让该相对 URL 指向不含 worker 的目录 → 控制台 `Worker failed to load`。
 * 该错误很隐蔽：raster 底图仍能显示，只有 worker 相关能力失效。
 *
 * 解决：用 Vite 的 `?worker&url` 让构建器**把 worker 及其依赖一起打包**并给出稳定 URL，
 * 再通过 maplibre 官方 API `setWorkerUrl()` 注入（v6 导出）。
 */
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

type MaplibreLib = { setWorkerUrl?: (url: string) => void };

/** 幂等注入；对 v5（无 setWorkerUrl）静默跳过。 */
export function installMaplibreWorker(lib: unknown): void {
  const l = lib as MaplibreLib | null | undefined;
  try {
    l?.setWorkerUrl?.(workerUrl);
  } catch {
    /* 注入失败不阻断地图（回退到 maplibre 自带解析） */
  }
}
