/**
 * 形峦寻龙点穴 — 卫星图线稿生成器（XingjiaSketch）
 *
 * 复刻参考图效果（222/ 目录）：航拍/3D 卫星影像 + 手绘式线稿叠加——
 *   白色/黄色脉络线、红色穴位点、青/蓝来去水箭头、"来龙/穴/曜"文字标注。
 *
 * 设计约束：
 * - 纯函数、无 DOM 依赖（可单测、可在 worker 中调用）
 * - 数据来源全部复用现有引擎输出（龙脉树/穴位/四象/水系/高程点），不重复计算
 * - 双风格预设：'hand-drawn'（细线/虚线/半透明毛笔感，参考图风）| 'vector'（数字矢量风）
 * - 地理坐标锚定（LatLng[]），供 Leaflet/MapLibre/Cesium 三端贴合渲染
 *
 * 坐标系：角度体系与 annotation_schema 一致（正北 0° 顺时针）。
 */

import type { DragonVein, XuePoint, FourSymbols, WaterFeature } from '../types';
import type { DragonVeinTree } from './dragon_vein';
import { FS_COLORS } from '../annotation_schema';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

/** 线稿线型角色（决定默认颜色/线型） */
export type SketchPathRole = 'dragon' | 'branch' | 'sand' | 'ridge' | 'water' | 'boundary';

/** 线稿线条样式 */
export interface SketchLineStyle {
  /** 主色（hex；缺省按 role 取默认色板） */
  color?: string;
  /** 线宽（px，手绘风 1-1.5 / 矢量风 2-3） */
  weight?: number;
  /** 虚线（'6,4' 等；undefined = 实线） */
  dashArray?: string;
  /** 不透明度（手绘风 0.5-0.7） */
  opacity?: number;
}

/** 线稿路径 */
export interface SketchPath {
  id: string;
  role: SketchPathRole;
  points: [number, number][];
  style: SketchLineStyle;
  /** 龙脉强度（0-1，主脉高亮） */
  strength?: number;
  /** 名称（如"主脉""青龙砂"） */
  label?: string;
}

/** 线稿标记点（穴位/水口等） */
export interface SketchMark {
  id: string;
  kind: 'xue' | 'xue-alt' | 'water-in' | 'water-out' | 'yao' | 'an' | 'ridge-peak';
  position: [number, number];
  /** 符号（emoji/单字符；缺省按 kind 取默认） */
  symbol?: string;
  /** 颜色 */
  color?: string;
  /** 文字（如穴位名/曜星名） */
  label?: string;
  /** 半径（px，点圈大小） */
  size?: number;
}

/** 线稿文字标注 */
export interface SketchLabel {
  id: string;
  text: string;
  position: [number, number];
  color: 'yellow' | 'white' | 'cyan' | 'black' | 'red';
  /** 锚点方向（'top'|'bottom'|'left'|'right'|'center'） */
  anchor?: 'top' | 'bottom' | 'left' | 'right' | 'center';
  /** 是否竖排（参考图白色竖排文字"极/峯/急"） */
  vertical?: boolean;
  /** 字号（px） */
  fontSize?: number;
}

/** 风格预设 */
export type SketchStylePreset = 'hand-drawn' | 'vector';

/** 线稿层（完整输出） */
export interface XingjiaSketchLayer {
  /** 风格预设 */
  stylePreset: SketchStylePreset;
  paths: SketchPath[];
  marks: SketchMark[];
  labels: SketchLabel[];
  /** 参考图右上角"来龙"方位箭头（指示来龙方向） */
  incomingDragonArrow?: { from: [number, number]; to: [number, number] };
  /** 图层边界（[西南角, 东北角]，供截图取景） */
  bounds?: [[number, number], [number, number]];
  /** 数据生成时间（调试/审计） */
  generatedAt: number;
}

/** 线稿生成输入（全部复用现有引擎输出） */
export interface XingjiaSketchInput {
  /** 主/支/砂龙脉树（dragon_vein 输出） */
  veinTree?: DragonVeinTree | null;
  /** 所有龙脉（含未入树者；缺省从 veinTree 聚合） */
  veins?: DragonVein[];
  /** 主穴位（point_selection 输出） */
  xue?: XuePoint | null;
  /** 候选穴位（用于 xue-alt 辅穴标记，最多 2 个） */
  candidateXues?: XuePoint[];
  /** 父母山坐标（决定线稿绘制范围半径：穴→父母山距离；缺省 fallback 1500m） */
  parentMountain?: [number, number] | null;
  /** 寻龙主线沿线要素序列（太祖→少祖→父母→…→结穴；主脉骨架线用节点连线而非全路径） */
  dragonChain?: Array<{ key: string; label: string; pos: [number, number] }> | null;
  /** 四象（青龙/白虎/朱雀/玄武，satellite_annotations 用） */
  fourSymbols?: FourSymbols | null;
  /** 来水/去水 */
  waterEntry?: WaterFeature | null;
  waterExit?: WaterFeature | null;
  /** 水口（satellite_annotations 输出） */
  waterGate?: { position: [number, number]; isLocked: boolean } | null;
  /** 曜星/官砂标记（star_catalog 输出；简化：直接传入位置与名称） */
  yaoStars?: { position: [number, number]; name?: string }[];
  /** 朝山/案山（mountain_method 输出） */
  facingMountain?: { position?: [number, number]; name?: string } | null;
  /** 风格预设 */
  stylePreset?: SketchStylePreset;
  /** 边界（供截图取景；缺省由坐标推算） */
  bounds?: [[number, number], [number, number]];
}

