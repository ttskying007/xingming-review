/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B1227 真实水体（OSM）→ 水法特征接线层
 *
 * 根因（用户 2026-09-28 反馈：玉带水/割脚水/明堂水/水绕玄武/直水冲克等「识别不到」）：
 * 来去水主干（waterEntry/waterExit）与形态 token 全部只吃 DEM 汇水推演的虚拟水
 * （extractWaterSystem），OSM 真实水体此前仅用于「反弓」pitfall 标注与割脚/水射
 * 形煞，未注入来去水判定与形态 token → 平原/真实河道场景水法形态大面积失效。
 *
 * 本模块职责（诚实化口径，只做可辩护判定）：
 * 1. 折线→WaterFeature：最近点距离 + 24 山方位（可靠几何）；
 * 2. 来/去水判定：水体两端 DEM 高程差定流向（水往低处流），
 *    下游端更近穴位 = 去水；上游端更近穴位 = 来水（几何+高程可辩护）；
 * 3. 形态 token（几何+高程可辩护）：
 *    - 环抱（detectWaterShape）→ water_embrace + water_curved_incoming（玉带水组合源）
 *    - 直冲/直线对穴 → water_straight_incoming
 *    - 反弓 → reverse_bow_water
 *    - 水缘<50m 且水面高于穴场≥3m → foot_cutting_water（割脚水，与 xue_qing 口径一致）
 *    - 穴后方（坐山 ±90° 扇区）近水环护 → water_wrapping（水缠玄武）
 *    - 前方 ±45° 扇区 200-1500m 横水/环抱 → mingtang_water（明堂水/朝水）
 */
import type { WaterFeature } from '../types.ts';
import type { DEMGrid } from './terrain.ts';
import { detectWaterShape } from './water_method.ts';
import { detectZhanChun } from './xue_qing.ts';
import { findTableMountain } from './mountain_method.ts';
import { coordToGrid, getElevation, degreeToMountain } from './terrain.ts';

/** OSM 水体折线（dem_client.fetchOSMWaterBodies 产出子集） */
export interface OsmWaterLine {
  name: string;
  /** B3104：与 dem_client.OSMWaterBody['type'] 对齐（五大水局聚水判定依赖 lake/reservoir 透传） */
  type: 'river' | 'lake' | 'stream' | 'reservoir' | 'canal';
  distance: number;
  coordinates: [number, number][];
}

export interface OsmWaterFeatureResult {
  /** 注入来去水主干的水特征（与 DEM 推演水同构） */
  features: WaterFeature[];
  /** 形态 token（并入 terrainFeatureList） */
  tokens: string[];
  /** 处理明细（诚实化：供详情面板/审计展示判定依据） */
  notes: string[];
}

const METERS_PER_LAT = 110540;
const lngMeters = (lat: number): number => 111320 * Math.cos(lat * Math.PI / 180);

function distM(a: [number, number], b: [number, number]): number {
  const dlat = (a[0] - b[0]) * METERS_PER_LAT;
  const dlng = (a[1] - b[1]) * lngMeters(a[0]);
  return Math.sqrt(dlat * dlat + dlng * dlng);
}

/** 顶点最近 */
function nearestPoint(path: [number, number][], xue: [number, number]): { distance: number; point: [number, number] } {
  let best = Infinity;
  let point = path[0];
  for (const p of path) {
    const d = distM(p, xue);
    if (d < best) { best = d; point = p; }
  }
  return { distance: best, point };
}

/** 点到折线的线段最近（水缘=线缘而非顶点；割脚水/水缘距离必须用此口径） */
function segmentNearest(path: [number, number][], xue: [number, number]): { distance: number; point: [number, number] } {
  let best = Infinity;
  let point = path[0];
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1];
    // 线段参数化（平面米坐标）
    const ax = (a[1] - xue[1]) * lngMeters(xue[0]), ay = (a[0] - xue[0]) * METERS_PER_LAT;
    const bx = (b[1] - xue[1]) * lngMeters(xue[0]), by = (b[0] - xue[0]) * METERS_PER_LAT;
    const dx = bx - ax, dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let t = len2 > 0 ? -(ax * dx + ay * dy) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const px = ax + t * dx, py = ay + t * dy;
    const d = Math.sqrt(px * px + py * py);
    if (d < best) {
      best = d;
      point = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    }
  }
  return { distance: best, point };
}

