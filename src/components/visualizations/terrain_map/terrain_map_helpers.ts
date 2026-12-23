/**
 * TerrainMap 模块级纯函数库（阶段2 W4 瘦身：自 TerrainMap.tsx 原样平移）
 * 几何计算 / 龙脉绘制 / 标注标签 / 山体砂手渲染，与 React 无关。
 */

import type {
  DragonVein, DragonVeinFeatures, MountainFeature,
} from '../../../engine/fengshui/types';
import { smoothPath, veinRenderStyle } from '../../../engine/fengshui/yin/dragon_vein';
// 颜色单源（阶段三 4.1-1）：主脉/支脉/砂脉色值由契约模块定义，前端不再持有字面量色表
import { VEIN_RENDER_COLORS } from '../../../engine/fengshui/yin/vein_contract';
import logger from '../../../utils/logger';

// ===== 辅助类型（原 TerrainMap.tsx L31-44 平移） =====
export interface MountainWithPos extends MountainFeature {
  position: [number, number];
}

export interface WaterGateInfo {
  position: [number, number];
  isLocked: boolean;
  /** 关锁程度（findWaterGate 产出；full 金/half 橙/none 灰） */
  lockLevel?: 'full' | 'half' | 'none';
}

export interface DEMGrid {
  data: number[][];
  bounds: [[number, number], [number, number]]; // [[south, west], [north, east]]
}

// ===== 几何辅助函数 =====

/** 从起点沿角度延伸 distance 米，返回终点坐标 */
function offsetCoord(
  origin: [number, number],
  angleDeg: number,
  distanceM: number,
): [number, number] {
  const rad = angleDeg * (Math.PI / 180);
  const lat = origin[0] + (distanceM / 111000) * Math.cos(rad);
  const lng = origin[1] + (distanceM / (111000 * Math.cos(origin[0] * Math.PI / 180))) * Math.sin(rad);
  return [lat, lng];
}

/** 生成朝向线路径（从穴位沿 facing 方向延伸 distanceM 米） */
function getFacingLine(
  origin: [number, number],
  facingDeg: number,
  distanceM: number,
): [number, number][] {
  return [origin, offsetCoord(origin, facingDeg, distanceM)];
}

/** 计算明堂中心（穴位前方 offset 米处） */
function getMingTangCenter(
  xueCoord: [number, number],
  facingDeg: number,
  _area: number,
): [number, number] {
  return offsetCoord(xueCoord, facingDeg, 150);
}

/** 计算两点间近似距离（度数平方和，足够用于比较） */
function approxDistSq(a: [number, number], b: [number, number]): number {
  const dlat = a[0] - b[0], dlng = a[1] - b[1];
  return dlat * dlat + dlng * dlng;
}

/**
 * B5645（审计 GEO-01）—— 分支点吸附上限（米）。
 *
 * 原实现把 `closestDist`（**平方度**）与 `0.0001` 比，并注释成 "~11米内"：
 * `sqrt(0.0001)=0.01°`，南北约 **1,113 m** —— 注释与量纲差 100 倍。
 * 这里按注释的**业务口径**统一成米：11 m。
 * 注意：11 m 是**显示契约上限**，不代表 DEM 能分辨 11 m（30m/格）。
 */
export const BRANCH_ATTACH_MAX_M = 11;

/** 点到线段的垂足（局部平面近似，米制比较；高纬/跨日界线不在适用域内） */
function closestPointOnSegment(
  p: [number, number],
  a: [number, number],
  b: [number, number],
): { point: [number, number]; distM: number } {
  // 以查询点为原点做等距圆柱投影：纬差 ×110540，经差 ×111320·cos(lat)
  const cosLat = Math.cos((p[0] * Math.PI) / 180);
  const ax = (a[1] - p[1]) * 111320 * cosLat;
  const ay = (a[0] - p[0]) * 110540;
  const bx = (b[1] - p[1]) * 111320 * cosLat;
  const by = (b[0] - p[0]) * 110540;
  const vx = bx - ax, vy = by - ay;
  const lenSq = vx * vx + vy * vy;
  if (!(lenSq > 0)) {
    // 零长段（重复点）：退化为端点
    const d = Math.hypot(ax, ay);
    return { point: [a[0], a[1]], distM: d };
  }
  // t = clamp(-A·(B-A)/|B-A|², 0, 1)：A 是 a 相对 p 的向量，故取负号
  const t = Math.max(0, Math.min(1, -(ax * vx + ay * vy) / lenSq));
  const px = ax + t * vx;
  const py = ay + t * vy;
  const point: [number, number] = [
    p[0] + py / 110540,
    p[1] + px / (111320 * cosLat || 1),
  ];
  return { point, distM: Math.hypot(px, py) };
}

/**
 * B5645（审计 GEO-01）—— 点到折线的最近点（**按线段投影**，不是只比顶点）。
 *
 * 反例（审计原文）：穴 (30.001,110.005)，东西向线 (30,110)→(30,110.01)。
 * 只比顶点会落到经度 110（沿线路偏 ~482 m，垂距 111 m）；投影后垂足应在 110.005。
 * 60° 纬度时 0.01° 经差（≈556 m）比 0.006° 纬差（≈663 m）近，顶点法还会反选。
 */
export function findClosestPointOnPath(
  point: [number, number],
  path: Array<[number, number]>,
): { point: [number, number]; distM: number } | null {
  if (!path || path.length === 0) return null;
  if (path.length === 1) {
    return { point: path[0], distM: approxDistM(point, path[0]) };
  }
  let best: { point: [number, number]; distM: number } | null = null;
  for (let i = 1; i < path.length; i++) {
    const seg = closestPointOnSegment(point, path[i - 1], path[i]);
    if (!best || seg.distM < best.distM) best = seg;
  }
  return best;
}

/**
 * 在龙脉路径中找到离给定点最近的坐标（B5645：改为线段投影）。
 * 单点路径保留端点；空路径返回 null；**不跨脉连接**（多脉各自求最近，取全局最小）。
 */
function findNearestVeinPoint(
  point: [number, number],
  veins: DragonVein[],
): [number, number] | null {
  let best: [number, number] | null = null;
  let bestDist = Infinity;
  for (const vein of veins) {
    const hit = findClosestPointOnPath(point, vein.path);
    if (hit && hit.distM < bestDist) { bestDist = hit.distM; best = hit.point; }
  }
  return best;
}

/**
 * B5645（审计 MAP-03）—— **图层指纹账本**（纯函数，可单测）。
 *
 * 原实现是 TerrainMap 里的闭包 `layerChanged`：本身没问题，但调用方写成了
 * `a() || b() || c() || d()` —— 短路后**后三项的指纹永远不写**。
 * 把"记账"抽出来后，`changedAll` 保证"逐项算完再合并"，行为可被测试锁住。
 */
