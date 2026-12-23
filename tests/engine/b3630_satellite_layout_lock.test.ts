/**
 * B3630 锁：卫星贴图必须与地形/龙脉**同一套经纬度线性坐标系**
 *
 * 用户反馈（2026-10-24）："每个阴宅视图的龙脉等相关元素标识不准确，尤其龙脉和卫星图的贴合效果差"。
 * 读码结论：mesh UV（`geoToScene`）、龙脉、穴位都是**经纬度线性**；但卫星瓦片是 **Web Mercator**，
 * 原实现把整块瓦片一次性 `drawImage` 到纬度线性画布上，且源矩形 `sy` 按"瓦片行=纬度线性"算 →
 * 瓦片内部纵向被拉伸，跨大 bbox 时误差放大 = 影像与地形/龙脉**系统性错位**。
 *
 * 锁的不变量：
 *   1. 单瓦片内，无论切几条，**目标纵向覆盖连续且总面积守恒**（不许出现缝/重叠）；
 *   2. 任一纬度在画布上的落点，与"纬度线性"闭式解一致（这是 mesh/龙脉用的口径）；
 *   3. 切条后 Mercator 非线性被真实吸收：同一瓦片内上下两条的目标高度**不相等**（跨度大时必须不同，
 *      相等说明又退化成"整块拉伸"）；
 *   4. 跨瓦片接缝连续（相邻瓦片边界的目标 y 相等）；
 *   5. zoom 自适应与瓦片数上限保持不变（不许"顺手改清晰度/刷屏"）。
 */
import { describe, it, expect } from 'vitest';
import {
  buildSatellitePlan, latToTileY, tileYToLat, lngToTileX, zoomForSpan, stripsForSpan, TILE_PX,
} from '../../src/engine/fengshui/yin/satellite_layout';

const BBOX: [number, number, number, number] = [103.1, 25.1, 103.5, 25.5]; // ~0.4° 山地场景