/** 方位角（穴→目标，北 0 顺时针） */
function bearing(xue: [number, number], target: [number, number]): number {
  const dlng = (target[1] - xue[1]) * lngMeters(xue[0]);
  const dlat = (target[0] - xue[0]) * METERS_PER_LAT;
  const deg = Math.atan2(dlng, dlat) * 180 / Math.PI;
  return (deg + 360) % 360;
}

/**
 * B4406 —— **短折线的形态补判**（2–4 点：`detectWaterShape` 要求 ≥5 点，否则返回'无情'）。
 *
 * 现场：穴前一条 2 点的直水（真实 OSM 常见）原本**根本判不了形**，于是
 *   · 旧写法把"判不了"当成"明堂水"（缺数据 → 结论，已在本批改掉）；
 *   · 改严之后又会把"明显的横水"漏掉。
 * 更准确的做法：**用线段方向判横水**——走向与朝向接近垂直（60–120°）且跨度 ≥100m。
 * 环抱/反弓/直冲都需要曲率或端点距离，2 点判不出来 ⇒ 仍返回 null（不猜）。
 */
export function classifyShortWaterPath(
  path: [number, number][],
  facingDeg: number,
): '横水' | null {
  if (!path || path.length < 2 || path.length >= 5) return null;
  const [aLat, aLng] = path[0];
  const [bLat, bLng] = path[path.length - 1];
  const dN = (bLat - aLat) * METERS_PER_LAT;
  const dE = (bLng - aLng) * 111320 * Math.cos((aLat * Math.PI) / 180);
  const span = Math.hypot(dN, dE);
  if (!(span >= 100)) return null;                       // 太短，方向无意义
  const segBearing = ((Math.atan2(dE, dN) * 180) / Math.PI + 360) % 360;
  const diff = angDiff(segBearing, facingDeg);
  return diff >= 60 && diff <= 120 ? '横水' : null;      // 近似垂直朝向 ⇒ 横向过堂
}

/** 角差 0-180 */
function angDiff(a: number, b: number): number {
  const d = Math.abs(((a - b) % 360 + 360) % 360);
  return d > 180 ? 360 - d : d;
}

/** 24 山方位名（单源复用 terrain.degreeToMountain：子山中线=0°，壬山起点 337.5°） */
export function mountainOf(degree: number): string {
  return degreeToMountain(degree);
}

/** 水体流向判定：返回流向方位角（上游端→下游端）或 null（高程不可辨） */
function flowBearingOf(path: [number, number][], dem: DEMGrid | null): number | null {
  if (!dem || path.length < 2) return null;
  const elevAt = (p: [number, number]): number => {
    const [c, r] = coordToGrid(dem, p[0], p[1]);
    const e = getElevation(dem, c, r);
    return Number.isFinite(e) ? e : NaN;
  };
  // 采样前 20% / 后 20% 段平均高程（抗局部抖动）
  const q = Math.max(1, Math.floor(path.length * 0.2));
  const head = path.slice(0, q);
  const tail = path.slice(-q);
  const avg = (arr: [number, number][]): number => {
    let sum = 0, n = 0;
    for (const p of arr) { const e = elevAt(p); if (!isNaN(e)) { sum += e; n++; } }
    return n > 0 ? sum / n : NaN;
  };
  const eh = avg(head), et = avg(tail);
  if (isNaN(eh) || isNaN(et) || eh === et) return null;
  // 水从高处流向低处
  const [up, down] = eh > et ? [path[0], path[path.length - 1]] : [path[path.length - 1], path[0]];
  return bearing(up, down);
}