// ═══════════════════════════════════════
// 色板与默认样式（参考图颜色体系）
// ═══════════════════════════════════════

/** 手绘风默认色板（参考图观察：白线山脊/黄线脉络/红点穴/青蓝来去水） */
const HAND_PALETTE = {
  dragon: '#ffffff',      // 主脉白线（参考图 3c8f5e8：白线勾勒山脊）
  branch: '#f5e6a8',      // 支脉浅黄
  sand: '#e8d48a',        // 砂脉暗黄
  ridge: '#dcdcdc',       // 山脊细线浅灰白
  water: '#5bc0de',       // 水系青蓝
  boundary: '#f0e6c8',    // 边界淡米黄
  xue: '#ef4444',         // 穴位红
  xueAlt: '#f59e0b',      // 辅穴黄
  waterIn: '#38bdf8',     // 来水蓝
  waterOut: '#22d3ee',    // 去水青
  yao: '#fbbf24',         // 曜星金
  an: '#a78bfa',          // 案山紫
  labelYellow: '#fde68a',
  labelWhite: '#f8fafc',
  labelCyan: '#67e8f9',
  labelBlack: '#0f172a',
  labelRed: '#f87171',
} as const;

/** 矢量风色板（引用 FS_COLORS 全局唯一来源，防漂移；branch/ridge/label* 无对应键时保留本地值并注释） */
const VECTOR_PALETTE = {
  dragon: FS_COLORS.dragon,     // 龙脉朱红
  branch: '#f97316',            // 支脉橙（FS_COLORS 无支脉色，保留本地）
  sand: FS_COLORS.sand,         // 砂体棕
  ridge: '#94a3b8',             // 山脊灰蓝（同 FS_COLORS.info 值；语义为山脊保留本地）
  water: FS_COLORS.water,       // 水系蓝
  boundary: FS_COLORS.mingtang, // 边界金
  xue: FS_COLORS.inauspicious,  // 穴位红（凶系红同值）
  xueAlt: FS_COLORS.warning,    // 辅穴黄（警示黄同值）
  waterIn: FS_COLORS.water,
  waterOut: '#22d3ee',
  yao: FS_COLORS.warning,       // 曜星金（警示黄同值）
  an: FS_COLORS.axis,           // 案山紫
  labelYellow: '#f59e0b',
  labelWhite: '#e2e8f0',
  labelCyan: '#22d3ee',
  labelBlack: '#334155',
  labelRed: '#ef4444',
} as const;

/** 文字标注颜色 → 色板 label* 字段映射（模块级预建一次，防每次调用重建） */
const LABEL_COLOR_KEY: Record<SketchLabel['color'], 'labelYellow' | 'labelWhite' | 'labelCyan' | 'labelBlack' | 'labelRed'> = {
  yellow: 'labelYellow',
  white: 'labelWhite',
  cyan: 'labelCyan',
  black: 'labelBlack',
  red: 'labelRed',
};

// ═══════════════════════════════════════
// 工具
// ═══════════════════════════════════════

let sketchSeq = 0;
function nextId(prefix: string): string {
  sketchSeq += 1;
  return `${prefix}-${sketchSeq}`;
}

/** 经度距离换算（米） */
function lngMeters(lng: number, lat: number): number {
  return lng * 111320 * Math.cos((lat * Math.PI) / 180);
}

/** 纬度距离换算（米） */
function latMeters(lat: number): number {
  return lat * 110540;
}

/** 经纬度距离（米）——近似，供半径筛选/路径裁剪使用 */
function coordDistM(a: [number, number], b: [number, number]): number {
  const dlat = latMeters(a[0] - b[0]);
  const dlng = lngMeters(a[1] - b[1], (a[0] + b[0]) / 2);
  return Math.sqrt(dlat * dlat + dlng * dlng);
}

/** 计算路径总长（米） */
export function sketchPathLength(points: [number, number][]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const dlng = lngMeters(points[i][1] - points[i - 1][1], points[i][0]);
    const dlat = latMeters(points[i][0] - points[i - 1][0]);
    total += Math.sqrt(dlng * dlng + dlat * dlat);
  }
  return total;
}

/** Douglas-Peucker 折线简化（保持线稿清爽，参考图手绘风不画碎点） */
export function simplifyPolyline(
  points: [number, number][],
  toleranceMeters = 8,
): [number, number][] {
  if (points.length <= 2) return points.slice();
  // Douglas-Peucker：栈式分割 + keepIdx 收集保留点（索引升序重组）
  const keepIdx = new Set<number>([0, points.length - 1]);
  const stack: Array<[number, number]> = [[0, points.length - 1]];
  while (stack.length > 0) {
    const [start, end] = stack.pop()!;
    if (end - start < 2) continue;
    let maxDist = 0;
    let idx = -1;
    const a = points[start];
    const b = points[end];
    for (let i = start + 1; i < end; i++) {
      const d = pointLineDistance(points[i], a, b);
      if (d > maxDist) { maxDist = d; idx = i; }
    }
    if (maxDist > toleranceMeters) {
      keepIdx.add(idx);
      stack.push([idx, end]);
      stack.push([start, idx]);
    }
  }
  const out: [number, number][] = [];
  for (let i = 0; i < points.length; i++) {
    if (keepIdx.has(i)) out.push(points[i]);
  }
  return out;
}