export function createLayerFingerprints(): {
  changed: (key: string, data: unknown) => boolean;
  changedAll: (entries: Array<[string, unknown]>) => boolean;
  snapshot: () => Record<string, string>;
} {
  const store: Record<string, string> = {};
  const changed = (key: string, data: unknown): boolean => {
    const fp = JSON.stringify(data ?? null);
    if (store[key] === fp) return false;
    store[key] = fp;
    return true;
  };
  const changedAll = (entries: Array<[string, unknown]>): boolean => {
    let any = false;
    for (const [key, data] of entries) {
      if (changed(key, data)) any = true;
    }
    return any;
  };
  return { changed, changedAll, snapshot: () => ({ ...store }) };
}

/** 分支点吸附判定（B5645）：返回主脉上的垂足，超出 11 m 契约上限返回 null */
export function findBranchAttachPoint(
  branchStart: [number, number],
  mainPath: Array<[number, number]>,
  maxM: number = BRANCH_ATTACH_MAX_M,
): [number, number] | null {
  const hit = findClosestPointOnPath(branchStart, mainPath);
  if (!hit || !Number.isFinite(hit.distM) || hit.distM > maxM) return null;
  return hit.point;
}

/** 根据龙脉强度返回 dashArray 样式 */
function strengthDashArray(strength: number, level: string): string | undefined {
  if (level === 'sand') return '5,5';
  if (strength > 70) return undefined;     // 强：实线
  if (strength >= 40) return '10,5';       // 中：虚线
  return '3,5';                            // 弱：点线
}
// 主龙脉主色（契约单源；原 2D '#CC3300' 随单源化统一为 legend.main '#ef4444'）
const MAIN_VEIN_COLOR = VEIN_RENDER_COLORS.main;
const BRANCH_VEIN_COLOR = VEIN_RENDER_COLORS.branch;
const SAND_VEIN_COLOR = VEIN_RENDER_COLORS.sand;

/**
 * W12 segments.continuation 渲染端消费：按段拆分路径。
 * segments 索引基于 vein.path（引擎原始路径，R15-T1.1 保留制分段）；
 * 返回续接段（超限后的低置信段）的坐标切片，供调用方以虚线/低透明度叠加提示。
 * 无 segments 或无续接段时返回 null（走原整条绘制路径，零回归）。
 */
function continuationChunks(
  vein: { path: [number, number][]; segments?: { start: number; end: number; continuation?: boolean }[] },
): { coords: [number, number][]; continuation: boolean }[] | null {
  const segs = vein.segments;
  if (!segs || segs.length < 2 || !vein.path) return null;
  const chunks: { coords: [number, number][]; continuation: boolean }[] = [];
  for (const seg of segs) {
    const slice = vein.path.slice(seg.start, seg.end + 1);
    if (slice.length < 2) continue;
    chunks.push({ coords: slice, continuation: !!seg.continuation });
  }
  return chunks.some(ch => ch.continuation) ? chunks : null;
}

/** 渲染主龙脉（骨架化：单色平滑主线 + 起点/终点/少量关键转折点圆点，替代 5 段渐变+密集箭头） */
function renderMainVein(
  L: any, layer: any, path: [number, number][], weight: number,
  style: { dashArray?: string; opacity: number },
) {
  if (path.length < 2) return;
  // 第 1 轮评审 SHOULD-FIX 11：调用方已传平滑路径（route 模式 smoothRoute / 非 route 模式 smoothVeinPath 输出），
  // 此处不再二次平滑——否则描边(单平滑)与主线(双平滑)在急弯不重合、点数每次 ×4 膨胀
  const drawPath = path;
  // T6.3：低保真段虚线化 / truncated 半透明（veinRenderStyle 决策，显示不隐藏）
  const lineOpts: Record<string, unknown> = {
    color: MAIN_VEIN_COLOR, weight, opacity: style.opacity, lineCap: 'round', lineJoin: 'round', smoothFactor: 3,
  };
  if (style.dashArray) lineOpts.dashArray = style.dashArray;
  L.polyline(drawPath as L.LatLngExpression[], lineOpts).addTo(layer);

  // 关键点标记：起点（祖山端）/终点（入首端）+ 强转折点。
  // 在平滑路径上重算转折点、取平滑后坐标，避免转折标记落在抽稀折线的尖角上；
  // 点数少时转折阈值从 45° 降到 30°，保证短脉也有关键转折标记。
  const markedPath = drawPath;
  const threshold = markedPath.length >= 12 ? 45 : 30;
  const keyPoints: [number, number][] = [markedPath[0]];
  for (let i = 1; i < markedPath.length - 1 && keyPoints.length < 4; i++) {
    if (isTurningPoint(markedPath, i, threshold)) keyPoints.push(markedPath[i]);
  }
  keyPoints.push(markedPath[markedPath.length - 1]);
  for (const kp of keyPoints) {
    L.circleMarker(kp as L.LatLngExpression, {
      radius: 5, color: MAIN_VEIN_COLOR, fillColor: '#FFF3E0', fillOpacity: 0.95, weight: 2, interactive: false,
    }).addTo(layer);
  }
}



/** 检测龙脉路径转折点（角度变化超过阈值） */
function isTurningPoint(path: [number, number][], i: number, thresholdDeg = 30): boolean {
  if (i === 0 || i >= path.length - 1) return false;
  const prev = path[i - 1], curr = path[i], next = path[i + 1];
  const a1 = Math.atan2(curr[0] - prev[0], curr[1] - prev[1]) * 180 / Math.PI;
  const a2 = Math.atan2(next[0] - curr[0], next[1] - curr[1]) * 180 / Math.PI;
  let diff = Math.abs(a2 - a1);
  if (diff > 180) diff = 360 - diff;
  return diff > thresholdDeg;
}

/** Douglas-Peucker 抽稀（复用 Leaflet 内置 L.LineUtil.simplify，容差按 zoom 调节） */
function simplifyVeinPath(L: any, path: [number, number][], zoom: number): [number, number][] {
  if (!path || path.length < 3) return path || [];
  // zoom 越小容差越大（单位：度，0.0001° ≈ 11m）；容差放大一档取关键点骨架而非逐格折线
  const tolerance = zoom >= 15 ? 0.0002 : zoom >= 13 ? 0.0005 : 0.001;
  try {
    const pts = path.map(p => ({ x: p[1], y: p[0] }));
    const simplified = L.LineUtil.simplify(pts, tolerance);
    if (simplified.length >= 2) return simplified.map((p: { x: number; y: number }) => [p.y, p.x] as [number, number]);
  } catch {
    // 抽稀失败时回退原始路径
  }
  return path;
}

