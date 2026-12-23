/**
 * B1150 永久测试：卫星贴图穴场级分辨率极限提升（无人机级复刻）
 *
 * B1134 已做到 z15/16（~2-4m/px），但 zoom 上限 16（~2m/px）+ canvas 恒 1024²
 * 未用满 ArcGIS z17（~1m/px 北纰30°，服务端 satellite maxZ=22 放行）。
 * 本批：①zoom 阶梯扩展 >0.0008°→16、否则 17；②canvas 目标分辨率自适应——
 * 穴场级（span<0.005°）2048²，区域级仍 1024²；③瓦片数 >64 安全回退守卫不变。
 * 诚实边界：z17≈1m/px 为在线卫星源极限；无人机级 0.15m 需本地正射导入（待评估）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { zoomForSpan, buildSatellitePlan } from '../../src/engine/fengshui/yin/satellite_layout.ts';

const ENG = () => readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
const LAYOUT = () => readFileSync('src/engine/fengshui/yin/satellite_layout.ts', 'utf8');

describe('B1150 卫星贴图无人机级分辨率', () => {
  it('① zoom 阶梯扩展至 z17（>0.0008°→16、否则 17）——B3633 起行为断言', () => {
    expect(zoomForSpan(0.001)).toBe(16);
    expect(zoomForSpan(0.0008)).toBe(17);  // 边界：恰好 0.0008 不再 >0.0008 → 17
    expect(zoomForSpan(0.0005)).toBe(17);
    expect(zoomForSpan(0.003)).toBe(15);
    expect(ENG()).not.toContain('sp > 0.002 ? 15 : sp > 0.0008 ? 16 : 17'); // 引擎不得再自带一份
    expect(LAYOUT()).toContain('export function zoomForSpan(');
  });

  it('② canvas 目标分辨率自适应：穴场级 2048²、区域级 1024²（行为）', () => {
    // 穴场级（span 0.004° ≈460m）→ 目标 2048 → 画布边长 ≥2048
    const cave = buildSatellitePlan([116.0, 39.9, 116.004, 39.904]);
    expect(Math.max(cave.canvasW, cave.canvasH)).toBeGreaterThanOrEqual(2048);
    // 区域级（span 0.05° ≈5.5km）→ 目标 1024 → 边长 ≥1024（且明显小于穴场级同瓦片密度）
    const area = buildSatellitePlan([116.0, 39.9, 116.05, 39.95]);
    expect(Math.max(area.canvasW, area.canvasH)).toBeGreaterThanOrEqual(1024);
    expect(LAYOUT()).toContain('targetPx');
    // 反证：旧硬编码 1024 不许回到引擎里
    expect(ENG()).not.toContain('Math.ceil(1024 / Math.max(1, xMax - xMin + 1))');
  });

  it('③ 瓦片数安全回退守卫保持（>64 降 zoom；正常跨度下 zoom 不低于 11）（行为）', () => {
    // B4371：守卫改为**真实瓦片区间计数**（估算会漏掉取整多出的边界块：0.6°/64 估 64、实际 80）
    expect(LAYOUT()).toMatch(/while \(zoom > 0 && tilesRealAt\(zoom\) > maxTiles\) zoom -= 1;/);
    /**
     * B4371（锁迁移）：B4341 把 0.1°<span≤? 的档位从粗表改成 `min(17, +2)` ⇒ 0.6° 现在是 **12 档**（此前 11）。
     * 判据本意是"正常跨度下 zoom 不能低于 11，且瓦片数 ≤64"⇒ 改为区间断言。
     */
    const plan = buildSatellitePlan([116.0, 39.9, 116.6, 40.5]);
    expect(plan.zoom).toBeGreaterThanOrEqual(11);
    expect(plan.zoom).toBeLessThanOrEqual(17);
    expect(plan.tiles.length).toBeLessThanOrEqual(64);
    expect(buildSatellitePlan([100.0, 20.0, 120.0, 40.0]).tiles.length).toBeLessThanOrEqual(64); // 守卫优先
  });

  it('④ 精度核算：z17 原生分辨率 ≈1.03m/px（北纬30°），卫星源极限（诚实锚点）', () => {
    // Web Mercator 赤道分辨率 156543.03·cos(lat)/2^z；北纬 30°：
    const res30 = (z: number) => (156543.03 * Math.cos((30 * Math.PI) / 180)) / Math.pow(2, z);
    expect(res30(17)).toBeGreaterThan(0.9);  // ~1.034 m/px（非无人机级，诚实标注）
    expect(res30(17)).toBeLessThan(1.2);
    expect(res30(16)).toBeCloseTo(res30(17) * 2, 5); // 每升一级减半
  });
});
