/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 道路高程语义判定（B3284）——高架/桥/隧道/堤路的跨源识别
 *
 * 背景（用户 2026-10-19 反馈「无高精度 DEM/GIS 数据如何保证准确」，门店地图外煞侧）：
 * `LocationContext.roads[].kind` 仅声明 `'surface' | 'elevated' | 'water'`，但全库**无任何赋值点**——
 * `yang/external_sha.ts` 的镰刀煞（curved + elevated + <80m）与穿心煞（elevated + <50m）
 * 因此恒不可达（死判据）。高架语义的可得证据有二：
 *   ① OSM 标签（`bridge` / `embankment` / `layer>0`；反向 `tunnel`）——测绘数据直接证据；
 *   ② DEM 交叉校验——道路中线相对横向两侧地形的抬高量（无标签乡村道路的兜底，属**地形推测**）。
 *
 * 诚实化：
 * - 证据分层 `osm_tag`（高置信）/ `dem_crosscheck`（中/低置信，随 DEM 分辨率降级）/ `none`；
 * - DEM 判据阈值取 ±3m 且要求分辨率 ≤60m（更粗分辨率下横向采样失真，不判升档）；
 * - 纯标注/语义层：不修改煞的扣分口径，只把 `kind` 填成有据可依的值并附证据说明。
 */

import type { RoadFeature } from './osm_types.ts';
import type { DEMGrid } from './yin/terrain.ts';

export type RoadElevationKind = 'elevated' | 'depressed' | 'surface';

export interface RoadElevationClass {
  roadId: string;
  kind: RoadElevationKind;
  /** 证据源：osm_tag=测绘标签；dem_crosscheck=地形推测；none=无证据（surface 缺省） */
  evidence: 'osm_tag' | 'dem_crosscheck' | 'none';
  confidence: 'high' | 'medium' | 'low';
  /** 道路相对两侧地形抬高量（米，正=高起；仅 DEM 路径有值） */
  reliefM?: number;
  note?: string;
}

/** DEM 交叉判定：道路高于两侧地形的最小抬高（米） */
const ELEVATED_THRESHOLD_M = 3;
/** DEM 交叉判定可用的最大分辨率（米）——更粗时横向采样失真 */
const MAX_RESOLUTION_FOR_CROSSCHECK = 60;

/** 经纬度 → 网格索引（与 yin/terrain 同式：bbox=[w,s,e,n]） */
function coordToGrid(dem: DEMGrid, lat: number, lng: number): [number, number] {
  const [w, s, e, n] = dem.bbox as [number, number, number, number];
  const c = Math.round(((lng - w) / (e - w)) * (dem.width - 1));
  const r = Math.round(((n - lat) / (n - s)) * (dem.height - 1));
  return [Math.min(dem.width - 1, Math.max(0, c)), Math.min(dem.height - 1, Math.max(0, r))];
}

function sampleElev(dem: DEMGrid, lat: number, lng: number): number | null {
  const [c, r] = coordToGrid(dem, lat, lng);
  const v = dem.data[r * dem.width + c];
  return Number.isFinite(v) ? v : null;
}

/**
 * 单条道路高程语义判定（纯函数）。
 * @param road OSM 道路要素（含 bridge/tunnel/layer/embankment 标签）
 * @param dem 可选 DEM 网格（无标签时的交叉校验源；缺省/不可用时不做推测）
 */
export function classifyRoadElevation(road: RoadFeature, dem?: DEMGrid | null): RoadElevationClass {
  const roadId = road.id;
  // ── ① OSM 标签直接证据（测绘数据，优先级最高）──
  if (road.bridge || road.embankment || (typeof road.layer === 'number' && road.layer > 0)) {
    const which = road.bridge ? 'bridge' : road.embankment ? 'embankment' : `layer=${road.layer}`;
    return {
      roadId, kind: 'elevated', evidence: 'osm_tag', confidence: 'high',
      note: `OSM 标签 ${which}：按高架/桥/堤路论（测绘直接证据）`,
    };
  }
  if (road.tunnel) {
    return {
      roadId, kind: 'depressed', evidence: 'osm_tag', confidence: 'high',
      note: 'OSM 标签 tunnel：按下穿/隧道论（测绘直接证据）',
    };
  }
  // ── ② DEM 交叉校验（无标签乡村道路兜底；地形推测，诚实标注）──
  if (dem && Number.isFinite(dem.resolution) && dem.resolution <= MAX_RESOLUTION_FOR_CROSSCHECK
      && (dem.width ?? 0) > 2 && Array.isArray(dem.bbox)) {
    const path = road.coordinates ?? [];
    if (path.length >= 2) {
      // 取中线若干采样点（最多 5 个）与横向 ±(≥2 格) 的高程差中位数——
      // 偏移须大于 1 格：等于 1 格时横向采样仍可能四舍五入回道路自身格（实测 ridge 反号）。
      const halfM = Math.max(dem.resolution * 2, 40);
      const dLat = halfM / 110540;
      const dLng = halfM / (111320 * Math.cos((path[0][0] * Math.PI) / 180));
      const rels: number[] = [];
      const idxs = path.length <= 5
        ? path.map((_, i) => i)
        : [0, Math.floor((path.length - 1) / 4), Math.floor((path.length - 1) / 2),
           Math.floor(3 * (path.length - 1) / 4), path.length - 1];
      for (const i of idxs) {
        const [la, ln] = path[i];
        const mid = sampleElev(dem, la, ln);
        // 横向两点（近似东/西向偏移；道路横向与偏移方向不必垂直，仅作两侧地形参照）
        const s1 = sampleElev(dem, la, ln + dLng);
        const s2 = sampleElev(dem, la, ln - dLng);
        if (mid == null || s1 == null || s2 == null) continue;
        rels.push(mid - (s1 + s2) / 2);
      }
      if (rels.length > 0) {
        rels.sort((a, b) => a - b);
        const relief = Math.round(rels[Math.floor(rels.length / 2)] * 10) / 10;
        const conf: RoadElevationClass['confidence'] = dem.resolution <= 30 && rels.length >= 3 ? 'medium' : 'low';
        if (relief >= ELEVATED_THRESHOLD_M) {
          return {
            roadId, kind: 'elevated', evidence: 'dem_crosscheck', confidence: conf, reliefM: relief,
            note: `DEM 交叉：路中高于两侧地形约 ${relief}m（无 OSM 高架标签，地形推测为高架/堤路，置信${conf === 'medium' ? '中' : '低'}）`,
          };
        }
        if (relief <= -ELEVATED_THRESHOLD_M) {
          return {
            roadId, kind: 'depressed', evidence: 'dem_crosscheck', confidence: conf, reliefM: relief,
            note: `DEM 交叉：路中低于两侧地形约 ${Math.abs(relief)}m（地形推测为下穿/堑路，置信${conf === 'medium' ? '中' : '低'}）`,
          };
        }
        return {
          roadId, kind: 'surface', evidence: 'dem_crosscheck', confidence: conf, reliefM: relief,
          note: `DEM 交叉：路中与两侧地形基本齐平（差 ${relief}m），按地面道路论`,
        };
      }
    }
  }
  return { roadId, kind: 'surface', evidence: 'none', confidence: 'high' };
}

/** 批量判定（供调用方一次收敛） */
export function classifyRoadElevations(
  roads: RoadFeature[],
  dem?: DEMGrid | null,
): Map<string, RoadElevationClass> {
  const out = new Map<string, RoadElevationClass>();
  for (const r of roads) out.set(r.id, classifyRoadElevation(r, dem));
  return out;
}
