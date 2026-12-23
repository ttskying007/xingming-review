/**
 * 阴宅形势引擎 — 砂法扩展识别
 *
 * 在 mountain_method.ts（乐山/鬼山/案朝）基础上补齐水口砂与贴身砂：
 * 1. 捍门/华表：水口两岸对峙山体（《入地眼图说》捍门贵器）
 * 2. 北辰/罗星：水口中央孤立高体（《撼龙经》北辰罗星镇水口）
 * 3. 下关砂：去水下游一侧关拦砂体（下关收水主财）
 * 4. 官星/曜星：案山背后延伸体（官）、龙虎砂外侧尖砂（曜）
 * 5. 插耳/蝉翼：穴星两侧贴身微砂（小尺度 DEM 窗口）
 *
 * 均采用方位扇区 + 高程搜索模式（仿 findLeShan 私有 searchPeakInFan），
 * 输出 MapAnnotation[]（category 'sand-type'）+ 条文特征标记。
 */

import type { DEMGrid } from './terrain.ts';
import { coordToGrid, gridToCoord, getElevation, degreeToMountain } from './terrain.ts';
import type { WaterFeature } from '../types.ts';
import type { MapAnnotation } from '../annotation_schema.ts';
import { nextAnnotationId } from '../annotation_schema.ts';

// ═══════════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════════

export type ExtendedSandKind =
  | 'hanmen'    // 捍门（水口两岸对峙）
  | 'huabiao'   // 华表（水口单侧高耸）
  | 'beichen'   // 北辰（水口中央巨石高体）
  | 'luoxing'   // 罗星（水口中央小型洲岛）
  | 'xiaguan'   // 下关砂（去水下游关拦）
  | 'guanxing'  // 官星（案山背后延伸）
  | 'yaoxing'   // 曜星（龙虎外侧尖砂）
  | 'chaer'     // 插耳（穴星两侧贴身砂）
  | 'chanyi';   // 蝉翼（穴星两侧微砂）

export interface ExtendedSand {
  kind: ExtendedSandKind;
  name: string;
  position: [number, number];   // [lat, lng]
  elevation: number;            // 绝对高程（米）
  relativeHeight: number;       // 相对参考点高差（米）
  distance: number;             // 距参考点距离（米）
  direction: string;            // 二十四山方位（相对穴位）
  tone: 'auspicious' | 'inauspicious' | 'neutral';
  confidence: number;           // 0-1
  description: string;
  termId: string;
}

export interface ExtendedSandResult {
  sands: ExtendedSand[];
  annotations: MapAnnotation[];
  /** 条文规则特征标记 */
  features: string[];
}

// ═══════════════════════════════════════════
// 扇区峰值搜索（本地实现，mountain_method 内同名函数未导出）
// ═══════════════════════════════════════════

interface FanPeak {
  col: number; row: number;
  elev: number;
  distance: number;   // 米
  bearing: number;    // 地理方位角
}

/**
 * 在以 (centerCol,centerRow) 为原点、centerDir±halfAngle 扇区、
 * [minMeters, maxMeters] 环带内搜索最高峰。
 * 要求峰体为 3×3 局部最高且相对 refElev 高差 ≥ minRelHeight。
 */