/** 点到线段距离（米） */
function pointLineDistance(p: [number, number], a: [number, number], b: [number, number]): number {
  const x = lngMeters(p[1], p[0]);
  const y = latMeters(p[0]);
  const ax = lngMeters(a[1], a[0]);
  const ay = latMeters(a[0]);
  const bx = lngMeters(b[1], b[0]);
  const by = latMeters(b[0]);
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return Math.hypot(x - ax, y - ay);
  let t = ((x - ax) * dx + (y - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}

/** 从坐标集合推算边界（外扩 8% 留白） */
function inferBounds(points: [number, number][]): [[number, number], [number, number]] {
  if (points.length === 0) return [[0, 0], [0, 0]];
  let minLat = Infinity, maxLat = -Infinity, minLng = Infinity, maxLng = -Infinity;
  for (const [lat, lng] of points) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lng < minLng) minLng = lng;
    if (lng > maxLng) maxLng = lng;
  }
  const dLat = Math.max((maxLat - minLat) * 0.08, 0.0005);
  const dLng = Math.max((maxLng - minLng) * 0.08, 0.0005);
  return [[minLat - dLat, minLng - dLng], [maxLat + dLat, maxLng + dLng]];
}

/** 参考图文字颜色 → 可绘制色值 */
export function sketchLabelColor(color: SketchLabel['color'], preset: SketchStylePreset): string {
  const key = LABEL_COLOR_KEY[color];
  return preset === 'hand-drawn' ? HAND_PALETTE[key] : VECTOR_PALETTE[key];
}

// ═══════════════════════════════════════
// 标注布局（碰撞规避：简单网格避让）
// ═══════════════════════════════════════

interface PlacedLabel {
  position: [number, number];
  text: string;
  color: SketchLabel['color'];
  anchor: NonNullable<SketchLabel['anchor']>;
  vertical?: boolean;
  fontSize?: number;
}

/** 标签避让：将新标签放置于 anchor 方位，若与已放置标签过近则顺次偏移 */
function placeLabel(
  placed: PlacedLabel[],
  text: string,
  base: [number, number],
  color: SketchLabel['color'],
  anchor: NonNullable<SketchLabel['anchor']> = 'center',
  opts?: { vertical?: boolean; fontSize?: number; minGapMeters?: number },
): SketchLabel {
  const minGap = opts?.minGapMeters ?? 12;
  // 坐标元组为 [lat, lng]：top=北(+lat)、bottom=南(-lat)、left=西(-lng)、right=东(+lng)
  const offsets: Record<NonNullable<SketchLabel['anchor']>, [number, number]> = {
    top: [1, 0], bottom: [-1, 0], left: [0, -1], right: [0, 1], center: [0, 0],
  };
  let pos: [number, number] = [base[0], base[1]];
  for (let ring = 0; ring < 8; ring++) {
    const [dlat, dlng] = offsets[anchor];
    const tryPos: [number, number] = [
      base[0] + dlat * ring * 0.00009,
      base[1] + dlng * ring * 0.00011,
    ];
    // 语义近似时跳过（同色同文不再避让——同义标注允许叠加）
    const near = placed.some((p) => {
      if (p.text === text && p.color === color) return false; // 同义叠加放行
      const dLat = latMeters(tryPos[0] - p.position[0]);
      const dLng = lngMeters(tryPos[1] - p.position[1], tryPos[0]);
      return Math.hypot(dLat, dLng) < minGap;
    });
    if (!near) { pos = tryPos; break; }
  }
  const label: SketchLabel = {
    id: nextId('lbl'),
    text,
    position: pos,
    color,
    anchor,
    vertical: opts?.vertical,
    fontSize: opts?.fontSize,
  };
  placed.push({ position: pos, text, color, anchor });
  return label;
}

// ═══════════════════════════════════════
// 主入口
// ═══════════════════════════════════════

/**
 * 生成形峦线稿层（参考图风格）
 *
 * 输入：现有引擎输出（龙脉树/穴位/四象/水系/曜星/朝案）
 * 输出：paths（龙脉/水系/边界线）+ marks（穴/水口/曜）+ labels（来龙/穴/水/曜文字）
 *
 * 布局逻辑（参考图观察）：
 * - "来龙"标注置于主脉起点上游（远离穴位一侧），黑色/黄色
 * - "穴"标注置于穴位侧方，红色/白色
 * - "来水/去水"标注置于水口附近，青色
 * - "曜"标注置于曜星位置，黄色
 */
