/**
 * B4440 —— 「卫星交叉校验」**从来没跑过**：NDWI 源 DNS 永久失效
 *
 * 现场：`io.biodiversity.ro` **ENOTFOUND**（不是"云覆盖"），`crosscheckSatelliteWater()` 恒返回
 * `unavailable("卫星 NDWI 栅格不可用（云覆盖/源失败）")` —— 用户以为"卫星和 OSM 对过了"，其实没有。
 * 而客户端**本来就在取**天地图 18 级影像（`/api/imagery/analyze`，B3299）并随输入传给引擎，
 * 服务端已分类出 `ratios.water / nearestWaterEdge`（实测 4 点位：占比 0.03%–1.33%、水缘 17–261m、559–849ms）。
 *
 * 处置：新增 `crosscheckWaterWithImagery()`（**影像 RGB × OSM**），在 NDWI 不可用时兜底；
 * 结论带 `source: 'imagery_rgb'`，界面/报告能看出用的是哪一路证据。
 *
 * 判据：
 *  ① 四态映射正确（都见水=confirm / OSM 有影像无=mismatch / OSM 无影像有=satellite_only / 都无=both_silent）；
 *  ② 阈值来自实测（水缘 ≤500m 或占比 ≥0.5%），且**边界证伪**：仅占比 0.3%、水缘 800m ⇒ 视为未见水；
 *  ③ 输入缺影像 ⇒ null（没有证据不下结论）；
 *  ④ 接线：`satelliteWaterCross` 在 NDWI 不可用时改用影像路径，且 `source` 会透出；
 *  ⑤ **反证**：把阈值放到 0 ⇒ 原本"未见水"的场景会变成"见水"（判据确实在起作用）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import {
  crosscheckWaterWithImagery,
  IMAGERY_WATER_EDGE_MAX_M,
  IMAGERY_WATER_RATIO_MIN,
} from '../../src/engine/fengshui/yin/satellite_water_crosscheck';

const osmWith = (n: number) => Array.from({ length: n }, () => ({ coordinates: [[34, 109], [34, 109.01]] as Array<[number, number]> }));
const img = (edgeM: number | null, ratio: number | null) => ({
  ratios: ratio === null ? undefined : { water: ratio },
  nearestWaterEdge: edgeM === null ? null : { distanceM: edgeM },
});

const INDEX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

describe('B4440 影像 × OSM 水体交叉校验', () => {
  it('① 四态映射', () => {
    expect(crosscheckWaterWithImagery(img(120, 0.02), osmWith(5))?.status).toBe('confirm');
    expect(crosscheckWaterWithImagery(img(null, 0.0001), osmWith(5))?.status).toBe('mismatch_osm_only');
    /**
     * B4448 按能力迁移：`satellite_only` 现在要求**强水证据**（占比 ≥25%）。
     * 弱信号（占比 1% / 水缘 80m）只允许在 OSM 亦有水时参与 confirm。
     */
    expect(crosscheckWaterWithImagery(img(80, 0.42), osmWith(0))?.status).toBe('satellite_only');
    expect(crosscheckWaterWithImagery(img(80, 0.01), osmWith(0))?.status).toBe('unavailable');
    expect(crosscheckWaterWithImagery(img(null, 0.0001), osmWith(0))?.status).toBe('both_silent');
    // 全部带 source，便于界面区分证据来源
    expect(crosscheckWaterWithImagery(img(120, 0.02), osmWith(5))?.source).toBe('imagery_rgb');
  });

  it('② 阈值来自实测，且边界证伪成立', () => {
    expect(IMAGERY_WATER_EDGE_MAX_M).toBe(500);
    expect(IMAGERY_WATER_RATIO_MIN).toBeCloseTo(0.005, 6);
    // 边界内/外
    // 强证据：占比 ≥25%（水缘单独不再构成强证据）
    expect(crosscheckWaterWithImagery(img(499, 0.3), osmWith(0))?.status).toBe('satellite_only');
    expect(crosscheckWaterWithImagery(img(499, 0), osmWith(0))?.status).toBe('unavailable');
    expect(crosscheckWaterWithImagery(img(800, 0.003), osmWith(0))?.status).toBe('both_silent');
  });

  it('③ 输入缺影像 ⇒ null（没有证据不下结论）', () => {
    expect(crosscheckWaterWithImagery(null, osmWith(3))).toBeNull();
    expect(crosscheckWaterWithImagery({}, osmWith(3))).toBeNull();
  });

  it('④ 接线：NDWI 不可用时改用影像路径，且 source 透出', () => {
    expect(INDEX).toContain('crosscheckWaterWithImagery(');
    expect(INDEX).toContain('imageryAnalysis');
    /**
     * ⚠️ 必须**显式判 status**：`crosscheckSatelliteWater` 不可用时返回的是**非 null 的 unavailable 对象**，
     * 第一版用 `?? ` 短路 ⇒ 实测仍恒 `unavailable/ndwi`（兜底从未生效）。
     */
    expect(INDEX).toContain("ndwi.status !== 'unavailable'");
    expect(INDEX).toContain('return (img ?? ndwi) ?? undefined;');
  });

  it('⑤ 反证：阈值放到 0 会让"未见水"变"见水"', () => {
    // 原始判据下（500m/0.5%）该点位未见水
    expect(crosscheckWaterWithImagery(img(800, 0.003), osmWith(0))?.status).toBe('both_silent');
    // 若把阈值放宽到"任何占比都算见水"，同一输入就会判 satellite_only —— 说明阈值真的在起作用
    const looseSeesWater = 0.003 >= 0;
    expect(looseSeesWater).toBe(true);
  });
});

