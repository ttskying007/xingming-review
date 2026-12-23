/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 外环境煞气几何检测（R2a）
 *
 * 对手动标注的环境特征（EnvFeature）与目标点（阴宅龙穴 / 阳宅住宅）做几何关系分析，
 * 输出 ShaFinding[]（煞型 / 方位 / 强度 / 距离 / 化解建议）。纯函数、无副作用、无 DOM，
 * 可直接进 vitest 数值断言。检测规则：
 *   - 尖角煞（sharp_sha）：尖角朝向目标且夹角 <30° 且在有效距离内 → 尖角对射
 *   - 反弓（reverse_bow / road / water）：目标落在弓背（凸侧）→ 反弓冲射
 *   - 道路直冲（road）：末段朝向目标且夹角 <22.5° 且 <200m → 路冲
 *   - 高楼压迫（building）：楼高/距离 比值超阈 → 压迫煞
 */

import type { LatLng } from './annotation_schema.ts';

// ═══════════════════════════════════════
// 特征模型（env_feature_merge.ts 与 store 复用此处定义，保持单向依赖）
// ═══════════════════════════════════════

/** 外环境特征类型（8 类） */
export type EnvFeatureType =
  | 'mountain'      // 山体：多边形（自动首尾闭合）
  | 'water'         // 水路：折线（首点=上游来向）
  | 'road'          // 道路：折线
  | 'reverse_bow'   // 反弓：折线（凹凸侧决定吉凶）
  | 'building'      // 高楼：单点（+height 楼高）
  | 'sharp_sha'     // 尖角煞：单点 + direction 朝向角
  | 'target'        // 目标点（阴宅龙穴 / 阳宅住宅）：单点
  | 'energy_boost'; // 能量增益开关点

/** 一条环境特征标注 */
export interface EnvFeature {
  id: string;
  type: EnvFeatureType;
  /** 几何顶点（单点类仅用 points[0]；折线/多边形按序） */
  points: LatLng[];
  /** 单点类朝向角（正北 0° 顺时针），sharp_sha 尖角所指、building 无意义可省 */
  direction?: number;
  /** 楼高（米），building 压迫比计算用 */
  height?: number;
  /** 显示名 */
  label?: string;
  /** 是否纳入分析与渲染 */
  enabled: boolean;
}

// ═══════════════════════════════════════
// 煞气检测结果
// ═══════════════════════════════════════

export type ShaType =
  | 'sharp_corner'      // 尖角对射
  | 'road_rush'         // 道路直冲
  | 'reverse_bow_road'  // 道路反弓
  | 'reverse_bow_water' // 水路反弓
  | 'building_pressure';// 高楼压迫

export interface ShaFinding {
  id: string;
  type: ShaType;
  /** 来源特征 id */
  featureId: string;
  /** 目标 → 煞源 方位角（正北 0° 顺时针） */
  direction: number;
  /** 方位中文（八方） */
  directionLabel: string;
  /** 强度 0-100 */
  strength: number;
  /** 距离（米） */
  distance: number;
  /** 煞型中文名 */
  name: string;
  description: string;
  /** 化解建议 */
  remediation: string;
}

// ═══════════════════════════════════════
// 几何工具（纯函数）
// ═══════════════════════════════════════

const EARTH_R = 6371000;
const DEG = Math.PI / 180;