/**
 * 龙脉平滑绘制（Issue 2：绘制太乱 / 节点太多 / 不平顺）
 * 三步流水线：
 *   1. Douglas-Peucker 抽稀取骨架（容差按 zoom 放大一档，节点显著减少）；
 *   2. Chaikin 切角平滑（engine 侧 smoothPath，ratio 0.5 一次迭代）消除网格采样锯齿，折线变曲线；
 *   3. 5m 容差二次回抽（0.00005° ≈ 5m），把平滑后翻倍的节点数压回接近骨架量级。
 * 合成/用户手绘脉（synthetic/pathSynthetic）跳过平滑，保留原始折线拐角语义。
 */
function smoothVeinPath(L: any, path: [number, number][], zoom: number): [number, number][] {
  if (!path || path.length < 3) return path || [];
  try {
    // P2-2：抽稀容差按 zoom 细分档（低 zoom 概览级精度明确收敛，高 zoom 保细节）
    // 引擎骨架化后主脉 15-80 点/支脉 3-12 点、点距 ≥~800m（d3eaa9f 混合采样口径）——
    // 档位 ≥0.0006（66m）级别，DP 删中间冗余点只留关键转折，转折顶点必被保留
    const tolerance = zoom >= 14 ? 0.0006 : zoom >= 13 ? 0.0008 : 0.001;
    const toXY = (pts: [number, number][]) => pts.map(p => ({ x: p[1], y: p[0] }));
    const toLatLng = (pts: { x: number; y: number }[]) => pts.map(p => [p.y, p.x] as [number, number]);
    // 1) 骨架化
    const skeleton = toLatLng(L.LineUtil.simplify(toXY(path), tolerance));
    if (skeleton.length < 3) return skeleton;
    // 2) Chaikin 切角平滑（0.5 插值 1 次迭代）
    const smoothed = smoothPath(skeleton, 0.5, 1);
    if (smoothed.length < 3) return smoothed;
    // 3) 5m 容差回抽，防节点翻倍
    const reduced = toLatLng(L.LineUtil.simplify(toXY(smoothed), 0.00005));
    return reduced.length >= 2 ? reduced : smoothed;
  } catch {
    return simplifyVeinPath(L, path, zoom);
  }
}

/**
 * 图层 zoom 显隐门槛（Task0.1 恢复显示）：
 * 龙脉/水法 ≤ 初始 zoom 9（默认城市 zoom=9），保证进入即见线；
 * 穴位/四象 ≤ 12 提前一级；砂手/明堂/罗盘 13+ 精细要素。
 */
/**
 * B4664 —— 图层开关的**缩放门槛提示**（`z≥12`）。
 * 由来：用户"缩放后标注不见了"里有一部分是**设计上的防遮挡**（`DEFAULT_ZOOM_VISIBILITY`），
 * 但界面上没有任何提示 ⇒ 一律被理解成"画丢了"。把门槛说出来，成本一行，误解归零。
 */
export function zoomHintFor(name: string, visibility: Record<string, number> = DEFAULT_ZOOM_VISIBILITY): string {
  const minZoom = visibility[name];
  if (!Number.isFinite(minZoom) || minZoom <= 10) return '';
  return `z≥${minZoom}`;
}

export const DEFAULT_ZOOM_VISIBILITY: Record<string, number> = {
  '龙脉': 9, '罗城': 9, '标注': 9, '河流': 8,
  '寻龙': 10,
  '穴位': 12, '四象': 12, '水法': 9, '朝案山': 12,
  '砂手': 13, '明堂': 13, '罗盘': 13,
};

/**
 * 龙脉降噪统一绘制（寻龙/普通模式共用）：
 * - Task0.1 恢复全量：主脉全显（单色骨架 3px/0.92 + 关键点）、支脉全显（1px/0.55），
 *   砂脉默认隐藏（1px/0.3）由 showSubBranches 控制；不再 top3 截断导致"线不显示"
 * - D1 转折裁剪：main/branch 限 6 个有效转折（硬上限 10），sand 不裁剪
 * - Douglas-Peucker 抽稀；主脉仅中点 1 个行龙方向箭头，zoomend 按档显隐重建（W17）
 */