export function buildXingjiaSketch(input: XingjiaSketchInput): XingjiaSketchLayer {
  const preset: SketchStylePreset = input.stylePreset ?? 'hand-drawn';
  const pal = preset === 'hand-drawn' ? HAND_PALETTE : VECTOR_PALETTE;
  const weight = preset === 'hand-drawn' ? 1.2 : 2.4;
  const opacity = preset === 'hand-drawn' ? 0.6 : 0.9;

  const paths: SketchPath[] = [];
  const marks: SketchMark[] = [];
  const labels: SketchLabel[] = [];
  const placed: PlacedLabel[] = [];
  const allPoints: [number, number][] = [];

  const veins: DragonVein[] = input.veins?.length
    ? input.veins
    : input.veinTree
      ? [input.veinTree.main, ...input.veinTree.branches, ...input.veinTree.sands]
      : [];

  // 关键绘制范围：以「穴→父母山」距离为半径（用户确认），fallback 1500m
  const xuePos = input.xue?.coordinates as [number, number] | undefined;
  const parentPos = input.parentMountain ?? null;
  const sketchRadiusM = (() => {
    if (xuePos && parentPos) {
      const d = coordDistM(xuePos, parentPos);
      if (d > 300) return Math.min(d, 5000); // 有效父母山距离：300m~5km，防异常
    }
    return 1500;
  })();
  // 距穴位距离（米）
  const distToXue = (p: [number, number]): number => coordDistM(p, xuePos ?? [0, 0]);
  // 路径裁剪到半径范围：保留与穴位距离 ≤ r 的点段（跨段线性裁剪点；简化为保留半径内点+首尾端点）
  const clipToRadius = (path: [number, number][], r: number): [number, number][] => {
    if (!xuePos || path.length < 2) return path;
    // 整体在半径内（首尾均在内且中间不会远离太多）→ 原样返回
    if (distToXue(path[0]) <= r && distToXue(path[path.length - 1]) <= r) return path;
    const kept: [number, number][] = [];
    for (let i = 0; i < path.length; i++) {
      const d = distToXue(path[i]);
      if (d <= r) {
        kept.push(path[i]);
        // 进入/离开半径的边界补端点（保持连续）
        if (i > 0 && distToXue(path[i - 1]) > r) kept.unshift(path[i - 1]);
        if (i < path.length - 1 && distToXue(path[i + 1]) > r) kept.push(path[i + 1]);
      }
    }
    return kept.length >= 2 ? kept : path.slice(0, 2);
  };

  // 1) 龙脉线（主脉全保留；支脉仅半径内；砂脉半径*0.5 且强度≥45；颜色主次 + 抽稀容差加大）
  for (const vein of veins) {
    if (!vein.path || vein.path.length < 2) continue;
    const isMain = vein.level === 'main';
    const isBranch = vein.level === 'branch';
    // 筛选：主脉全保留（骨架）；一级支仅半径内；砂脉/二级支半径*0.5 且强度≥45
    if (!isMain) {
      if (xuePos) {
        const veinMaxD = Math.max(...vein.path.map(distToXue));
        if (isBranch) {
          if (veinMaxD > sketchRadiusM) continue; // 支脉整体在半径外 → 丢弃
        } else {
          if (veinMaxD > sketchRadiusM * 0.5 || (vein.strength ?? 0) < 45) continue; // 砂脉收紧
        }
      }
    }
    // 主脉骨架线：优先用 dragonChain 关键节点连线（用户要求：少祖/父母/穴星等
    // 高低关键点连接，非全路径；剥换/过峡是过渡点过多仍密 → 过滤只留关键角色）
    const CHAIN_KEY_ROLES = new Set(['taizu', 'shaozu', 'fumu', 'kaizhang', 'suqi', 'rushou', 'xue']);
    let seg: [number, number][] = [];
    if (isMain && input.dragonChain && input.dragonChain.length >= 2) {
      seg = input.dragonChain
        .filter(c => CHAIN_KEY_ROLES.has(c.key))
        .map(c => c.pos)
        .filter((p): p is [number, number] => !!p && p.length === 2);
      // 过少（<3）时回退含过渡点全链
      if (seg.length < 3) {
        seg = input.dragonChain
          .map(c => c.pos)
          .filter((p): p is [number, number] => !!p && p.length === 2);
      }
    } else if (vein.path && vein.path.length >= 2) {
      const clipPath = isMain ? vein.path : clipToRadius(vein.path, isBranch ? sketchRadiusM : sketchRadiusM * 0.5);
      seg = simplifyPolyline(clipPath, isMain ? 40 : 25); // 非主脉容差 25m
    }
    if (seg.length < 2) continue;
    const lowFidelity = (vein.pathFidelity ?? 0) > 1;
    const truncated = !!vein.truncated;
    const role: SketchPathRole = isMain ? 'dragon' : isBranch ? 'branch' : 'sand';
    const dashArray = truncated || lowFidelity ? (isMain ? '6,4' : '4,4') : (!isMain ? '3,3' : undefined);
    const pathOpacity = truncated ? opacity * 0.6 : lowFidelity ? opacity * 0.75 : opacity;
    paths.push({
      id: nextId('path'),
      role,
      points: seg,
      style: {
        color: pal[role],
        weight: role === 'dragon' ? weight + 0.6 : role === 'branch' ? weight + 0.2 : weight * 0.7,
        dashArray,
        opacity: pathOpacity,
      },
      strength: vein.strength,
      label: isMain ? '主脉' : undefined,
    });
    allPoints.push(...seg);
  }

  // 2) 水系线（来水/去水路径；青蓝色）
  const waters: Array<{ path?: [number, number][]; role: SketchPathRole }> = [];
  if (input.waterEntry?.path) waters.push({ path: input.waterEntry.path, role: 'water' });
  if (input.waterExit?.path) waters.push({ path: input.waterExit.path, role: 'water' });
  for (const w of waters) {
    if (!w.path || w.path.length < 2) continue;
    const simplified = simplifyPolyline(w.path, 25);
    if (simplified.length < 2) continue;
    paths.push({
      id: nextId('path'),
      role: 'water',
      points: simplified,
      style: { color: pal.water, weight: weight * 0.9, opacity: preset === 'hand-drawn' ? 0.55 : 0.8 },
    });
    allPoints.push(...simplified);
  }

  // 3) 穴位标记（主穴红圈 + 候选辅穴黄圈）
  if (input.xue?.coordinates) {
    const xp: [number, number] = [input.xue.coordinates[0], input.xue.coordinates[1]];
    marks.push({
      id: nextId('mark'),
      kind: 'xue',
      position: xp,
      symbol: preset === 'hand-drawn' ? '⭕' : '◎',
      color: pal.xue,
      label: input.xue.xueShape ? `穴（${input.xue.xueShape}）` : '穴',
      size: preset === 'hand-drawn' ? 8 : 10,
    });
    allPoints.push(xp);
    // "穴"文字标注（参考图白色"穴"字）
    labels.push(placeLabel(placed, input.xue.xueShape ? `穴·${input.xue.xueShape}` : '穴', xp, preset === 'hand-drawn' ? 'white' : 'red', 'right'));
    if (input.xue.xueType) {
      labels.push(placeLabel(placed, input.xue.xueType, xp, preset === 'hand-drawn' ? 'yellow' : 'red', 'bottom'));
    }
  }
  for (const cx of input.candidateXues ?? []) {
    if (!cx.coordinates) continue;
    const xp: [number, number] = [cx.coordinates[0], cx.coordinates[1]];
    marks.push({
      id: nextId('mark'),
      kind: 'xue-alt',
      position: xp,
      symbol: preset === 'hand-drawn' ? '○' : '◌',
      color: pal.xueAlt,
      label: '辅穴',
      size: 6,
    });
    allPoints.push(xp);
  }

  // 4) 来水/去水标记（青蓝箭头 + 文字）
  if (input.waterEntry?.path?.length) {
    const p = input.waterEntry.path[input.waterEntry.path.length - 1];
    const wp: [number, number] = [p[0], p[1]];
    marks.push({ id: nextId('mark'), kind: 'water-in', position: wp, symbol: '◀', color: pal.waterIn, label: '来水' });
    labels.push(placeLabel(placed, '来水', wp, 'cyan', 'top'));
    allPoints.push(wp);
  }
  if (input.waterExit?.path?.length) {
    const p = input.waterExit.path[input.waterExit.path.length - 1];
    const wp: [number, number] = [p[0], p[1]];
    marks.push({ id: nextId('mark'), kind: 'water-out', position: wp, symbol: '▶', color: pal.waterOut, label: '去水' });
    labels.push(placeLabel(placed, '去水', wp, 'cyan', 'top'));
    allPoints.push(wp);
  }
  if (input.waterGate?.position) {
    const wp: [number, number] = [input.waterGate.position[0], input.waterGate.position[1]];
    marks.push({
      id: nextId('mark'),
      kind: 'water-out',
      position: wp,
      symbol: '⛶',
      color: pal.waterOut,
      label: input.waterGate.isLocked ? '水口（关锁）' : '水口',
      size: 5,
    });
    allPoints.push(wp);
  }

  // 5) 曜星/官砂（黄色）
  for (const y of input.yaoStars ?? []) {
    if (!y.position) continue;
    const yp: [number, number] = [y.position[0], y.position[1]];
    marks.push({
      id: nextId('mark'),
      kind: 'yao',
      position: yp,
      symbol: '✦',
      color: pal.yao,
      label: y.name ?? '曜',
      size: 5,
    });
    labels.push(placeLabel(placed, y.name ?? '曜', yp, 'yellow', 'top', { fontSize: 13 }));
    allPoints.push(yp);
  }

  // 6) 朝山/案山（紫色）
  if (input.facingMountain?.position) {
    const fp: [number, number] = [input.facingMountain.position[0], input.facingMountain.position[1]];
    marks.push({
      id: nextId('mark'),
      kind: 'an',
      position: fp,
      symbol: '▲',
      color: pal.an,
      label: input.facingMountain.name ?? '案山',
      size: 6,
    });
    labels.push(placeLabel(placed, input.facingMountain.name ?? '案山', fp, 'yellow', 'bottom'));
    allPoints.push(fp);
  }

  // 7) 来龙方向标注（主脉起点上游；参考图右上角"来龙"）
  const mainVein = veins.find(v => v.level === 'main') ?? veins[0];
  if (mainVein?.path?.length) {
    const start = mainVein.path[0];
    const xuePos = input.xue?.coordinates;
    if (xuePos) {
      // 来龙起点 = 距穴位最远的路径端
      const distEnds = (a: [number, number], b: [number, number]) =>
        Math.hypot(latMeters(a[0] - b[0]), lngMeters(a[1] - b[1], a[0]));
      const farEnd = distEnds(start, [xuePos[0], xuePos[1]]) >= distEnds(mainVein.path[mainVein.path.length - 1], [xuePos[0], xuePos[1]])
        ? start
        : mainVein.path[mainVein.path.length - 1];
      const dragonStart: [number, number] = [farEnd[0], farEnd[1]];
      labels.push(placeLabel(placed, '来龙', dragonStart, 'yellow', 'top'));
      // 来龙方向箭头（沿主脉前 15% 方向）
      const arrowEnd = mainVein.path[Math.min(2, mainVein.path.length - 1)];
      const dirPoint: [number, number] = farEnd === start
        ? [arrowEnd[0], arrowEnd[1]]
        : [mainVein.path[mainVein.path.length - 2][0], mainVein.path[mainVein.path.length - 2][1]];
      paths.push({
        id: nextId('path'),
        role: 'boundary',
        points: [dragonStart, dirPoint],
        style: { color: pal.boundary, weight: 1.5, dashArray: '2,3', opacity: 0.8 },
        label: '来龙方向',
      });
      allPoints.push(dragonStart);
    }
  }

  // 8) 四象范围参考（可选：玄武/朱雀连线，标注方位文字）
  if (input.fourSymbols) {
    const fs = input.fourSymbols;
    const xuePos = input.xue?.coordinates;
    if (xuePos) {
      const anchorPos: Array<[string, [number, number]]> = [];
      if (fs.xuanwu.direction !== undefined) {
        anchorPos.push(['玄武', offsetBearing(xuePos, fs.xuanwu.direction, Math.max(fs.xuanwu.distance ?? 50, 50))]);
      }
      if (fs.zhuque.direction !== undefined) {
        anchorPos.push(['朱雀', offsetBearing(xuePos, fs.zhuque.direction, Math.max(fs.zhuque.distance ?? 50, 50))]);
      }
      if (fs.qinglong.direction !== undefined) {
        anchorPos.push(['青龙', offsetBearing(xuePos, fs.qinglong.direction, Math.max(fs.qinglong.distance ?? 50, 50))]);
      }
      if (fs.baihu.direction !== undefined) {
        anchorPos.push(['白虎', offsetBearing(xuePos, fs.baihu.direction, Math.max(fs.baihu.distance ?? 50, 50))]);
      }
      for (const [name, pos] of anchorPos) {
        labels.push(placeLabel(placed, name, pos, preset === 'hand-drawn' ? 'white' : 'yellow', 'center', { fontSize: 13 }));
        allPoints.push(pos);
      }
    }
  }

  // 9) 边界推算（供截图取景）
  const bounds: [[number, number], [number, number]] = input.bounds ?? inferBounds(allPoints);

  return {
    stylePreset: preset,
    paths,
    marks,
    labels,
    bounds,
    generatedAt: Date.now(),
  };
}

