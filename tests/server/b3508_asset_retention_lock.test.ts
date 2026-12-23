import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3508 — 旧 hashed 资源保留（修线上 520 / 动态 import 失败）
 *
 * 真实事故（2026-10-22 23:5x，线上实测）：
 *   打开 xm365.top 点面板 → `TypeError: Failed to fetch dynamically imported module:
 *   https://xm365.top/assets/report-H5Ps7M4-.js`（同时 2 条 520）
 * 根因：`vite build` 清空 `dist/assets` 并换 hash 文件名；已打开页面/SW 缓存的旧 index.html 仍按**旧 hash**
 * 懒加载 → 文件已不存在 → 520/404。当天重建多次，把窗口放大成用户可见白屏。
 *
 * 处置：构建前快照 `dist/assets` → `.asset-retain/prev`（**必须在 dist 之外**，实测放在 dist 内会被
 * emptyOutDir 一并删除），构建后把「新版没有、旧版有且 ≤7 天」的文件合并回 `dist/assets`。
 *
 * 实测：放入孤儿文件 `old-orphan-chunk-TEST456.js` → `npm run build` →
 *   日志 `[assets-retain] 合并上一版资源 1 个（超期跳过 0 个，保留 7 天）`，孤儿文件**仍在**。
 */
const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');

describe('B3508 旧资源保留', () => {
  it('锁1：build 链路包含 快照 → build → 合并 三步', () => {
    const pkg = JSON.parse(read('package.json'));
    // B3608：`build` 是 scripts/build_all.mjs（三步顺序在脚本里；回退链 build:inplace 也必须保持顺序）
    let b: string = pkg.scripts.build;
    const m = String(b).match(/node\s+(scripts\/[\w.-]+\.mjs)/);
    if (m) b = read(m[1]);
    const iSnap = b.indexOf('scripts/snapshot_dist_assets.mjs');
    // B3608：脚本头部注释里也出现 "vite build"，从快照步骤之后开始找真正的构建步骤
    const iBuild = b.indexOf('vite build', iSnap + 1);
    const iMerge = b.indexOf('scripts/merge_retained_assets.mjs');
    expect(iSnap).toBeGreaterThan(-1);
    expect(iBuild).toBeGreaterThan(iSnap);      // 先快照再 build
    expect(iMerge).toBeGreaterThan(iBuild);     // build 后合并
  });

  it('锁2：快照目录在 dist 之外（放 dist 内会被 emptyOutDir 删掉——实测踩过）', () => {
    const snap = read('scripts/snapshot_dist_assets.mjs');
    // B4332：snapshot 也支持 `RETAIN_SNAP_DIR` 覆盖 ⇒ 锁**能力**：默认值必须在 dist 之外
    const snapAssign = snap.split(String.fromCharCode(10)).find((l) => l.includes('const SNAP =')) ?? '';
    expect(snapAssign).toContain("'.asset-retain/prev'");
    expect(snapAssign).not.toMatch(/RETAIN_SNAP_DIR \|\| ['"]dist\//);
    // 注释里可能提到历史路径，只看**赋值行**是否指向 dist 内
    const assignLine = snap.split('\n').find((l) => l.includes('const SNAP =')) ?? '';
    expect(assignLine).not.toContain('dist/');
    const merge = read('scripts/merge_retained_assets.mjs');
    /**
     * B4330：快照目录改为可覆盖（`RETAIN_SNAP_DIR`，给行为锁在隔离目录里跑真脚本）⇒
     * 锁**能力**不锁字面量：**默认值**仍必须在 dist 之外（放 dist 内会被 `emptyOutDir` 一起删）。
     */
    const mergeAssign = merge.split(String.fromCharCode(10)).find((l) => l.includes('const SNAP =')) ?? '';
    expect(mergeAssign).toContain("'.asset-retain/prev'");
    expect(mergeAssign).not.toMatch(/RETAIN_SNAP_DIR \|\| ['"]dist\//);
    // 保留期可配 + 按 mtime 判龄
    expect(merge).toContain('ASSET_RETAIN_DAYS');
    expect(merge).toContain('st.mtimeMs');
  });

  it('锁3：保留目录不入库（构建产物目录）', () => {
    const gi = read('.gitignore');
    expect(gi).toContain('.asset-retain/');
  });

  it('锁4：两脚本都存在且失败不阻断构建（catch 后仍继续）', () => {
    for (const f of ['scripts/snapshot_dist_assets.mjs', 'scripts/merge_retained_assets.mjs']) {
      expect(existsSync(resolve(root, f))).toBe(true);
      expect(read(f)).toContain('不阻断构建');
    }
  });
});