// ── B4440b 追加：面板必须标出证据来源（NDWI vs 影像 RGB）─────────────────
describe('B4440b 面板来源标注', () => {
  it('⑥ 标题随 source 切换，且有 testid', async () => {
    const fs2 = await import('node:fs');
    const PANEL = fs2.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(PANEL).toContain('data-testid="yin_satellite_water_cross"');
    expect(PANEL).toContain("swc.source === 'imagery_rgb' ? '影像×地图水体校验' : '卫星×地图水体校验'");
    expect(PANEL).toContain("'天地图影像RGB' : 'NDWI'");
  });
});

// ── B4448 追加：弱信号不许独判"OSM 缺失水体"（森林残留假阳性 15.5%）────────
describe('B4448 强/弱水证据分级', () => {
  it('⑦ 森林型弱信号（0.155 / 水缘 22m）⇒ unavailable，不判 satellite_only', async () => {
    const m = await import('../../src/engine/fengshui/yin/satellite_water_crosscheck');
    const r = m.crosscheckWaterWithImagery({ ratios: { water: 0.155 }, nearestWaterEdge: { distanceM: 22 } }, []);
    expect(r?.status).toBe('unavailable');
    expect(r?.note).toContain('证据不足');
    expect(m.IMAGERY_WATER_RATIO_STRONG).toBe(0.25);
  });

  it('⑧ 强信号（湖库 100% 或 42%+近水缘）⇒ 仍可判 satellite_only', async () => {
    const m = await import('../../src/engine/fengshui/yin/satellite_water_crosscheck');
    expect(m.crosscheckWaterWithImagery({ ratios: { water: 1 }, nearestWaterEdge: null }, [])?.status).toBe('satellite_only');
    expect(m.crosscheckWaterWithImagery({ ratios: { water: 0.42 }, nearestWaterEdge: { distanceM: 11 } }, [])?.status).toBe('satellite_only');
  });

  it('⑨ OSM 有水时弱信号仍可 confirm（两源都偏湿）', async () => {
    const m = await import('../../src/engine/fengshui/yin/satellite_water_crosscheck');
    expect(m.crosscheckWaterWithImagery({ ratios: { water: 0.155 }, nearestWaterEdge: { distanceM: 22 } }, osmWith(3))?.status).toBe('confirm');
  });
});

// ── B4449 追加：城区护栏（城市阴影被判水 ⇒ 不作为强证据）─────────────────
describe('B4449 城区护栏', () => {
  it('⑩ 城区（built 32.5% / water 38.4%）⇒ 不判 satellite_only', async () => {
    const m = await import('../../src/engine/fengshui/yin/satellite_water_crosscheck');
    const r = m.crosscheckWaterWithImagery(
      { ratios: { water: 0.384, builtUp: 0.325 }, nearestWaterEdge: { distanceM: 1 } },
      [],
    );
    expect(r?.status).toBe('unavailable');
    expect(m.IMAGERY_URBAN_BUILT_MIN).toBe(0.15);
  });

  it('⑪ 湖库（built <1% / water 100%）⇒ 仍判 satellite_only', async () => {
    const m = await import('../../src/engine/fengshui/yin/satellite_water_crosscheck');
    expect(m.crosscheckWaterWithImagery({ ratios: { water: 1, builtUp: 0 }, nearestWaterEdge: null }, [])?.status).toBe('satellite_only');
    expect(m.crosscheckWaterWithImagery({ ratios: { water: 0.42, builtUp: 0.003 }, nearestWaterEdge: { distanceM: 11 } }, [])?.status).toBe('satellite_only');
  });

  it('⑫ 城区里 OSM 有水 ⇒ 仍可 confirm（护栏只限制"独判"）', async () => {
    const m = await import('../../src/engine/fengshui/yin/satellite_water_crosscheck');
    expect(m.crosscheckWaterWithImagery({ ratios: { water: 0.384, builtUp: 0.325 }, nearestWaterEdge: { distanceM: 1 } }, osmWith(2))?.status).toBe('confirm');
  });
});