/** 主入口：OSM 水体折线集 → 水特征 + 形态 token */
/** 球面近似经纬度偏移（米级精度够用，与 xue_qing.offsetPoint 同式） */
function offsetPointLatlng(lat: number, lng: number, bearingDeg: number, distM: number): [number, number] {
  const rad = (Math.PI / 180);
  const dLat = (distM * Math.cos(bearingDeg * rad)) / 111320;
  const dLng = (distM * Math.sin(bearingDeg * rad)) / (111320 * Math.cos(lat * rad));
  return [lat + dLat, lng + dLng];
}

/**
 * B3142 割脚水豁免判定（人子须知权威定义对拍，与 xue_qing.detectWaterShas 同口径）：
 * ①毡唇余气（detectZhanChun present）→「眞穴有毡有唇，安有水来割脚」；
 * ②上聚形态（四向 100m 均低于穴场 ≥8m）→「仰高上聚之穴，不以此论」（工程量化）。
 * 返回豁免理由字符串或 null（不豁免）。
 */
function osmGejiaoWaive(
  dem: DEMGrid,
  xue: [number, number],
  facingDeg: number,
  waterDirDeg: number,
): string | null {
  // 豁免方位限制：仅侧/后方贴水（与朝向差 ≥90°）；前方扇区维持几何判定（与 xue_qing 同口径）
  if (angDiff(waterDirDeg, facingDeg % 360) < 89.5) return null; // 89.5° 含正侧方（浮点余量）
  const [xc, xr] = coordToGrid(dem, xue[0], xue[1]);
  const xueElev = getElevation(dem, xc, xr);
  if (!Number.isFinite(xueElev)) return null;
  try {
    const zc = detectZhanChun(dem, xue, facingDeg % 360);
    if (zc.present) return '穴前毡唇余气具备，贴脚不贴穴（《人子须知》「眞穴有毡有唇，安有水来割脚」）';
    if (!zc.degraded) {
      // 上聚形态：前/后/左/右（相对朝向）100m 均显著低于穴场
      const probe: Array<[number, number]> = [[0, 100], [180, 100], [90, 100], [270, 100]];
      const elevs = probe.map(([brg, dist]) => {
        const p = offsetPointLatlng(xue[0], xue[1], (facingDeg + brg) % 360, dist);
        const [c2, r2] = coordToGrid(dem, p[0], p[1]);
        return getElevation(dem, c2, r2);
      });
      if (elevs.every((e) => Number.isFinite(e)) && elevs.every((e) => xueElev - e >= 8)) {
        return '仰高上聚之穴，不以此论（《人子须知》，工程量化四向≥8m）';
      }
    }
  } catch { /* 毡唇检测异常不阻塞 token 判定（诚实降级为不豁免） */ }
  return null;
}

/**
 * B3143 红囊经近案拦割脚豁免（前方扇区专属，与 xue_qing.detectWaterShas 同口径）：
 * 「或有近案上砂拦住，免割脚方为尽善」（hongnang_jing.txt@148）——
 * 穴水连线中点高程 ≥ 水缘高程（拦砂脊高于水面）+ findTableMountain 近案 present → 豁免。
 */
function osmGejiaoLananWaive(
  dem: DEMGrid,
  xue: [number, number],
  facingDeg: number,
  near: { point: [number, number]; distance: number },
  waterEdgeElev: number,
): string | null {
  const dirDeg = bearing(xue, near.point);
  if (angDiff(dirDeg, facingDeg % 360) >= 89.5) return null; // 仅前方扇区
  const [xc, xr] = coordToGrid(dem, xue[0], xue[1]);
  const xueElev = getElevation(dem, xc, xr);
  if (!Number.isFinite(xueElev)) return null;
  try {
    const mid = offsetPointLatlng(xue[0], xue[1], dirDeg, near.distance / 2);
    const [mc, mr] = coordToGrid(dem, mid[0], mid[1]);
    const midElev = getElevation(dem, mc, mr);
    const tbl = findTableMountain(dem, xue, facingDeg % 360);
    if (Number.isFinite(midElev) && midElev >= waterEdgeElev && tbl) {
      return `近案上砂拦住（拦砂脊高于水面，近案高${Math.round(tbl.height)}m@${Math.round(tbl.distance)}m）——《红囊经》「免割脚方为尽善」（B3143 工程量化）`;
    }
  } catch { /* 近案检测异常不阻塞 token 判定（诚实降级为不豁免） */ }
  return null;
}

