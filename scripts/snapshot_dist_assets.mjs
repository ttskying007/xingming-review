/**
 * B3508 — 构建前快照 dist/assets（配合 merge_retained_assets.mjs）
 *
 * 真实事故（2026-10-22 23:5x 线上实测）：`https://xm365.top` 报
 *   `Failed to fetch dynamically imported module: /assets/report-H5Ps7M4-.js`（+ 520）
 * 根因：`vite build` 会**清空** `dist/assets` 并生成新的 hash 文件名；而已经打开页面的用户
 * （或 Service Worker 缓存里的旧 index.html）仍在按**旧 hash** 懒加载分包 → 文件已不存在 → 520/404。
 * 本项目一天内重建多次，这种窗口被放大成用户可见的「点面板就白屏」。
 *
 * 处置：构建前把当前 assets 快照到 `dist/.assets-prev/`，构建后把「新产物里没有的旧文件」合并回去
 * （保留 7 天，见 merge_retained_assets.mjs），让旧 hash 在过渡期仍可取到。
 */
import { cpSync, existsSync, mkdirSync, rmSync } from 'node:fs';

/** B4332：源目录也可覆盖（`DIST_DIR`，与 merge/prune 同名）——隔离目录里跑多代模拟 */
const SRC = `${process.env.DIST_DIR || 'dist'}/assets`;
// 必须放在 dist 之外：vite build 的 emptyOutDir 会把 dist 清空（实测放在 dist 内会连快照一起删）
/** B4332：快照目录可覆盖（与 merge 的 `RETAIN_SNAP_DIR` 同名）——给多代模拟/行为锁用隔离目录 */
const SNAP = process.env.RETAIN_SNAP_DIR || '.asset-retain/prev';
try {
  rmSync(SNAP, { recursive: true, force: true });
  if (existsSync(SRC)) {
    mkdirSync(SNAP, { recursive: true });
    cpSync(SRC, SNAP, { recursive: true });
    console.log('[assets-retain] 已快照上一版 assets → .asset-retain/prev');
  } else {
    console.log('[assets-retain] 无上一版 assets（首次构建）');
  }
} catch (e) {
  console.warn('[assets-retain] 快照失败（不阻断构建）：', e instanceof Error ? e.message : e);
}