function searchFanPeak(
  dem: DEMGrid,
  centerCol: number,
  centerRow: number,
  refElev: number,
  centerDir: number,
  halfAngle: number,
  minMeters: number,
  maxMeters: number,
  minRelHeight: number,
): FanPeak | null {
  const res = dem.resolution;
  const maxPix = Math.ceil(maxMeters / res);
  let best: FanPeak | null = null;

  for (let dr = -maxPix; dr <= maxPix; dr++) {
    for (let dc = -maxPix; dc <= maxPix; dc++) {
      const c = centerCol + dc;
      const r = centerRow + dr;
      if (c < 1 || c >= dem.width - 1 || r < 1 || r >= dem.height - 1) continue;

      const dist = Math.sqrt(dc * dc + dr * dr) * res;
      if (dist < minMeters || dist > maxMeters) continue;

      // 地理方位角：col+ = 东，row+ = 南
      let bearing = Math.atan2(dc, -dr) * 180 / Math.PI;
      if (bearing < 0) bearing += 360;
      let diff = Math.abs(bearing - ((centerDir % 360) + 360) % 360);
      if (diff > 180) diff = 360 - diff;
      if (diff > halfAngle) continue;

      const elev = dem.data[r * dem.width + c];
      if (isNaN(elev) || elev - refElev < minRelHeight) continue;

      // 3×3 局部最高
      let isPeak = true;
      for (let ir = -1; ir <= 1 && isPeak; ir++) {
        for (let ic = -1; ic <= 1 && isPeak; ic++) {
          if (ir === 0 && ic === 0) continue;
          const ne = dem.data[(r + ir) * dem.width + (c + ic)];
          if (!isNaN(ne) && ne > elev) isPeak = false;
        }
      }
      if (!isPeak) continue;

      if (!best || elev > best.elev) {
        best = { col: c, row: r, elev, distance: dist, bearing };
      }
    }
  }
  return best;
}

/** 相对穴位构建 ExtendedSand */
function buildSand(
  dem: DEMGrid,
  xue: [number, number],
  xueElev: number,
  peak: FanPeak,
  kind: ExtendedSandKind,
  name: string,
  tone: ExtendedSand['tone'],
  confidence: number,
  description: string,
  termId: string,
): ExtendedSand {
  const pos = gridToCoord(dem, peak.col, peak.row);
  // 相对穴位的方位角
  const dlng = (pos[1] - xue[1]) * Math.cos(xue[0] * Math.PI / 180);
  const dlat = pos[0] - xue[0];
  let b = Math.atan2(dlng, dlat) * 180 / Math.PI;
  if (b < 0) b += 360;
  const distM = Math.sqrt(
    ((pos[1] - xue[1]) * 111320 * Math.cos(xue[0] * Math.PI / 180)) ** 2 +
    ((pos[0] - xue[0]) * 110540) ** 2,
  );
  return {
    kind, name,
    position: pos,
    elevation: Math.round(peak.elev),
    relativeHeight: Math.round(peak.elev - xueElev),
    distance: Math.round(distM),
    direction: degreeToMountain(b),
    tone, confidence, description, termId,
  };
}

// ═══════════════════════════════════════════
// 1. 水口砂：捍门 / 华表 / 北辰 / 罗星
// ═══════════════════════════════════════════

/**
 * 水口砂识别
 *
 * 以去水水道末端为水口点：
 * - 捍门：水口两侧（垂直水流方向）±45°扇区各有一峰对峙（高差≥15m）
 * - 华表：仅单侧有高耸峰（高差≥30m）
 * - 北辰：水口中央 150m 内孤立高体（高差≥40m，周边低）
 * - 罗星：水口中央 150m 内小型凸起（高差 8-40m）
 */
/**
 * 水口砂（**形家扩展版**）
 *
 * B3929：本函数原名 `detectWaterMouthSands`，与 `water_method.detectWaterMouthSands`
 * （水法版：罗星/罗城/华表/北辰/捍门/鱼袋，半径 1500m 剖面扫描）**同名不同义**，
 * 两者算法与半径完全不同（本版 500m 扇形找峰），却被阴宅主链**同时**调用：
 *   · `yin/index.ts` → `dragonFeatures.waterMouthSands`（水法版，3D 与交叉校验用）
 *   · 本文件 `detectExtendedSands` → `extendedSands.sands`（形家版，注记与 token 用）
 * 改名以消除同名混淆（行为不变）；两版并存本身的去留需按"谁进 3D、谁进 token"裁定。
 */
