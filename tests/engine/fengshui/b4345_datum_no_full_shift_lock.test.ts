/**
 * B4345 —— **不许按"全量 GCJ 偏移"平移影像**（推导定论：会偏 ≈490m）
 *
 * 用真实瓦片数学（`server/tile_datum.ts`，z16）：
 *  - 代理请求 `g = G(i_w)`；该瓦片内容对应的**物理**范围 = `bbox(g) − Δ`；
 *  - 又 `bbox(g) = bbox(i_w) + Δ` ⇒ 物理范围 = **`bbox(i_w)`** ⇒ **已对齐 WGS84**；
 *  - 实测残差只剩**瓦片取整**：西湖 z16 为 `E +74m / N +257m`。
 * ⇒ 再按全量 Δ(+467/−151) 平移会偏出 ≈490m。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { gcjTileIndexForWgs84, wgs84ToGcj02 } from '../../../server/tile_datum.ts';

const SCENE = fs.readFileSync('src/components/visualizations/YinTerrain3DScene.tsx', 'utf8');

const bboxOfTile = (z: number, ix: number, iy: number) => {
  const n = 2 ** z;
  const lon = (ix / n) * 360 - 180;
  const lon2 = ((ix + 1) / n) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * iy) / n))) * 180) / Math.PI;
  const lat2 = (Math.atan(Math.sinh(Math.PI * (1 - (2 * (iy + 1)) / n))) * 180) / Math.PI;
  return [lon, lat2, lon2, lat] as [number, number, number, number];
};

describe('B4345 影像 datum 推导', () => {
  it('① 索引换算后内容物理范围 ≈ WGS84 瓦片 bbox，残差只剩**瓦片取整**（≤ ~260m）', () => {
    const z = 16, x = 54639, y = 26986;             // 西湖（WGS84）
    const g = gcjTileIndexForWgs84(z, x, y);
    const bW = bboxOfTile(z, x, y);
    const bG = bboxOfTile(z, g.x, g.y);
    const cW: [number, number] = [(bW[0] + bW[2]) / 2, (bW[1] + bW[3]) / 2];
    const cG = wgs84ToGcj02(cW[0], cW[1]);
    const dLng = cG.lng - cW[0], dLat = cG.lat - cW[1];
    const physW = bG[0] - dLng, physS = bG[1] - dLat;
    const resE = (physW - bW[0]) * 111320 * Math.cos((cW[1] * Math.PI) / 180);
    const resN = (physS - bW[1]) * 111320;
    expect(Math.abs(resE)).toBeLessThan(300);
    expect(Math.abs(resN)).toBeLessThan(300);
    // 反证：残差**远小于**全量 GCJ 偏移（490m 级）——否则"对齐靠平移"说不成立
    const total = Math.hypot((cG.lng - cW[0]) * 111320 * Math.cos((cW[1] * Math.PI) / 180), (cG.lat - cW[1]) * 111320);
    expect(total).toBeGreaterThan(Math.abs(resE) + Math.abs(resN));
  });

  it('② 前端不再提供"按 GCJ 平移"的入口（默认 0 偏移）', () => {
    expect(SCENE).not.toContain('applyGcjOffset');
    expect(SCENE).not.toContain('>GCJ</button>');
    // 保留人工微调与复位
    expect(SCENE).toContain('const nudgeSatOffset = useCallback(');
    expect(SCENE).toContain('const resetSatOffset = useCallback(');
  });

  it('③ 反证：注释里必须写明"为什么不自动"（下一批别又加回来）', () => {
    expect(SCENE).toContain('会偏出 ≈490m');
    expect(SCENE).toContain('瓦片取整误差');
  });
});
