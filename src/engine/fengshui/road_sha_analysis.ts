/**
 * 道路外煞几何分析引擎 — 路冲（直冲煞）/ 反弓煞 精确判定
 *
 * 基于 OSM 真实道路折线（geospatial_fetch）+ 弧形几何检测（water_method.detectArcShape），
 * 替代旧版仅凭 mock 角度数组的粗判，消除"外煞不随坐标变化/路冲误报"问题。
 *
 * 判定规则（与计划验收标准一致）：
 * - 路冲：道路末段行进方向指向店铺 ±22.5°，且端点距离 <200m
 * - 反弓：弧形凸面朝向店铺（arc='reverse'）且最近距离 <100m
 * - 距离 ≥300m 的道路一律不触发任何处罚
 */

import { detectArcShape } from './yin/water_method';
import { calculateDistance, pointToPathDistance } from './geospatial_fetch';
import type { BuildingFeature, RoadFeature, TowerFeature } from './osm_types';
import type { LocationContext } from './yang/external_sha';

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

export type RoadShaType = 'luchong' | 'fangong' | 'none';

/** 单条道路的煞形分析结果 */
export interface RoadShaResult {
  roadId: string;
  roadName: string;
  /** 几何形态 */
  shape: 'straight' | 'bow_out' | 'bow_in';
  /** 曲率指标（正=环抱，负=反弓） */
  curvature: number;
  /** 道路到店铺的最近距离（米） */
  minDistance: number;
  /** 是否直冲 */
  isRushing: boolean;
  /** 煞种类 */
  shaType: RoadShaType;
  severity: 'severe' | 'moderate' | 'mild' | 'none';
  /** 扣分（正数，0=无罚） */
  scorePenalty: number;
  /** 店铺→道路最近点的方位角（度，0=北顺时针），供罗盘/3D 标注 */
  bearing: number;
  /** B3281：判定赖信度——阈值临界/节点稀疏时降级（低精度 GIS 数据下的不确定性显式化） */
  confidence?: 'high' | 'medium' | 'low';
  /** B3281：不确定性说明（临界/数据稀疏原因） */
  uncertaintyNote?: string;
  description: string;
}

/** 建筑/构筑物类外煞来源（P4.1 扩展：天斩/壁刀/尖角/高压线塔） */
export type ExternalShaSource = 'sky_cut' | 'wall_blade' | 'sharp_corner' | 'power_pylon';

/** 单条建筑/构筑物类煞分析结果（P4.1） */
export interface BuildingShaResult {
  sourceId: string;
  sourceName: string;
  shaType: ExternalShaSource;
  severity: 'severe' | 'moderate' | 'mild' | 'none';
  scorePenalty: number;
  /** 店铺→煞源方位角（度，0=北顺时针） */
  bearing: number;
  /** 店铺→煞源距离（米） */
  distance: number;
  /** 煞源落点 [lat, lng]，供地图直接标注 */
  center: [number, number];
  /** B3281：赖信度（同 RoadShaResult 口径） */
  confidence?: 'high' | 'medium' | 'low';
  uncertaintyNote?: string;
  description: string;
}

/** 地图标注提示：一条可直接绘制的煞源点 */
export interface ExternalShaGeoHint {
  shaType: ExternalShaSource;
  center: [number, number];
  bearingDeg: number;
  distanceM: number;
}

/** analyzeExternalShas 可选扩展输入（P4.1：建筑/塔要素） */
export interface ExternalShaExtras {
  buildings?: BuildingFeature[];
  towers?: TowerFeature[];
}

/** B3281：数据完整度分级（OSM 覆盖稀疏区的「无煞」误读防护） */
export type ShaDataCompletenessLevel = 'none' | 'sparse' | 'ok';

export interface ShaDataCompleteness {
  level: ShaDataCompletenessLevel;
  roadCount: number;
  buildingCount: number;
  note: string;
}

/** 多道路汇总分析 */
export interface ExternalShaAnalysis {
  roadShaList: RoadShaResult[];
  /** P4.1：建筑/塔类煞（天斩/壁刀/尖角/高压线塔）；未传 extras 时为 undefined */
  buildingShaList?: BuildingShaResult[];
  totalRiskScore: number;
  dominantShaType: RoadShaType;
  /** P4.1：地图直接标注的煞源提示（未传 extras 时为 undefined） */
  geoHints?: ExternalShaGeoHint[];
  /** B3281：数据完整度分层——低密度区不将「无煞」当结论 */
  dataCompleteness?: ShaDataCompleteness;
}