function drawVeinPolylines(
  L: any, map: any, dragonLayer: any,
  dragonVeins: { level?: string; path: [number, number][]; strength?: number; name?: string; ridgeContinuity?: number; sinuosity?: number; synthetic?: boolean; truncated?: boolean; pathFidelity?: number; pathSynthetic?: boolean; veinType?: string; turnPoints?: { index: number; angleDeg: number }[]; chainLinks?: { lat: number; lng: number; elev: number; distance: number }[] }[],
  showSubBranches: boolean,
  route?: { path: [number, number][]; strength?: number; name?: string; turnPoints?: { index: number; angleDeg: number }[] } | null,
): void {
  const zoom = map.getZoom();

  // ── 寻龙模式：只绘制寻龙主线（整形+抽稀后路径，太祖→穴 单向，无折返）──
  // 支脉/砂脉默认不绘制（showSubBranches 开关显隐，1px 弱化）；不再全量绘制全部主脉。
  if (route && route.path && route.path.length > 1) {
    const rStyle = veinRenderStyle({ level: 'main', pathFidelity: 0, truncated: false });
    // 2D 平面叙事：描边底衬与主脉均用 Catmull-Rom 平滑点列（圆滑曲线，非折角直线）
    const smoothRoute = route.path.length >= 3 ? smoothPath(route.path, 0.5, 4) : route.path;
    L.polyline(smoothRoute as L.LatLngExpression[], {
      color: '#14100a', weight: 7, opacity: 0.6, lineCap: 'round', lineJoin: 'round',
      smoothFactor: 3, interactive: false,
    }).addTo(dragonLayer);
    renderMainVein(L, dragonLayer, smoothRoute, 3.5, rStyle);
    // 寻龙模式转折角标注补齐（复评 P2：route 分支接收 turnPoints 但从不绘制）
    if (zoom >= 14 && route.turnPoints && route.turnPoints.length > 0) {
      drawTurnAngleLabels(L, dragonLayer, route, smoothRoute as [number, number][]);
    }
    if (showSubBranches) {
      // P2-1 注：selectMainDragonRoute 按综合评分选线（强度/山脊/蜿蜒/长度/穴位连接），
      // 未必选中 level==='main' 的提取主脉。未选中的 main 此前以弱化虚线绘制，
      // 后按用户反馈移除（粉红虚线长线困惑）——寻龙主线已清晰绘制，候选主脉不再占图面。
      for (const vein of dragonVeins) {
        if ((vein.level !== 'branch' && vein.level !== 'sand') || !vein.path || vein.path.length < 2) continue;
        const simplified = (vein.synthetic || vein.pathSynthetic)
          ? simplifyVeinPath(L, vein.path, zoom)
          : smoothVeinPath(L, vein.path, zoom);
        const style = veinRenderStyle(vein);
        L.polyline(simplified as L.LatLngExpression[], {
          color: (vein as { renderStyle?: { color?: string } }).renderStyle?.color ?? (vein.level === 'branch' ? BRANCH_VEIN_COLOR : SAND_VEIN_COLOR),
          weight: vein.level === 'branch' ? 2.5 : 1.5, dashArray: style.dashArray,
          // 支脉可见性：opacity 提高（原上限 0.4 在深色底图上不可见；branch 0.7 / sand 0.5）
          opacity: vein.level === 'branch' ? 0.7 : 0.45, smoothFactor: 3,
        }).addTo(dragonLayer);
      }
    }
    // 行龙方向箭头：分级密度（z>=14 沿路径 5 枚 / z>=12 3 枚 / 其余 1 枚），始终显示流向穴位
    const arrowGroup = L.layerGroup().addTo(dragonLayer);
    let arrowTier = -1;
    const rebuildArrows = () => {
      const z = map.getZoom();
      const tier = z >= 14 ? 2 : z >= 12 ? 1 : 0;
      if (tier === arrowTier) return;
      arrowTier = tier;
      arrowGroup.clearLayers();
      const count = tier === 2 ? 5 : tier === 1 ? 3 : 1;
      const n = route.path.length;
      const idxs: number[] = [];
      for (let k = 1; k <= count; k++) idxs.push(Math.min(n - 2, Math.floor((n - 1) * k / (count + 1))));
      idxs.forEach((mid) => {
        const point = route.path[mid];
        const nextPoint = route.path[Math.min(mid + 1, n - 1)];
        if (!point || !nextPoint || (point[0] === nextPoint[0] && point[1] === nextPoint[1])) return;
        const angle = Math.atan2(nextPoint[0] - point[0], nextPoint[1] - point[1]) * 180 / Math.PI;
        L.marker(point as L.LatLngExpression, {
          icon: L.divIcon({
            html: `<div style="transform:rotate(${angle}deg);color:#FF9933;font-size:${tier === 0 ? 18 : 15}px;text-align:center;text-shadow:0 0 4px #000,0 0 4px #000">➤</div>`,
            className: 'dragon-arrow',
            iconSize: [16, 16], iconAnchor: [8, 8],
          }),
          interactive: false,
        }).addTo(arrowGroup);
      });
    };
    rebuildArrows();
    const prevArrowHandler = (map as any)._fsVeinArrowHandler;
    if (prevArrowHandler) map.off('zoomend', prevArrowHandler);
    map.on('zoomend', rebuildArrows);
    (map as any)._fsVeinArrowHandler = rebuildArrows;
    return;
  }

  // Task0.1：不再 top3 截断——主脉全显、支脉全显（按强度降序渲染，层级稳定）
  const mains = dragonVeins.filter(v => v.level === 'main')
    .sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0));
  const branches = dragonVeins.filter(v => v.level === 'branch')
    .sort((a, b) => (b.strength ?? 0) - (a.strength ?? 0));
  const sands = showSubBranches ? dragonVeins.filter(v => v.level === 'sand') : [];

  for (const vein of [...mains, ...branches, ...sands]) {
    if (!vein.path || vein.path.length < 2) continue;
    // Issue 2：主/支/砂统一走「抽稀 + 平滑 + 回抽」流水线（合成/手绘脉保留原始折线）
    const simplified = (vein.synthetic || vein.pathSynthetic)
      ? simplifyVeinPath(L, vein.path, zoom)
      : smoothVeinPath(L, vein.path, zoom);
    // R15-T1.1 保留制：整条连绘（移除渲染端硬截断 limitVeinTurns），
    // 完整路径 祖山→穴位 一次成型，保证龙脉完整性（不再末段直连/中段截断）
    const limited = simplified;

    if (vein.level === 'main') {
      renderMainVein(L, dragonLayer, limited, 3, veinRenderStyle(vein));
    } else if (vein.level === 'branch') {
      const style = veinRenderStyle(vein);
      L.polyline(limited as L.LatLngExpression[], {
        color: (vein as { renderStyle?: { color?: string } }).renderStyle?.color ?? BRANCH_VEIN_COLOR, weight: 2.5, dashArray: style.dashArray, opacity: 0.7, smoothFactor: 3,
      }).addTo(dragonLayer);
    } else {
      const style = veinRenderStyle(vein);
      L.polyline(simplified as L.LatLngExpression[], {
        color: SAND_VEIN_COLOR, weight: 1.5, dashArray: style.dashArray, opacity: 0.45,
      }).addTo(dragonLayer);
    }

    // W12 segments.continuation 消费：续接段（转折超限后的低置信段）以虚线 + 低透明度叠加提示，
    // 视觉与 veinRenderStyle 的"低保真段虚线化"口径一致（显示不隐藏）；段间缺口由引擎已补连，无需跳绘
    const chunks = continuationChunks(vein);
    if (chunks) {
      for (const ch of chunks) {
        if (!ch.continuation) continue;
        const simChunk = (vein.synthetic || vein.pathSynthetic)
          ? simplifyVeinPath(L, ch.coords, zoom)
          : smoothVeinPath(L, ch.coords, zoom);
        if (simChunk.length < 2) continue;
        const chunkOpacity = vein.level === 'main' ? 0.5 : vein.level === 'branch' ? 0.4 : 0.3;
        L.polyline(simChunk as L.LatLngExpression[], {
          color: vein.level === 'main' ? '#f8fafc' : BRANCH_VEIN_COLOR,
          weight: vein.level === 'main' ? 2 : 1,
          dashArray: '3,3',
          opacity: chunkOpacity,
          smoothFactor: 3,
          interactive: false,
        }).addTo(dragonLayer);
      }
    }

    // 中点弹窗（信息保留，不可见无视觉噪声）；锚点取绘制路径 limited 的中点（与折线一致，sand 时 limited===simplified）
    const veinLabel = vein.level === 'main' ? '主龙' : vein.level === 'branch' ? '支龙' : '砂手';
    const midIdx = Math.floor(limited.length / 2);
    if (limited[midIdx]) {
      const metaParts: string[] = [];
      if (Number.isFinite(Number(vein.ridgeContinuity))) metaParts.push(`山脊: ${Math.round(Number(vein.ridgeContinuity) * 100)}%`);
      if (Number.isFinite(Number(vein.sinuosity))) metaParts.push(`蜿蜒: ${Number(vein.sinuosity).toFixed(2)}`);
      if (Number.isFinite(Number(vein.pathFidelity))) metaParts.push(`保真: ${Number(vein.pathFidelity).toFixed(2)}格`);
      if (vein.chainLinks?.length) metaParts.push(`检出上游祖山节点 ${vein.chainLinks.length} 段（部分未接入路径）`);
      const flags: string[] = [];
      if (vein.synthetic || vein.pathSynthetic) flags.push('⚠️合成参考脉（低置信）');
      if (vein.truncated) flags.push('⚠️在分析边界被截断，建议扩大范围');
      if ((vein.pathFidelity ?? 0) > 1) flags.push('⚠️低保真段（虚线），建议放大分辨率重分析');
      L.circleMarker(limited[midIdx] as L.LatLngExpression, { radius: 0, opacity: 0, fillOpacity: 0 })
        .addTo(dragonLayer).bindPopup(
          `<b>${vein.name || veinLabel}</b> (强度: ${vein.strength}${metaParts.length ? `, ${metaParts.join(', ')}` : ''})` +
          (flags.length ? `<br/><span style="color:#d97706">${flags.join('<br/>')}</span>` : ''),
        );
    }
    // R15-T1.1 主脉转折点转角度数标注（zoom≥14 显示，防低倍率标签堆叠）
    if (vein.level === 'main' && zoom >= 14 && vein.turnPoints && vein.turnPoints.length > 0) {
      drawTurnAngleLabels(L, dragonLayer, vein, simplified);
    }
  }

  // A4 树形层级：支脉/砂脉起点 → 最近主脉路径点的从属连线（树状分支可视化）
  if (showSubBranches && mains.length > 0) {
    const anchorPts: { lat: number; lng: number }[] = [];
    for (const m of mains) {
      if (!m.path) continue;
      for (const p of m.path) anchorPts.push({ lat: p[0], lng: p[1] });
    }
    if (anchorPts.length > 0) {
      const treeLayer = L.layerGroup().addTo(dragonLayer);
      for (const v of [...branches, ...sands]) {
        if (!v.path || v.path.length < 2) continue;
        const start = v.path[0];
        let best = anchorPts[0], bestD = Infinity;
        const cosLat = Math.cos(start[0] * Math.PI / 180);
        for (const a of anchorPts) {
          const dLng = (a.lng - start[1]) * cosLat;
          const dLat = a.lat - start[0];
          const d = dLng * dLng + dLat * dLat;
          if (d < bestD) { bestD = d; best = a; }
        }
        // 距离阈值：>0.05°（约 5.5km）不连线（不相邻的独立脉不强行连线）
        if (bestD > 0.05 * 0.05) continue;
        L.polyline([start as L.LatLngExpression, [best.lat, best.lng] as L.LatLngExpression], {
          color: v.level === 'branch' ? '#3b82f6' : '#64748b',
          weight: 1,
          dashArray: '2,3',
          opacity: 0.35,
          interactive: false,
        }).addTo(treeLayer);
      }
    }
  }

  // W17：行龙方向箭头放独立子层组，zoomend 按档显隐（<13 隐藏）；
  //      骨架化后每主脉仅保留中点 1 个箭头，替代逐转折点密集 ➤ 堆叠
  const arrowGroup = L.layerGroup().addTo(dragonLayer);
  let arrowTier = -1;
  const rebuildArrows = () => {
    const z = map.getZoom();
    const tier = z >= 13 ? 1 : 0;
    if (tier === arrowTier) return; // 同档不重建
    arrowTier = tier;
    arrowGroup.clearLayers();
    if (tier === 0) return; // 低 zoom 隐藏箭头
    for (const vein of mains) {
      if (!vein.path || vein.path.length < 2) continue;
      const sPath = simplifyVeinPath(L, vein.path, z);
      const mid = Math.floor(sPath.length / 2);
      const point = sPath[mid];
      const nextPoint = sPath[Math.min(mid + 1, sPath.length - 1)];
      if (!point || !nextPoint || (point[0] === nextPoint[0] && point[1] === nextPoint[1])) continue;
      const angle = Math.atan2(nextPoint[0] - point[0], nextPoint[1] - point[1]) * 180 / Math.PI;
      L.marker(point as L.LatLngExpression, {
        icon: L.divIcon({
          html: `<div style="transform:rotate(${angle}deg);color:#FF9933;font-size:14px;text-align:center">➤</div>`,
          className: 'dragon-arrow',
          iconSize: [14, 14], iconAnchor: [7, 7],
        }),
        interactive: false,
      }).addTo(arrowGroup);
    }
  };
  rebuildArrows();
  const prevArrowHandler = (map as any)._fsVeinArrowHandler;
  if (prevArrowHandler) map.off('zoomend', prevArrowHandler);
  map.on('zoomend', rebuildArrows);
  (map as any)._fsVeinArrowHandler = rebuildArrows;
}

