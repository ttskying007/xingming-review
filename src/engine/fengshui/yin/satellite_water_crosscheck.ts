/**
 * 阴宅 · 卫星 NDWI × OSM 水体交叉校验（B2517）
 *
 * 定位（用户需求「多源相互校验」：地图数据/卫星图片/OSM 相互校验）：
 * - 现有校验族均为 OSM×DEM（B1050-B1063：脊谷骨架/龙脊/水谷/水口对偶）；
 *   卫星 NDWI 栅格（M3-T3.2）此前仅作展示叠加，未参与校验——本模块补齐该缺口。
 * - 三源口径：
 *   ① OSM 水体（矢量，人工标注，覆盖/时效有缺口）
 *   ② NDWI 卫星指数（栅格，物理信号，云/季节敏感）
 *   ③ DEM 汇水（几何推演，B1343）
 *   本模块 = ①×② 交叉；③ 已在 extractWaterSystem 与 B1052 中承担。
 *
 * 判定口径（诚实化标注）：
 * - NDWI > 0 水体信号（McFeeters 1996 定义）；≤ -0.1 明确非水（0~-0.2 为过渡带经验区间）；
 *   强水体像元占比阈值 8% 为经验参数（覆盖小河窄湖在 64×64 降采样栅格的可见性）。
 * - 采样点 = OSM 水体折线中点（近似——OSM 面状水体以坐标中点采样，不做像元级多边形填充）。
 * - NDWI 栅格不可用（null/validCount=0）→ 返回 null 不校验（卫星源静默降级惯例 F7）。
 */
import type { LatLng } from '../annotation_schema';
import type { SatelliteIndexResult } from './satellite_index';
import { sampleSatelliteIndex } from './satellite_index';

export type SatelliteWaterCrossStatus =
  | 'confirm' // OSM 有水 + NDWI 中位 >0：两源一致
  | 'mismatch_osm_only' // OSM 有水 + NDWI 中位 ≤-0.1：OSM 标注但卫星无水体信号（季节性干涸/数据陈旧/云污染）
  | 'satellite_only' // OSM 无水 + NDWI 强水体占比 >8%：卫星见水 OSM 缺失（覆盖缺口提示）
  | 'both_silent'; // OSM 无水 + NDWI 无强水体信号：两源均无水（一致无水）

export interface SatelliteWaterCross {
  status: SatelliteWaterCrossStatus | 'unavailable';
  /**
   * B4440 —— 这一份校验用的是**哪一路卫星证据**：
   * - `ndwi`：NDWI 栅格（`io.biodiversity.ro`，**DNS 已永久失效** ⇒ 实际恒不可用）
   * - `imagery_rgb`：天地图 18 级影像的 RGB 启发式分类（`/api/imagery/analyze`，客户端已取，随输入进引擎）
   * 不给就说明是旧报告/两者都不可用。
   */
  source?: 'ndwi' | 'imagery_rgb';
  /** OSM 水体采样点 NDWI 中位数（unavailable 时 null） */
  ndwiMedian: number | null;
  /** 全栅格有效像元中 NDWI>0 占比（0-1；unavailable 时 null） */
  ndwiWaterRatio: number | null;
  /** OSM 水体数量 */
  osmWaterCount: number;
  /** 成功采样的 OSM 水体采样点数 */
  sampledCount: number;
  /** 判读说明（去 markdown 标记，直接可展示） */
  note: string;
}

/** NDWI 水体判定阈值（>0 水体，McFeeters 定义） */
export const NDWI_WATER_THRESHOLD = 0;
/** NDWI 明确非水阈值（≤-0.1，0~-0.2 过渡带经验取下界） */
export const NDWI_DRY_THRESHOLD = -0.1;
/** 卫星-only 判定的强水体像元占比阈值（经验参数：64×64 降采样栅格小水体可见性下限） */
export const NDWI_WATER_RATIO_THRESHOLD = 0.08;

interface OsmWaterLike {
  coordinates?: LatLng[];
  name?: string;
  type?: string;
}

/** 折线中点（坐标序列中位索引点，近似） */
function polylineMidpoint(path: LatLng[]): LatLng | null {
  if (!Array.isArray(path) || path.length === 0) return null;
  const mid = path[Math.floor(path.length / 2)];
  return Array.isArray(mid) && mid.length >= 2 ? [mid[0], mid[1]] : null;
}