/** 从原点沿方位角偏移指定米数（与 satellite_annotations offsetPoint 同式） */
function offsetBearing(origin: [number, number], bearingDeg: number, meters: number): [number, number] {
  const rad = (bearingDeg * Math.PI) / 180;
  const dLat = (meters * Math.cos(rad)) / 111320;
  const dLng = (meters * Math.sin(rad)) / (111320 * Math.cos((origin[0] * Math.PI) / 180));
  return [origin[0] + dLat, origin[1] + dLng];
}

// ═══════════════════════════════════════
// Sketch → MapAnnotation 转换（2D/3D 共用现有渲染器，零渲染器改动）
// ═══════════════════════════════════════

import type { MapAnnotation, AnnotationCategory } from '../annotation_schema';

/** 线稿角色 → 标注类别（决定默认样式基底） */
const ROLE_CATEGORY: Record<SketchPathRole, AnnotationCategory> = {
  dragon: 'dragon',
  branch: 'dragon',
  sand: 'sand-type',
  ridge: 'physical',
  water: 'water',
  boundary: 'axis',
};

/** 标记类型 → 标注类别 */
const MARK_CATEGORY: Record<SketchMark['kind'], AnnotationCategory> = {
  xue: 'luantou',
  'xue-alt': 'luantou',
  'water-in': 'water',
  'water-out': 'water',
  yao: 'sand-type',
  an: 'sand-type',
  'ridge-peak': 'physical',
};