/** 不触发处罚的距离下限（米） */
const SAFE_DISTANCE = 300;
/** B3281：路冲角阈值（弧度）——22.5°，与 detectRushingRoad 默认值同源 */
const RUSH_ANGLE_THRESHOLD_RAD = Math.PI / 8;
/** B3281：临界带宽（度）——角偏差处在该阈值下方 4° 内视为临界，结论可能因数据精度翻转 */
const NEAR_THRESHOLD_ANGLE_DEG = 4;
/** B3281：稀疏判定阈值——道路与建筑计数均低于此值且非零时归 sparse */
const SPARSE_COUNT_THRESHOLD = 3;

/**
 * B3281：外煞判定赖信度评估（不依赖更高精度数据的准确性保障——把不确定性显式化）
 * - 路冲：角偏差接近 22.5° 阈值 / 冲煞端距接近 200m 冲力散线 / 折线节点过少 → 降级
 * - 反弓：最近距离接近 100m 判定线 → 降级
 * - 折线节点 <4：OSM 粗化几何，弧形/方向判定不稳 → 降级（低精度 GIS 的典型表现）
 */
function assessShaConfidence(opts: {
  angleDiffRad: number | null;
  minDistance: number;
  nodeCount: number;
  kind: 'luchong' | 'fangong';
}): { confidence: 'high' | 'medium' | 'low'; note?: string } {
  const notes: string[] = [];
  let level: 'high' | 'medium' | 'low' = 'high';
  const downgrade = (l: 'medium' | 'low') => {
    if (l === 'low' || level === 'low') level = 'low';
    else if (l === 'medium' && level === 'high') level = 'medium';
  };
  if (opts.nodeCount < 4) {
    downgrade('low');
    notes.push(`折线仅 ${opts.nodeCount} 个节点（OSM 粗化几何），方向/弧度判定不稳`);
  }
  if (opts.kind === 'luchong' && opts.angleDiffRad != null) {
    const diffDeg = opts.angleDiffRad * 180 / Math.PI;
    const thrDeg = RUSH_ANGLE_THRESHOLD_RAD * 180 / Math.PI;
    if (diffDeg > thrDeg - NEAR_THRESHOLD_ANGLE_DEG) {
      downgrade('low');
      notes.push(`角偏差 ${diffDeg.toFixed(1)}° 接近 ${thrDeg.toFixed(1)}° 判定阈值，结论可能随坐标精度翻转`);
    }
    if (opts.minDistance > 180) {
      downgrade('medium');
      notes.push(`冲煞端距 ${Math.round(opts.minDistance)}m 接近 200m 冲力散线`);
    }
  }
  if (opts.kind === 'fangong' && opts.minDistance > 80) {
    downgrade('medium');
    notes.push(`弧形最近距离 ${Math.round(opts.minDistance)}m 接近 100m 判定线`);
  }
  return notes.length > 0 ? { confidence: level, note: notes.join('；') } : { confidence: level };
}

/** B3281：数据完整度分级（道路/建筑计数） */
export function assessShaDataCompleteness(
  roadCount: number,
  buildingCount: number,
): ShaDataCompleteness {
  const total = roadCount + buildingCount;
  if (total === 0) {
    return {
      level: 'none', roadCount, buildingCount,
      note: '周边无道路/建筑矢量数据——可能是 OSM 未测绘而非真无煞，外煞评估不可据此下「无煞」结论，建议地图手工标注核实',
    };
  }
  if (roadCount < SPARSE_COUNT_THRESHOLD && buildingCount < SPARSE_COUNT_THRESHOLD) {
    return {
      level: 'sparse', roadCount, buildingCount,
      note: `周边 OSM 地物稀疏（道路 ${roadCount} / 建筑 ${buildingCount}）——低密度区常有未测绘地物，外煞结论仅供参考，建议手工标注核实`,
    };
  }
  return { level: 'ok', roadCount, buildingCount, note: '' };
}