/** 数组中位数（空 → NaN） */
function median(values: number[]): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** NDWI 栅格可用性与全栅强水体占比 */
function ndwiGridStats(result: SatelliteIndexResult | null | undefined): { valid: boolean; waterRatio: number } {
  if (!result || !result.grid || result.validCount <= 0) return { valid: false, waterRatio: 0 };
  let valid = 0;
  let water = 0;
  for (let i = 0; i < result.grid.length; i++) {
    const v = result.grid[i];
    if (typeof v !== 'number' || Number.isNaN(v)) continue;
    valid++;
    if (v > NDWI_WATER_THRESHOLD) water++;
  }
  if (valid === 0) return { valid: false, waterRatio: 0 };
  return { valid: true, waterRatio: water / valid };
}

/**
 * 卫星 NDWI × OSM 水体交叉校验主入口。
 * 任何输入不可用返回 null（调用方 details.satelliteWaterCross 置 undefined，不展示）。
 */
export function crosscheckSatelliteWater(
  satelliteCtx: SatelliteIndexResult | null | undefined,
  osmWaterBodies: OsmWaterLike[] | null | undefined,
): SatelliteWaterCross | null {
  const stats = ndwiGridStats(satelliteCtx);
  const waters = Array.isArray(osmWaterBodies) ? osmWaterBodies : [];

  if (!stats.valid) {
    // 卫星不可用：若 OSM 也无水 → 无从校验返回 null；OSM 有水 → 透出「卫星不可用」状态
    if (waters.length === 0) return null;
    return {
      status: 'unavailable',
      source: 'ndwi',
      ndwiMedian: null,
      ndwiWaterRatio: null,
      osmWaterCount: waters.length,
      sampledCount: 0,
      note: '卫星 NDWI 栅格不可用（云覆盖/源失败），仅 OSM 水体展示，未交叉校验',
    };
  }

  // 采样 OSM 水体中点的 NDWI
  const samples: number[] = [];
  if (satelliteCtx) {
    for (const w of waters) {
      const mid = polylineMidpoint(w.coordinates ?? []);
      if (!mid) continue;
      const v = sampleSatelliteIndex(satelliteCtx, mid[0], mid[1]);
      if (typeof v === 'number' && !Number.isNaN(v)) samples.push(v);
    }
  }

  if (waters.length > 0) {
    const med = median(samples);
    if (samples.length === 0 || Number.isNaN(med)) {
      return {
        status: 'unavailable',
        ndwiMedian: null,
        ndwiWaterRatio: stats.waterRatio,
        osmWaterCount: waters.length,
        sampledCount: 0,
        note: 'OSM 水体均落在 NDWI 栅格范围外，未交叉校验',
      };
    }
    if (med > NDWI_WATER_THRESHOLD) {
      return {
        status: 'confirm',
        ndwiMedian: med,
        ndwiWaterRatio: stats.waterRatio,
        osmWaterCount: waters.length,
        sampledCount: samples.length,
        note: `卫星与地图数据一致：OSM ${waters.length} 处水体采样 NDWI 中位 ${med.toFixed(2)} > 0（水体信号）`,
      };
    }
    if (med <= NDWI_DRY_THRESHOLD) {
      return {
        status: 'mismatch_osm_only',
        ndwiMedian: med,
        ndwiWaterRatio: stats.waterRatio,
        osmWaterCount: waters.length,
        sampledCount: samples.length,
        note: `OSM 标注 ${waters.length} 处水体但卫星 NDWI 中位 ${med.toFixed(2)} ≤ ${NDWI_DRY_THRESHOLD}（非水信号）——可能季节性干涸/数据陈旧，建议实地核验`,
      };
    }
    // 过渡带（-0.1, 0]：不强行判定
    return {
      status: 'unavailable',
      ndwiMedian: med,
      ndwiWaterRatio: stats.waterRatio,
      osmWaterCount: waters.length,
      sampledCount: samples.length,
      note: `NDWI 中位 ${med.toFixed(2)} 处于水陆过渡带（${NDWI_DRY_THRESHOLD}~0），两源无矛盾但不强判`,
    };
  }

  // OSM 无水：看 NDWI 全栅是否见水
  if (stats.waterRatio > NDWI_WATER_RATIO_THRESHOLD) {
    return {
      status: 'satellite_only',
      ndwiMedian: null,
      ndwiWaterRatio: stats.waterRatio,
      osmWaterCount: 0,
      sampledCount: 0,
      note: `OSM 范围内无水体标注，但卫星 NDWI 强水体像元占比 ${(stats.waterRatio * 100).toFixed(1)}% > ${NDWI_WATER_RATIO_THRESHOLD * 100}%——地图数据可能存在覆盖缺口`,
    };
  }
  return {
    status: 'both_silent',
    ndwiMedian: null,
    ndwiWaterRatio: stats.waterRatio,
    osmWaterCount: 0,
    sampledCount: 0,
    note: '两源一致：OSM 无水体标注，卫星亦无强水体信号',
  };
}

