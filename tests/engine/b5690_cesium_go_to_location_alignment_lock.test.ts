/**
 * B5690（复审 §06 跨视图对齐）—— 同一目标（穴 #1）在 4 个有投影的视图里都必须落在视口内，
 * 并且 Cesium 的 `goToLocation` 不能把相机停在目标正上方朝前俯 45°（那样目标落在画面下方外）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SRC = readFileSync(ROOT + 'src/engine/fengshui/yang/cesium_integration.ts', 'utf8');
const FIX = JSON.parse(readFileSync(ROOT + 'tests/fixtures/b5690_fiveview_alignment.json', 'utf8')) as {
  alignment: { target: { lat: number; lng: number; source: string }; views: Record<string, { x: number; y: number; inside: boolean; markerAt?: boolean }> };
  checks: Record<string, boolean>;
};

describe('B5690 · Cesium goToLocation 让目标进画面', () => {
  it('源码：按俯仰角后撤相机（h = alt / tan(|pitch|)）并沿 heading 反向偏移', () => {
    expect(SRC).toContain('const hDist = alt / Math.tan(pitchAbs)');
    expect(SRC).toContain('const dLat = (-Math.cos(headingRad) * hDist) / 111320');
    expect(SRC).toContain('const dLng = (-Math.sin(headingRad) * hDist) / (111320 * cosLat)');
    expect(SRC).toContain('position.longitude + dLng');
    expect(SRC).toContain('position.latitude + dLat');
  });

  it('反证：goToLocation 函数体内不再直接 fromDegrees(position.longitude, position.latitude, …)', () => {
    // 只截 goToLocation 函数体（其它函数 legitimately 用 fromDegrees(position.longitude, ...)）
    const start = SRC.indexOf('goToLocation(position:');
    expect(start).toBeGreaterThan(0);
    const body = SRC.slice(start, start + 1800);
    expect(body).not.toMatch(/Cartesian3\.fromDegrees\(\s*position\.longitude,/);
    expect(body).toContain('position.longitude + dLng');
  });

  it('实机证据：穴 #1 在 2D / 3D地形 / 3D寻龙 / Cesium 四个视图都投影在视口内', () => {
    const v = FIX.alignment.views;
    for (const k of ['2d', '3d', '3d-dragon', 'cesium3d']) {
      expect(v[k], `缺 ${k} 投影`).toBeTruthy();
      expect(v[k].inside, `${k} 投影在视口外：${JSON.stringify(v[k])}`).toBe(true);
    }
    expect(v['2d'].markerAt).toBe(true);   // 2D 该坐标确有 Marker
  });
});