export function detectWaterMouthSandsExtended(
  dem: DEMGrid,
  xuePoint: [number, number],
  waterExit: WaterFeature,
): ExtendedSand[] {
  const sands: ExtendedSand[] = [];
  const path = waterExit.path;
  if (!path || path.length < 2) return sands;

  const mouth = path[path.length - 1];
  const prev = path[Math.max(0, path.length - 3)];
  // 水流方向（地理方位角）
  const dlng = (mouth[1] - prev[1]) * Math.cos(mouth[0] * Math.PI / 180);
  const dlat = mouth[0] - prev[0];
  let flowDir = Math.atan2(dlng, dlat) * 180 / Math.PI;
  if (flowDir < 0) flowDir += 360;

  const [mc, mr] = coordToGrid(dem, mouth[0], mouth[1]);
  const mouthElev = getElevation(dem, mc, mr);
  if (isNaN(mouthElev)) return sands;
  const [xc, xr] = coordToGrid(dem, xuePoint[0], xuePoint[1]);
  const xueElev = getElevation(dem, xc, xr);
  const refXueElev = isNaN(xueElev) ? mouthElev : xueElev;

  // 两岸峰（垂直水流方向）
  const leftPeak = searchFanPeak(dem, mc, mr, mouthElev, (flowDir + 270) % 360, 45, 60, 500, 15);
  const rightPeak = searchFanPeak(dem, mc, mr, mouthElev, (flowDir + 90) % 360, 45, 60, 500, 15);

  if (leftPeak && rightPeak) {
    // 捍门：两岸对峙
    for (const p of [leftPeak, rightPeak]) {
      sands.push(buildSand(dem, xuePoint, refXueElev, p, 'hanmen', '捍门',
        'auspicious', 0.75,
        `水口两岸对峙成捍门，此峰高出水口${Math.round(p.elev - mouthElev)}m，关锁水口不使直泄`,
        'sand_hanmen'));
    }
  } else {
    const single = leftPeak || rightPeak;
    if (single && single.elev - mouthElev >= 30) {
      sands.push(buildSand(dem, xuePoint, refXueElev, single, 'huabiao', '华表',
        'auspicious', 0.65,
        `水口单侧高耸${Math.round(single.elev - mouthElev)}m如华表卓立，贵器镇水口`,
        'sand_huabiao'));
    }
  }

  // 水口中央孤立体（北辰/罗星）：全方位 150m 内局部高点
  const central = searchFanPeak(dem, mc, mr, mouthElev, 0, 180, dem.resolution, 150, 8);
  if (central) {
    const rel = central.elev - mouthElev;
    // 孤立性验证：峰四周（2倍距离处）均显著低
    // S2：探针距离随 DEM 分辨率缩放，粗分辨率下避免探针落回峰体自身格点
    const [plat, plng] = gridToCoord(dem, central.col, central.row);
    const probeDist = Math.max(100, 2 * dem.resolution);
    let isolated = true;
    for (let dir = 0; dir < 360; dir += 90) {
      const rad = dir * Math.PI / 180;
      const probeLat = plat + Math.cos(rad) * probeDist / 110540;
      const probeLng = plng + Math.sin(rad) * probeDist / (111320 * Math.cos(plat * Math.PI / 180));
      const [pc, pr] = coordToGrid(dem, probeLat, probeLng);
      const pe = getElevation(dem, pc, pr);
      if (!isNaN(pe) && pe > central.elev - 5) { isolated = false; break; }
    }
    if (isolated) {
      if (rel >= 40) {
        sands.push(buildSand(dem, xuePoint, refXueElev, central, 'beichen', '北辰',
          'auspicious', 0.7,
          `水口中央孤立高体${Math.round(rel)}m，尊星坐镇水口，《撼龙经》云北辰之贵极品`,
          'sand_beichen'));
      } else {
        sands.push(buildSand(dem, xuePoint, refXueElev, central, 'luoxing', '罗星',
          'auspicious', 0.6,
          `水口中央凸起${Math.round(rel)}m成罗星，关拦内气不使外泄`,
          'sand_luoxing'));
      }
    }
  }

  // 下关砂：去水下游方向（水口再往外 100-600m）一侧的关拦砂体
  const xiaguan = searchFanPeak(dem, mc, mr, mouthElev, flowDir, 60, 100, 600, 12);
  if (xiaguan) {
    sands.push(buildSand(dem, xuePoint, refXueElev, xiaguan, 'xiaguan', '下关砂',
      'auspicious', 0.6,
      `去水下游${Math.round(xiaguan.distance)}m处有砂关拦，下关有力则财气蓄聚`,
      'sand_xiaguan'));
  }

  return sands;
}