/**
 * B4440 —— **影像 RGB × OSM 水体交叉校验**（NDWI 源已死时的替代路径）。
 *
 * 背景：NDWI/NDVI 的上游 `io.biodiversity.ro` **DNS 永久解析失败**（ENOTFOUND），
 * 于是 `crosscheckSatelliteWater()` 只会返回 `unavailable`（"卫星 NDWI 栅格不可用（云覆盖/源失败）"），
 * 用户在界面上看到的"卫星交叉校验"其实**从来没跑过**。
 *
 * 而客户端**本来就在取**天地图 18 级影像并随输入传进引擎（`imageryAnalysis`，B3299/B3302），
 * 服务端把它分类成 `ratios.water / nearestWaterEdge`（RGB 启发式，`pixelSizeM≈1m`）。
 * 实测 4 个点位（2026-11-13）：`waterRatio 0.0003–0.0133`、`nearestWaterEdge 17–261m`、耗时 559–849ms。
 *
 * 判据（用**最近水缘距离**作主信号，场景占比只作辅助 —— 占比对"离穴远近"不敏感）：
 *   · OSM 有水 且 影像见水（水缘 ≤500m 或占比 ≥1%）⇒ `confirm`
 *   · OSM 有水 但 影像未见水 ⇒ `mismatch_osm_only`（干涸/被植被遮挡/分辨率不足）
 *   · OSM 无水 但 影像见水 ⇒ `satellite_only`（OSM 覆盖缺口 —— 这正是用户要的"互相补盲"）
 *   · 两者都无水 ⇒ `both_silent`
 * 影像不可用 ⇒ null（保持"没有证据就不下结论"）。
 */