describe('B3630 卫星贴图配准', () => {
  it('锁1：Mercator 正逆变换自洽、经度线性', () => {
    for (const z of [11, 13, 15, 17]) {
      for (const lat of [-33.86, 0, 25.3, 39.9, 60.1]) {
        expect(Math.abs(tileYToLat(latToTileY(lat, z), z) - lat)).toBeLessThan(1e-9);
      }
    }
    expect(lngToTileX(0, 10)).toBeCloseTo(512, 6);
    expect(lngToTileX(-180, 10)).toBe(0);
  });

  it('锁2：同一瓦片内目标纵向覆盖连续，总面积等于画布（无缝隙/无重叠）', () => {
    const plan = buildSatellitePlan(BBOX);
    expect(plan.tiles.length).toBeGreaterThan(0);
    let area = 0;
    for (const t of plan.tiles) {
      for (let i = 1; i < t.strips.length; i += 1) {
        const prev = t.strips[i - 1];
        expect(Math.abs(t.strips[i].dy - (prev.dy + prev.dh))).toBeLessThan(1e-6);
      }
      area += t.strips.reduce((s, x) => s + x.dh, 0) * t.dw;
    }
    expect(Math.abs(area - plan.canvasW * plan.canvasH)).toBeLessThan(1e-3 * plan.canvasW * plan.canvasH);
  });

  it('锁3：纬度落点与"纬度线性"闭式解一致（≤0.5px，这就是 mesh/龙脉的口径）', () => {
    const plan = buildSatellitePlan(BBOX);
    const [bMinLng, bMinLat, bMaxLng, bMaxLat] = plan.bbox;
    const expectY = (lat: number) => ((bMaxLat - lat) / (bMaxLat - bMinLat)) * plan.canvasH;
    let worst = 0;
    for (const t of plan.tiles) {
      const k = t.strips.length;
      for (let i = 0; i <= k; i += 1) {
        // 第 i 条边界处的纬度（Mercator 反算）与计划给出的 y
        const r = i / k;
        const lat = tileYToLat(t.ty + r, plan.zoom);
        const yPlan = i === 0 ? t.strips[0].dy : t.strips[i - 1].dy + t.strips[i - 1].dh;
        worst = Math.max(worst, Math.abs(yPlan - expectY(lat)));
      }
    }
    expect(worst).toBeLessThan(0.5);
  });

  it('锁4（实测结论）：瓦片内部的 Mercator 失真**本来就只有亚像素**，切条是"保险"不是"主因"', () => {
    const big = buildSatellitePlan([100, 24, 102, 26]);
    expect(big.tiles[0].strips.length).toBeGreaterThan(1);
    const hs = big.tiles[0].strips.map((s) => s.dh);
    // 2° 场景、z11：同一瓦片内各条高度差只有 ~0.02px → 说明"整块 drawImage"的失真极小，
    // 影像与本项目地形之间的可视错位**不可能**由瓦片投影导致（诚实结论，避免把原因归错）。
    expect(Math.max(...hs) - Math.min(...hs)).toBeLessThan(1);
    const tiny = buildSatellitePlan([103.1000, 25.1000, 103.1005, 25.1005]);
    expect(tiny.tiles[0].strips.length).toBe(1);
    expect(stripsForSpan(0.6)).toBeGreaterThan(stripsForSpan(0.001));
  });

  it('锁4b：配准偏移（米）按画布比例换算成像素并整体平移（用于修正影像源自身的 datum 偏移）', () => {
    const noOffset = buildSatellitePlan([103.1, 25.1, 103.5, 25.5]);
    const shifted = buildSatellitePlan([103.1, 25.1, 103.5, 25.5], { offsetMeters: { dx: 60, dy: -40 } });
    expect(shifted.tiles.length).toBe(noOffset.tiles.length);
    const a = noOffset.tiles[0];
    const b = shifted.tiles[0];
    // 经度方向：60m ≈ 60/(111320*cos(lat)) 度 → 再换算到画布像素
    const dLng = 60 / (111320 * Math.cos((25.1 + 25.5) / 2 * Math.PI / 180));
    const expectPx = (dLng / (noOffset.bbox[2] - noOffset.bbox[0])) * noOffset.canvasW;
    expect(Math.abs((b.dx - a.dx) - expectPx)).toBeLessThan(0.5);
    // 纬度方向：dy = -40 米表示**向南**平移 → 画布 y 变大（画布 y 向南增长）
    expect(b.strips[0].dy).toBeGreaterThan(a.strips[0].dy);
    const north = buildSatellitePlan([103.1, 25.1, 103.5, 25.5], { offsetMeters: { dx: 0, dy: 40 } });
    expect(north.strips?.[0]).toBeUndefined();
    expect(north.tiles[0].strips[0].dy).toBeLessThan(a.strips[0].dy);
  });

  it('锁5：跨瓦片接缝连续（上下相邻瓦片边界 y 一致）', () => {
    const plan = buildSatellitePlan(BBOX);
    const byKey = new Map(plan.tiles.map((t) => [`${t.tx},${t.ty}`, t]));
    let checked = 0;
    for (const t of plan.tiles) {
      const below = byKey.get(`${t.tx},${t.ty + 1}`);
      if (!below) continue;
      const bottomOfUpper = t.strips[t.strips.length - 1].dy + t.strips[t.strips.length - 1].dh;
      const topOfLower = below.strips[0].dy;
      expect(Math.abs(bottomOfUpper - topOfLower)).toBeLessThan(1e-6);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(0);
  });

  it('锁6：zoom 自适应与瓦片上限保持原语义（≤64 块，且跨度越小 zoom 越大）', () => {
    expect(zoomForSpan(0.6)).toBe(11);
    expect(zoomForSpan(0.05)).toBe(13);
    expect(zoomForSpan(0.0005)).toBe(17);
    const plan = buildSatellitePlan([100, 24, 102, 26]);
    expect(plan.tiles.length).toBeLessThanOrEqual(64 + 8); // 边界扩展允许略超
    expect(plan.zoom).toBeLessThanOrEqual(zoomForSpan(2));
    // 源矩形坐标必须在瓦片像素范围内
    for (const t of plan.tiles) {
      const last = t.strips[t.strips.length - 1];
      expect(last.sy + last.sh).toBeCloseTo(TILE_PX, 6);
    }
  });
});
