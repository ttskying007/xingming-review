/**
 * 扩展外煞检测（门店外煞识别全面补全）
 *
 * 覆盖此前从未接线的煞型：白虎/飞刃/蜈蚣/电磁/声/光/味。
 * 纯函数、可单测；输入为 LocationContext 同构的简化要素（方位角/距离/属性），
 * 输出统一 ExtendedShaHit，由 assessExternalSha 并入 shaList/envFindings/3D 标记。
 *
 * 精准度约束：全部基于真实抓取数据的几何/属性判定，不做无数据臆测；
 * 与基础煞同方位冲突时由调用方去重（保留罚分最高者）。
 */

export interface ExtendedBuildingInput {
  angle: number;
  distance: number;
  height: number;
  hasCorner?: boolean;
  kind?: string;
  /** OSM/POI 属性语义（office/hotel/commercial/restaurant/medical/factory/school…） */
  buildingType?: string;
}

export interface ExtendedTowerInput {
  angle: number;
  distance: number;
  towerType: string;
}

export interface ExtendedTrafficInput {
  angle: number;
  volume: 'high' | 'medium' | 'low';
  /** 距店铺距离（米）；LocationContext.trafficFlow 现已支持可选 distance */
  distance?: number;
}

export type ExtendedSeverity = 'high' | 'medium' | 'low';

export interface ExtendedShaHit {
  type: 'white_tiger' | 'flying_blade' | 'centipede' | 'em_sha' | 'noise_sha' | 'light_sha' | 'smell_sha';
  direction: number;
  distance: number;
  severity: ExtendedSeverity;
  description: string;
}