// ═══════════════════════════════════════════
// 2. 官星 / 曜星
// ═══════════════════════════════════════════

/**
 * 官星/曜星识别
 * - 官星：朝向前方（案山背后）300-1000m 的延伸山体
 * - 曜星：龙虎砂外侧（垂直坐向轴 ±90°方向）200-800m 的尖锐砂体
 */
export function detectGuanYao(
  dem: DEMGrid,
  xuePoint: [number, number],
  facingDegree: number,
): ExtendedSand[] {
  const sands: ExtendedSand[] = [];
  const [xc, xr] = coordToGrid(dem, xuePoint[0], xuePoint[1]);
  const xueElev = getElevation(dem, xc, xr);
  if (isNaN(xueElev)) return sands;

  // 官星：前方远处
  const guan = searchFanPeak(dem, xc, xr, xueElev, facingDegree, 30, 300, 1000, 10);
  if (guan) {
    sands.push(buildSand(dem, xuePoint, xueElev, guan, 'guanxing', '官星',
      'auspicious', 0.6,
      `案山背后${Math.round(guan.distance)}m处有延伸山体成官星，主贵显功名`,
      'sand_guanxing'));
  }

  // 曜星：左右两翼外侧的尖砂（高差要求较高，形要尖利）
  for (const side of [90, 270]) {
    const dir = (facingDegree + side) % 360;
    const yao = searchFanPeak(dem, xc, xr, xueElev, dir, 35, 200, 800, 25);
    if (yao) {
      // 尖锐性验证：峰顶 3×3 与周边 5×5 高差梯度大
      const centerE = yao.elev;
      let ringMax = -Infinity;
      for (let ir = -2; ir <= 2; ir++) {
        for (let ic = -2; ic <= 2; ic++) {
          if (Math.abs(ir) < 2 && Math.abs(ic) < 2) continue;
          const e = getElevation(dem, yao.col + ic, yao.row + ir);
          if (!isNaN(e) && e > ringMax) ringMax = e;
        }
      }
      const sharpDrop = centerE - ringMax;
      if (sharpDrop > 8) {
        sands.push(buildSand(dem, xuePoint, xueElev, yao, 'yaoxing', '曜星',
          'auspicious', 0.55,
          `龙虎砂外侧${Math.round(yao.distance)}m处尖砂特起为曜星，龙有余气之贵征`,
          'sand_yaoxing'));
      }
    }
  }
  return sands;
}

// ═══════════════════════════════════════════
// 3. 插耳 / 蝉翼（贴身微砂）
// ═══════════════════════════════════════════

/**
 * 插耳/蝉翼识别（穴星两侧贴身微砂）
 * - 插耳：两侧 60-150m、高差 5-30m 的贴身小砂
 * - 蝉翼：两侧 20-60m、高差 2-15m 的微砂（受 DEM 分辨率限制，
 *   分辨率>30m 时置信度大幅下调并注明）
 */
