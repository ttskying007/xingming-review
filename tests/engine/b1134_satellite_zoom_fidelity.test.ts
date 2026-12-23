/**
 * B1134 永久测试：卫星贴图 zoom 精细化（穴场级 z15/16）+ 瓦片数安全回退
 *
 * 用户点名「参考卫星无人机影像尽量精准复刻」：此前 zoom 上限 14（~9.5m/px），
 * 小 bbox 穴场视图 canvas 1024² 大幅上采样发糊。本批：
 *   · zoom 阶梯细化：>0.5°→11, >0.1°→12, >0.02°→13, >0.005°→14, >0.002°→15, 否则 16
 *     （ArcGIS 乡下影像常到 z16-17，服务端 satellite maxZ=22 放行）；
 *     B1150 扩展：>0.0008°→16、否则 17（无人机级 ~0.15m/px），穴场级 canvas 目标 2048²。
 *   · 瓦片数 >64 自动降 zoom（防代理刷屏/超时）。
 * 源码级锁（引擎私有方法无导出口径，沿用 b1026/1027 惯例）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { zoomForSpan, buildSatellitePlan } from '../../src/engine/fengshui/yin/satellite_layout.ts';

const ENG = () => readFileSync('src/engine/fengshui/yin/yin_terrain_3d_engine.ts', 'utf8');
const LAYOUT = () => readFileSync('src/engine/fengshui/yin/satellite_layout.ts', 'utf8');

describe('B1134 卫星贴图 zoom 精细化', () => {
  it('① zoom 阶梯含 z15/16 档位（小 bbox 穴场级）——B3633 起改为**行为断言**', () => {
    // B3630 把阶梯搬到 satellite_layout.ts（`zoomForSpan`）：锁"能力"不锁"位置"（B3600/B3615 口径）。
    // 直接算，比在源码里找字符串更难骗过自己：
    expect(zoomForSpan(0.6)).toBe(11);
    expect(zoomForSpan(0.3)).toBe(12);
    expect(zoomForSpan(0.05)).toBe(13);
    expect(zoomForSpan(0.01)).toBe(14);
    expect(zoomForSpan(0.003)).toBe(15);   // ← 穴场级起点
    expect(zoomForSpan(0.001)).toBe(16);   // ← 无人机级
    expect(zoomForSpan(0.0005)).toBe(17);  // ← 极限（源可达）
    // 防回退：引擎里不许再自带一份阶梯（两处实现必然漂移）
    expect(ENG()).not.toContain('sp > 0.002 ? 15 : sp > 0.0008 ? 16 : 17');
    expect(LAYOUT()).toContain('export function zoomForSpan(');
  });

  it('② 瓦片数安全回退：>64 降 zoom，下限 11（行为）', () => {
    // 0.02° 档（z13）：0.02/360*2^13 ≈ 0.455 → 2×2=4 块；放大到 0.5° 档（z11）→ 16 块，都 ≤64
    const small = buildSatellitePlan([116.0, 39.9, 116.02, 39.92]);
    expect(small.zoom).toBeGreaterThanOrEqual(13);
    expect(small.tiles.length).toBeLessThanOrEqual(64);
    // 引擎实际跨度上限 0.5°：此时 zoom 不低于 11（下限语义在**有效区间**内成立）
    const wide = buildSatellitePlan([100.0, 29.0, 100.6, 29.6]); // span 0.6° → 11 档
    // B4371（锁迁移）：B4341 把 >0.1° 的档位改为 min(17, zoomForSpan+2) ⇒ 0.6° 现在 12 档。
    // 判据本意：正常跨度 zoom ≥11 且瓦片数受守卫约束（≤64）⇒ 用区间断言。
    expect(wide.zoom).toBeGreaterThanOrEqual(11);
    expect(wide.zoom).toBeLessThanOrEqual(17);
    expect(wide.tiles.length).toBeLessThanOrEqual(64);
    expect(wide.tiles.length).toBeLessThanOrEqual(64);
    // **守卫优先于下限**（B3633 明确）：病态跨度（20°）按 11 强行覆盖要 13k+ 块 —— 宁可粗一点
    const huge = buildSatellitePlan([100.0, 20.0, 120.0, 40.0]);
    expect(huge.tiles.length).toBeLessThanOrEqual(64);
    expect(huge.zoom).toBeLessThan(11);
    // 策���仍在布局模块里（`tilesAt` 未丢）
    // B4371（锁迁移）：守卫改为"真实瓦片区间计数"（`tilesRealAt`），估算函数 `tilesAt` 已被替换 —— 
    // 判据本意是"守卫策略在布局模块里且可自证" ⇒ 改为断 `tilesRealAt` + 守卫循环两者都在。
    expect(LAYOUT()).toMatch(/const tilesRealAt = \(z: number\)/);
    expect(LAYOUT()).toMatch(/while \(zoom > 0 && tilesRealAt\(zoom\) > maxTiles\)/);
  });

  it('③ 精度核算：z16 原生分辨率 ≈2.07m/px、为 z15 之半（贴图清晰度上限来源）', () => {
    // Web Mercator 赤道分辨率 156543.03·cos(lat)/2^z；北纬 30°：
    const mpp = (z: number) => (156543.03 * Math.cos(30 * Math.PI / 180)) / Math.pow(2, z);
    expect(mpp(15)).toBeGreaterThan(4.0);
    expect(mpp(15)).toBeLessThan(4.3); // ≈4.14m/px
    expect(mpp(16)).toBeGreaterThan(2.0);
    expect(mpp(16)).toBeLessThan(2.15); // ≈2.07m/px（无人机级参考的卫星源极限量级）
    expect(mpp(15) / mpp(16)).toBeCloseTo(2, 6);
    // canvas 1024px 对 span=0.005°（~460m）：460/1024 ≈ 0.45m/px ⇒ 原生瓦片为瓶颈，
    // 提升 zoom 即提升有效分辨率
    expect(460 / 1024).toBeLessThan(mpp(16));
  });
});
