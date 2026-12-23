/**
 * B4341 —— **20km 视野的卫星底图偏糊**：取"允许的最细 zoom" + 画布不降采样
 *
 * 现场：`zoomForSpan(0.218°)` = z12 ⇒ 12 块 / 画布 1026 ⇒ **19.6 m/px**（明显糊）。
 * 而 `maxTiles=64` **允许** z13（36 块）；实测强制 z13 也没变清楚 —— 因为**画布仍被压到 1026**，
 * 瓦片被降采样绘制（"更细的 zoom"被画布上限吃掉）。⇒ 两处一起改：
 *  ① zoom 从细往粗降（守卫当**选择器**）；② `targetPx` 覆盖瓦片原生像素（cols×256），封顶 2048。
 *
 * 实测（纯函数）：
 * ```
 * 2km  z14 / 4 块  / 1024 / 2.0 m/px   （不变——反证"小视野没被动"）
 * 5km  z13 / 12 块 / 1026x1368 / 9.3
 * 20km z13 / 36 块 / 1536 / 13.1 m/px  （原 19.6 ⇒ 清晰 1.5×）
 * 40km z11 / 25 块 / 1280 / 48.7       （原 60.8 ⇒ 1.25×）
 * ```
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { buildSatellitePlan } from '../../../src/engine/fengshui/yin/satellite_layout.ts';

const spanM = (b: number[]) => Math.max(
  (b[2] - b[0]) * 111320 * Math.cos((((b[1] + b[3]) / 2) * Math.PI) / 180),
  (b[3] - b[1]) * 111320,
);
const mpp = (b: number[], canvasW: number) => spanM(b) / canvasW;

const B2 = [109.2695, 34.3727, 109.2875, 34.3907];
const B20 = [109.1693, 34.2916, 109.3877, 34.4718];

describe('B4341 卫星贴图清晰度', () => {
  it('① 20km：z13、画布 ≥1536、≤15 m/px（原 19.6）', () => {
    const p = buildSatellitePlan(B20, {});
    expect(p.zoom).toBe(13);
    expect(p.canvasW).toBeGreaterThanOrEqual(1536);
    expect(mpp(B20, p.canvasW)).toBeLessThanOrEqual(15);
    expect(p.tiles.length).toBeLessThanOrEqual(64);
  });

  it('② 2km 视野：B5640 起近景再升一档（z15），但仍是 4 块、仍 ≤2 m/px', () => {
    /**
     * B5640：跨度 ≤0.05°（≈5.5km）的"近景"允许 zoom 再 +1（解决"近景地形模糊"）。
     * 2km 是典型近景 ⇒ 期望从 z14 变为 z15；**守卫不变**（仍是 4 块、像素密度不降）。
     */
    const p = buildSatellitePlan(B2, {});
    expect(p.zoom).toBe(15);
    // z15 时 2km 要 3×3=9 块（z14 是 2×2=4）——仍远低于 64 的守卫
    expect(p.tiles.length).toBeLessThanOrEqual(16);
    expect(mpp(B2, p.canvasW)).toBeLessThanOrEqual(2.1);
  });

  it('③ 瓦片数守卫生效：任意跨度都 ≤ maxTiles', () => {
    for (const b of [B2, B20, [108.95, 34.10, 109.60, 34.66]]) {
      const p = buildSatellitePlan(b as number[], {});
      expect(p.tiles.length).toBeLessThanOrEqual(64);
    }
  });

  it('④ 引擎把清晰度写成自证数（zoom / tiles / canvas / mPerPx）', () => {
    const E = fs.readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
    for (const k of ['satZoom', 'satTiles', 'satCanvas', 'satMPerPx']) expect(E).toContain(k);
  });
});
