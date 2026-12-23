/**
 * 现代地物形煞评估引擎（阴宅专用）— 寻龙点穴全面优化 3.1（P0）
 *
 * 桥煞三型 / 塔煞四型 / 铁路重罚路 / 路分级乘数。
 * 数据源：dem_client.fetchOSMBridgesTowers（OSM bridge tag + man_made 塔类）。
 *
 * 体系独立红线：本模块为阴宅体系独立实现，形法参数仅参考阳宅 external_sha.ts
 * 经验值量级，评分链不跨体系共享（禁 import 阳宅评分模块）。
 *
 * 诚实化红线：
 * - 古籍无「桥/塔/电塔」——判煞依据区分两类：
 *   - classic_analogy：古籍法理类比（枪煞/尖射/逼压法理，注明出处）
 *   - modern_standard：现代标准（developer_note，不冒充古籍）
 * - confidence < 0.5 的要素只提示不扣分（evaluateModernSha 保证不产出负罚分）。
 *
 * 依据锚点：
 * - 桥冲/枪煞法理类比：《葬书》"直来直去损人丁"（point_selection.ts 路直冲同款引用）
 * - 尖射/逼压法理类比：《撼龙经》峰形诸论（knowledge/terms_form.ts）
 * - 电磁/风煞/铁路参数：现代标准 developer_note（量级参考 yang/external_sha.ts:162 电磁煞）
 */
import type { DEMGrid } from './terrain.ts';
import { sampleElevationAt } from './terrain.ts';
import type { ShaDetected } from './point_selection.ts';

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

/** 桥要素（OSM bridge tag，道路桥或铁路桥） */
export interface ModernShaBridge {
  name: string;
  /** road=公路桥 rail=铁路桥 */
  bridgeType: 'road' | 'rail';
  /** 公路等级（highway 标签原值，路分级乘数用） */
  roadClass?: string;
  coordinates: [number, number][];
  /** 到查询中心的最近距离（米） */
  distance: number;
}

/** 竖立构筑物（塔类，尖射/逼压/电磁/风煞源） */
export interface ModernShaTower {
  name: string;
  towerType: 'pylon' | 'wind_generator' | 'tower' | 'mast' | 'chimney' | 'water_tower' | 'communications_tower';
  position: [number, number];
  distance: number;
  /** B3289：高度与来源（多源解析；缺失时按类型基准估值） */
  height?: number | null;
  heightSource?: 'osm_height' | 'osm_generator_height' | 'osm_levels_estimate' | 'type_baseline_estimate' | 'unknown';
}

/** 铁路要素（重罚路） */
export interface ModernShaRailway {
  name: string;
  railType: string;
  coordinates: [number, number][];
  distance: number;
}

/** 评估上下文 */
/** B3286：建筑要素（高建筑逼压/尖射——阴宅人工地物补全） */
export interface ModernShaBuilding {
  name: string;
  /** 高度（米）；null=未知（按基准高 15m 保守估值并降低置信） */
  height: number | null;
  distance: number;
  center: [number, number];
  /** B3289：高度来源（实测/推算/估值——置信分级依据） */
  heightSource?: 'osm_height' | 'osm_generator_height' | 'osm_levels_estimate' | 'type_baseline_estimate' | 'unknown';
}

export interface ModernShaContext {
  dem: DEMGrid;
  /** 穴位 [lat, lng] */
  coord: [number, number];
  /** 穴位朝向（度 0=北顺时针） */
  facing: number;
  bridges?: ModernShaBridge[];
  towers?: ModernShaTower[];
  railways?: ModernShaRailway[];
  /** B3286：高建筑（逼压/尖射） */
  buildings?: ModernShaBuilding[];
}

export interface ModernShaResult {
  /** 结构化煞明细（供契约 sha.list 与前端 ⚠️ 标注） */
  shas: ShaDetected[];
  /** 桥煞 + 铁路罚分（路为虚水 → 并入 water 维） */
  waterPenalty: number;
  /** 塔煞罚分（迫近砂体 → 并入 sand 维） */
  sandPenalty: number;
}