/**
 * 线稿层 → 统一标注数组（MapAnnotation）
 *
 * 手绘风通过 style（color/weight/dashArray/opacity/symbol/fontSize）表达，
 * 2D（annotation_renderer_leaflet）与 3D（cesium_integration.drawAnnotations）
 * 均消费同一 schema，无需改动渲染器。
 */
export function sketchToAnnotations(layer: XingjiaSketchLayer): MapAnnotation[] {
  const out: MapAnnotation[] = [];
  // 路径
  for (const p of layer.paths) {
    if (p.points.length < 2) continue;
    out.push({
      id: `sk-${p.id}`,
      category: ROLE_CATEGORY[p.role],
      tone: p.role === 'water' ? 'info' : p.role === 'boundary' ? 'info' : p.role === 'sand' ? 'warning' : 'auspicious',
      geometry: { kind: 'polyline', path: p.points },
      label: p.label,
      style: {
        color: p.style.color,
        weight: p.style.weight,
        dashArray: p.style.dashArray,
        opacity: p.style.opacity,
      },
      priority: p.role === 'dragon' ? 8 : 6,
    });
  }
  // 标记点（圆/符号）
  for (const m of layer.marks) {
    out.push({
      id: `sk-${m.id}`,
      category: MARK_CATEGORY[m.kind],
      tone: m.kind === 'xue' || m.kind === 'water-in' ? 'auspicious' : m.kind === 'water-out' ? 'info' : 'neutral',
      geometry: { kind: 'point', position: m.position },
      label: m.label,
      style: {
        color: m.color,
        symbol: m.symbol,
        fontSize: m.size ? Math.round(m.size * 1.6) : undefined,
      },
      priority: m.kind === 'xue' ? 10 : 8,
      value: m.kind === 'xue' ? 100 : undefined,
    });
  }
  // 文字标注
  for (const l of layer.labels) {
    out.push({
      id: `sk-${l.id}`,
      category: 'luantou',
      tone: 'neutral',
      geometry: { kind: 'label', position: l.position },
      label: l.text,
      style: {
        color: sketchLabelColor(l.color, layer.stylePreset),
        fontSize: l.fontSize ?? 12,
      },
      priority: 9,
    });
  }
  return out;
}