/**
 * R15-T1.1 主脉转折点转角度数标注（配合保留制整条连绘）。
 * turnPoints 索引基于引擎原始路径；抽稀/重采样后按坐标就近匹配（<60m）标注，
 * 最多标注前 10 个，避免高转折山脉标签堆叠。
 */
function drawTurnAngleLabels(
  L: any,
  layer: any,
  vein: { path: [number, number][]; turnPoints?: { index: number; angleDeg: number }[] },
  simplified: [number, number][],
): void {
  const tps = vein.turnPoints ?? [];
  let drawn = 0;
  for (const tp of tps) {
    if (drawn >= 10) break;
    const orig = vein.path[tp.index];
    if (!orig) continue;
    let best: [number, number] | null = null;
    let bestD = Infinity;
    for (const p of simplified) {
      const dlng = (p[1] - orig[1]) * 111320 * Math.cos(orig[0] * Math.PI / 180);
      const dlat = (p[0] - orig[0]) * 110540;
      const d = dlng * dlng + dlat * dlat;
      if (d < bestD) { bestD = d; best = p; }
    }
    if (best && bestD <= 60 * 60) {
      L.marker(best as L.LatLngExpression, {
        icon: L.divIcon({
          html: `<div style="color:#FFD700;font-size:10px;line-height:14px;background:rgba(0,0,0,.55);border-radius:4px;padding:0 4px;white-space:nowrap;font-family:monospace">${tp.angleDeg}°</div>`,
          className: 'dragon-turn-label',
          iconSize: [30, 14], iconAnchor: [15, 7],
        }),
        interactive: false,
      }).addTo(layer);
      drawn++;
    }
  }
}

/** 简单的标签分散算法：避免重叠标签堆叠 */
interface LabelInfo {
  pos: [number, number];
  anchorX: number;
  anchorY: number;
  width: number;
  height: number;
}

function spreadLabels(labels: LabelInfo[]): LabelInfo[] {
  const result = labels.map(l => ({ ...l }));
  const MIN_GAP_X = 50;
  const MIN_GAP_Y = 22;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < result.length; i++) {
      for (let j = i + 1; j < result.length; j++) {
        const ax = result[i].anchorX, ay = result[i].anchorY;
        const bx = result[j].anchorX, by = result[j].anchorY;
        const overlapX = Math.abs(ax - bx) < MIN_GAP_X;
        const overlapY = Math.abs(ay - by) < MIN_GAP_Y;
        if (overlapX && overlapY) {
          // 向下偏移重叠的标签
          result[j].anchorY += MIN_GAP_Y;
        }
      }
    }
  }
  return result;
}