/** 诚实化依据标注 */
export interface ShaBasis {
  kind: 'classic_analogy' | 'modern_standard';
  /** 出处或 developer_note 说明 */
  text: string;
}

// ═══════════════════════════════════════
// 几何工具（局部平面近似，与 point_selection 同款口径）
// ═══════════════════════════════════════

const METERS_PER_LAT = 110540;

function lngMetersPerDeg(lat: number): number {
  return 111320 * Math.cos(lat * Math.PI / 180);
}

function metersBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = (lat1 - lat2) * METERS_PER_LAT;
  const dLng = (lng1 - lng2) * lngMetersPerDeg((lat1 + lat2) / 2);
  return Math.sqrt(dLat * dLat + dLng * dLng);
}

/** 方位角（0-360°，0=北，90=东） */
function bearingBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLngM = (lng2 - lng1) * lngMetersPerDeg((lat1 + lat2) / 2);
  const dLatM = (lat2 - lat1) * METERS_PER_LAT;
  let b = Math.atan2(dLngM, dLatM) * (180 / Math.PI);
  if (b < 0) b += 360;
  return b;
}

/** 角度差归一化 0-180° */
function angleDiff(a: number, b: number): number {
  let d = Math.abs(a - b);
  return d > 180 ? 360 - d : d;
}

/** 点到折线最近距离 + 最近点（x 统一用查询点纬度的米/度，避免不同纬度各自换算导致坐标歪斜） */
function pointToPath(
  point: [number, number],
  path: [number, number][],
): { distance: number; closest: [number, number] } {
  if (!path || path.length === 0) return { distance: Infinity, closest: point };
  if (path.length === 1) return { distance: metersBetween(point[0], point[1], path[0][0], path[0][1]), closest: path[0] };
  const kLng = lngMetersPerDeg(point[0]); // 统一 x 换算系数（参考纬度 = 查询点）
  const [py, px] = [point[0] * METERS_PER_LAT, point[1] * kLng];
  let min = Infinity;
  let closest: [number, number] = path[0];
  for (let i = 0; i < path.length - 1; i++) {
    const [aLat, aLng] = path[i];
    const [bLat, bLng] = path[i + 1];
    const ay = aLat * METERS_PER_LAT, ax = aLng * kLng;
    const by = bLat * METERS_PER_LAT, bx = bLng * kLng;
    const abx = bx - ax, aby = by - ay;
    const len2 = abx * abx + aby * aby;
    const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * abx + (py - ay) * aby) / len2)) : 0;
    const cx = ax + abx * t, cy = ay + aby * t;
    const d = Math.hypot(px - cx, py - cy);
    if (d < min) {
      min = d;
      closest = [cy / METERS_PER_LAT, cx / kLng];
    }
  }
  return { distance: min, closest };
}

// ═══════════════════════════════════════
// 路分级乘数（方案 3.1：motorway/trunk ×1.5、primary ×1.2、小路 ×0.7）
// ═══════════════════════════════════════

/** 公路等级 → 形煞罚分乘数（仅乘罚分，不乘环抱正分） */
export function roadClassMultiplier(highway: string | undefined): number {
  switch (highway) {
    case 'motorway':
    case 'trunk':
      return 1.5;
    case 'primary':
      return 1.2;
    case 'secondary':
    case 'tertiary':
      return 1.0;
    case 'residential':
    case 'unclassified':
    case 'service':
    case 'other':
    default:
      return 0.7;
  }
}

// ═══════════════════════════════════════
// 桥煞三型
// ═══════════════════════════════════════

