/**
 * B2596 卫星 NDVI 植被 × DEM 童山交叉校验锁（用户反馈批②：多源交叉验证防遗漏）
 *
 * 用户反馈：「阴宅中对实际物理环境的识别与标注……除了基于 DEM 的数据，还要基于地图的图片，
 * 卫星图片，且多个源进行交叉检查验证防止遗漏」。
 * 现状审计：水体三源交叉已有（OSM×NDWI B2517 + DEM 汇水 B1343/B1052）；
 * 风塔抓取已有（dem_client generator:source=wind node+way 双查 + 3D 警示柱 + modern_sha 塔煞）；
 * **缺口 = NDVI 植被栅格零消费**——《葬书》五不葬「童山」仅 xue<30 评分推演判定，
 * 无卫星图片级物理信号交叉。本模块补第四源：NDVI×DEM 童山四态判定。
 *
 * 锁覆盖：
 *  1) 四态判定语义（两源一致×2 / 两源冲突×2 / 过渡带）+ unavailable 降级；
 *  2) 阈值口径（0.2/0.3/40%）与《葬书》古籍锚点；
 *  3) 源码锚：index.ts NDVI 并行拉取 + details 注入 + 前端呈现行。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  crosscheckSatelliteVegetation,
  NDVI_BARREN_THRESHOLD,
  NDVI_LUSH_THRESHOLD,
} from '../../src/engine/fengshui/yin/satellite_vegetation_crosscheck';
import type { SatelliteIndexResult } from '../../src/engine/fengshui/yin/satellite_index';

/** 构造均匀值 NDVI 栅格（值全为 v） */
function gridOf(v: number, n = 64): SatelliteIndexResult {
  const grid = new Float32Array(n).fill(v);
  return { grid, cols: 8, rows: 8, bounds: [0, 0, 1, 1], min: v, max: v, validCount: n };
}

const XUE: [number, number] = [0.5, 0.5];

describe('B2596 卫星 NDVI×DEM 童山交叉校验', () => {
  it('四态判定：两源一致（童山实锤/植被正常）', () => {
    // DEM 判童山(xue<30) + NDVI 0.1 稀疏 → confirm_barren（卫星图片级证据）
    const barren = crosscheckSatelliteVegetation(gridOf(0.1), XUE, 22);
    expect(barren.status).toBe('confirm_barren');
    expect(barren.ndviAtXue).toBeCloseTo(0.1);
    expect(barren.demXueScore).toBe(22);
    expect(barren.note).toContain('两源一致判童山');

    // DEM 未见童山(xue≥30) + NDVI 0.5 植被正常 → confirm_lush
    const lush = crosscheckSatelliteVegetation(gridOf(0.5), XUE, 75);
    expect(lush.status).toBe('confirm_lush');
    expect(lush.note).toContain('两源一致植被正常');
  });

  it('两源冲突：仅DEM判童山 / 仅卫星见裸地（数据缺口双向提示）', () => {
    // DEM 判童山但卫星见植被 → dem_only_barren（评分推演偏严/岩石地衣）
    const demOnly = crosscheckSatelliteVegetation(gridOf(0.45), XUE, 25);
    expect(demOnly.status).toBe('dem_only_barren');
    expect(demOnly.note).toContain('仅 DEM 判童山');

    // DEM 未见童山但卫星见裸地 → satellite_only_barren（评分维未覆盖草木疏密）
    const satOnly = crosscheckSatelliteVegetation(gridOf(0.12), XUE, 68);
    expect(satOnly.status).toBe('satellite_only_barren');
    expect(satOnly.note).toContain('仅卫星见裸地');
  });

  it('过渡带不计童山（0.2-0.3）+ 区域占比兜底（穴位无效像元）', () => {
    // NDVI 0.25 过渡带 + DEM 未见 → both_normal（不计童山）
    const trans = crosscheckSatelliteVegetation(gridOf(0.25), XUE, 70);
    expect(trans.status).toBe('both_normal');
    expect(trans.note).toContain('过渡带');

    // 穴位坐标 null → 栅格中心采样；均匀 0.15 栅格中心 <0.2 → 卫星侧童山信号
    const center = crosscheckSatelliteVegetation(gridOf(0.15), null, 65);
    expect(center.status).toBe('satellite_only_barren');
    expect(center.barrenRatio).toBe(1); // 全栅格 <0.2
  });

  it('unavailable 降级：null 栅格/全无效像元不校验（F7 静默惯例）', () => {
    const na = crosscheckSatelliteVegetation(null, XUE, 20);
    expect(na.status).toBe('unavailable');
    expect(na.ndviAtXue).toBeNull();
    expect(na.demXueScore).toBe(20); // DEM 侧依据仍透出供展示

    const allInvalid = { ...gridOf(0.5), grid: new Float32Array(64).fill(NaN), validCount: 0 };
    expect(crosscheckSatelliteVegetation(allInvalid, XUE, 20).status).toBe('unavailable');
  });

  it('阈值口径与《葬书》古籍锚点（ZS_038 五不葬童山 verified_original）', () => {
    expect(NDVI_BARREN_THRESHOLD).toBe(0.2);
    expect(NDVI_LUSH_THRESHOLD).toBe(0.3);
    const zs = fs.readFileSync(path.resolve(process.cwd(), 'src/engine/fengshui/passages/zangshu.ts'), 'utf8');
    expect(zs).toContain('童山不可葬');
    expect(zs).toContain('ZS_038');
  });

  it('源码锚：NDVI 并行拉取 + details 注入 + 前端呈现行（接线完备）', () => {
    const idx = fs.readFileSync(path.resolve(process.cwd(), 'src/engine/fengshui/yin/index.ts'), 'utf8');
    // 与 NDWI 并行（不增加串行时延）
    // B2848 锚演进：B2673 起 index.ts 用 __bboxRaw（bbox 守卫后变量）替代 dem.bbox 直引，
    // 语义不变（同一调用点），锚同步演进不削弱。
    expect(idx).toMatch(/fetchSatelliteIndex\(__bboxRaw[^\n]*'ndwi'\)/);
    expect(idx).toMatch(/fetchSatelliteIndex\(__bboxRaw[^\n]*'ndvi'\)/);
    /**
     * B4443 按能力迁移：`satelliteVegetationCross` 现在先在 IIFE 里算 NDVI 版，
     * `unavailable` 时再用影像 RGB 植被兜底（NDVI 死源）。断言跟到"两条路径都在"。
     */
    expect(idx).toContain('const ndvi = crosscheckSatelliteVegetation(');
    expect(idx).toContain("if (ndvi.status !== 'unavailable') return ndvi;");
    expect(idx).toContain('crosscheckVegetationWithImagery(');
    const ui = fs.readFileSync(path.resolve(process.cwd(), 'src/components/panels/yin/YinResultsPanel.tsx'), 'utf8');
    expect(ui).toContain('satelliteVegetationCross');
    expect(ui).toContain('卫星×地形童山校验');
  });
});
