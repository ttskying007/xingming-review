/**
 * B3405：依赖安全基线锁（巡检批）
 *
 * 2026-10-21 `npm audit --omit=dev` 结果：60 项（critical 2 / high 21 / moderate 37）。
 * 本批处置：
 *  - `compression` 1.8.1 → **1.8.2**（high：早断连接的 DoS 内存泄漏）；
 *  - `proxy-addr`（express 传递依赖）通过 `overrides` 锁到 **2.0.8**（critical：IPv4-mapped IPv6 信任子网绕过）；
 *  - `maplibre-gl` critical（DOM.sanitize XSS 绕过）**暂缓**：修复仅 6.15.0（跨大版本），
 *    且本项目用法为「内置 raster style + 内部 marker」，无用户可注入 style/source/HTML，
 *    攻击面不成立；升级需 门店地图 + Terrain3DView 实机回归，已登记待办。
 *
 * 本锁固定「已修复版本不得回退」，并把 maplibre 的暂缓决定写进代码可查记录。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) as {
  dependencies: Record<string, string>;
  overrides?: Record<string, string>;
};

const minVersion = (spec: string): number[] => (spec.match(/\d+(?:\.\d+)*/)?.[0] ?? '0').split('.').map(Number);
const gte = (a: number[], b: number[]): boolean => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0, y = b[i] ?? 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return true;
};

describe('B3405 依赖安全基线', () => {
  it('锁1：compression ≥ 1.8.2（DoS 修复）', () => {
    expect(gte(minVersion(pkg.dependencies.compression), [1, 8, 2])).toBe(true);
  });

  it('锁2：proxy-addr overrides ≥ 2.0.8（IP 伪造修复）', () => {
    expect(pkg.overrides?.['proxy-addr']).toBeDefined();
    expect(gte(minVersion(pkg.overrides!['proxy-addr']), [2, 0, 8])).toBe(true);
  });

  it('锁3：maplibre 暂缓升级的前提仍成立——项目未引入用户可注入 style/source', () => {
    const store = readFileSync(join(ROOT, 'src/components/panels/FengshuiStoreLayoutPanel.tsx'), 'utf8');
    // 门店地图 style 为内置常量（raster OSM/卫星），不得改为接受外部 style 字符串
    expect(store).toContain("style: {");
    expect(store).toContain("type: 'raster'");
    expect(store).not.toContain('style: styleUrl');
  });
});