// ===== 统一弹窗 HTML 生成 =====
function detailPopupHTML(opts: {
  name: string; type: string; elevation?: number;
  distToXue?: number; bearing?: number; score?: number; shape?: string;
}): string {
  const lines: string[] = [`<b>【${opts.name}】${opts.type}</b>`];
  // B5509：`!= null` 不是有限性判断——NaN 会印成「NaNm / NaN° / NaN分」。
  if (Number.isFinite(Number(opts.elevation))) lines.push(`海拔：${Math.round(Number(opts.elevation))}m`);
  if (Number.isFinite(Number(opts.distToXue))) lines.push(`距穴：${Math.round(Number(opts.distToXue))}m`);
  if (Number.isFinite(Number(opts.bearing))) lines.push(`方位：${Math.round(Number(opts.bearing))}°`);
  if (Number.isFinite(Number(opts.score))) lines.push(`评分：${Math.round(Number(opts.score))}分`);
  if (opts.shape) lines.push(`形态：${opts.shape}`);
  return lines.join('<br>');
}

/** 计算两点间近似方位角（度） */
function approxBearing(a: [number, number], b: [number, number]): number {
  const dlng = b[1] - a[1];
  const dlat = b[0] - a[0];
  let deg = Math.atan2(dlng, dlat) * 180 / Math.PI;
  if (deg < 0) deg += 360;
  return deg;
}

/** 计算两点间近似距离（米） */
function approxDistM(a: [number, number], b: [number, number]): number {
  const dlat = (a[0] - b[0]) * 111000;
  const dlng = (a[1] - b[1]) * 111000 * Math.cos(a[0] * Math.PI / 180);
  return Math.sqrt(dlat * dlat + dlng * dlng);
}

/** 将米转换为当前zoom下的像素数（用于动态缩放标注） */
function metersToPixels(meters: number, lat: number, zoom: number): number {
  return meters / (156543.03392 * Math.cos(lat * Math.PI / 180) / Math.pow(2, zoom));
}

/** 根据zoom级别计算缩放因子（基准zoom=14） */
function zoomScaleFactor(zoom: number): number {
  return Math.pow(2, (zoom - 14) * 0.4);
}

/** 检测龙脉路径上的过峡点 */
interface GorgePoint { pos: [number, number]; index: number; elevDiff: number }
function detectGorges(path: [number, number][], threshold = 0.0001): GorgePoint[] {
  const gorges: GorgePoint[] = [];
  for (let i = 1; i < path.length - 1; i++) {
    const prevH = Math.abs(path[i-1][0]), currH = Math.abs(path[i][0]), nextH = Math.abs(path[i+1][0]);
    if (currH < prevH && currH < nextH) {
      const minDrop = Math.min(prevH - currH, nextH - currH);
      if (minDrop > threshold) gorges.push({ pos: path[i], index: i, elevDiff: minDrop * 111000 });
    }
  }
  return gorges;
}

/** 山体链定义（从穴位向后延伸） */
interface MountainChainItem {
  key: string; label: string; color: string;
  shape: 'star' | 'square' | 'triangle';
  pos: [number, number]; score?: number; elevation?: number;
  distToXue?: number; bearing?: number; shapeDesc?: string;
  /** W7 术语落地：popup 内 data-fs-term 链接弹术语卡 */
  termId?: string;
}

function buildMountainChain(
  xueCoord: [number, number], facing: number,
  dragonFeatures?: DragonVeinFeatures,
  guiShanM?: MountainWithPos, leShanM?: MountainWithPos,
): MountainChainItem[] {
  const chain: MountainChainItem[] = [];
  const back = (facing + 180) % 360;
  const d = (m: number) => offsetCoord(xueCoord, back, m);
  chain.push({ key: 'xue', label: '穴', color: '#FFD700', shape: 'star', pos: xueCoord });
  chain.push({ key: 'xuanwu', label: '玄武', color: '#333', shape: 'square', pos: d(80), distToXue: 80, bearing: back });
  chain.push({ key: 'xuexing', label: '穴星', color: '#FFF', shape: 'star', pos: d(160), distToXue: 160, bearing: back, termId: 'xue_xuexing' });
  chain.push({ key: 'zuoshan', label: '坐山', color: '#555', shape: 'triangle', pos: d(280), distToXue: 280, bearing: back });
  if (guiShanM?.position)
    chain.push({ key: 'guishan', label: '鬼山', color: '#673AB7', shape: 'triangle', pos: guiShanM.position,
      distToXue: approxDistM(xueCoord, guiShanM.position), bearing: approxBearing(xueCoord, guiShanM.position),
      elevation: guiShanM.height, score: guiShanM.score, shapeDesc: guiShanM.shape });
  else
    chain.push({ key: 'guishan', label: '鬼山', color: '#673AB7', shape: 'triangle', pos: d(400), distToXue: 400, bearing: back });
  if (leShanM?.position)
    chain.push({ key: 'leshan', label: '乐山', color: '#9C27B0', shape: 'triangle', pos: leShanM.position,
      distToXue: approxDistM(xueCoord, leShanM.position), bearing: approxBearing(xueCoord, leShanM.position),
      elevation: leShanM.height, score: leShanM.score, shapeDesc: leShanM.shape });
  else
    chain.push({ key: 'leshan', label: '乐山', color: '#9C27B0', shape: 'triangle', pos: d(550), distToXue: 550, bearing: back });
  if (dragonFeatures?.parentMountain)
    chain.push({ key: 'zhushan', label: '主山', color: '#FF6600', shape: 'triangle', pos: dragonFeatures.parentMountain,
      distToXue: approxDistM(xueCoord, dragonFeatures.parentMountain), bearing: approxBearing(xueCoord, dragonFeatures.parentMountain) });
  const lesser = dragonFeatures?.lesserAncestorMountain;
  if (lesser)
    chain.push({ key: 'shaozhu', label: '少祖', color: '#CC0000', shape: 'triangle', pos: lesser,
      distToXue: approxDistM(xueCoord, lesser), bearing: approxBearing(xueCoord, lesser), termId: 'dragon_shaozu' });
  if (dragonFeatures?.ancestorMountain)
    chain.push({ key: 'zushan', label: '祖山', color: '#8B0000', shape: 'triangle', pos: dragonFeatures.ancestorMountain,
      distToXue: approxDistM(xueCoord, dragonFeatures.ancestorMountain), bearing: approxBearing(xueCoord, dragonFeatures.ancestorMountain) });
  return chain;
}