// ═══════════════════════════════════════
// 3D 视角预设（形峦多张截图：俯视/侧视/特写）
// ═══════════════════════════════════════

/** 视角预设类型（12 视角：卫星平面/总览/来龙侧视/左右砂/父母山/明堂朝山/来去水/四象等） */
export type SketchViewPreset =
  | 'satellite-plan' | 'overview' | 'side' | 'closeup'
  | 'front-xue' | 'left-sand' | 'right-sand' | 'from-parent'
  | 'xue-mingtang' | 'xue-parent' | 'water-entry' | 'water-exit' | 'four-symbols';

/** 视角预设参数（供 cesium captureView） */
export interface SketchViewPresetParams {
  /** 中心点 [lat, lng]（缺省用穴位坐标） */
  center?: [number, number];
  /** 高度（米） */
  altitude: number;
  /** 俯仰角（度，负=俯视；-90 正俯视） */
  pitch: number;
  /** 朝向（度，正北0°顺时针；侧视沿来龙方向） */
  heading: number;
  /** 描述（截图命名用） */
  label: string;
}

/** 视角分组元数据（XingjiaSketchCard 网格展示用） */
export const SKETCH_VIEW_GROUPS: Array<{ group: string; presets: SketchViewPreset[] }> = [
  { group: '全貌', presets: ['satellite-plan', 'overview', 'side'] },
  { group: '穴星', presets: ['closeup', 'front-xue', 'from-parent', 'xue-parent'] },
  { group: '砂手', presets: ['left-sand', 'right-sand'] },
  { group: '水法', presets: ['water-entry', 'water-exit'] },
  { group: '明堂/四象', presets: ['xue-mingtang', 'four-symbols'] },
];

/** 视角预设元数据（名称 + 图标 + 说明，供卡片按钮） */
export const SKETCH_VIEW_PRESET_INFO: Record<SketchViewPreset, { label: string; icon: string; desc: string }> = {
  'satellite-plan': { label: '卫星平面', icon: '🛰️', desc: '正交俯视（-90°）：平面布局全貌' },
  overview: { label: '形峦总览', icon: '🗺️', desc: '俯视全景：龙脉/四象/明堂' },
  side: { label: '来龙侧视', icon: '🏔️', desc: '沿来龙方向侧视：山势起伏' },
  closeup: { label: '穴位特写', icon: '🎯', desc: '低空特写：穴场/水口细节' },
  'front-xue': { label: '正看穴星', icon: '🎯', desc: '正对穴星：穴星正面形态' },
  'left-sand': { label: '左看青龙', icon: '🐉', desc: '左砂（青龙）侧视' },
  'right-sand': { label: '右看白虎', icon: '🐯', desc: '右砂（白虎）侧视' },
  'from-parent': { label: '父母山看穴', icon: '⛰️', desc: '父母山望向穴星' },
  'xue-mingtang': { label: '穴看明堂朝山', icon: '🏯', desc: '穴星望向明堂与朝山' },
  'xue-parent': { label: '穴看父母山', icon: '🏔️', desc: '穴星望向父母山' },
  'water-entry': { label: '来水方向', icon: '💧', desc: '沿来水方向俯视' },
  'water-exit': { label: '去水方向', icon: '🌊', desc: '沿去水方向俯视' },
  'four-symbols': { label: '四象方位', icon: '🧭', desc: '四象（前后左右）方位' },
};

/**
 * 视角高度自适应（纯函数，可单测）：保证距穴 distM 的要素完整入画 + 余量。
 * 推导：相机在穴上空高度 h、俯角 |pitch| 时，视场沿地面延伸 d = h/tan(|pitch|)，
 * 故要素完整入画需 h ≥ distM×tan(|pitch|)；再乘余量系数 MARGIN（developer_note
 * 工程标定 2026-08-29：1.3 倍——覆盖俯角估算误差与要素自身高度，避免「太远/太近」）。
 * distM 缺失时回退基线高度（原硬编码值，保守不放大）。
 */
export const SKETCH_ALT_MARGIN = 1.3;
export function adaptSketchAltitude(baseAltM: number, distM: number | undefined, pitchDeg: number): number {
  if (!distM || distM <= 0) return baseAltM;
  const need = distM * Math.tan(Math.min(89, Math.abs(pitchDeg)) * Math.PI / 180) * SKETCH_ALT_MARGIN;
  return Math.round(Math.max(baseAltM, need));
}

/** 视角自适应用的要素距离集（米，穴→要素；缺省项回退基线高度） */
export interface SketchFeatureDistances {
  /** 青龙砂距穴（fourSymbols.qinglong.distance） */
  qinglongDistM?: number;
  /** 白虎砂距穴（fourSymbols.baihu.distance） */
  baihuDistM?: number;
  /** 父母山距穴 */
  parentDistM?: number;
  /** 来水上游端距穴 */
  waterEntryDistM?: number;
  /** 去水下游端距穴 */
  waterExitDistM?: number;
  /** 主脉远端（龙源方向）距穴 */
  veinFarDistM?: number;
  /** 全要素包络半径（穴到最远要素点，供总览/卫星平面取景） */
  featureRadiusM?: number;
}

