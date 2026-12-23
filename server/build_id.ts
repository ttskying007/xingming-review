/**
 * **构建号（build-id）的单一真源**（B4891）
 *
 * 由来：B4890 实测发现日志里 `overpass-proxy p50=25026ms` 是**旧构建**（当前 15s），
 * 而我只能靠"改动时间"去推断 —— 因为 **`user_activity` 没有 `buildId` 字段**。
 *
 * 这类"跨构建聚合"是日志分析的系统性陷阱（B3838 同族：证据被覆盖）：
 * 不区分构建时，**任何"回归"判断都可能错**。
 *
 * 两个入口，按频率选（B3504 的权衡）：
 * | 场景 | 用哪个 | 为什么 |
 * |---|---|---|
 * | `/api/health`（低频，要 `staleBuild` 准确） | `currentBuildId()` | **不缓存**（缓存会让"重建后仍报 old id"） |
 * | 活动日志 / 响应头（**每请求**） | `buildIdCached()` | 按 **mtime** 缓存（不做每请求 10KB 读盘） |
 */
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './esm_paths.ts';   // B5642

/**
 * 读磁盘上的 build-id（**不缓存**）。
 *
 * 与 B3503 同口径：锚定仓库根（dev `__dirname=<root>/server`、打包=`<root>/dist`），**不依赖 cwd**。
 */
export function currentBuildId(): string {
  const candidates = [
    path.resolve(REPO_ROOT, 'dist', 'index.html'),
    path.resolve(REPO_ROOT, 'index.html'),
    path.resolve(process.cwd(), 'dist', 'index.html'),
  ];
  for (const f of candidates) {
    try {
      const html = fs.readFileSync(f, 'utf8');
      const id = /name="build-id" content="([^"]+)"/.exec(html)?.[1];
      if (id) return id;
    } catch { /* 试下一个 */ }
  }
  return 'unknown';
}

let lastBuildMtimeMs = -1;
let lastBuildId = 'unknown';

/** 按 mtime 缓存的版本（高频调用用；`dist/index.html` 变了才重读）。 */
export function buildIdCached(): string {
  try {
    const f = path.resolve(REPO_ROOT, 'dist', 'index.html');   // B5642：ESM 安全
    const st = fs.statSync(f);
    if (st.mtimeMs !== lastBuildMtimeMs) {
      lastBuildMtimeMs = st.mtimeMs;
      lastBuildId = currentBuildId();
    }
    return lastBuildId;
  } catch {
    return currentBuildId();
  }
}

/** 测试用：清缓存（否则用例间会互相污染 —— B4171 的教训） */
export function resetBuildIdCacheForTest(): void {
  lastBuildMtimeMs = -1;
  lastBuildId = 'unknown';
}