/** 半正矢球面距离（米） */
export function haversineMeters(a: LatLng, b: LatLng): number {
  const dLat = (b[0] - a[0]) * DEG;
  const dLng = (b[1] - a[1]) * DEG;
  const la1 = a[0] * DEG, la2 = b[0] * DEG;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** 方位角 from→to（正北 0° 顺时针，0-360） */
export function bearingDeg(from: LatLng, to: LatLng): number {
  const la1 = from[0] * DEG, la2 = to[0] * DEG;
  const dLng = (to[1] - from[1]) * DEG;
  const y = Math.sin(dLng) * Math.cos(la2);
  const x = Math.cos(la1) * Math.sin(la2) - Math.sin(la1) * Math.cos(la2) * Math.cos(dLng);
  return (Math.atan2(y, x) / DEG + 360) % 360;
}

/** 两方位角最小夹角（0-180） */
export function angleDiff(a: number, b: number): number {
  const d = Math.abs((a - b) % 360);
  return d > 180 ? 360 - d : d;
}

const EIGHT_DIR = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
/** 方位角 → 八方中文 */
export function dirLabel(deg: number): string {
  const idx = Math.round(((deg % 360) + 360) % 360 / 45) % 8;
  return EIGHT_DIR[idx];
}

/** 点到线段最近距离（米，局部平面近似） */
function pointToSegmentMeters(p: LatLng, a: LatLng, b: LatLng): number {
  // 以 p 为原点做等距圆柱投影（米）
  const kx = 111320 * Math.cos(p[0] * DEG);
  const ky = 110540;
  const px = 0, py = 0;
  const ax = (a[1] - p[1]) * kx, ay = (a[0] - p[0]) * ky;
  const bx = (b[1] - p[1]) * kx, by = (b[0] - p[0]) * ky;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx, cy = ay + t * dy;
  return Math.hypot(cx, cy);
}

/** 点到折线最近距离（米） */
export function pointToPolylineMeters(p: LatLng, path: LatLng[]): number {
  if (path.length === 0) return Infinity;
  if (path.length === 1) return haversineMeters(p, path[0]);
  let min = Infinity;
  for (let i = 0; i < path.length - 1; i++) {
    min = Math.min(min, pointToSegmentMeters(p, path[i], path[i + 1]));
  }
  return min;
}

/**
 * 判断目标点相对折线弓形处于凸侧（弓背/反弓）还是凹侧（环抱）。
 * 返回 'convex'（反弓冲）| 'concave'（环抱吉）| 'straight'（近乎直线，无弓）。
 */
export function bowSideOf(target: LatLng, path: LatLng[]): 'convex' | 'concave' | 'straight' {
  if (path.length < 3) return 'straight';
  const p0 = path[0], pN = path[path.length - 1];
  const mid = path[Math.floor(path.length / 2)];
  // 局部平面（以 p0 为原点）
  const kx = 111320 * Math.cos(p0[0] * DEG), ky = 110540;
  const v = (q: LatLng): [number, number] => [(q[1] - p0[1]) * kx, (q[0] - p0[0]) * ky];
  const chord = v(pN);
  const m = v(mid);
  const t = v(target);
  const cross = (ux: number, uy: number, wx: number, wy: number) => ux * wy - uy * wx;
  const bulge = cross(chord[0], chord[1], m[0], m[1]);
  // 中点几乎在弦上 → 直线
  const chordLen = Math.hypot(chord[0], chord[1]) || 1;
  const bulgeDist = Math.abs(bulge) / chordLen;
  if (bulgeDist < chordLen * 0.03) return 'straight';
  const tgtSide = cross(chord[0], chord[1], t[0], t[1]);
  // 同号：目标在弓凸出的一侧 → 反弓；异号：目标在凹侧 → 环抱
  return Math.sign(tgtSide) === Math.sign(bulge) ? 'convex' : 'concave';
}

// ═══════════════════════════════════════
// 检测参数
// ═══════════════════════════════════════

export interface ShaDetectionOptions {
  /** 尖角对射有效距离（米） */
  sharpMaxDist?: number;
  /** 尖角对射夹角阈值（度） */
  sharpAngle?: number;
  /** 路冲有效距离（米） */
  roadRushDist?: number;
  /** 路冲夹角阈值（度） */
  roadRushAngle?: number;
  /** 反弓有效距离（米） */
  reverseBowDist?: number;
  /** 高楼压迫比阈值（楼高/距离） */
  pressureRatio?: number;
}

const DEFAULTS: Required<ShaDetectionOptions> = {
  sharpMaxDist: 200,
  sharpAngle: 30,
  roadRushDist: 200,
  roadRushAngle: 22.5,
  reverseBowDist: 150,
  pressureRatio: 0.6,
};

let shaSeq = 0;
function shaId(): string { shaSeq += 1; return `sha-${shaSeq}`; }

/** 强度归一：距离越近越强，越贴阈值越弱（0-100） */
function distStrength(dist: number, maxDist: number): number {
  return Math.max(0, Math.min(100, Math.round((1 - dist / maxDist) * 100)));
}

// ═══════════════════════════════════════
// 主检测
// ═══════════════════════════════════════

/**
 * 遍历环境特征对目标点做煞气检测。
 * @param features 全部特征（含 target；enabled=false 的忽略）
 * @param target   目标点坐标；缺省时从 features 里取第一个 type='target'
 */
export function detectSha(
  features: EnvFeature[],
  target?: LatLng,
  opts: ShaDetectionOptions = {},
): ShaFinding[] {
  const o = { ...DEFAULTS, ...opts };
  const active = features.filter(f => f.enabled !== false);
  const tgt = target ?? active.find(f => f.type === 'target')?.points?.[0];
  if (!tgt) return [];

  const findings: ShaFinding[] = [];

  for (const f of active) {
    if (f.type === 'target' || f.type === 'energy_boost') continue;
    if (!f.points || f.points.length === 0) continue;

    if (f.type === 'sharp_sha') {
      const src = f.points[0];
      const dist = haversineMeters(tgt, src);
      if (dist > o.sharpMaxDist) continue;
      // 尖角所指方向（f.direction）应对着目标：源→目标方位 与 尖角朝向 一致
      const toTarget = bearingDeg(src, tgt);
      const aimed = f.direction === undefined ? true : angleDiff(f.direction, toTarget) < o.sharpAngle;
      if (!aimed) continue;
      const dirFromTarget = bearingDeg(tgt, src);
      findings.push({
        id: shaId(), type: 'sharp_corner', featureId: f.id,
        direction: dirFromTarget, directionLabel: dirLabel(dirFromTarget),
        strength: distStrength(dist, o.sharpMaxDist), distance: Math.round(dist),
        name: '尖角煞', description: `${dirLabel(dirFromTarget)}方尖角建筑棱角对射（距 ${Math.round(dist)}m），主口舌血光、气场割裂。`,
        remediation: '悬凸面镜/山海镇朝煞，或以绿植、屏风遮挡尖角视线。',
      });
      continue;
    }

    if (f.type === 'building') {
      const src = f.points[0];
      const dist = haversineMeters(tgt, src);
      if (dist < 1) continue;
      const ratio = (f.height ?? 30) / dist;
      if (ratio < o.pressureRatio) continue;
      const dirFromTarget = bearingDeg(tgt, src);
      findings.push({
        id: shaId(), type: 'building_pressure', featureId: f.id,
        direction: dirFromTarget, directionLabel: dirLabel(dirFromTarget),
        strength: Math.max(0, Math.min(100, Math.round((ratio - o.pressureRatio) / o.pressureRatio * 60 + 40))),
        distance: Math.round(dist),
        name: '高楼压迫', description: `${dirLabel(dirFromTarget)}方高楼逼压（楼高约 ${f.height ?? 30}m / 距 ${Math.round(dist)}m，比 ${ratio.toFixed(2)}），主受压、发展受阻。`,
        remediation: '前方留出明堂、种植高乔木缓冲，或调整主要采光面避开压迫方位。',
      });
      continue;
    }

    // 折线类：road / water / reverse_bow
    if (f.type === 'road' || f.type === 'water' || f.type === 'reverse_bow') {
      const path = f.points;
      const dist = pointToPolylineMeters(tgt, path);
      const side = bowSideOf(tgt, path);
      const dirFromTarget = bearingDeg(tgt, path[Math.floor(path.length / 2)]);

      // 反弓：目标在弓背凸侧
      if (side === 'convex' && dist <= o.reverseBowDist) {
        const isWater = f.type === 'water';
        findings.push({
          id: shaId(), type: isWater ? 'reverse_bow_water' : 'reverse_bow_road', featureId: f.id,
          direction: dirFromTarget, directionLabel: dirLabel(dirFromTarget),
          strength: distStrength(dist, o.reverseBowDist), distance: Math.round(dist),
          name: isWater ? '水路反弓' : '道路反弓',
          description: `${dirLabel(dirFromTarget)}方${isWater ? '水' : '路'}呈反弓凸背冲射（距 ${Math.round(dist)}m），主破财、人丁不安。`,
          remediation: isWater ? '弓背处培植林木化解，或于凹处引水调环抱之势。' : '临路面设照壁/绿篱，门向避开反弓凸点。',
        });
        continue;
      }

      // 道路直冲：末段朝向目标
      if (f.type === 'road' && path.length >= 2) {
        const seg0 = path[path.length - 2], seg1 = path[path.length - 1];
        const segBearing = bearingDeg(seg0, seg1);
        const seg1ToTarget = bearingDeg(seg1, tgt);
        const endDist = haversineMeters(tgt, seg1);
        if (angleDiff(segBearing, seg1ToTarget) < o.roadRushAngle && endDist <= o.roadRushDist) {
          const dirFromT = bearingDeg(tgt, seg1);
          findings.push({
            id: shaId(), type: 'road_rush', featureId: f.id,
            direction: dirFromT, directionLabel: dirLabel(dirFromT),
            strength: distStrength(endDist, o.roadRushDist), distance: Math.round(endDist),
            name: '路冲', description: `${dirLabel(dirFromT)}方道路直冲来向（距 ${Math.round(endDist)}m），主意外、气场直撞难聚。`,
            remediation: '门前设影壁/玄关缓冲，摆山海镇或泰山石敢当挡直冲之气。',
          });
        }
      }
    }
  }

  return findings;
}
