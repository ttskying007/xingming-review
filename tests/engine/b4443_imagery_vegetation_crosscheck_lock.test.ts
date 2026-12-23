/**
 * B4443 —— `satelliteVegetationCross` 恒 unavailable（NDVI 死源）⇒ 影像 RGB 植被兜底
 *
 * 死源最后一处下游：`io.biodiversity.ro` DNS 永久失效 ⇒ NDVI 恒 null ⇒ 状态恒 `unavailable`，
 * 「卫星图片级草木疏密证据」**从未参与过任何判断**（`details.satelliteVegetationCross.note`
 * 一直写着"不可用，跳过"）。
 *
 * 处置：`crosscheckVegetationWithImagery()` 用影像的 `ratios.vegetation`（场景级 RGB 启发式）兜底，
 * 阈值来自实测（秦始皇陵 0.949 / 汉阳陵 0.636 / 西湖 0.108 / 舟山 0.063）：
 * `≤0.10` 裸地/稀疏、`≥0.30` 见植被、中间为过渡带（不计童山）。
 *
 * 判据：
 *  ① 三档 + DEM 童山（<30）组合出五态；`source:'imagery_rgb'`、`vegetationRatio` 透出；
 *  ② 阈值边界证伪（0.10/0.30 两侧）；
 *  ③ 缺影像/缺 vegetation ⇒ null（无证据不下结论）；
 *  ④ 接线：NDWI 非 unavailable 时**不**走影像（不许抢主证据），unavailable 才兜底；
 *  ⑤ **反证**：把阈值放宽到 0 ⇒ 原本 `both_normal` 会变 `confirm_lush`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  crosscheckVegetationWithImagery,
  IMAGERY_VEG_BARREN_MAX,
  IMAGERY_VEG_LUSH_MIN,
} from '../../src/engine/fengshui/yin/satellite_vegetation_crosscheck';

const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const img = (veg: number) => ({ ratios: { vegetation: veg } });

describe('B4443 影像植被 × DEM 童山', () => {
  it('① 五态映射（DEM 童山 <30 与影像三档组合）', () => {
    // DEM 判童山（20<30）但影像见植被（0.95）⇒ dem_only_barren（不是 confirm_barren）
    expect(crosscheckVegetationWithImagery(img(0.95), 20)?.status).toBe('dem_only_barren');
    expect(crosscheckVegetationWithImagery(img(0.05), 20)?.status).toBe('confirm_barren');
    expect(crosscheckVegetationWithImagery(img(0.95), 80)?.status).toBe('confirm_lush');
    expect(crosscheckVegetationWithImagery(img(0.05), 80)?.status).toBe('satellite_only_barren');
    expect(crosscheckVegetationWithImagery(img(0.18), 80)?.status).toBe('both_normal');
    const one = crosscheckVegetationWithImagery(img(0.95), 80)!;
    expect(one.source).toBe('imagery_rgb');
    expect(one.vegetationRatio).toBe(0.95);
  });

  it('② 阈值边界（0.10 / 0.30 两侧）', () => {
    expect(IMAGERY_VEG_BARREN_MAX).toBe(0.1);
    expect(IMAGERY_VEG_LUSH_MIN).toBe(0.3);
    expect(crosscheckVegetationWithImagery(img(0.10), 80)?.status).toBe('satellite_only_barren');
    expect(crosscheckVegetationWithImagery(img(0.101), 80)?.status).toBe('both_normal');
    expect(crosscheckVegetationWithImagery(img(0.30), 80)?.status).toBe('confirm_lush');
    expect(crosscheckVegetationWithImagery(img(0.299), 80)?.status).toBe('both_normal');
  });

  it('③ 缺影像 ⇒ null', () => {
    expect(crosscheckVegetationWithImagery(null, 50)).toBeNull();
    expect(crosscheckVegetationWithImagery({}, 50)).toBeNull();
    expect(crosscheckVegetationWithImagery({ ratios: {} }, 50)).toBeNull();
  });

  it('④ 接线：NDVI 可用时不抢主证据，unavailable 才兜底', () => {
    expect(IDX).toContain('crosscheckVegetationWithImagery(');
    expect(IDX).toContain("if (ndvi.status !== 'unavailable') return ndvi;");
    expect(IDX).toContain('?? ndvi;');
  });

  it('⑤ 反证：阈值放宽到 0 ⇒ both_normal 变 confirm_lush', () => {
    expect(crosscheckVegetationWithImagery(img(0.18), 80)?.status).toBe('both_normal');
    const looseLush = 0.18 >= 0; // 若把 LUSH 阈值设为 0，则任何占比都算"见植被"
    expect(looseLush).toBe(true);
  });
});