/** 桥面高程近似：桥两端点 DEM 采样均值（无桥面高程标签时的诚实近似） */
function bridgeDeckElevation(dem: DEMGrid, coords: [number, number][]): number {
  if (!coords || coords.length === 0) return NaN;
  const first = sampleElevationAt(dem, coords[0][0], coords[0][1], NaN);
  const last = sampleElevationAt(dem, coords[coords.length - 1][0], coords[coords.length - 1][1], NaN);
  if (isNaN(first) || isNaN(last)) return NaN;
  return (first + last) / 2;
}

const GUNSHA_CLASSIC = '《葬书》"直来直去损人丁"枪煞法理类比';

function evalBridgeShas(
  dem: DEMGrid,
  coord: [number, number],
  facing: number,
  bridges: ModernShaBridge[],
  shas: ShaDetected[],
): number {
  let penalty = 0;
  const [lat, lng] = coord;
  const xueElev = sampleElevationAt(dem, lat, lng, NaN);

  for (const br of bridges) {
    if (!br.coordinates || br.coordinates.length < 2) continue;
    const { distance, closest } = pointToPath(coord, br.coordinates);
    if (distance > 300) continue; // 300m 外桥体不参与形煞判定（与路煞同界）

    // ── 桥冲：穴在桥轴延长线 ±15° 窗口内且 <300m（同枪煞断）──
    // 取距穴最近段的轴向，穴相对最近点的方位落在轴向 ±15°（任一延长方向）即判冲
    let nearestSegIdx = -1;
    let nearestSegDist = Infinity;
    for (let i = 0; i < br.coordinates.length - 1; i++) {
      const { distance: d } = pointToPath(coord, [br.coordinates[i], br.coordinates[i + 1]]);
      if (d < nearestSegDist) { nearestSegDist = d; nearestSegIdx = i; }
    }
    let bridgeChong = false;
    if (nearestSegIdx >= 0) {
      const [aLat, aLng] = br.coordinates[nearestSegIdx];
      const [bLat, bLng] = br.coordinates[nearestSegIdx + 1];
      const axis = bearingBetween(aLat, aLng, bLat, bLng);
      const toXue = bearingBetween(closest[0], closest[1], lat, lng);
      bridgeChong = angleDiff(toXue, axis) <= 15 || angleDiff(toXue, (axis + 180) % 360) <= 15;
    }
    if (bridgeChong) {
      const lvPenalty = distance < 100 ? -30 : -20;
      penalty += lvPenalty;
      shas.push({
        type: 'bridgechong',
        name: '桥冲煞',
        severity: distance < 100 ? 'high' : 'medium',
        distance: Math.round(distance),
        basisKind: 'classic_analogy',
        basis: GUNSHA_CLASSIC,
        confidence: 0.85,
        description:
          `桥冲（${br.name}，${br.bridgeType === 'rail' ? '铁路桥' : '公路桥'}，距穴${Math.round(distance)}m）：` +
          `桥轴直射穴场，气随桥往来直去不聚，同枪煞断，据${GUNSHA_CLASSIC}`,
      });
      continue; // 桥冲已判，不再叠加同桥其他煞型
    }

    // ── 割脚桥：<50m 横穿明堂前方 ──
    if (distance < 50) {
      const toBridge = bearingBetween(lat, lng, closest[0], closest[1]);
      const inMingTang = angleDiff(toBridge, facing) <= 60;
      if (inMingTang) {
        penalty += -25;
        shas.push({
          type: 'bridgegejiao',
          name: '割脚桥',
          severity: 'high',
          distance: Math.round(distance),
          direction: Math.round(toBridge),
          basisKind: 'classic_analogy',
          basis: '割脚水法理类比（《葬书》割脚束缚之气，桥代水势）',
          confidence: 0.8,
          description:
            `割脚桥（${br.name}，距穴仅${Math.round(distance)}m，居明堂前方）：` +
            `桥体横穿堂前贴穴割脚，气场受束不宁，据割脚水法理类比`,
        });
        continue;
      }
    }

    // ── 桥压穴：<100m 且桥面高程高于穴场（桥体凌空压穴）──
    if (distance < 100 && !isNaN(xueElev)) {
      const deckElev = bridgeDeckElevation(dem, br.coordinates);
      if (!isNaN(deckElev) && deckElev > xueElev + 1.5) {
        const lvPenalty = Math.round(-35 + 15 * (distance / 100)); // -35(<0m) → -20(100m)
        penalty += lvPenalty;
        shas.push({
          type: 'bridgepress',
          name: '桥压穴',
          severity: 'high',
          distance: Math.round(distance),
          basisKind: 'modern_standard',
          basis: '现代标准 developer_note：桥面高程为 DEM 桥两端采样近似（OSM 无高程标签）',
          confidence: 0.7,
          description:
            `桥压穴（${br.name}，距穴${Math.round(distance)}m，桥面约高${Math.round(deckElev - xueElev)}m）：` +
            `桥体凌空压穴，压迫穴场生气`,
        });
      }
    }
  }
  return penalty;
}