function norm360(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

/** 方位角差（0-180） */
function angleDiff(a: number, b: number): number {
  const d = Math.abs(norm360(a) - norm360(b));
  return d > 180 ? 360 - d : d;
}

/** 是否落在 [from, to] 顺时针扇区（相对基准角，宽度 ≤360） */
function inSector(angle: number, centerDeg: number, halfWidthDeg: number): boolean {
  return angleDiff(angle, centerDeg) <= halfWidthDeg;
}

/**
 * 白虎煞：朝向右手侧（facing+90° ±60° 扇区）建筑平均高度显著高于左手侧
 * （高差 ≥6m 且右侧存在 ≥25m 建筑）→ 右高压低，主小人暗害、女丁强势。
 */
export function detectWhiteTiger(
  buildings: ExtendedBuildingInput[],
  facing: number,
): ExtendedShaHit | null {
  const near = buildings.filter(b => b.distance > 0 && b.distance <= 120 && b.height >= 8);
  if (near.length < 2) return null;
  const right = near.filter(b => inSector(b.angle, facing + 90, 60));
  const left = near.filter(b => inSector(b.angle, facing - 90, 60));
  if (right.length === 0 || left.length === 0) return null;
  const avg = (arr: ExtendedBuildingInput[]) => arr.reduce((s, b) => s + b.height, 0) / arr.length;
  const rightAvg = avg(right);
  const leftAvg = avg(left);
  const rightMax = Math.max(...right.map(b => b.height));
  if (rightMax < 25 || rightAvg - leftAvg < 6) return null;
  const nearest = right.reduce((a, b) => (b.distance < a.distance ? b : a));
  const severe = rightMax >= 40;
  return {
    type: 'white_tiger',
    direction: norm360(facing + 90),
    distance: Math.round(nearest.distance),
    severity: severe ? 'high' : 'medium',
    description: `白虎位（右${Math.round(angleDiff(nearest.angle, facing))}°侧）建筑均高${Math.round(rightAvg)}m 显著高于青龙位${Math.round(leftAvg)}m（最高${Math.round(rightMax)}m），犯白虎煞`,
  };
}

/**
 * 飞刃煞：斜向建筑边缘如刀斜切——有尖角的建筑位于斜角窗且未被尖角/隔角命中。
 *
 * 窗口互斥设计（评审 Round1 FIX-1：同源建筑方向相同，原实现与尖角/隔角
 * 几乎必然双扣分）：
 *  - 尖角煞已覆盖：diff<40° 且 d<55m（external_sha.ts）
 *  - 隔角煞已覆盖：40°≤diff<75° 且 d<40m（external_sha.ts）
 *  - 本检测仅在「落入 [20,45]° 窗但上述两者均未命中」时计入，
 *    实效窗口 = diff∈[40,45] 且 d∈[40,55)（斜刃中距场景），与既有两窗严格互斥。
 */
export function detectFlyingBlade(
  buildings: ExtendedBuildingInput[],
  facing: number,
): ExtendedShaHit | null {
  let best: ExtendedBuildingInput | null = null;
  let bestDiff = Infinity;
  for (const b of buildings) {
    if (!b.hasCorner || b.distance >= 55 || b.distance <= 0) continue;
    const diff = angleDiff(b.angle, facing);
    if (!(diff >= 20 && diff <= 45) || diff >= bestDiff) continue;
    // 互斥排除：已被尖角（diff<40 且 d<55）或隔角（40≤diff<75 且 d<40）判中的不再计飞刃
    const hitBySharpCorner = diff < 40; // d<55 已在上方保证
    const hitByCornerGap = diff >= 40 && b.distance < 40;
    if (hitBySharpCorner || hitByCornerGap) continue;
    best = b;
    bestDiff = diff;
  }
  if (!best) return null;
  return {
    type: 'flying_blade',
    direction: best.angle,
    distance: best.distance,
    severity: best.distance < 25 ? 'high' : 'medium',
    description: `${best.distance}m 处建筑尖角呈${Math.round(bestDiff)}°斜角如飞刃劈向店门`,
  };
}

/**
 * 蜈蚣煞：视野内同一直线上 ≥4 个等距小尺寸要素（杆塔/小型建筑，
 * 如一排灯杆/栏杆柱/管道支架），间距均匀度 >70%，主口舌纠缠、琐事不断。
 * 判定：按方位角排序后取 60° 窗内的连续序列，相邻间隔的最大偏差/均值 <30%。
 *
 * 已知局限（评审 Round1 SHOULD-FIX，登记 DEFER）：仅验方位角间隔均匀，
 * 未做空间共线/物理间距校验——环形等距分布仍可能误报；
 * 本版已处理 0°/360° 回绕（旋转坐标二次扫描）并要求小型要素。
 */
export function detectCentipede(elements: Array<{ angle: number; distance: number; height?: number; kind?: string }>): ExtendedShaHit | null {
  // 小型要素过滤：低矮（<20m）；杆塔类（pole）不受限高约束（灯杆本身不高但形制相符）
  const eligible = elements.filter(e => e.distance > 0 && e.distance <= 80
    && (e.kind === 'pole' || e.height == null || e.height < 20));
  if (eligible.length < 4) return null;
  // 两遍扫描：原始角度 + 跨北回绕（angle>180 旋转 -360），覆盖跨 0° 排列的灯列
  for (const rotated of [false, true]) {
    const small = eligible
      .map(e => ({ ...e, angle: rotated && e.angle > 180 ? e.angle - 360 : e.angle }))
      .sort((a, b) => a.angle - b.angle);
    const hit = scanCentipedeWindow(small);
    if (hit) {
      // 回绕扫描命中的方位角归一化回 [0,360)
      hit.direction = ((Math.round(hit.direction) % 360) + 360) % 360;
      return hit;
    }
  }
  return null;
}

/** 滑窗找 ≥4 连续要素（角度跨度 ≤60°）且间隔均匀（最大偏差/均值 ≤30%） */
function scanCentipedeWindow(small: Array<{ angle: number; distance: number; height?: number; kind?: string }>): ExtendedShaHit | null {
  if (small.length < 4) return null;
  // 滑窗找 ≥4 连续要素（角度跨度和 ≤60°）且间隔均匀
  for (let i = 0; i + 3 < small.length; i++) {
    for (let j = i + 3; j < small.length; j++) {
      const win = small.slice(i, j + 1);
      const span = win[win.length - 1].angle - win[0].angle;
      if (span > 60) break;
      const gaps: number[] = [];
      for (let k = 1; k < win.length; k++) gaps.push(win[k].angle - win[k - 1].angle);
      const meanGap = gaps.reduce((s, g) => s + g, 0) / gaps.length;
      if (meanGap <= 0) continue;
      const maxDev = Math.max(...gaps.map(g => Math.abs(g - meanGap)));
      if (maxDev / meanGap <= 0.3) {
        const mid = win[Math.floor(win.length / 2)];
        return {
          type: 'centipede',
          direction: mid.angle,
          distance: Math.round(mid.distance),
          severity: 'medium',
          description: `${win.length} 个小尺寸要素近似等距排成一线（跨度${span.toFixed(0)}°，最近${Math.round(win[0].distance)}m），形如蜈蚣足`,
        };
      }
    }
  }
  return null;
}

/**
 * 电磁煞：变电站/高压输电塔（towerType 含 substation/pylon）<120m。
 * 主心神不宁、睡眠质量差，幼儿房尤忌。
 */
export function detectEmSha(towers: ExtendedTowerInput[]): ExtendedShaHit | null {
  let best: ExtendedTowerInput | null = null;
  for (const t of towers) {
    if (!/substation|pylon/i.test(t.towerType)) continue;
    if (t.distance >= 120 || t.distance <= 0) continue;
    if (!best || t.distance < best.distance) best = t;
  }
  if (!best) return null;
  return {
    type: 'em_sha',
    direction: best.angle,
    distance: best.distance,
    severity: best.distance < 60 ? 'high' : 'medium',
    description: `${best.distance}m 处${/substation/i.test(best.towerType) ? '变电站' : '高压输电塔'}电磁辐射直临`,
  };
}

/**
 * 声煞：高速/主干道车流噪声——high 流量道路 <40m，或多条 medium <60m。
 */
export function detectNoiseSha(trafficFlow: ExtendedTrafficInput[]): ExtendedShaHit | null {
  if (trafficFlow.length === 0) return null;
  const withDist = trafficFlow.filter((t): t is ExtendedTrafficInput & { distance: number } =>
    typeof t.distance === 'number');
  if (withDist.length > 0) {
    const high = withDist.filter(t => t.volume === 'high' && t.distance < 40);
    if (high.length > 0) {
      const h = high[0];
      return {
        type: 'noise_sha', direction: h.angle, distance: h.distance,
        severity: h.distance < 20 ? 'high' : 'medium',
        description: `${h.distance}m 处高速车流干道（流量高），噪声冲扰店堂`,
      };
    }
    const mediums = withDist.filter(t => t.volume === 'medium' && t.distance < 60);
    if (mediums.length >= 2) {
      const m = mediums[0];
      return {
        type: 'noise_sha', direction: m.angle, distance: m.distance,
        severity: 'low',
        description: `${mediums.length} 条中流量道路近旁（最近${m.distance}m），持续环境噪声`,
      };
    }
    return null;
  }
  return null;
}

/**
 * 光煞：玻璃幕墙建筑（commercial/office/hotel/glass）<50m 且正对店门
 * （朝向 ±35°），日光反射眩光入店。
 */
export function detectLightSha(buildings: ExtendedBuildingInput[], facing: number): ExtendedShaHit | null {
  let best: ExtendedBuildingInput | null = null;
  for (const b of buildings) {
    if (!/commercial|office|hotel|glass/i.test(b.buildingType ?? '')) continue;
    if (b.distance >= 50 || b.distance <= 0) continue;
    if (!inSector(b.angle, facing, 35)) continue;
    if (!best || b.distance < best.distance) best = b;
  }
  if (!best) return null;
  return {
    type: 'light_sha',
    direction: best.angle,
    distance: best.distance,
    severity: best.distance < 25 ? 'high' : 'medium',
    description: `${best.distance}m 处玻璃幕墙建筑正对店门，反光眩光入店犯光煞`,
  };
}

/** 味煞源 POI/建筑类型语义 */
const SMELL_SOURCE_RE = /restaurant|food|medical|hospital|factory|waste|rubbish|company/i;

/**
 * 味煞：餐饮/医院/工厂/垃圾站类 POI <80m（下风向尤重，此处按邻近度判定）。
 */
export function detectSmellSha(buildings: ExtendedBuildingInput[]): ExtendedShaHit | null {
  let best: ExtendedBuildingInput | null = null;
  for (const b of buildings) {
    if (!SMELL_SOURCE_RE.test(b.buildingType ?? '')) continue;
    if (b.distance >= 80 || b.distance <= 0) continue;
    if (!best || b.distance < best.distance) best = b;
  }
  if (!best) return null;
  const severe = best.distance < 30;
  return {
    type: 'smell_sha',
    direction: best.angle,
    distance: best.distance,
    severity: severe ? 'high' : 'medium',
    description: `${best.distance}m 处${/restaurant|food/i.test(best.buildingType ?? '') ? '餐饮油烟' : /medical|hospital/i.test(best.buildingType ?? '') ? '医疗机构' : /factory|waste|rubbish/i.test(best.buildingType ?? '') ? '厂区异味' : '经营场所'}气味源邻近，犯味煞`,
  };
}

/** 一步式聚合：从 LocationContext 同构输入收集全部扩展煞命中 */
export function collectExtendedShaHits(input: {
  buildings?: ExtendedBuildingInput[];
  towers?: ExtendedTowerInput[];
  trafficFlow?: ExtendedTrafficInput[];
  facing: number;
}): ExtendedShaHit[] {
  const buildings = input.buildings ?? [];
  const hits: ExtendedShaHit[] = [];
  const wt = detectWhiteTiger(buildings, input.facing);
  if (wt) hits.push(wt);
  const fb = detectFlyingBlade(buildings, input.facing);
  if (fb) hits.push(fb);
  const cp = detectCentipede([
    ...buildings.map(b => ({ angle: b.angle, distance: b.distance, height: b.height, kind: b.kind })),
  ]);
  if (cp) hits.push(cp);
  const em = detectEmSha(input.towers ?? []);
  if (em) hits.push(em);
  const ns = detectNoiseSha(input.trafficFlow ?? []);
  if (ns) hits.push(ns);
  const ls = detectLightSha(buildings, input.facing);
  if (ls) hits.push(ls);
  const ms = detectSmellSha(buildings);
  if (ms) hits.push(ms);
  return hits.slice(0, 6); // 防爆：最多并入 6 条扩展煞
}