/**
 * 形峦截图视角预设（12 视角：卫星平面/总览/来龙侧视/左右砂/父母山/明堂朝山/来去水/四象等）
 * - 以穴位为旋转中心，heading 相对来龙方向（incomingHeadingDeg）计算
 * - pitch 负值 = 俯视（-90 正交俯视）；正对类视角用浅俯角（-10~-20）
 * - 高度自适应：传 features（要素距离集）时按 adaptSketchAltitude 取
 *   max(基线, 要素距离×tan|pitch|×余量)；不传保持原基线（向后兼容）
 */
export function sketchViewPresets(
  xuePosition?: [number, number] | null,
  incomingHeadingDeg?: number,
  waterEntry?: { position?: [number, number]; path?: [number, number][] } | null,
  waterExit?: { position?: [number, number]; path?: [number, number][] } | null,
  parentMountain?: [number, number] | null,
  features?: SketchFeatureDistances,
): Record<SketchViewPreset, SketchViewPresetParams> {
  const center = xuePosition ?? [0, 0];
  const heading = incomingHeadingDeg ?? 0;
  // 来水/去水/父母山方向角（从穴位指向目标；水用 path 端点：
  // 来水 traceWaterPath 终点距穴近（flowType 判定），故来水取 path[0]（上游端）
  // 指向穴的方向；去水取 path 末尾（下游端）——与 buildXingjiaSketch 水口标记同语义）
  const waterPoint = (w?: { position?: [number, number]; path?: [number, number][] } | null, useHead = true): [number, number] | undefined => {
    if (!w) return undefined;
    if (w.position) return w.position;
    if (w.path?.length) return useHead ? w.path[0] : w.path[w.path.length - 1];
    return undefined;
  };
  const bearingTo = (p?: [number, number] | null): number | undefined => {
    if (!p || !xuePosition) return undefined;
    const dLat = p[0] - xuePosition[0];
    const dLng = (p[1] - xuePosition[1]) * Math.cos((xuePosition[0] * Math.PI) / 180);
    return ((Math.atan2(dLng, dLat) * 180) / Math.PI + 360) % 360;
    };
  const waterEntryH = bearingTo(waterPoint(waterEntry, true));   // 来水：上游端指向穴
  const waterExitH = bearingTo(waterPoint(waterExit, false));    // 去水：穴指向下游端
  const parentH = bearingTo(parentMountain);
  const norm = (h: number) => ((h % 360) + 360) % 360;
  // 总览/卫星平面：按包络半径取景（pitch -90/-60，正交下 h ≥ R/tan(fov/2)≈R×1.73，
  // ×余量后钳上限 12000 防远离）；featureRadiusM 缺省回退原硬编码
  const planAlt = adaptSketchAltitude(5000, features?.featureRadiusM, -60);
  const overviewAlt = adaptSketchAltitude(4000, features?.featureRadiusM, -60);
  const fourSymAlt = adaptSketchAltitude(2200, features?.featureRadiusM, -55);
  const sideAlt = adaptSketchAltitude(1800, features?.veinFarDistM, -22);
  const leftSandAlt = adaptSketchAltitude(1100, features?.qinglongDistM, -20);
  const rightSandAlt = adaptSketchAltitude(1100, features?.baihuDistM, -20);
  const fromParentAlt = adaptSketchAltitude(1500, features?.parentDistM, -15);
  const waterEntryAlt = adaptSketchAltitude(1200, features?.waterEntryDistM, -45);
  const waterExitAlt = adaptSketchAltitude(1200, features?.waterExitDistM, -45);
  return {
    'satellite-plan': { center, altitude: Math.min(planAlt, 12000), pitch: -90, heading: 0, label: '卫星平面图' },
    overview: { center, altitude: Math.min(overviewAlt, 12000), pitch: -60, heading: heading + 180, label: '形峦总览' },
    side: { center, altitude: sideAlt, pitch: -22, heading, label: '来龙侧视' },
    closeup: { center, altitude: 700, pitch: -50, heading: heading + 90, label: '穴位特写' },
    'front-xue': { center, altitude: 900, pitch: -18, heading, label: '正看穴星' },
    'left-sand': { center, altitude: leftSandAlt, pitch: -20, heading: heading + 90, label: '左看青龙砂' },
    'right-sand': { center, altitude: rightSandAlt, pitch: -20, heading: norm(heading - 90), label: '右看白虎砂' },
    'from-parent': { center, altitude: fromParentAlt, pitch: -15, heading: parentH ?? heading + 180, label: '父母山看穴星' },
    'xue-mingtang': { center, altitude: 800, pitch: -10, heading, label: '穴星看明堂朝山' },
    'xue-parent': { center, altitude: 900, pitch: -10, heading: heading + 180, label: '穴星看父母山' },
    'water-entry': { center, altitude: waterEntryAlt, pitch: -45, heading: waterEntryH ?? norm(heading + 90), label: '来水方向' },
    'water-exit': { center, altitude: waterExitAlt, pitch: -45, heading: waterExitH ?? norm(heading + 270), label: '去水方向' },
    'four-symbols': { center, altitude: Math.min(fourSymAlt, 12000), pitch: -55, heading, label: '四象方位' },
  };
}