// ═══════════════════════════════════════
// 塔煞四型
// ═══════════════════════════════════════

/** 尖塔类（顶角小、形尖射） */
const POINTED_TOWER_TYPES = ['pylon', 'mast', 'communications_tower', 'tower'];
/** 高大体量类（逼压） */
const MASS_TOWER_TYPES = ['wind_generator', 'chimney', 'water_tower'];
/** 电磁辐射类 */
const EM_TOWER_TYPES = ['pylon', 'mast', 'communications_tower'];

function evalTowerShas(
  coord: [number, number],
  facing: number,
  towers: ModernShaTower[],
  shas: ShaDetected[],
): number {
  let penalty = 0;
  const [lat, lng] = coord;

  for (const tw of towers) {
    const d = metersBetween(lat, lng, tw.position[0], tw.position[1]);
    if (d > 300) continue;
    const toTower = bearingBetween(lat, lng, tw.position[0], tw.position[1]);
    // B3289：塔高随多源解析透出（实测/估值分级标注；再入 尖射/逼压 文案）
    const tSrcLabel = tw.heightSource === 'osm_height' || tw.heightSource === 'osm_generator_height' ? '实测'
      : tw.heightSource === 'osm_levels_estimate' ? '推算' : tw.heightSource === 'type_baseline_estimate' ? '估值' : '';
    const tH = tw.height != null ? `，高约${Math.round(tw.height)}m${tSrcLabel ? `·${tSrcLabel}` : ''}` : '';
    const tname = `${tw.name}（距穴${Math.round(d)}m${tH}）`;

    // 每塔取最重一煞，防同塔多型重复罚
    // 1) 尖射：尖塔类 <200m 且居朝向 ±20° 窗口（明堂前方尖射）
    if (POINTED_TOWER_TYPES.includes(tw.towerType) && d < 200 && angleDiff(toTower, facing) <= 20) {
      const lvPenalty = Math.round(-25 + 10 * (d / 200)); // -25(<0m) → -15(200m)
      penalty += lvPenalty;
      shas.push({
        type: 'jiansha',
        name: '塔尖射煞',
        severity: d < 100 ? 'high' : 'medium',
        distance: Math.round(d),
        direction: Math.round(toTower),
        basisKind: 'classic_analogy',
        basis: '《撼龙经》峰形诸论尖射法理类比',
        confidence: 0.8,
        description: `塔尖射（${tname}，居朝向方）：尖形塔体直射明堂，据尖射法理类比，气被尖锋所刺`,
      });
      continue;
    }
    // 2) 逼压：高大体量 <100m 且居坐山/龙虎侧（朝向反向 ±90°）
    if (MASS_TOWER_TYPES.includes(tw.towerType) && d < 100 && angleDiff(toTower, (facing + 180) % 360) <= 90) {
      penalty += -20;
      shas.push({
        type: 'biya',
        name: '塔逼压煞',
        severity: 'high',
        distance: Math.round(d),
        direction: Math.round(toTower),
        basisKind: 'classic_analogy',
        basis: '《撼龙经》逼压法理类比（玄武不宜逼迫，龙虎宜低伏）',
        confidence: 0.75,
        description: `塔逼压（${tname}，居坐山/龙虎侧）：高大塔体迫近压穴，穴场受制`,
      });
      continue;
    }
    // 3) 电磁煞：输电/通信塔 <150m（现代标准）
    if (EM_TOWER_TYPES.includes(tw.towerType) && d < 150) {
      penalty += -12;
      shas.push({
        type: 'dianci',
        name: '电磁煞',
        severity: d < 80 ? 'high' : 'medium',
        distance: Math.round(d),
        basisKind: 'modern_standard',
        basis: '现代标准 developer_note：高压输电/通信设施电磁辐射，量级参考 yang/external_sha.ts:162（古籍无此类）',
        confidence: 0.7,
        description: `电磁煞（${tname}）：高压输电/通信设施近穴，现代健康环境考量（古籍无此类，现代标准）`,
      });
      continue;
    }
    // 4) 风煞：风机 <300m（现代标准；叶片搅动气流+噪音）
    if (tw.towerType === 'wind_generator' && d < 300) {
      penalty += -10;
      shas.push({
        type: 'fengsha',
        name: '风煞',
        severity: d < 150 ? 'high' : 'medium',
        distance: Math.round(d),
        basisKind: 'modern_standard',
        basis: '现代标准 developer_note：风力发电机叶片扰动气流与低频噪音（古籍无此类）',
        confidence: 0.65,
        description: `风煞（${tname}）：风力发电机近穴扰动气场，现代环境考量（古籍无此类，现代标准）`,
      });
    }
  }
  return penalty;
}