export function detectCloseSands(
  dem: DEMGrid,
  xuePoint: [number, number],
  facingDegree: number,
): ExtendedSand[] {
  const sands: ExtendedSand[] = [];
  const [xc, xr] = coordToGrid(dem, xuePoint[0], xuePoint[1]);
  const xueElev = getElevation(dem, xc, xr);
  if (isNaN(xueElev)) return sands;

  const lowRes = dem.resolution > 30;

  for (const side of [90, 270]) {
    const dir = (facingDegree + side) % 360;
    const sideName = side === 270 ? '左' : '右';

    // 插耳
    const chaer = searchFanPeak(dem, xc, xr, xueElev, dir, 40, 60, 150, 5);
    if (chaer && chaer.elev - xueElev <= 30) {
      sands.push(buildSand(dem, xuePoint, xueElev, chaer, 'chaer', '插耳',
        'auspicious', lowRes ? 0.35 : 0.6,
        `穴星${sideName}侧${Math.round(chaer.distance)}m贴身小砂成插耳，护穴有情` +
        (lowRes ? '（DEM分辨率受限，建议实地复核）' : ''),
        'sand_chaer'));
    }

    // 蝉翼（更贴身更微）
    if (dem.resolution <= 60) {
      const chanyi = searchFanPeak(dem, xc, xr, xueElev, dir, 50, dem.resolution, 60, 2);
      if (chanyi && chanyi.elev - xueElev <= 15) {
        sands.push(buildSand(dem, xuePoint, xueElev, chanyi, 'chanyi', '蝉翼',
          'auspicious', lowRes ? 0.3 : 0.5,
          `穴星${sideName}侧微砂如蝉翼薄护，界水分明则穴晕真` +
          (lowRes ? '（DEM分辨率受限，建议实地复核）' : ''),
          'sand_chanyi'));
      }
    }
  }
  return sands;
}

// ═══════════════════════════════════════════
// 4. 聚合入口
// ═══════════════════════════════════════════

/**
 * 砂法扩展识别总入口
 *
 * @param dem          DEM 网格
 * @param xuePoint     穴位 [lat, lng]
 * @param facingDegree 朝向方位角（0=北顺时针）
 * @param waterExit    去水水道（determineWaterExit 产出，可选）
 */
export function detectExtendedSands(
  dem: DEMGrid,
  xuePoint: [number, number],
  facingDegree: number,
  waterExit?: WaterFeature,
): ExtendedSandResult {
  const sands: ExtendedSand[] = [];

  if (waterExit) {
    sands.push(...detectWaterMouthSandsExtended(dem, xuePoint, waterExit));
  }
  sands.push(...detectGuanYao(dem, xuePoint, facingDegree));
  sands.push(...detectCloseSands(dem, xuePoint, facingDegree));

  const annotations: MapAnnotation[] = sands.map(s => ({
    id: nextAnnotationId(`sand-${s.kind}`),
    category: 'sand-type',
    tone: s.tone,
    geometry: { kind: 'point', position: s.position },
    label: s.name,
    detail: `${s.description}<br/>方位：${s.direction}｜距穴${s.distance}m｜高差${s.relativeHeight >= 0 ? '+' : ''}${s.relativeHeight}m｜置信度${Math.round(s.confidence * 100)}%`,
    priority: s.kind === 'hanmen' || s.kind === 'beichen' ? 7 : 5,
    minZoom: s.kind === 'chaer' || s.kind === 'chanyi' ? 15 : 13,
    termId: s.termId,
    linkId: `sand-${s.kind}`,
    value: s.relativeHeight,
  }));

  const features: string[] = [];
  const kinds = new Set(sands.map(s => s.kind));
  if (kinds.has('hanmen') || kinds.has('huabiao')) features.push('gate_guard_sand');
  if (kinds.has('beichen') || kinds.has('luoxing')) features.push('water_gate_star');
  if (kinds.has('xiaguan')) features.push('lower_pass_sand');
  if (kinds.has('guanxing') || kinds.has('yaoxing')) features.push('guan_yao_present');
  if (kinds.has('chaer') || kinds.has('chanyi')) features.push('close_guard_sand');
  // 捍门/北辰/罗星均在 → 水口重重关锁（对齐条文库"水口关栏"语义的反向）
  if ((kinds.has('hanmen') || kinds.has('huabiao')) && (kinds.has('beichen') || kinds.has('luoxing'))) {
    features.push('water_gate_locked');
  }

  return { sands, annotations, features };
}
