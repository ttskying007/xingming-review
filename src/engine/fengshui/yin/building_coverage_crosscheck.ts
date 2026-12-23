/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 影像建筑 × OSM 建筑覆盖交叉校验（B3299）
 *
 * 定位（用户需求②「路、风塔、高建筑等元素有问题，是我们没识别到，其实有」的覆盖缺口发现）：
 *   现有四源校验族：OSM×DEM（B1050-B1063）、OSM×NDWI（B2517 水体）、NDVI×DEM（B2596 童山）。
 *   本模块补第五源交叉：**天地图 18 级影像（0.46m/px）的建筑连通域** × **OSM 建筑要素**。
 *
 * 判定口径（四态，对齐 B2517/B2596 status 语义）：
 *   - `confirm`：影像建成区占比与 OSM 建筑数**均显著** → 两源一致（覆盖正常）
 *   - `osm_missing`：影像建成区占比高（≥阈值）但 OSM 建筑数**少/为 0** → **OSM 覆盖缺口**
 *     （外煞判据可能漏检，结论需降级提示 + 建议手工标注）
 *   - `image_sparse`：OSM 建筑多但影像建成区占比低 → 影像时相/云影/树木遮挡导致漏判（不否定 OSM）
 *   - `both_silent`：两源均无 → 一致无建成区
 *   - `unavailable`：影像分析不可用（端点失败/无 key）→ 不校验
 *
 * 诚实化：影像为可见光启发式（method=rgb_heuristic），10m/px 级不可辨单体；本模块用
 *   天地图 0.46m/px 影像，仍受时相/阴影/树冠遮挡影响——**只用于发现 OSM 缺口，不替代 OSM 判据**。
 * 纯函数，无 DOM 依赖。
 */

export type BuildingCoverageCrossStatus =
  | 'confirm'
  | 'osm_missing'
  | 'image_sparse'
  | 'both_silent'
  | 'unavailable';

export interface BuildingCoverageCross {
  status: BuildingCoverageCrossStatus;
  /** 影像建成区像元占比（0-1） */
  imageBuiltRatio: number | null;
  /** 影像检出的建筑连通域数（≥30px 面积） */
  imageBlobCount: number | null;
  /** OSM 建筑要素数（范围内） */
  osmBuildingCount: number;
  /** 判读说明 */
  note: string;
  /** 是否需要提示用户补充/核实（osm_missing 时为 true） */
  needsManualCheck: boolean;
}

/** 影像「建成区显著」阈值（占比 ≥15%，经验参数 developer_note） */
export const IMAGE_BUILT_RATIO_THRESHOLD = 0.15;
/** OSM「建筑显著」阈值（≥3 个要素） */
export const OSM_BUILDING_COUNT_THRESHOLD = 3;

/**
 * 交叉校验（纯函数）。
 * @param image 影像分析结果（可为 null=端点失败/未启用）
 * @param osmBuildingCount OSM 建筑要素数（已按半径过滤）
 */
export function crosscheckBuildingCoverage(
  image: { ratios?: { builtUp?: number } | null; buildings?: { totalBlobs?: number } | null } | null | undefined,
  osmBuildingCount: number,
): BuildingCoverageCross {
  const osm = Math.max(0, Math.round(osmBuildingCount));
  if (!image || !image.ratios || typeof image.ratios.builtUp !== 'number') {
    return {
      status: 'unavailable',
      imageBuiltRatio: null,
      imageBlobCount: null,
      osmBuildingCount: osm,
      note: '影像分析不可用（端点失败/未启用），建筑覆盖交叉校验跳过——OSM 建筑判据照常运行',
      needsManualCheck: false,
    };
  }
  const ratio = image.ratios.builtUp;
  const blobs = image.buildings?.totalBlobs ?? 0;
  const imageSignificant = ratio >= IMAGE_BUILT_RATIO_THRESHOLD;
  const osmSignificant = osm >= OSM_BUILDING_COUNT_THRESHOLD;

  let status: BuildingCoverageCrossStatus;
  let note: string;
  let needsManualCheck = false;

  if (imageSignificant && osmSignificant) {
    status = 'confirm';
    note = `两源一致：影像建成区占比 ${(ratio * 100).toFixed(1)}%（检出 ${blobs} 个建筑轮廓），OSM 建筑 ${osm} 个——建筑类外煞判据覆盖正常`;
  } else if (imageSignificant && !osmSignificant) {
    status = 'osm_missing';
    needsManualCheck = true;
    note = `⚠ OSM 覆盖可能不全：影像显示建成区占比 ${(ratio * 100).toFixed(1)}%（检出 ${blobs} 个建筑轮廓），但 OSM 仅 ${osm} 个建筑要素——建筑类外煞（天斩/壁刀/尖角/逼压）可能漏检，建议以地图手工标注补充后再判定`;
  } else if (!imageSignificant && osmSignificant) {
    status = 'image_sparse';
    note = `影像建成区占比仅 ${(ratio * 100).toFixed(1)}%，而 OSM 有 ${osm} 个建筑——可能因影像时相/云影/树冠遮挡/建筑稀疏低矮，以 OSM 为准，影像不否定`;
  } else {
    status = 'both_silent';
    note = `两源均无显著建成区（影像 ${(ratio * 100).toFixed(1)}%，OSM ${osm} 个）——一致判定为低密度区`;
  }

  return {
    status,
    imageBuiltRatio: Math.round(ratio * 10000) / 10000,
    imageBlobCount: blobs,
    osmBuildingCount: osm,
    note,
    needsManualCheck,
  };
}