// ═══════════════════════════════════════
// 铁路（重罚路）
// ═══════════════════════════════════════

function evalRailwayShas(
  coord: [number, number],
  railways: ModernShaRailway[],
  shas: ShaDetected[],
): number {
  let penalty = 0;
  const [lat, lng] = coord;
  for (const rl of railways) {
    if (!rl.coordinates || rl.coordinates.length < 2) continue;
    const { distance } = pointToPath(coord, rl.coordinates);
    if (distance > 500) continue;
    const lvPenalty = distance < 200 ? -15 : -8;
    penalty += lvPenalty;
    shas.push({
      type: 'railway',
      name: '铁路冲煞',
      severity: distance < 200 ? 'high' : 'low',
      distance: Math.round(distance),
      basisKind: 'modern_standard',
      basis: '现代标准 developer_note：铁路按重罚路断（振动/噪音/高频气扰动），路为虚水法理参照',
      confidence: 0.7,
      description:
        `铁路冲煞（${rl.name}，距穴${Math.round(distance)}m）：铁路行经如重车直冲，` +
        `振动与气流扰动破穴场宁静（现代标准）`,
    });
  }
  return penalty;
}

// ═══════════════════════════════════════
// 主入口
// ═══════════════════════════════════════

/**
 * 现代地物形煞评估（桥三型/塔四型/铁路重罚路）。
 *
 * 保证：confidence < 0.5 的要素不产出罚分（当前实现全部 ≥0.65，
 * 桥压穴在 DEM 高程不可采样时整体跳过——NaN 高程不做近似扣分，诚实化）。
 */
/**
 * B3286：建筑形煞——高建筑逼压/尖射（形体法理，与塔类同源口径）。
 * 判定：①逼压——高 ≥30m 且距穴 <120m 且居坐山/龙虎侧（背离朝向 ±90°）→ 高大逼压；
 *      ②尖射——高 ≥60m 且距穴 <200m 且居朝向 ±20° 窗口 → 尖射明堂（另按 modern_standard 置信）。
 * 诚实化：高度缺失（null）时按 15m 估算且置信降至 0.5（可能漏检/误检，标注 developer_note）。
 */
