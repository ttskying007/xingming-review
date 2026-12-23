/**
 * B3410：vite 7 下 maplibre v6 Worker 解析锁（dev 环境）
 *
 * 症状（B3409 升级后暴露）：门店地图控制台报
 *   `Error: Worker failed to load. Check that the worker URL is correct.`
 * 栈指向 `/node_modules/.vite/deps/maplibre-gl.js` —— maplibre v6 用
 * `new Worker(new URL('...', import.meta.url))` 自解析，依赖预打包后 URL 指向
 * `deps/` 目录，worker 实际文件不在此 → 加载失败。
 *
 * 修复：`optimizeDeps.exclude: ['maplibre-gl']`（并按注释从 include 中移除），
 * 让浏览器按源码路径解析 worker。
 *
 * 本锁防止有人为了「冷启动更快」把 maplibre 重新加回预打包。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const cfg = readFileSync(join(ROOT, 'vite.config.ts'), 'utf8');

describe('B3410 vite7 × maplibre worker', () => {
  it('锁1：optimizeDeps.exclude 必须包含 maplibre-gl', () => {
    expect(cfg).toMatch(/exclude:\s*\['maplibre-gl'\]/);
  });

  it('锁2：include 中不得再出现未注释的 maplibre-gl（否则预打包仍生效）', () => {
    const includeBlock = cfg.slice(cfg.indexOf('include: ['), cfg.indexOf('],', cfg.indexOf('include: [')));
    const activeLines = includeBlock.split('\n').filter((l) => !l.trim().startsWith('//'));
    expect(activeLines.join('\n')).not.toContain("'maplibre-gl'");
  });

  it('锁3：注释保留原因说明（防后人「顺手加回」）', () => {
    expect(cfg).toContain('Worker failed to load');
  });
});