export function convertOsmWaterToFeatures(
  waterBodies: OsmWaterLine[],
  xue: [number, number],
  facingDeg: number,
  dem: DEMGrid | null,
  opts: { maxDist?: number } = {},
): OsmWaterFeatureResult {
  const maxDist = opts.maxDist ?? 3000;
  const features: WaterFeature[] = [];
  const tokens: string[] = [];
  const notes: string[] = [];
  const sittingDeg = (facingDeg + 180) % 360;

  const pushTok = (t: string): void => { if (!tokens.includes(t)) tokens.push(t); };

  for (const wb of waterBodies ?? []) {
    const path = wb.coordinates;
    if (!path || path.length < 2) continue;
    const near = segmentNearest(path, xue);
    if (near.distance > maxDist) continue;

    // ── WaterFeature（来去水主干注入）──
    const dirDeg = bearing(xue, near.point);
    const fb = flowBearingOf(path, dem);
    let flowType = '来水';
    if (fb != null) {
      // 下游端更近穴位 → 水流经穴而去 = 去水；上游端更近 = 来水
      const downPt = angDiff(bearing(xue, path[0]), fb) <= 90 ? path[0] : path[path.length - 1];
      const upPt = downPt === path[0] ? path[path.length - 1] : path[0];
      flowType = distM(upPt, xue) < distM(downPt, xue) ? '来水' : '去水';
    }
    features.push({ direction: mountainOf(dirDeg), distance: Math.round(near.distance), flowType, path, kind: wb.type, source: 'osm' });

    // ── 形态 token（几何+高程可辩护）──
    // 形态只论近穴之水（形煞/形吉皆近取）：环抱/玉带 ≤1500m、反弓 ≤800m、直冲 ≤600m
    const shapeRes = path.length >= 5 ? detectWaterShape(path, xue) : null;
    if (shapeRes?.shape === '环抱' && near.distance <= 1500) {
      pushTok('water_embrace');
      pushTok('water_curved_incoming');
      notes.push(`OSM 环抱水（${wb.name || wb.type}，距穴${Math.round(near.distance)}m）→ 玉带/水抱`);
    } else if (shapeRes?.shape === '反弓' && near.distance <= 800) {
      pushTok('reverse_bow_water');
      notes.push(`OSM 反弓水（${wb.name || wb.type}，距穴${Math.round(near.distance)}m）`);
    }
    if (shapeRes?.shape === '直冲' && near.distance <= 600) {
      pushTok('water_straight_incoming');
      notes.push(`OSM 直冲水（${wb.name || wb.type}，距穴${Math.round(near.distance)}m）`);
    }

    // 割脚水：水缘<50m 且水面高于穴场≥3m（与 xue_qing.detectWaterShas 口径一致）
    // B3142：同步人子须知豁免——穴前毡唇余气具备（detectZhanChun）或仰高上聚形态时
    // 「眞穴有毡有唇，安有水来割脚」「上聚穴不以此论」，不推 foot_cutting_water token
    if (near.distance < 50 && dem) {
      const [c, r] = coordToGrid(dem, near.point[0], near.point[1]);
      const waterElev = getElevation(dem, c, r);
      const [xc, xr] = coordToGrid(dem, xue[0], xue[1]);
      const xueElev = getElevation(dem, xc, xr);
      if (Number.isFinite(waterElev) && Number.isFinite(xueElev) && waterElev - xueElev >= 3) {
        const waive = osmGejiaoWaive(dem, xue, facingDeg, dirDeg) ?? osmGejiaoLananWaive(dem, xue, facingDeg, near, waterElev);
        if (waive) {
          notes.push(`OSM 近水${Math.round(near.distance)}m 不判割脚（${waive}）——B3142 豁免`);
        } else {
          pushTok('foot_cutting_water');
          notes.push(`OSM 割脚水（水缘${Math.round(near.distance)}m，高于穴场${(waterElev - xueElev).toFixed(1)}m）`);
        }
      }
    }

    // 水缠玄武：近水（<400m）位于坐山 ±90° 扇区
    if (near.distance < 400 && angDiff(dirDeg, sittingDeg) <= 90) {
      pushTok('water_wrapping');
      notes.push(`OSM 水缠玄武（水在穴后${mountainOf(dirDeg)}方${Math.round(near.distance)}m）`);
    }

    /**
     * 明堂水/朝水：前方 ±45°、200–1500m、**水形必须是「横水」或「环抱」**。
     *
     * 用户反馈「寻龙点穴识别准确性」。原写法是
     *   `shapeRes == null || shape === '横水' || shape === '环抱'`
     * —— **水形算不出来（null）时也算明堂水**，而 `mingtang_water` 会点亮 **5 条古籍条文**
     * （披肝露胆经/人子须知/雪心赋/疑龙经/玉函经，各 +3，横跨 xue 与 water 两个维度）
     * ⇒ "缺数据"被当成"水聚明堂"的加分证据。文案还写成「**近**水朝堂」，读起来像结论。
     *
     * 现：**只有真的判定为横水/环抱才算**；水形未判定时**不产出 token**，只留一条诚实的说明，
     * 让报告里能看出"这里有水，但水形没算出来"（不是"水聚明堂"）。
     */
    if (near.distance >= 200 && near.distance <= 1500 && angDiff(dirDeg, facingDeg) <= 45) {
      const shapeNow = shapeRes?.shape ?? classifyShortWaterPath(path, facingDeg);
      if (shapeNow === '横水' || shapeNow === '环抱') {
        pushTok('mingtang_water');
        notes.push(`OSM 明堂水（穴前${mountainOf(dirDeg)}方${Math.round(near.distance)}m，${shapeNow === '横水' ? '横水' : shapeNow}朝堂）`);
      } else {
        notes.push(`OSM 穴前${Math.round(near.distance)}m 有近水，但水形未能判定（不做明堂水判定）`);
      }
    }
  }

  // 与 DEM 推演水去重：最近点距离 <100m 视为同一水体（真实水优先由调用方处理）
  return { features, tokens, notes };
}

/** 与 DEM 推演水去重合并：OSM 真实水体优先，DEM 水仅在无 OSM 覆盖时保留（按穴点最近距离+同山判定） */
export function mergeWaterFeatures(osmFeatures: WaterFeature[], demFeatures: WaterFeature[], xue: [number, number]): WaterFeature[] {
  // B3280：来源分层——OSM 实测水保留原标（缺省补 'osm'），DEM 推演水统一标 'dem_inferred'
  // （水上形态判据在推演水源上置信降级，不得与实测水同读；消费方据 source 分层展示/降级）。
  const merged: WaterFeature[] = osmFeatures.map((o) => ({ ...o, source: o.source ?? 'osm' as const }));
  for (const dw of demFeatures) {
    if (!dw.path || dw.path.length === 0) continue;
    const near = segmentNearest(dw.path, xue);
    // DEM 水与任一 OSM 水同山且距穴最近点差 <200m 视为同一水体（保留真实水）
    const dup = osmFeatures.some(o => o.direction === dw.direction && Math.abs(o.distance - near.distance) < 200);
    if (!dup) merged.push({ ...dw, source: 'dem_inferred' as const });
  }
  return merged;
}