function evalBuildingShas(
  coord: [number, number],
  facing: number,
  buildings: ModernShaBuilding[],
  shas: ShaDetected[],
): number {
  let penalty = 0;
  const [lat, lng] = coord;
  for (const b of buildings) {
    const d = metersBetween(lat, lng, b.center[0], b.center[1]);
    if (d > 200) continue;
    const h = b.height ?? 15;
    const hKnown = b.height != null;
    // B3289：置信随高度来源分级（实测 > 推算 > 估值），并在文案标注来源
    const hSrcLabel = b.heightSource === 'osm_height' ? '实测' :
      b.heightSource === 'osm_generator_height' ? '实测' :
        b.heightSource === 'osm_levels_estimate' ? '推算' :
          b.heightSource === 'type_baseline_estimate' ? '估值' : '未知';
    const hConf = b.heightSource === 'osm_height' || b.heightSource === 'osm_generator_height' ? 0.75
      : b.heightSource === 'osm_levels_estimate' ? 0.6 : 0.5;
    const toB = bearingBetween(lat, lng, b.center[0], b.center[1]);
    const tname = `${b.name}（距穴${Math.round(d)}m${hKnown ? `，高${Math.round(h)}m·${hSrcLabel}` : '，高度未标注'}）`;

    // 尖射：超高建筑正对明堂
    if (h >= 60 && d < 200 && angleDiff(toB, facing) <= 20) {
      penalty += Math.round(-20 + 8 * (d / 200));
      shas.push({
        type: 'jiansha',
        name: '高楼尖射',
        severity: d < 100 ? 'high' : 'medium',
        distance: Math.round(d),
        direction: Math.round(toB),
        basisKind: 'classic_analogy',
        basis: '《撼龙经》峰形尖射法理类比（现代高楼形体）',
        confidence: hKnown ? Math.max(hConf, 0.6) : 0.5,
        description: `高楼尖射（${tname}，居朝向方）：高耸建筑体直射明堂，据尖射法理类比，气被尖锋所刺`,
      });
      continue;
    }
    // 逼压：高建筑迫近坐山/龙虎侧
    if (h >= 30 && d < 120 && angleDiff(toB, (facing + 180) % 360) <= 90) {
      penalty += -18;
      shas.push({
        type: 'biya',
        name: '高楼逼压',
        severity: d < 60 ? 'high' : 'medium',
        distance: Math.round(d),
        direction: Math.round(toB),
        basisKind: 'classic_analogy',
        basis: '《撼龙经》逼压法理类比（玄武不宜逼迫，龙虎宜低伏）',
        confidence: hKnown ? Math.max(hConf, 0.6) : 0.5,
        description: `高楼逼压（${tname}，居坐山/龙虎侧）：高大体量迫近压穴，穴场受制`,
      });
    }
  }
  return penalty;
}

export function evaluateModernSha(ctx: ModernShaContext): ModernShaResult {
  const shas: ShaDetected[] = [];
  let waterPenalty = 0;
  let sandPenalty = 0;

  if (ctx.bridges && ctx.bridges.length > 0) {
    waterPenalty += evalBridgeShas(ctx.dem, ctx.coord, ctx.facing, ctx.bridges, shas);
  }
  if (ctx.towers && ctx.towers.length > 0) {
    sandPenalty += evalTowerShas(ctx.coord, ctx.facing, ctx.towers, shas);
  }
  if (ctx.buildings && ctx.buildings.length > 0) {
    // B3286：高建筑形体 → 砂体维（与塔类同源）
    sandPenalty += evalBuildingShas(ctx.coord, ctx.facing, ctx.buildings, shas);
  }
  if (ctx.railways && ctx.railways.length > 0) {
    waterPenalty += evalRailwayShas(ctx.coord, ctx.railways, shas);
  }

  return {
    shas,
    waterPenalty: Math.max(-60, waterPenalty),
    sandPenalty: Math.max(-50, sandPenalty),
  };
}