/** DEM 渲染为 canvas data URL */
function demToCanvasUrl(dem: DEMGrid): string {
  const rows = dem.data.length;
  if (rows === 0) return '';
  const cols = dem.data[0].length;
  if (cols === 0) return '';
  if (typeof document === 'undefined') return '';

  // 统计有效数据比例
  let validCount = 0;
  let hasValidData = false;
  let min = Infinity, max = -Infinity;
  for (const row of dem.data) {
    for (const v of row) {
      if (!isNaN(v) && isFinite(v) && v > 0) {
        validCount++;
        if (v < min) min = v;
        if (v > max) max = v;
        hasValidData = true;
      }
    }
  }
  const totalCells = rows * cols;
  const validRatio = totalCells > 0 ? validCount / totalCells : 0;

  // 有效数据太少则跳过渲染，避免黑色覆盖层
  if (!hasValidData || max === min || validRatio < 0.3) {
    logger.warn("terrain",`[DEM] 有效数据仅${(validRatio * 100).toFixed(0)}%，跳过热力图渲染`);
    return '';
  }

  const canvas = document.createElement('canvas');
  canvas.width = cols;
  canvas.height = rows;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const range = max - min;
  const img = ctx.createImageData(cols, rows);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const val = dem.data[r][c];
      const idx = (r * cols + c) * 4;
      // NaN / 无效 / <=0 的像素渲染为完全透明
      if (isNaN(val) || !isFinite(val) || val <= 0) {
        img.data[idx] = 0;
        img.data[idx + 1] = 0;
        img.data[idx + 2] = 0;
        img.data[idx + 3] = 0; // alpha = 0 (完全透明)
      } else {
        const t = (val - min) / range;
        img.data[idx] = Math.round(t * 180 + 40);
        img.data[idx + 1] = Math.round((1 - Math.abs(t - 0.5) * 2) * 180 + 40);
        img.data[idx + 2] = 30;
        img.data[idx + 3] = 140;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return canvas.toDataURL();
}

/** 统一标识样式 HTML 生成器 */
function labelHTML(text: string, borderColor: string, bgOpacity = 0.75): string {
  return `<div style="background:rgba(0,0,0,${bgOpacity});color:#fff;padding:3px 8px;border-radius:4px;font-size:12px;font-weight:bold;white-space:nowrap;border:2px solid ${borderColor};text-shadow:0 0 3px rgba(0,0,0,0.5);pointer-events:none">${text}</div>`;
}

/** 山体三角形标识 */
function mountainLabelHTML(text: string, borderColor: string): string {
  return `<div style="background:rgba(0,0,0,0.75);color:#fff;padding:4px 8px 4px 22px;border-radius:4px;font-size:12px;font-weight:bold;white-space:nowrap;border:2px solid ${borderColor};text-shadow:0 0 3px rgba(0,0,0,0.5);pointer-events:none;position:relative"><span style="position:absolute;left:5px;top:50%;transform:translateY(-50%);font-size:14px;color:${borderColor}">▲</span>${text}</div>`;
}

/** 根据颜色推断山体类型名 */
function getTypeFromColor(color: string): string {
  const map: Record<string, string> = {
    '#8B0000': '祖山', '#CC0000': '少祖山', '#FF6600': '主山/父母山',
    '#9C27B0': '乐山', '#673AB7': '鬼山', '#555': '坐山', '#555555': '坐山',
    '#FFF': '穴星山', '#FFFFFF': '穴星山', '#333': '玄武', '#333333': '玄武',
  };
  return map[color] || '山体';
}

/** 山体尺寸配置（radiusX, radiusY 单位：米） */
interface MountainSizeConfig { radiusX: [number, number]; radiusY: [number, number] }
const MOUNTAIN_SIZES: Record<string, MountainSizeConfig> = {
  '祖山':     { radiusX: [300, 500], radiusY: [200, 400] },
  '少祖山':   { radiusX: [250, 400], radiusY: [200, 350] },
  '少祖':     { radiusX: [250, 400], radiusY: [200, 350] },
  '主山':     { radiusX: [200, 350], radiusY: [150, 300] },
  '父山':     { radiusX: [200, 350], radiusY: [150, 300] },
  '父母山':   { radiusX: [200, 350], radiusY: [150, 300] },
  '乐山':     { radiusX: [150, 250], radiusY: [100, 200] },
  '鬼山':     { radiusX: [100, 200], radiusY: [80, 150] },
  '坐山':     { radiusX: [80, 150],  radiusY: [60, 120] },
  '穴星山':   { radiusX: [50, 100],  radiusY: [40, 80] },
  '穴星':     { radiusX: [50, 100],  radiusY: [40, 80] },
  '玄武':     { radiusX: [30, 60],   radiusY: [20, 40] },
  '朝山':     { radiusX: [200, 400], radiusY: [150, 300] },
  '案山':     { radiusX: [120, 250], radiusY: [80, 180] },
};

/** 渲染山体椭圆范围形状 */
function renderMountainShape(
  L: any,
  layer: any,
  center: [number, number],
  mountainType: string,
  color: string,
  name: string,
  elevation?: number,
) {
  const cfg = MOUNTAIN_SIZES[mountainType] || MOUNTAIN_SIZES['坐山'];
  const radiusX = (cfg.radiusX[0] + cfg.radiusX[1]) / 2;
  const radiusY = (cfg.radiusY[0] + cfg.radiusY[1]) / 2;
  const latOffset = radiusY / 111320;
  const lngOffset = radiusX / (111320 * Math.cos(center[0] * Math.PI / 180));
  const points: [number, number][] = [];
  for (let angle = 0; angle < 360; angle += 15) {
    const rad = angle * Math.PI / 180;
    points.push([
      center[0] + latOffset * Math.sin(rad),
      center[1] + lngOffset * Math.cos(rad),
    ]);
  }
  L.polygon(points as any, {
    color, weight: 2, fillColor: color, fillOpacity: 0.15, dashArray: '5,5',
  }).addTo(layer)
    .bindTooltip(name, { permanent: true, direction: 'center', className: 'mountain-label' })
    .bindPopup(`<b>${name}</b>${elevation ? `<br>海拔: ${elevation}m` : ''}<br>类型: ${getTypeFromColor(color)}`);
}

/** 渲染砂手弧线范围 */
function renderSandArc(
  L: any,
  layer: any,
  xuePos: [number, number],
  facing: number,
  side: 'left' | 'right',
  score: number,
) {
  const arcAngle = side === 'left' ? (facing - 90 + 360) % 360 : (facing + 90) % 360;
  const arcLength = Math.max(score * 2.5, 60);
  const arcSpread = 60;
  const points: [number, number][] = [];
  for (let a = arcAngle - arcSpread / 2; a <= arcAngle + arcSpread / 2; a += 5) {
    const rad = a * Math.PI / 180;
    const dist = arcLength * (1 - Math.abs(a - arcAngle) / (arcSpread / 2) * 0.3);
    points.push([
      xuePos[0] + (dist / 111320) * Math.cos(rad),
      xuePos[1] + (dist / (111320 * Math.cos(xuePos[0] * Math.PI / 180))) * Math.sin(rad),
    ]);
  }
  const color = side === 'left' ? '#00CED1' : '#C0C0C0';
  const name = side === 'left' ? '青龙' : '白虎';
  L.polyline(points as any, { color, weight: 3, opacity: 0.7, dashArray: '8,4' })
    .addTo(layer)
    .bindTooltip(name, { permanent: true });
  if (points.length > 2) {
    L.polygon([xuePos, ...points] as any, {
      fillColor: color, fillOpacity: 0.08, stroke: false,
    }).addTo(layer);
  }
}

/** 渲染夹耳（穴位两侧紧贴的小椭圆） */
function renderJiaEr(L: any, layer: any, xuePos: [number, number], facing: number) {
  const dist = 40;
  const leftPos = offsetCoord(xuePos, (facing - 90 + 360) % 360, dist);
  const rightPos = offsetCoord(xuePos, (facing + 90) % 360, dist);
  [leftPos, rightPos].forEach(pos => {
    const rX = 30 / 111320;
    const rY = 20 / (111320 * Math.cos(pos[0] * Math.PI / 180));
    const pts: [number, number][] = [];
    for (let a = 0; a < 360; a += 30) {
      const rad = a * Math.PI / 180;
      pts.push([pos[0] + rX * Math.sin(rad), pos[1] + rY * Math.cos(rad)]);
    }
    L.polygon(pts as any, {
      color: '#DEB887', weight: 1, fillColor: '#DEB887', fillOpacity: 0.2, dashArray: '3,3',
    }).addTo(layer);
  });
  L.marker(leftPos as any, {
    icon: L.divIcon({ html: labelHTML('夹耳', '#DEB887', 0.6), className: '', iconSize: [44, 16], iconAnchor: [22, -4] }),
    interactive: false,
  }).addTo(layer);
}

/** 渲染牛角砂（穴前弯曲弧线） */
function renderNiuJiaoSha(L: any, layer: any, xuePos: [number, number], facing: number) {
  const arcCenter = offsetCoord(xuePos, facing, 80);
  const arcRadius = 60;
  const points: [number, number][] = [];
  for (let a = facing - 70; a <= facing + 70; a += 5) {
    const rad = a * Math.PI / 180;
    points.push([
      arcCenter[0] + (arcRadius / 111320) * Math.cos(rad),
      arcCenter[1] + (arcRadius / (111320 * Math.cos(arcCenter[0] * Math.PI / 180))) * Math.sin(rad),
    ]);
  }
  L.polyline(points as any, {
    color: '#FF8C00', weight: 2, opacity: 0.7, dashArray: '4,2',
  }).addTo(layer).bindTooltip('牛角砂', { permanent: true });
}

/** 渲染曜（砂手末端金色★标记） */
function renderYao(L: any, layer: any, xuePos: [number, number], facing: number, side: 'left' | 'right', score: number) {
  const arcAngle = side === 'left' ? (facing - 90 + 360) % 360 : (facing + 90) % 360;
  const dist = Math.max(score * 2.5, 60) * 1.1;
  const pos = offsetCoord(xuePos, arcAngle, dist);
  L.marker(pos as any, {
    icon: L.divIcon({
      html: `<div style="color:#FFD700;font-size:12px;text-shadow:0 0 4px #000;pointer-events:none">★</div>`,
      className: '', iconSize: [16, 16], iconAnchor: [8, 8],
    }),
  }).addTo(layer).bindTooltip('曜', { permanent: true });
}

/** 渲染余气（龙脉末端散布小圆点）——骨架化后默认关闭（随机散点是视觉噪声源），保留供后续按需开启 */
// B749 注记：余气散点系穴点周围装饰性视觉示意（无位置语义、不进批算链），
// 随机散布属可视化合法用途（B706/B731 清单：装饰性物理示意非评分）。
export function renderYuQi(L: any, layer: any, veins: any[], xuePos: [number, number]) {
  const mainVeins = veins.filter((v: any) => v.level === 'main');
  mainVeins.forEach((vein: any) => {
    if (vein.path.length < 2) return;
    const endPt = vein.path[vein.path.length - 1];
    const count = 5 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) {
      const offsetLat = (Math.random() - 0.5) * 0.0008;
      const offsetLng = (Math.random() - 0.5) * 0.0008;
      const pt: [number, number] = [endPt[0] + offsetLat, endPt[1] + offsetLng];
      L.circleMarker(pt as any, {
        radius: 3, color: '#D2B48C', fillColor: '#D2B48C', fillOpacity: 0.7, weight: 1,
      }).addTo(layer);
    }
  });
  L.marker(offsetCoord(xuePos, 0, 20) as any, {
    icon: L.divIcon({ html: labelHTML('余气', '#D2B48C', 0.5), className: '', iconSize: [44, 14], iconAnchor: [22, -12] }),
    interactive: false,
  }).addTo(layer);
}

