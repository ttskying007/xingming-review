/**
 * B5697（复审 §06/§07 地图定位）—— 2D 控制点投影误差：独立 Web Mercator 公式 vs Leaflet 投影。
 * 判据 P95 ≤ 2 CSS px（复审建议线）；样本 = z12–z16 各 9 点（中心/四角/四边中）。
 * 边界诚实：这验的是"地图投影无附加偏移/缩放"，不验瓦片与覆盖层相对底图的配准（那要外业控制点/截图）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const FIX = JSON.parse(readFileSync(ROOT + 'tests/fixtures/b5697_map_control_points.json', 'utf8')) as {
  worstP95: number; z0: number; size: [number, number];
  zooms: Record<string, { p95: number; max: number; n: number }>;
};
const PROBE = readFileSync(ROOT + 'scripts/probe_b5697_map_control_points.mjs', 'utf8');
const REG = readFileSync(ROOT + 'scripts/probe_panels_all.mjs', 'utf8');

describe('B5697 · 2D 控制点投影误差', () => {
  it('至少覆盖 3 个缩放档（含当前 z）(z12–z16)，每档 9 点，P95 ≤ 2 CSS px', () => {
    const zs = Object.keys(FIX.zooms);
    expect(zs.length).toBeGreaterThanOrEqual(3);
    expect(zs.length).toBeLessThanOrEqual(5);
    for (const z of zs) {
      expect(FIX.zooms[z].n).toBe(9);
      expect(FIX.zooms[z].p95, `z${z}`).toBeLessThanOrEqual(2);
    }
    expect(FIX.worstP95).toBeLessThanOrEqual(2);
  });

  it('探针用独立 Web Mercator 公式（不直接调用被测量函数自证）', () => {
    expect(PROBE).toContain('const mercator = (lat, lng, z) =>');
    expect(PROBE).toContain('Math.log(Math.tan(rad)');
    expect(PROBE).toContain('map.latLngToContainerPoint(ll)');
    // 恢复原 zoom（只读探针不该留下状态变更）
    expect(PROBE).toContain('map.setZoom(z0, { animate: false })');
  });

  it('登记进 probe:panels（optional，可 --only=map-control 单跑）', () => {
    expect(REG).toContain("key: 'map-control'");
    expect(REG).toContain('probe_b5697_map_control_points.mjs');
    expect(existsSync(ROOT + 'scripts/probe_b5697_map_control_points.mjs')).toBe(true);
  });
});
