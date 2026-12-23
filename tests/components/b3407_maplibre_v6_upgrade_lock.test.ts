/**
 * B3407：maplibre-gl v5 → v6 升级锁
 *
 * 背景：`npm audit` 报 critical「DOM.sanitize XSS 绕过」，修复版仅 6.15.0（跨大版本）。
 * B3405 曾暂缓并留「攻击面前提」锁；本批完成升级并实机回归。
 *
 * 关键兼容点：v6 是纯 ESM（**无 `default` 导出**），v5 经 CJS 互操作带 default。
 * 旧代码 `maplibregl.default.Map/Marker` 在 v6 下会 undefined → 必须归一化。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const pkg = JSON.parse(read('package.json')) as { dependencies: Record<string, string> };
const ver = (s: string) => (s.match(/\d+(?:\.\d+)*/)?.[0] ?? '0').split('.').map(Number);

describe('B3407 maplibre v6 升级', () => {
  it('锁1：依赖 ≥ 6.15.0（critical 已修版本）', () => {
    const [a = 0, b = 0, c = 0] = ver(pkg.dependencies['maplibre-gl']);
    expect(a > 6 || (a === 6 && (b > 15 || (b === 15 && c >= 0)))).toBe(true);
  });

  it('锁2：不再存在 v5 专有的 `maplibregl.default.Map` 用法', () => {
    for (const f of [
      'src/components/panels/FengshuiStoreLayoutPanel.tsx',
      'src/components/visualizations/StoreShaDrawLayer.tsx',
      'src/components/visualizations/Terrain3DView.tsx',
    ]) {
      expect(read(f), f).not.toContain('maplibregl.default.Map');
    }
  });

  it('锁3：三处入口都有 default 归一化（兼容 v5/v6）', () => {
    expect(read('src/components/visualizations/Terrain3DView.tsx')).toContain('(mod as unknown as { default?: unknown }).default ?? mod');
    expect(read('src/components/panels/FengshuiStoreLayoutPanel.tsx')).toContain('const maplibregl = mod?.default ?? mod;');
    expect(read('src/components/visualizations/StoreShaDrawLayer.tsx')).toContain('maplibregl.default ?? maplibregl');
  });
});