// ── 统一导出（主文件与附加图层消费面） ──
export {
  offsetCoord,
  getFacingLine,
  getMingTangCenter,
  approxDistSq,
  findNearestVeinPoint,
  simplifyVeinPath,
  drawVeinPolylines,
  continuationChunks,
  spreadLabels,
  detailPopupHTML,
  approxBearing,
  approxDistM,
  metersToPixels,
  zoomScaleFactor,
  detectGorges,
  buildMountainChain,
  demToCanvasUrl,
  labelHTML,
  renderMountainShape,
  renderSandArc,
  renderJiaEr,
  renderNiuJiaoSha,
  renderYao,
  mountainLabelHTML,
};
export type { LabelInfo };

/**
 * B4657 —— **每个图层名只有一个组实例**（原实现"建新组 + 移除旧组"会漏：ref 被整体替换/被另一条路径覆盖后，
 * 旧实例就成了无人引用的孤儿，zoomend 再把它加回来 ⇒ 同名组并存、标签成倍，实测 `寻龙` 两个实例各 13 子项）。
 * 现改为**复用同一实例并清空子项**：名字 → 组的映射全生命周期唯一，重复从构造上不可能发生。
 */
export function acquireLayerGroup(L: any, map: any, refs: Record<string, any>, name: string): any {
  let g = refs[name];
  if (!g) {
    g = L.layerGroup();
    (g as { __ylName?: string }).__ylName = name;
    refs[name] = g;
  }
  try { g.clearLayers?.(); } catch { /* 清理失败不阻断绘制 */ }
  if (!map.hasLayer(g)) g.addTo(map);
  return g;
}