// ═══════════════════════════════════════
// 几何工具
// ═══════════════════════════════════════

/** 两点方位角（度，0=北顺时针），点为 [lat, lng] */
export function bearingBetween(from: [number, number], to: [number, number]): number {
  const dLat = to[0] - from[0];
  const dLng = (to[1] - from[1]) * Math.cos(from[0] * Math.PI / 180);
  const rad = Math.atan2(dLng, dLat); // 北=0，东=+90
  return (rad * 180 / Math.PI + 360) % 360;
}

/** 折线上距参考点最近的顶点 */
function nearestVertex(path: [number, number][], target: [number, number]): [number, number] {
  let best = path[0];
  let bestD = Infinity;
  for (const p of path) {
    const d = calculateDistance(target, p);
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

// ═══════════════════════════════════════
// 核心检测
// ═══════════════════════════════════════

/**
 * 路冲（直冲煞）检测：距店铺最近的道路端点，其末段行进方向是否指向店铺
 *
 * @param path 道路折线 [lat, lng][]
 * @param target 店铺坐标 [lat, lng]
 * @param thresholdAngle 夹角阈值（弧度），默认 π/8 = ±22.5°
 */
export function detectRushingRoad(
  path: [number, number][],
  target: [number, number],
  thresholdAngle: number = Math.PI / 8,
): { isRushing: boolean; angleDiff: number; headEnd: [number, number] | null } {
  if (!path || path.length < 2) {
    return { isRushing: false, angleDiff: Math.PI, headEnd: null };
  }
  // 取距店铺更近的一端作为冲煞端
  const dHead = calculateDistance(target, path[0]);
  const dTail = calculateDistance(target, path[path.length - 1]);
  const headFirst = dHead <= dTail;
  const endIdx = headFirst ? 0 : path.length - 1;
  const innerIdx = headFirst ? Math.min(2, path.length - 1) : Math.max(path.length - 3, 0);
  const endPt = path[endIdx];
  const endDist = headFirst ? dHead : dTail;

  // 端点距离 ≥200m 冲力已散，不判路冲
  if (endDist >= 200 || endIdx === innerIdx) {
    return { isRushing: false, angleDiff: Math.PI, headEnd: endPt };
  }

  // 末段行进方向（从内点指向端点）vs 端点→店铺方向的夹角
  const segBearing = bearingBetween(path[innerIdx], endPt);
  const toTargetBearing = bearingBetween(endPt, target);
  let diffDeg = Math.abs(segBearing - toTargetBearing);
  if (diffDeg > 180) diffDeg = 360 - diffDeg;
  const angleDiff = diffDeg * Math.PI / 180;

  return { isRushing: angleDiff < thresholdAngle, angleDiff, headEnd: endPt };
}

/**
 * 反弓煞检测：复用 detectArcShape，弧形背向店铺且最近距离 <100m 判定成立
 */
export function detectBowSha(
  roadPath: [number, number][],
  target: [number, number],
): Pick<RoadShaResult, 'shape' | 'curvature' | 'minDistance' | 'shaType' | 'severity' | 'scorePenalty'> {
  const arc = detectArcShape(roadPath, target);
  const shape: RoadShaResult['shape'] =
    arc.arc === 'reverse' ? 'bow_out' : arc.arc === 'embrace' ? 'bow_in' : 'straight';

  if (arc.arc === 'reverse' && arc.minDistance < 100) {
    const severe = arc.minDistance < 50;
    return {
      shape, curvature: arc.curvature, minDistance: arc.minDistance,
      shaType: 'fangong',
      severity: severe ? 'severe' : 'moderate',
      scorePenalty: severe ? 15 : 10,
    };
  }
  return {
    shape, curvature: arc.curvature, minDistance: arc.minDistance,
    shaType: 'none', severity: 'none', scorePenalty: 0,
  };
}

/**
 * 天斩煞检测（P4.1）：两栋建筑之间的窄缝对准店铺
 *
 * 判定：两栋建筑到店铺的方位角差 <14° 且距离均 <65m（阈值与 external_sha.ts
 * 既有简化版一致；此处基于真实 BuildingFeature 坐标，落点取两建筑中心连线中点）
 */
export function detectSkyCutShas(
  buildings: BuildingFeature[],
  target: [number, number],
): BuildingShaResult[] {
  const out: BuildingShaResult[] = [];
  const blds = buildings.filter(b => b.distance < 65);
  for (let i = 0; i < blds.length; i++) {
    for (let j = i + 1; j < blds.length; j++) {
      const a = blds[i];
      const b = blds[j];
      const gap = Math.abs(bearingBetween(target, a.center) - bearingBetween(target, b.center));
      const gapDeg = Math.min(gap, 360 - gap);
      if (gapDeg >= 14) continue;
      const avgDist = (a.distance + b.distance) / 2;
      const mid: [number, number] = [
        (a.center[0] + b.center[0]) / 2,
        (a.center[1] + b.center[1]) / 2,
      ];
      const severe = avgDist < 25;
      out.push({
        sourceId: `skycut-${a.id}-${b.id}`,
        sourceName: `${a.name || '建筑'}与${b.name || '建筑'}间窄缝`,
        shaType: 'sky_cut',
        severity: severe ? 'severe' : 'moderate',
        scorePenalty: severe ? 22 : 15,
        bearing: Math.round(bearingBetween(target, mid)),
        distance: Math.round(avgDist),
        center: mid,
        description: `两栋建筑间窄缝（约${gapDeg.toFixed(0)}°）正对，距约${Math.round(avgDist)}m，犯天斩煞`,
      });
    }
  }
  return out;
}

/**
 * 壁刀/尖角煞检测（P4.1）：建筑侧墙（壁刀）或突出角点（尖角）正对店铺
 *
 * 基于多边形顶点几何：最近顶点明显比质心更近（突出）→ 尖角对射；否则按侧墙处理
 */
export function detectBuildingEdgeShas(
  buildings: BuildingFeature[],
  target: [number, number],
): BuildingShaResult[] {
  const out: BuildingShaResult[] = [];
  for (const bld of buildings) {
    if (bld.distance >= 60) continue;
    let nearest: [number, number] = bld.center;
    let nearestDist = bld.distance;
    if (bld.coordinates && bld.coordinates.length >= 3) {
      for (const v of bld.coordinates) {
        const d = calculateDistance(target, v);
        if (d < nearestDist) { nearestDist = d; nearest = v; }
      }
    }
    const protrudes = nearestDist < bld.distance - 6; // 角点明显比质心更近 → 尖角对射
    const severe = bld.distance < 15;
    if (protrudes && bld.distance < 55) {
      out.push({
        sourceId: `corner-${bld.id}`,
        sourceName: bld.name || '建筑',
        shaType: 'sharp_corner',
        severity: severe ? 'severe' : 'moderate',
        scorePenalty: severe ? 18 : 12,
        bearing: Math.round(bearingBetween(target, nearest)),
        distance: Math.round(bld.distance),
        center: nearest,
        description: `${Math.round(bld.distance)}m 处建筑尖角正对（角点距${Math.round(nearestDist)}m），犯尖角煞`,
      });
    } else if (!protrudes && bld.distance < 40) {
      out.push({
        sourceId: `blade-${bld.id}`,
        sourceName: bld.name || '建筑',
        shaType: 'wall_blade',
        severity: severe ? 'severe' : 'moderate',
        scorePenalty: severe ? 18 : 12,
        bearing: Math.round(bearingBetween(target, bld.center)),
        distance: Math.round(bld.distance),
        center: bld.center,
        description: `${Math.round(bld.distance)}m 处建筑侧墙如刃正切，犯壁刀煞`,
      });
    }
  }
  return out;
}

/**
 * 高压线塔检测（P4.1）：pylon 输电铁塔 <100m 视为尖射源
 */
export function detectPylonShas(
  towers: TowerFeature[],
  target: [number, number],
): BuildingShaResult[] {
  const out: BuildingShaResult[] = [];
  for (const t of towers) {
    if (t.towerType !== 'pylon' || t.distance >= 100) continue;
    const severe = t.distance < 50;
    out.push({
      sourceId: `pylon-${t.id}`,
      sourceName: t.name || '高压线塔',
      shaType: 'power_pylon',
      severity: severe ? 'severe' : 'moderate',
      scorePenalty: severe ? 16 : 10,
      bearing: Math.round(bearingBetween(target, t.position)),
      distance: Math.round(t.distance),
      center: t.position,
      description: `${Math.round(t.distance)}m 处高压线塔尖射，犯高压逼近煞`,
    });
  }
  return out;
}

/**
 * 汇总分析所有道路的外煞（路冲优先级高于反弓，同一道路取重者）
 *
 * @param roads OSM 道路要素
 * @param target 店铺坐标 [lat, lng]
 */
export function analyzeExternalShas(
  roads: RoadFeature[],
  target: [number, number],
  extras?: ExternalShaExtras,
): ExternalShaAnalysis {
  const results: RoadShaResult[] = [];

  for (const road of roads) {
    const path = road.coordinates;
    if (!path || path.length === 0) continue;
    const minDistance = pointToPathDistance(target, path);
    // 安全距离外一律不罚
    if (minDistance >= SAFE_DISTANCE) continue;

    const closest = nearestVertex(path, target);
    const bearing = Math.round(bearingBetween(target, closest));

    // 路冲检测（优先）
    const rush = detectRushingRoad(path, target);
    if (rush.isRushing) {
      const severity: RoadShaResult['severity'] =
        minDistance < 30 ? 'severe' : minDistance < 100 ? 'moderate' : 'mild';
      const scorePenalty = severity === 'severe' ? 20 : severity === 'moderate' ? 12 : 6;
      // B3281：不确定性带——阈值临界/节点稀疏降级并附说明
      const conf = assessShaConfidence({
        angleDiffRad: rush.angleDiff, minDistance, nodeCount: path.length, kind: 'luchong',
      });
      results.push({
        roadId: road.id, roadName: road.name,
        shape: 'straight', curvature: 0,
        minDistance: Math.round(minDistance),
        isRushing: true, shaType: 'luchong', severity, scorePenalty, bearing,
        confidence: conf.confidence,
        ...(conf.note ? { uncertaintyNote: conf.note } : {}),
        description: `「${road.name}」直冲而来（约${Math.round(minDistance)}m，方位${bearing}°），犯路冲煞`,
      });
      continue;
    }

    // 反弓检测
    const bow = detectBowSha(path, target);
    if (bow.shaType === 'fangong') {
      const conf = assessShaConfidence({
        angleDiffRad: null, minDistance: bow.minDistance, nodeCount: path.length, kind: 'fangong',
      });
      results.push({
        roadId: road.id, roadName: road.name,
        shape: bow.shape, curvature: bow.curvature,
        minDistance: Math.round(bow.minDistance),
        isRushing: false, shaType: 'fangong',
        severity: bow.severity, scorePenalty: bow.scorePenalty, bearing,
        confidence: conf.confidence,
        ...(conf.note ? { uncertaintyNote: conf.note } : {}),
        description: `「${road.name}」呈反弓形（约${Math.round(bow.minDistance)}m，方位${bearing}°），犯反弓煞`,
      });
    }
  }

  results.sort((a, b) => b.scorePenalty - a.scorePenalty);

  // P4.1：建筑/塔类外煞检测（可选，传入 extras 时启用）
  let buildingShaList: BuildingShaResult[] | undefined;
  let geoHints: ExternalShaGeoHint[] | undefined;
  if (extras && (extras.buildings?.length || extras.towers?.length)) {
    buildingShaList = [
      ...detectSkyCutShas(extras.buildings || [], target),
      ...detectBuildingEdgeShas(extras.buildings || [], target),
      ...detectPylonShas(extras.towers || [], target),
    ].sort((a, b) => b.scorePenalty - a.scorePenalty);
    geoHints = buildingShaList.map(s => ({
      shaType: s.shaType,
      center: s.center,
      bearingDeg: s.bearing,
      distanceM: s.distance,
    }));
  }

  const roadPenalty = results.reduce((s, r) => s + r.scorePenalty, 0);
  const buildingPenalty = buildingShaList?.reduce((s, r) => s + r.scorePenalty, 0) ?? 0;
  // B3281：数据完整度分层（道路/建筑计数；稀疏/无数据不得读作「无煞」）
  const dataCompleteness = assessShaDataCompleteness(
    roads.length,
    (extras?.buildings?.length ?? 0) + (extras?.towers?.length ?? 0),
  );
  return {
    roadShaList: results,
    buildingShaList,
    totalRiskScore: roadPenalty + buildingPenalty,
    dominantShaType: results[0]?.shaType ?? 'none',
    geoHints,
    dataCompleteness,
  };
}

// ═══════════════════════════════════════
// LocationContext 适配（供 assessExternalSha 消费真实道路）
// ═══════════════════════════════════════

/**
 * 直路段延伸方向是否对准店铺（±12°）——Overpass 截断端点场景的路冲兑底判定。
 * 取最近顶点前后各 2 段中较长一臂的平均行进方向 vs 顶点→店铺方向。
 */
function straightStretchAimsAtTarget(path: [number, number][], target: [number, number]): boolean {
  const idx = path.reduce((best2, c, i) =>
    calculateDistance(path[i], target) < calculateDistance(path[best2], target) ? i : best2, 0);
  let before = idx - 1;
  if (before - 1 >= 0 && calculateDistance(path[before - 1], target) < calculateDistance(path[before], target)) before -= 1;
  let after = idx + 1;
  if (after + 1 < path.length && calculateDistance(path[after + 1], target) < calculateDistance(path[after], target)) after += 1;
  if (before < 0 || after >= path.length) return false; // 顶点即端点：无延伸臂，交由端点法判定

  void before; void after;
  // 两臂都有且反向共线（道路穿过门店位置）→ 同样构成对射
  const segBearingA = bearingBetween(path[idx], path[after]);
  const segBearingB = bearingBetween(path[idx], path[before]);
  const toTarget = bearingBetween(path[idx], target);
  const diff = (b: number) => {
    let d = Math.abs(b - toTarget);
    if (d > 180) d = 360 - d;
    return d;
  };
  const aimA = diff(segBearingA) <= 12 || diff((segBearingA + 180) % 360) <= 12;
  const aimB = diff(segBearingB) <= 12 || diff((segBearingB + 180) % 360) <= 12;
  return aimA || aimB;
}

/** OSM highway 等级 → 近似路宽（米） */
function estimateRoadWidth(highway: string, lanes?: number): number {
  if (lanes && lanes > 0) return lanes * 3.5;
  switch (highway) {
    case 'motorway': case 'trunk': return 24;
    case 'primary': return 16;
    case 'secondary': return 12;
    case 'tertiary': return 9;
    case 'residential': case 'unclassified': return 6;
    default: return 5;
  }
}

/** OSM highway 等级 → 车流量估计 */
function estimateTrafficVolume(highway: string): 'high' | 'medium' | 'low' {
  if (['motorway', 'trunk', 'primary'].includes(highway)) return 'high';
  if (['secondary', 'tertiary'].includes(highway)) return 'medium';
  return 'low';
}

/**
 * 将真实 OSM 道路 + 几何分析结果转换为 assessExternalSha 的 LocationContext 片段
 *
 * 关键差异：只有几何校验确认的路冲/反弓才会以对应形态进入 context，
 * 其余道路仅贡献车流信息，杜绝旧版 mock 角度导致的误报。
 */
export function roadsToLocationContext(
  roads: RoadFeature[],
  target: [number, number],
  facingDeg: number,
  /** B3284：道路高程语义判定表（道路 id → 类别）；缺省时不做高程判定，kind 缺省为地面 */
  elevation?: Map<string, import('./road_elevation.ts').RoadElevationClass>,
  /** B3285：铁路要素（重罚路）——沿用同一几何引擎，按铁路语义加等 */
  railways?: import('./osm_types.ts').RailwayFeature[],
): Pick<LocationContext, 'roads' | 'trafficFlow'> {
  // B3530：过滤上游可能出现的空元素（OSM 解析极端情况下数组里会有 undefined）——
  // 实测 10-21 client_errors 三例「阴宅分析失败: Cannot read properties of undefined (reading 'coordinates')」，
  // 最可能的成因就是某个数组元素为 undefined（`rl.coordinates` 直接取值）。此类数据不该让整盘分析崩掉。
  const safeRoads = (roads ?? []).filter(Boolean);
  const safeRailways = (railways ?? []).filter(Boolean);
  // B3285：铁路并入几何分析（同路冲/反弓判据；railTag 标记供下游加等）
  const railAsRoads: RoadFeature[] = safeRailways.map((rl) => ({
    id: `rail-${rl.id}`, name: rl.name || '铁路', highway: 'railway',
    coordinates: rl.coordinates, distance: rl.distance,
    boundingBox: [0, 0, 0, 0],
  } as unknown as RoadFeature));
  const allRoads = [...safeRoads, ...railAsRoads];
  const railIds = new Set(railAsRoads.map(r => r.id));
  const analysis = analyzeExternalShas(allRoads, target);
  const shaByRoad = new Map(analysis.roadShaList.map(r => [r.roadId, r]));

  const ctxRoads: NonNullable<LocationContext['roads']> = [];
  const trafficFlow: NonNullable<LocationContext['trafficFlow']> = [];

  // B3285：配额放宽（12→30）——城市密集区近距道路多于 12 条，此前截断致外煞漏检
  for (const road of allRoads.slice(0, 30)) {
    const path = road.coordinates;
    if (!path || path.length === 0) continue;
    const closest = nearestVertex(path, target);
    const bearing = Math.round(bearingBetween(target, closest));
    const width = estimateRoadWidth(road.highway, road.lanes);
    const sha = shaByRoad.get(road.id);
    // B3284：高架/下穿语义（镰刀煞 curved+elevated / 穿心煞 elevated 判定依赖；
    //   此前全库无赋值点→两判据恒不可达）。'depressed' 不映射为 elevated（不误升档）。
    const elev = elevation?.get(road.id);
    const elevKind: 'surface' | 'elevated' =
      elev?.kind === 'elevated' ? 'elevated' : 'surface';
    const elevNote = elev && elev.kind !== 'surface' && elev.note ? elev.note : undefined;
    const isRail = railIds.has(road.id);
    const railTag = isRail ? { rail: true as const } : {};

    if (sha?.shaType === 'luchong') {
      // 几何确认的路冲：angle 对准店铺朝向使 assessExternalSha 判中
      // B3281：赖信度向下游透传（阈值临界/粗化几何时结论可能翻转）
      ctxRoads.push({
        angle: facingDeg, type: 'straight', distance: sha.minDistance, width, kind: elevKind, ...railTag,
        ...(sha.confidence ? { confidence: sha.confidence } : {}),
        uncertaintyNote: [sha.uncertaintyNote, elevNote].filter(Boolean).join('；') || undefined,
      });
    } else if (sha?.shaType === 'fangong') {
      ctxRoads.push({
        angle: bearing, type: 'curved', distance: sha.minDistance, width, kind: elevKind, ...railTag,
        ...(sha.confidence ? { confidence: sha.confidence } : {}),
        uncertaintyNote: [sha.uncertaintyNote, elevNote].filter(Boolean).join('；') || undefined,
      });
    } else if (road.distance < 150 && straightStretchAimsAtTarget(path, target)) {
      // R8-3 n4d 兜底：Overpass 抓取的 way 常在街区中段被截断，端点方向测试失效；
      // 近距（<150m）直路段延伸方向对准店铺 ±12° 时按路冲计入（assessExternalSha 再按朝向窗判定）
      ctxRoads.push({ angle: facingDeg, type: 'straight', distance: Math.max(5, road.distance), width, kind: elevKind, ...railTag, ...(elevNote ? { uncertaintyNote: elevNote } : {}) });
    } else if ((elevKind === 'elevated' || isRail) && road.distance < 150) {
      // B3284/B3285：高架道路或铁路本身可能构成煞源（镰刀/穿心/铁路声振），
      //   即使未命中路冲/反弓几何也需进入 context 才能被 downstream 分支消费。
      ctxRoads.push({ angle: bearing, type: 'curved', distance: Math.max(5, road.distance), width, kind: isRail ? 'elevated' : 'elevated', ...railTag, ...(elevNote ? { uncertaintyNote: elevNote } : {}) });
    }
    // 车流：near roads only（<150m）；distance 供声煞扩展检测判定（铁路按高流量计）
    if (road.distance < 150) {
      trafficFlow.push({ angle: bearing, volume: isRail ? 'high' : estimateTrafficVolume(road.highway), distance: Math.round(road.distance) });
    }
  }

  return { roads: ctxRoads, trafficFlow: trafficFlow.slice(0, 8) };
}