export function crosscheckWaterWithImagery(
  imagery: unknown,
  osmWaterBodies: OsmWaterLike[] | null | undefined,
): SatelliteWaterCross | null {
  const img = imagery as {
    ratios?: { water?: number; builtUp?: number };
    nearestWaterEdge?: { distanceM?: number } | null;
  } | null | undefined;
  if (!img || typeof img !== 'object') return null;
  const ratio = typeof img.ratios?.water === 'number' && Number.isFinite(img.ratios.water) ? img.ratios.water : null;
  const edgeM = typeof img.nearestWaterEdge?.distanceM === 'number' && Number.isFinite(img.nearestWaterEdge.distanceM)
    ? img.nearestWaterEdge.distanceM : null;
  if (ratio === null && edgeM === null) return null;

  const waters = Array.isArray(osmWaterBodies) ? osmWaterBodies : [];
  /**
   * B4448 —— **弱信号不许断言"OSM 缺失水体"**。
   *
   * 修好绿浊水判据后仍有残留假阳性：实测**秦岭林区 water 15.5% / 水缘 22m**
   * （树冠成片平滑 ⇒ 邻域块标准差也压不下来）。若按旧规则（占比 ≥0.5% 或水缘 ≤500m 即"见水"），
   * 森林会被判成"卫星见水 / OSM 缺失"，这是**把假阳性变成用户结论**。
   *
   * 现分强弱两级：
   *   · **强证据**（`strongWater`）：占比 ≥25% 或（水缘 ≤150m 且占比 ≥10%）—— 湖库/大河才会满足；
   *   · 弱信号只允许在 OSM **本身有水**时参与 `confirm`（两源都偏湿），**不允许独判 `satellite_only`**。
   */
  /**
   * 强证据**只看场景占比**（≥25%）。第一版还允许"水缘 ≤150m 且占比 ≥10%"，
   * 而秦岭林区正是 `水缘 22m / 占比 15.5%` ⇒ 又漏回来（弱信号被当强）。
   * 细窄河道不靠这条路判定 —— 它们通常 OSM 有标注，走 `confirm` 分支。
   */
  /**
   * **城区护栏**：城区大片阴影/深色屋顶同样"暗+平滑"，会被判成水。
   * 实测西安市区 `builtUp 32.5% / water 38.4%`（城中含护城河/公园水面，但 38% 明显偏高）；
   * 而湖库 `builtUp <1%`。⇒ 建成区占比 ≥15% 时，水占比**不再作为强证据**。
   */
  const builtRatio = typeof img.ratios?.builtUp === 'number' && Number.isFinite(img.ratios.builtUp)
    ? img.ratios.builtUp : 0;
  const urbanBackdrop = builtRatio >= IMAGERY_URBAN_BUILT_MIN;
  const strongWater = ratio !== null && ratio >= IMAGERY_WATER_RATIO_STRONG && !urbanBackdrop;
  const seesWater = strongWater
    || ((edgeM !== null && edgeM <= IMAGERY_WATER_EDGE_MAX_M) || (ratio !== null && ratio >= IMAGERY_WATER_RATIO_MIN));
  const edgeText = edgeM !== null ? `水缘 ${Math.round(edgeM)}m` : '水缘未知';
  const ratioText = ratio !== null ? `水面占比 ${(ratio * 100).toFixed(2)}%` : '占比未知';

  if (waters.length > 0 && seesWater) {
    return {
      status: 'confirm', source: 'imagery_rgb',
      ndwiMedian: null, ndwiWaterRatio: ratio, osmWaterCount: waters.length, sampledCount: 0,
      note: `影像与地图数据一致：OSM ${waters.length} 处水体，天地图 18 级影像亦见水（${edgeText}，${ratioText}）`,
    };
  }
  if (waters.length > 0 && !seesWater) {
    return {
      status: 'mismatch_osm_only', source: 'imagery_rgb',
      ndwiMedian: null, ndwiWaterRatio: ratio, osmWaterCount: waters.length, sampledCount: 0,
      note: `OSM 标注 ${waters.length} 处水体，但影像未见水（${edgeText}，${ratioText}）——可能干涸/被植被遮挡/水体过窄，建议实地核验`,
    };
  }
  if (waters.length === 0 && seesWater && !strongWater) {
    return {
      status: 'unavailable', source: 'imagery_rgb',
      ndwiMedian: null, ndwiWaterRatio: ratio, osmWaterCount: 0, sampledCount: 0,
      note: `OSM 无水体标注，影像仅有弱水信号（${edgeText}，${ratioText} < ${(IMAGERY_WATER_RATIO_STRONG * 100).toFixed(0)}%）——证据不足，不据此断定"地图缺水体"`,
    };
  }
  if (waters.length === 0 && seesWater) {
    return {
      status: 'satellite_only', source: 'imagery_rgb',
      ndwiMedian: null, ndwiWaterRatio: ratio, osmWaterCount: 0, sampledCount: 0,
      note: `OSM 范围内无水体标注，但影像见水（${edgeText}，${ratioText}）——地图数据可能存在覆盖缺口`,
    };
  }
  return {
    status: 'both_silent', source: 'imagery_rgb',
    ndwiMedian: null, ndwiWaterRatio: ratio, osmWaterCount: waters.length, sampledCount: 0,
    note: `两源均未见水（OSM ${waters.length} 处，影像 ${edgeText}，${ratioText}）`,
  };
}

/** 影像"见水"的水缘上限（米）：18 级影像 1m/px，500m 内能稳定分辨水体 */
export const IMAGERY_WATER_EDGE_MAX_M = 500;
/** 影像"弱见水"的场景占比下限（辅助信号；仅用于 OSM 亦有水时的 confirm 佐证） */
export const IMAGERY_WATER_RATIO_MIN = 0.005;
/**
 * B4448：**强水证据**阈值（可独判"卫星见水/OSM 缺失"）。
 * 实测（绿浊水判据修复后）：太湖/巢湖 **100%**、西湖湖心 41.7%、秦岭林区 **15.5%（残留假阳性）** ⇒ 取 25%。
 */
export const IMAGERY_WATER_RATIO_STRONG = 0.25;
/** 强证据的水缘上限（**当前未参与判定**：林区水缘也很近；保留常量供将来按"水体面积"升级） */
export const IMAGERY_WATER_EDGE_STRONG_M = 150;
/**
 * B4449：**城区护栏** —— 建成区占比 ≥ 该值时，水占比不作为强证据
 * （实测西安市区 built 32.5% / water 38.4%；湖库 built <1%）。
 */
export const IMAGERY_URBAN_BUILT_MIN = 0.15;
