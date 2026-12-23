/**
 * B4445 —— `dem.resolution` 是**请求值**，合成兜底/gridCap 会让它失真数倍
 *
 * 实测（秦始皇陵，同一点位改半径）：
 * ```
 * R=5km   grid 222²  res 45m   actual 45m   reason「瓦片地面分辨率限制 30→45m」
 * R=10km  grid 30²   res 30m   actual 30m   ← **合成兜底**，实际每格 **666m**（10km/30）
 * R=20km  grid 176²  res 228m  actual 228m  reason「…30→228m」
 * ```
 * ⇒ 报告写"分辨率 30m"，而下游所有按 `resolution` 换算的判据（坡度、悬崖 1 格邻域、
 * 明堂半径像素）都在 666m 的网格上按 30m 执行，**失真 22 倍**。
 *
 * 处置：
 * ① `generateSyntheticDEM`（两处）把 `resolution`/`actualResolution` 写**有效每格米数**；
 * ② `details.dem.effectiveResolutionM`（bbox 跨度 ÷ 列数，任何源都现算）；
 * ③ `describeVeinDegradation` 按**有效值**判粗细，并在两者相差 >1.5 倍时单独点名；
 * ④ `dataTrust` 的 DEM 项按有效值定级、detail 里写出"请求 X（有效 Y）"。
 *
 * 判据：
 *  ① 合成 DEM 的 resolution = 跨度/30（不再等于请求值）；
 *  ② 有效分辨率计算是纯几何（用合成 bbox 反算，误差 <1%）；
 *  ③ 失真 >1.5 倍时 `describeVeinDegradation` 的 causes 含"网格上限/合成兜底把精度吃掉了"；
 *  ④ `dataTrust` 按有效值定级（666m ⇒ medium，而请求 30m 原本会判 high）；
 *  ⑤ **反证**：只按请求值定级时该场景会是 high。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { generateSyntheticDEM } from '../../src/engine/fengshui/dem_client';
import { describeVeinDegradation } from '../../src/engine/fengshui/yin/vein_contract';
import { buildDataTrust } from '../../src/engine/fengshui/yin/data_trust';

const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

describe('B4445 DEM 有效分辨率', () => {
  it('① 合成 DEM：resolution 是有效每格米数（10km ⇒ ~666m，不再是 30）', () => {
    const lat = 34.38, lng = 109.25, R = 10;
    const cos = Math.cos((lat * Math.PI) / 180);
    const bbox: [number, number, number, number] = [lng - R / (111 * cos), lat - R / 111, lng + R / (111 * cos), lat + R / 111];
    const dem = generateSyntheticDEM(bbox, 30, 'flat');
    expect(dem.width).toBe(30);
    expect(dem.resolution).toBeGreaterThan(500); // 10km/30 ≈ 333m..666m（按长边）
    expect(dem.resolution).not.toBe(30);
  });

  it('② 有效分辨率是纯几何（2km 合成 ⇒ 约 6.7km/30 ≈ 及其量级自洽）', () => {
    const lat = 34.38, lng = 109.25, R = 2;
    const cos = Math.cos((lat * Math.PI) / 180);
    const bbox: [number, number, number, number] = [lng - R / (111 * cos), lat - R / 111, lng + R / (111 * cos), lat + R / 111];
    const dem = generateSyntheticDEM(bbox, 30, 'flat');
    // 跨度 2R=4km（纬向）⇒ 4000/30 ≈ 133m
    expect(dem.resolution).toBeGreaterThan(100);
    expect(dem.resolution).toBeLessThan(200);
  });

  it('③ 失真 >1.5 倍时点名"网格上限/合成兜底把精度吃掉了"', () => {
    const d = describeVeinDegradation({
      demResolution: 30, demRequestedResolutionM: 30, demEffectiveResolutionM: 666,
      realVeinCount: 3, demSynthetic: true,
    });
    const text = d.causes.join(' ');
    expect(text).toContain('有效分辨率 666m');
    expect(text).toContain('吃掉');
    expect(d.level).toBe('fallback');
  });

  it('④ dataTrust 按有效值定级（666m ⇒ medium；请求 30m 会误判 high）', () => {
    const eff = buildDataTrust({
      dem: { source: 'copernicus-gl30', resolutionM: 30, effectiveResolutionM: 666, degraded: false },
      osm: { degraded: false },
    })!;
    const item = eff.items.find((i) => i.key === 'dem')!;
    expect(item.level).toBe('medium');
    expect(item.detail).toContain('666m');
    expect(item.detail).toContain('请求 30m');
  });

  it('⑤ 反证：忽略有效值（只看请求 30m）该场景会是 high', () => {
    const naive = buildDataTrust({
      dem: { source: 'copernicus-gl30', resolutionM: 30, degraded: false },
      osm: { degraded: false },
    })!;
    expect(naive.items.find((i) => i.key === 'dem')!.level).toBe('high');
    // 接入有效值后必须变 medium —— 说明判据真的用了新字段
    expect(IDX).toContain('effectiveResolutionM:');
    expect(IDX).toContain('demEffectiveResolutionM');
  });
});
// ── B4445b 追加：有效值由几何现算 ⇒ 必须取整后比较，否则 30.1m 会假降级 ──────
describe('B4445b 有效分辨率取整比较', () => {
  it('⑥ 30.1m（2km/133 的真实有效值）不得判"分辨率不足"', () => {
    const d = describeVeinDegradation({
      demResolution: 30, demRequestedResolutionM: 30, demEffectiveResolutionM: 30.1,
      realVeinCount: 3, hasVeinFallback: true,
    });
    expect(d.level).toBe('ok');
    expect(d.causes.join(' ')).not.toContain('有效分辨率 30m');
  });

  it('⑦ 31m 仍然要判（不许因为取整把真降级也吃掉）', () => {
    const d = describeVeinDegradation({
      demResolution: 30, demRequestedResolutionM: 30, demEffectiveResolutionM: 31,
      realVeinCount: 3, hasVeinFallback: true,
    });
    expect(d.level).toBe('degraded');
    expect(d.causes.join(' ')).toContain('有效分辨率 31m');
  });
});
