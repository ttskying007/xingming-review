/**
 * B3630c 锁：影像配准微调 —— **只动影像，不动龙脉**，且默认不改变任何现有行为
 *
 * 用户反馈："每个阴宅视图的龙脉等相关元素标识不准确，尤其龙脉和卫星图的贴合效果差"。
 * 读码 + 量化结论（见 b3630 锁）：影像拼接的投影误差只有 **亚像素**（2° 场景 z11 各条高度差 ~0.02px），
 * 所以可视错位主要来自**影像源自身**的正射/datum 残差（国内卫星源常见几十米系统偏移）与 30m DEM 的脊线精度，
 * 不是我们算错。数学修不了源偏移 → 给一个"整体平移影像"的旋钮，并明确它不碰矢量。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';

const ENGINE = readFileSync(path.resolve(process.cwd(), 'src/engine/fengshui/yin/yin_terrain_3d_engine.ts'), 'utf8');
const SCENE = readFileSync(path.resolve(process.cwd(), 'src/components/visualizations/YinTerrain3DScene.tsx'), 'utf8');

describe('B3630c 影像配准微调', () => {
  it('锁1：引擎提供偏移 API，且并发重建用令牌丢弃过期结果', () => {
    expect(ENGINE).toContain('setSatelliteOffsetMeters(dx: number, dy: number): void');
    expect(ENGINE).toContain('getSatelliteOffsetMeters()');
    expect(ENGINE).toContain('satTexBuildToken');
    expect(ENGINE).toContain('if (token !== this.satTexBuildToken) return');
    // 偏移只喂给贴图计划
    expect(ENGINE).toContain('offsetMeters: this.config.satelliteOffsetMeters ?? null');
  });

  it('锁2：偏移不得进入矢量落位路径（geoToScene 不许被改动/带去偏移）', () => {
    const fnStart = ENGINE.indexOf('export function geoToScene(');
    const fnEnd = ENGINE.indexOf('export function sceneToGeo(');
    const body = ENGINE.slice(fnStart, fnEnd);
    expect(body).not.toContain('satelliteOffset');
    expect(body).toContain('METERS_PER_DEG_LAT');
    // 龙脉/穴位统一走 latlngToScene → geoToScene（不带偏移）
    expect(ENGINE).toContain('const p = geoToScene(lat, lng, dem.bbox, terrainScale);');
  });

  it('锁3：UI 有 ←→↑↓ 微调 + 复位 + 偏移读数，并持久化', () => {
    expect(SCENE).toContain('nudgeSatOffset');
    expect(SCENE).toContain('resetSatOffset');
    expect(SCENE).toContain('yin_sat_offset_m');
    expect(SCENE).toContain('配准');
    expect(SCENE).toContain('setSatelliteOffsetMeters(next.dx, next.dy)');
    // 只在卫星贴图开启时显示（没开贴图时调偏移没有意义）
    expect(SCENE).toMatch(/\{satEnabled && \(/);
  });

  it('锁4：偏移随首帧配置进入引擎（避免"先贴一次再跳一下"）', () => {
    expect(SCENE).toContain('satelliteOffsetMeters: satOffset');
    expect(ENGINE).toContain('satelliteOffsetMeters: config.satelliteOffsetMeters ?? { dx: 0, dy: 0 }');
  });

  it('锁5：瓦片加载统计可被 UI 读取（诚实告知缺块，不假装完整）', () => {
    expect(ENGINE).toContain('getSatelliteTileStats()');
    expect(ENGINE).toContain('块卫星瓦片未取到（缺口按底色显示）');
  });
});
