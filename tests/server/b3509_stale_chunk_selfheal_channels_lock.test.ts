import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3509 — 陈旧 chunk 自愈补齐两条通道（error 之外的真实通道）
 *
 * 线上实测（2026-10-22 23:5x）：`pageerror: TypeError: Failed to fetch dynamically imported module:
 * /assets/report-*.js` 出现 5 次、页面停在 505 字符骨架 —— 既有 B995 自愈**从未触发**：
 * main.tsx 只监听 `error` 事件，而 `React.lazy(() => import(...))` 失败是以**未处理 Promise 拒绝**
 * 形式抛出的（另外 Vite 还有专用的 `vite:preloadError`）。
 *
 * 实跑证据（dist :3108，探针 scripts/probe_b3509_stale_chunk_selfheal.mjs）：
 *   vite:preloadError → reloaded=true, flag=1
 *   unhandledrejection → reloaded=true, flag=1
 *   已置标记后再触发 → reloadedAgain=false（防循环）
 */
const root = resolve(__dirname, '../..');
const main = readFileSync(resolve(root, 'src/main.tsx'), 'utf8');
const EVIDENCE = resolve(root, 'docs/evidence/_tmp_b3509_stale_chunk_selfheal.json');

describe('B3509 陈旧 chunk 自愈通道', () => {
  it('锁1：main.tsx 同时监听 error / vite:preloadError / unhandledrejection', () => {
    expect(main).toContain("window.addEventListener(\"error\"");
    expect(main).toContain("window.addEventListener('vite:preloadError'");
    expect(main).toContain("window.addEventListener('unhandledrejection'");
  });

  it('锁2：两条新通道都走同一个自愈入口（isChunkLoadFailure + reloadOnceForStaleChunk）', () => {
    const seg = main.slice(main.indexOf("const trySelfHeal"));
    expect(seg).toContain('isChunkLoadFailure(msg)');
    expect(seg).toContain('reloadOnceForStaleChunk(msg)');
    // 必须 preventDefault，避免错误继续冒泡到降级提示
    expect(seg).toContain('ev?.preventDefault?.()');
  });

  it('锁3：实跑证据在案（两通道各触发一次重载，且防重复重载）', () => {
    expect(existsSync(EVIDENCE)).toBe(true);
    const j = JSON.parse(readFileSync(EVIDENCE, 'utf8'));
    expect(j.ok).toBe(true);
    expect(j.preloadError.reloaded || j.preloadError.flag).toBeTruthy();
    expect(j.unhandledRejection.reloaded || j.unhandledRejection.flag).toBeTruthy();
    expect(j.loopGuard.reloadedAgain).toBe(false);
  });
});
