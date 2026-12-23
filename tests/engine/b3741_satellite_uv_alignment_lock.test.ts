/**
 * B3741 — **卫星影像与地形的 UV 配准**（用户反馈「龙脉和卫星图贴合效果差」的根因）
 *
 * 地形网格铺在 **DEM bbox** 上，`PlaneGeometry` 默认 UV 是 0..1；
 * 而贴图画布覆盖的是 **瓦片对齐后更大的 bbox** → 整幅影像被硬拉进 DEM 范围。
 * 实测量级（1.2km 半径案例）：横向拉伸 **4.89×**、纵向 **4.04×**、偏移 **±1.7km**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { buildSatellitePlan, computeSatelliteUvRect } from '../../src/engine/fengshui/yin/satellite_layout.ts';

const DEM: [number, number, number, number] = [108.91550844412505, 34.35550844412504, 108.92449155587495, 34.364491555874956];

describe('B3741 卫星影像 UV 配准', () => {
  it('锁1：UV 子矩形宽度 ≈ DEM/画布 跨度比（即抵消拉伸）', () => {
    const plan = buildSatellitePlan(DEM);
    const rect = computeSatelliteUvRect(DEM, plan);
    const stretchX = (plan.bbox[2] - plan.bbox[0]) / (DEM[2] - DEM[0]);
    const stretchY = (plan.bbox[3] - plan.bbox[1]) / (DEM[3] - DEM[1]);
    // 实测该案例拉伸 ~4.9×/~4.0×；UV 相加权后应缩回 1/拉伸
    expect(rect.u1 - rect.u0).toBeCloseTo(1 / stretchX, 6);
    expect(rect.v1 - rect.v0).toBeCloseTo(1 / stretchY, 6);
    // B5640 把卫星画布加到 3072 / zoom+1 ⇒ 该案例拉伸从 4.89× 降到 ~2.45×（**改善**）。
    // 锁"仍非平凡（>1.5）"即可；UV 反比关系由上面两条断言负责，不锁历史数值。
    expect(stretchX).toBeGreaterThan(1.5);
  });

  it('锁2：子矩形必须落在 0..1 之内且顺序正确（西南→东北）', () => {
    const plan = buildSatellitePlan(DEM);
    const r = computeSatelliteUvRect(DEM, plan);
    for (const v of [r.u0, r.v0, r.u1, r.v1]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
    expect(r.u1).toBeGreaterThan(r.u0);
    expect(r.v1).toBeGreaterThan(r.v0);
  });

  it('锁3：配准偏移按 +offset 进 UV（内容画在 base+offset，采样也要 +offset）', () => {
    const plan = buildSatellitePlan(DEM, { offsetMeters: { dx: 100, dy: 100 } });
    const r = computeSatelliteUvRect(DEM, plan);
    const r0 = computeSatelliteUvRect(DEM, buildSatellitePlan(DEM));
    expect(r.u0).toBeGreaterThan(r0.u0);
    expect(r.v0).toBeGreaterThan(r0.v0);
  });

  it('锁4：引擎必须**真的把 UV 写进几何**，且在每处贴图挂载点都重算', () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'fengshui', 'yin', 'yin_terrain_3d_engine.ts'), 'utf8');
    expect(s).toContain('computeSatelliteUvRect(dem.bbox, plan)');
    // 5 个挂载点：finishTerrainBuild 建网格后 / 异步贴图回调 / 偏移重贴 / 运行时开启 / 正射导入
    expect((s.match(/applySatelliteUvToTerrain\(\)/g) ?? []).length).toBeGreaterThanOrEqual(5);
    // 必须逐顶点写 uv（不是设 texture.offset —— 那只能整体平移，抵不掉拉伸）
    expect(s).toContain("uv.setXY(i, u, v)");
    expect(s).toContain('uv.needsUpdate = true');
  });

  it('锁5：自证接口要能从几何读回 UV（不只报"我算了个 rect"）', () => {
    const s = fs.readFileSync(path.join(process.cwd(), 'src', 'engine', 'fengshui', 'yin', 'yin_terrain_3d_engine.ts'), 'utf8');
    expect(s).toContain('getSatelliteUvInfo()');
    expect(s).toContain('geoUvCorners');
    expect(s).toContain("geo?.getAttribute('uv')");
  });
});
