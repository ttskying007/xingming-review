/**
 * 阴宅形势引擎 — 山法分析
 *
 * 识别朝山、案山，评估山体形态，分析明堂。
 */

import type { MountainFeature, MingTangFeature, FourSymbols, WaterFeature, GuanGuiQinYaoItem } from '../types.ts';
import type { DEMGrid } from './terrain.ts';
import { classifyNineStarPeak } from './nine_star_peaks.ts';
import {
  getElevation,
  coordToGrid,
  gridDistance,
  degreeToMountain,
  bearingBetween,
  searchPeakInDirection,
  computeOpenness,
  gridToCoord,
} from './terrain.ts';

// ═══════════════════════════════════════════
// 朝山识别
// ═══════════════════════════════════════════

/**
 * 识别朝山（穴位正前方远处的山峰）
 * 沿朝向方向 300-1500 米范围搜索最高峰
 */
/**
 * 曜星门控常量（developer_note 工程标定，形家几何规则非古籍条文映射）：
 * 古法出处《葬书》"曜星者，龙虎砂之尖"、《地理人子须知》"曜星如枪尖外发"——
 * 曜星是龙虎砂外少数尖砂特起的贵征，非所有支脉末端。
 * 候选池为非主脉（branch+sand）末端（2026-08-29：分级口径下 sand 级近似空，
 * 原 filter(level==='sand') 致曜星恒 0；由下方四重门控收敛数量）
 */
/** ①尖削度门槛：末端高出周边 5×5 环均值（m），对齐 sand_extended detectGuanYao sharpDrop>8 口径 */
export const YAO_SHARP_DROP_M = 8;
/** ②距穴场上限（m）：曜星为穴场近案贵征，过远无意义 */
export const YAO_MAX_DIST_M = 2000;
/** ③去重半径（m）：近距同向曜星合并取最尖 */
export const YAO_DEDUP_M = 200;
/** ③去重方位差（°） */
export const YAO_DEDUP_BEARING_DEG = 30;
/** ④数量上限：按尖削度降序取 top N */
export const YAO_MAX_COUNT = 4;

export function findFacingMountain(
  dem: DEMGrid,
  center: [number, number],
  facing: number,
): MountainFeature | null {
  const [cc, cr] = coordToGrid(dem, center[0], center[1]);
  const centerElev = getElevation(dem, cc, cr);
  if (isNaN(centerElev)) return null;

  // 在前方远处搜索山峰
  const [peakC, peakR, peakElev] = searchPeakInDirection(dem, cc, cr, facing, 1500);
  const distance = gridDistance(dem, cc, cr, peakC, peakR);

  // 朝山需在 300-1500 米范围内且有显著高度
  if (distance < 300 || distance > 1500) return null;
  const relHeight = peakElev - centerElev;
  if (relHeight < 10) return null;

  const bearing = bearingBetween(dem, cc, cr, peakC, peakR);
  const shape = evaluateMountainShape(dem, [peakC, peakR]);
  const position = gridToCoord(dem, peakC, peakR);
  // 《撼龙经》九星查形（朝山宜贪巨武辅弼吉星）
  const nineStar = classifyNineStarPeak(dem, [peakC, peakR]) ?? undefined;

  return {
    direction: degreeToMountain(bearing),
    height: Math.round(relHeight),
    distance: Math.round(distance),
    shape,
    position,
    nineStar,
  };
}

// ═══════════════════════════════════════════
// 案山识别
// ═══════════════════════════════════════════

/**
 * 识别案山（穴位前方近处的小山丘）
 * 沿朝向方向 50-300 米范围搜索低矮山丘
 */
export function findTableMountain(
  dem: DEMGrid,
  center: [number, number],
  facing: number,
): MountainFeature | null {
  const [cc, cr] = coordToGrid(dem, center[0], center[1]);
  const centerElev = getElevation(dem, cc, cr);
  if (isNaN(centerElev)) return null;

  // 在前方近处搜索低矮山丘
  const radDir = facing * (Math.PI / 180);
  const sinD = Math.sin(radDir);
  const cosD = Math.cos(radDir);

  let bestC = -1;
  let bestR = -1;
  let bestElev = centerElev;
  let found = false;

  /**
   * B5633 —— **粗网格下搜索区间会塌成 0 格**。
   *
   * 现场（秦始皇陵，20km 网格 = 227m/格）：`round(50/227)=0`、`round(300/227)=1`，
   * 循环 `for (s = 0; s <= 1; s += 2)` 只取 s=0（穴位本身）⇒ 相对高差恒 0 ⇒ **案山永远找不到**。
   * 现在下限 1 格、上限至少比下限大 2 格，保证粗网格也能采到"前方"的样本。
   */
  const minDist = Math.max(1, Math.round(50 / dem.resolution));
  const maxDist = Math.max(minDist + 2, Math.round(300 / dem.resolution));

  for (let s = minDist; s <= maxDist; s += 2) {
    // 在前方扇形区域搜索
    for (let spread = -3; spread <= 3; spread++) {
      const adjDir = (facing + spread * 10 + 360) % 360;
      const adjRad = adjDir * (Math.PI / 180);
      const c = Math.round(cc + Math.sin(adjRad) * s);
      const r = Math.round(cr - Math.cos(adjRad) * s);
      if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) continue;

      const elev = getElevation(dem, c, r);
      if (isNaN(elev)) continue;

      // 案山宜低（相对穴位 5-50 米）
      const relH = elev - centerElev;
      if (relH > 5 && relH < 50 && elev > bestElev) {
        bestElev = elev;
        bestC = c;
        bestR = r;
        found = true;
      }
    }
  }

  if (!found) return null;

  const distance = gridDistance(dem, cc, cr, bestC, bestR);
  const bearing = bearingBetween(dem, cc, cr, bestC, bestR);
  const relHeight = bestElev - centerElev;
  const shape = evaluateMountainShape(dem, [bestC, bestR]);
  const position = gridToCoord(dem, bestC, bestR);
  // 案山也参九星（低圆如几案多属左辅/巨门为吉）
  const nineStar = classifyNineStarPeak(dem, [bestC, bestR]) ?? undefined;

  return {
    direction: degreeToMountain(bearing),
    height: Math.round(relHeight),
    distance: Math.round(distance),
    shape,
    position,
    nineStar,
  };
}

// ═══════════════════════════════════════════
// 山体形态评估
// ═══════════════════════════════════════════

/**
 * 评估山体形态（圆/尖/方/扁等）
 * 基于山顶附近地形梯度分析
 */
export function evaluateMountainShape(
  dem: DEMGrid,
  peakCoord: [number, number],
): string {
  const [pc, pr] = peakCoord;
  const peakElev = getElevation(dem, pc, pr);
  if (isNaN(peakElev)) return '无';

  // 采样 8 个方向的高程差
  const directions = [
    [1, 0], [1, 1], [0, 1], [-1, 1],
    [-1, 0], [-1, -1], [0, -1], [1, -1],
  ];
  const diffs: number[] = [];
  for (const [dc, dr] of directions) {
    const e = getElevation(dem, pc + dc * 2, pr + dr * 2);
    diffs.push(isNaN(e) ? 0 : peakElev - e);
  }

  const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const variance = diffs.reduce((a, b) => a + (b - avg) ** 2, 0) / diffs.length;
  const maxDiff = Math.max(...diffs);
  const minDiff = Math.min(...diffs);

  // 形态分类
  if (avg < 3) return '平岗';
  if (variance < 9) return '圆润';
  if (maxDiff > 30 && avg > 15) return '尖峰';
  if (maxDiff - minDiff > 20) return '偏斜';
  if (variance < 25) return '方正';
  return '不规则';
}

// ═══════════════════════════════════════════
// 朝向/坐向计算
// ═══════════════════════════════════════════

/**
 * 朝向计算：穴位面向明堂方向
 * @param xuePoint     穴位坐标 [lat, lng]
 * @param mingTangCenter 明堂中心坐标 [lat, lng]
 * @returns 朝向角度（0=北，顺时针）
 */
export function calculateFacing(
  xuePoint: [number, number],
  mingTangCenter: [number, number],
): number {
  const dLat = mingTangCenter[0] - xuePoint[0];
  const dLng = mingTangCenter[1] - xuePoint[1];
  let bearing = Math.atan2(dLng, dLat) * 180 / Math.PI;
  if (bearing < 0) bearing += 360;
  return bearing;
}

/**
 * R10-5.3：多证据投票立向
 *
 * 综合水口方向、朝案山方位、明堂中心三个证据源，按置信度加权计算最终朝向。
 * 避免单一明堂中心找错导致系统性偏移。
 *
 * @param xuePoint 穴位坐标 [lat, lng]
 * @param evidences 证据源列表，每项 { facing, confidence, source }
 * @returns 加权融合后的朝向角度（0=北，顺时针）
 */
/**
 * 朝向投票（多候选朝向打分）。
 *
 * @unwired 已知未接线（B4849）：朝向由 `evaluateOrientation` 主链逐角度评估（B3308 两级细扫），
 * 投票式汇总未接任何入口。
 */
export function calculateFacingVoting(
  xuePoint: [number, number],
  evidences: Array<{ facing: number; confidence: number; source: string }>,
): number {
  if (evidences.length === 0) {
    // 无证据时默认朝南
    return 180;
  }

  // 角度加权平均（处理 0/360 环绕）
  let sinSum = 0;
  let cosSum = 0;
  let totalWeight = 0;

  for (const ev of evidences) {
    const rad = ev.facing * Math.PI / 180;
    sinSum += Math.sin(rad) * ev.confidence;
    cosSum += Math.cos(rad) * ev.confidence;
    totalWeight += ev.confidence;
  }

  if (totalWeight === 0) return 180;

  let avgRad = Math.atan2(sinSum / totalWeight, cosSum / totalWeight);
  let avgDeg = avgRad * 180 / Math.PI;
  if (avgDeg < 0) avgDeg += 360;

  return avgDeg;
}

/**
 * 坐向 = 朝向的反方向
 * @param facing 朝向角度
 * @returns 坐山角度
 */
export function calculateSitting(facing: number): number {
  return (facing + 180) % 360;
}

// ═══════════════════════════════════════════
// 明堂分析
// ═══════════════════════════════════════════

/**
 * 明堂分析（四象围合形成的实际区域）
 *
 * 改进点：
 * 1. 明堂中心不再简单取正前方固定偏移，而是在穴位前方、青龙白虎之间的
 *    平坦低洼区域中搜索最佳位置。
 * 2. 开阔度评估改为：明堂中心前方扇形（±60度）区域内，高差<10m的像素占比。
 */
export function analyzeMingTang(
  dem: DEMGrid,
  center: [number, number],
  facing: number,
  fourSymbols?: FourSymbols,
): MingTangFeature & { innerArea: number; outerArea: number; slopeAvg: number; resolved: boolean } {
  const [cc, cr] = coordToGrid(dem, center[0], center[1]);
  const centerElev = getElevation(dem, cc, cr);

  if (isNaN(centerElev)) {
    /**
     * B4434 —— `resolved:false` 表示**真的没算**（DEM 无效）。
     * 此前"未解析"只能靠 `innerArea/outerArea/openness` 全为 0 来**猜**，
     * 而这三项在 DEM 有效时**总是有值**（`fanTotal` 恒 > 0）⇒
     * **"前方 ±45° 200m 内一处平缓都没有"（openness 0 / area 0）被误当成"未解析"**，
     * 于是最坏的"零明堂"反而逃过硬否决（武夷山 0/90/270/315 实得 69–86 分）。
     */
    return { area: 0, shape: '无', openness: 0, innerArea: 0, outerArea: 0, slopeAvg: 0, center: null, resolved: false };
  }

  // 在青龙白虎之间搜索最佳明堂中心
  const [mtCol, mtRow] = findMingTangCenter(dem, cc, cr, facing, centerElev, fourSymbols);

  return analyzeMingTangAtCenter(dem, cc, cr, mtCol, mtRow, centerElev, facing);
}

/**
 * R10-5.3：搜索明堂中心（增强版）
 *
 * 搜索范围：朝向 ±60度，距离 50-300m（随 DEM 分辨率自适应）
 * 评分标准：该点周围小范围内坡度<5° 且相对穴位高差<10m 的像素比例最高者
 * 约束：候选点需在青龙白虎砂之间（fourSymbols 夹逼）
 * 内明堂：穴位前方50-100m，外明堂：100-300m
 */
function findMingTangCenter(
  dem: DEMGrid,
  xueCol: number,
  xueRow: number,
  facing: number,
  xueElev: number,
  fourSymbols?: FourSymbols,
): [number, number] {
  const radFacing = facing * (Math.PI / 180);
  // 搜索范围随 DEM 分辨率自适应
  const minDistPx = Math.max(2, Math.round(50 / dem.resolution));
  const maxDistPx = Math.max(4, Math.round(300 / dem.resolution));
  const searchRadiusPx = Math.max(2, Math.round(25 / dem.resolution));

  // 青龙白虎方位约束（如果 fourSymbols 可用）
  let leftBoundary = -Infinity; // 青龙方位角（度）
  let rightBoundary = Infinity; // 白虎方位角
  if (fourSymbols?.qinglong?.direction && fourSymbols?.baihu?.direction) {
    const qlAngle = fourSymbols.qinglong.direction; // 青龙方位（24山→度）
    const bhAngle = fourSymbols.baihu.direction;
    // 确保 left < right（处理跨越0°的情况）
    leftBoundary = Math.min(qlAngle, bhAngle);
    rightBoundary = Math.max(qlAngle, bhAngle);
  }

  let bestCol = Math.round(xueCol + Math.sin(radFacing) * minDistPx);
  let bestRow = Math.round(xueRow - Math.cos(radFacing) * minDistPx);
  let bestFlatness = -1;

  for (let dist = minDistPx; dist <= maxDistPx; dist += 2) {
    for (let offsetDeg = -60; offsetDeg <= 60; offsetDeg += 10) {
      const angle = ((facing + offsetDeg + 360) % 360) * (Math.PI / 180);
      const col = Math.round(xueCol + Math.sin(angle) * dist);
      const row = Math.round(xueRow - Math.cos(angle) * dist);
      if (col < 0 || col >= dem.width || row < 0 || row >= dem.height) continue;

      const elev = dem.data[row * dem.width + col];
      if (isNaN(elev) || elev > xueElev + 10) continue; // 明堂宜低平

      // 青龙白虎夹逼约束：候选点方位角应在青龙白虎之间
      if (fourSymbols?.qinglong?.direction != null && fourSymbols?.baihu?.direction != null) {
        const pointAngle = bearingBetween(dem, xueCol, xueRow, col, row);
        if (pointAngle < leftBoundary || pointAngle > rightBoundary) continue;
      }

      // 局部平坦度：searchRadiusPx 范围内坡度<5° 且高差<10m 的像素比例
      let flatCount = 0;
      let total = 0;
      for (let dr = -searchRadiusPx; dr <= searchRadiusPx; dr++) {
        for (let dc = -searchRadiusPx; dc <= searchRadiusPx; dc++) {
          const c = col + dc;
          const r = row + dr;
          if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) continue;
          const ne = dem.data[r * dem.width + c];
          if (isNaN(ne)) continue;
          total++;
          // 坡度约束：计算局部坡度
          const elevL = c > 0 ? dem.data[r * dem.width + (c - 1)] : NaN;
          const elevR = c < dem.width - 1 ? dem.data[r * dem.width + (c + 1)] : NaN;
          const elevT = r > 0 ? dem.data[(r - 1) * dem.width + c] : NaN;
          const elevB = r < dem.height - 1 ? dem.data[(r + 1) * dem.width + c] : NaN;
          if (!isNaN(elevL) && !isNaN(elevR) && !isNaN(elevT) && !isNaN(elevB)) {
            const dzdx = (elevR - elevL) / (2 * dem.resolution);
            const dzdy = (elevB - elevT) / (2 * dem.resolution);
            const slopeDeg = Math.atan(Math.sqrt(dzdx * dzdx + dzdy * dzdy)) * (180 / Math.PI);
            if (slopeDeg < 5 && Math.abs(ne - xueElev) < 10) flatCount++;
          } else if (Math.abs(ne - xueElev) < 10) {
            flatCount++; // 无邻域数据时仅用高差判定
          }
        }
      }
      if (total === 0) continue;
      const flatness = flatCount / total;

      // 优先选更前方（dist 更大）且更平坦的点，稍偏向正前方
      const centerBonus = 1 - Math.abs(offsetDeg) / 90;
      const score = flatness * 0.8 + (dist / maxDistPx) * 0.15 + centerBonus * 0.05;

      if (score > bestFlatness) {
        bestFlatness = score;
        bestCol = col;
        bestRow = row;
      }
    }
  }

  return [bestCol, bestRow];
}

/**
 * 在指定中心点执行明堂分析
 *
 * 开阔度 = 明堂中心前方 ±45度 扇形区域内，相对穴位高差 <10m 且坡度 <5° 的像素占比
 */
function analyzeMingTangAtCenter(
  dem: DEMGrid,
  xueCol: number,
  xueRow: number,
  mtCol: number,
  mtRow: number,
  xueElev: number,
  facing: number,
): MingTangFeature & { innerArea: number; outerArea: number; slopeAvg: number; resolved: boolean } {
  const mtElev = getElevation(dem, mtCol, mtRow);
  const baseElev = isNaN(mtElev) ? xueElev : mtElev;

  // 开阔度评估：前方 ±45度 扇形区域，半径约 200m（外明堂范围）
  const fanRadiusPx = Math.max(5, Math.round(200 / dem.resolution));
  let fanTotal = 0;
  let fanFlat = 0;

  // 坡度统计（明堂区域）
  let slopeSum = 0;
  let slopeCount = 0;
  let innerFlatCount = 0;
  let outerFlatCount = 0;
  let innerTotal = 0;
  let outerTotal = 0;

  const innerRadiusPx = Math.max(2, Math.round(60 / dem.resolution));  // 内明堂 ~50-100m
  const outerRadiusPx = fanRadiusPx;

  for (let dr = -fanRadiusPx; dr <= fanRadiusPx; dr++) {
    for (let dc = -fanRadiusPx; dc <= fanRadiusPx; dc++) {
      const c = mtCol + dc;
      const r = mtRow + dr;
      if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) continue;

      const dx = c - mtCol;
      const dy = -(r - mtRow); // 行坐标向下为南，转为北向坐标
      const distPx = Math.sqrt(dx * dx + dy * dy);
      if (distPx > fanRadiusPx) continue;

      let angle = Math.atan2(dx, dy) * (180 / Math.PI);
      if (angle < 0) angle += 360;
      let diff = Math.abs(angle - facing);
      if (diff > 180) diff = 360 - diff;
      if (diff > 45) continue; // 仅统计前方 ±45度 扇形（更贴"明堂宜前方开阔"）

      const elev = getElevation(dem, c, r);
      if (isNaN(elev)) continue;

      // 坡度估算（用于开阔度判定和坡度统计）
      const elevL = getElevation(dem, c - 1, r);
      const elevR = getElevation(dem, c + 1, r);
      const elevT = getElevation(dem, c, r - 1);
      const elevB = getElevation(dem, c, r + 1);
      let slopeDeg = 0;
      if (!isNaN(elevL) && !isNaN(elevR) && !isNaN(elevT) && !isNaN(elevB)) {
        const dzdx = (elevR - elevL) / (2 * dem.resolution);
        const dzdy = (elevB - elevT) / (2 * dem.resolution);
        slopeDeg = Math.atan(Math.sqrt(dzdx * dzdx + dzdy * dzdy)) * (180 / Math.PI);
        slopeSum += slopeDeg;
        slopeCount++;
      }

      // 开阔度：相对穴位高差 <10m 且坡度 <5°（双重判定）
      fanTotal++;
      if (Math.abs(elev - xueElev) < 10 && slopeDeg < 5) fanFlat++;

      // 内/外明堂分区（相对明堂中心高差 <5m / <10m）
      if (distPx <= innerRadiusPx) {
        innerTotal++;
        if (Math.abs(elev - baseElev) < 5) innerFlatCount++;
      } else if (distPx <= outerRadiusPx) {
        outerTotal++;
        if (Math.abs(elev - baseElev) < 10) outerFlatCount++;
      }
    }
  }

  const openness = fanTotal > 0 ? Math.round((fanFlat / fanTotal) * 100) : 0;

  const areaPerCell = dem.resolution * dem.resolution;
  const innerArea = innerFlatCount * areaPerCell;
  const outerArea = outerFlatCount * areaPerCell;
  const area = innerArea + outerArea;
  const slopeAvg = slopeCount > 0 ? Math.round((slopeSum / slopeCount) * 10) / 10 : 0;

  const shape = determineMingTangShape(dem, mtCol, mtRow, outerRadiusPx, baseElev);

  // B2586：回传搜索出的明堂融聚中心（grid→经纬），供朝向层「穴→融聚处」连线口径使用
  const mtCenter = gridToCoord(dem, mtCol, mtRow);
  /**
   * B4434 —— `resolved` 显式表达"算过没有"：
   * DEM 有效且扇形内有可统计的像元（`fanTotal > 0`）即为已解析 —— 即便 `area/openness` 都是 0，
   * 那也是**结论**（前方全被挡），不是缺数据。
   */
  return { area, shape, openness, innerArea, outerArea, slopeAvg, center: mtCenter, resolved: fanTotal > 0 };
}

/** 判定明堂形态 */
function determineMingTangShape(
  dem: DEMGrid,
  centerC: number,
  centerR: number,
  radius: number,
  centerElev: number,
): string {
  // 检查四个方向的平坦范围
  const directions = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  const extents: number[] = [];

  for (const [dc, dr] of directions) {
    let extent = 0;
    for (let s = 1; s <= radius; s++) {
      const c = centerC + dc * s;
      const r = centerR + dr * s;
      if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) break;
      const elev = getElevation(dem, c, r);
      if (isNaN(elev) || Math.abs(elev - centerElev) > 10) break;
      extent = s;
    }
    extents.push(extent);
  }

  const avgExtent = extents.reduce((a, b) => a + b, 0) / extents.length;
  const variance = extents.reduce((a, b) => a + (b - avgExtent) ** 2, 0) / extents.length;

  if (avgExtent < 2) return '狭窄';
  if (variance < 4) return '圆形';
  if (Math.abs(extents[0] - extents[2]) < 3 && Math.abs(extents[1] - extents[3]) < 3) return '方形';
  return '不规则';
}

// ═══════════════════════════════════════════
// 五行山形分类
// ═══════════════════════════════════════════

/**
 * 五行山形分类（依据《地理人子须知》五星山形）
 *
 * 金形：圆润饱满，顶部圆滑，坡度均匀
 * 木形：直而高，如笋如笏，窄而陡
 * 水形：波浪起伏，顶部多个小峰连缀
 * 火形：尖锐陡峭，如笋卓笔，单点突出
 * 土形：方正平顶，顶部平坦，四周陡落
 */
export type WuxingShape = '金形' | '木形' | '水形' | '火形' | '土形';

/**
 * M2-T2.1：多尺度投票一致性置信度（spec §2.1：1 - 异票数/3）
 *
 * 三票全一致 → 1.0；一票异 → 2/3（<0.7 视为 conflict）；三票全异 → 1/3。
 * 空票返回 0。
 */
export function wuxingVoteConfidence(votes: WuxingShape[]): number {
  if (votes.length === 0) return 0;
  const counts = new Map<WuxingShape, number>();
  for (const v of votes) counts.set(v, (counts.get(v) ?? 0) + 1);
  const bestCount = Math.max(...counts.values());
  return 1 - (votes.length - bestCount) / votes.length;
}

/**
 * M2-T2.1：五星判形 + 多尺度投票一致性置信度。
 * shape 判定与 classifyMountainWuxing 完全一致（同一多尺度投票逻辑），
 * confidence = wuxingVoteConfidence(votes)。
 */
export function classifyMountainWuxingWithConfidence(
  dem: DEMGrid,
  peakCol: number,
  peakRow: number,
  sampleRadius: number = 3,
): { shape: WuxingShape; confidence: number } {
  // 多尺度采样投票：单尺度易受 DEM 噪声影响，在 r/2r/3r 三个半径各判一次取多数票，
  // 平票时取小半径（近峰顶形态更能代表星体本质）
  const votes: WuxingShape[] = [1, 2, 3].map(k =>
    classifyMountainWuxingSingle(dem, peakCol, peakRow, sampleRadius * k));
  const counts = new Map<WuxingShape, number>();
  for (const v of votes) counts.set(v, (counts.get(v) ?? 0) + 1);
  let best = votes[0];
  let bestCount = 0;
  for (const v of votes) {
    const c = counts.get(v)!;
    if (c > bestCount) { best = v; bestCount = c; }
  }
  return { shape: best, confidence: wuxingVoteConfidence(votes) };
}

/**
 * 基于 DEM 对山峰进行五行形态分类
 *
 * @param dem         DEM 网格
 * @param peakCol     山峰网格列坐标
 * @param peakRow     山峰网格行坐标
 * @param sampleRadius 采样半径（像素）
 * @returns 五行山形类型
 */
export function classifyMountainWuxing(
  dem: DEMGrid,
  peakCol: number,
  peakRow: number,
  sampleRadius: number = 3,
): WuxingShape {
  return classifyMountainWuxingWithConfidence(dem, peakCol, peakRow, sampleRadius).shape;
}

/** 单尺度五行判形（供多尺度投票调用） */
function classifyMountainWuxingSingle(
  dem: DEMGrid,
  peakCol: number,
  peakRow: number,
  sampleRadius: number,
): WuxingShape {
  const peakElev = getElevation(dem, peakCol, peakRow);
  if (isNaN(peakElev)) return '土形';

  // 采样8方向高程差
  const dirs = [
    [1, 0], [1, 1], [0, 1], [-1, 1],
    [-1, 0], [-1, -1], [0, -1], [1, -1],
  ];
  const diffs: number[] = [];
  for (const [dc, dr] of dirs) {
    const e = getElevation(dem, peakCol + dc * sampleRadius, peakRow + dr * sampleRadius);
    diffs.push(isNaN(e) ? 0 : peakElev - e);
  }

  // 外围采样（检测是否有波浪起伏）
  const outerDiffs: number[] = [];
  for (const [dc, dr] of dirs) {
    const e1 = getElevation(dem, peakCol + dc * sampleRadius, peakRow + dr * sampleRadius);
    const e2 = getElevation(dem, peakCol + dc * sampleRadius * 2, peakRow + dr * sampleRadius * 2);
    if (!isNaN(e1) && !isNaN(e2)) {
      outerDiffs.push(e1 - e2); // 外围坡度变化
    } else {
      outerDiffs.push(0);
    }
  }

  const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const variance = diffs.reduce((a, b) => a + (b - avg) ** 2, 0) / diffs.length;
  const stdDev = Math.sqrt(variance);
  const maxDiff = Math.max(...diffs);
  const minDiff = Math.min(...diffs);

  // 检测顶部平坦度（土形特征）
  const flatCount = diffs.filter(d => Math.abs(d) < 3).length;

  // 检测波浪起伏（水形特征）：外围方向上有升有降
  const waveCount = outerDiffs.filter((d, i) => {
    const next = outerDiffs[(i + 1) % outerDiffs.length];
    return (d > 2 && next < -2) || (d < -2 && next > 2);
  }).length;

  // 五行分类规则
  if (flatCount >= 4 && avg > 5) return '土形'; // 平顶多方正
  if (waveCount >= 3) return '水形'; // 波浪起伏
  if (minDiff > 10 && stdDev < 5 && avg > 15) return '火形'; // 尖锐单突
  if (avg > 20 && maxDiff - minDiff < 10 && stdDev < 8) return '木形'; // 直而高，均匀
  if (stdDev < 6 && avg > 5) return '金形'; // 圆润均匀
  if (avg < 3) return '土形'; // 平缓归土
  return '金形'; // 默认归金形
}

/**
 * 山体范围划定（基于局部地形分水岭）
 *
 * 从峰顶向8方向追踪坡度下降直到遇到反向坡（山谷）或超出范围，
 * 返回山体大致边界半径（米）和面积估计。
 */
export function delineateMountainRange(
  dem: DEMGrid,
  peakCol: number,
  peakRow: number,
): { radiusMeters: number; areaM2: number; boundary: [number, number][] } {
  const peakElev = getElevation(dem, peakCol, peakRow);
  if (isNaN(peakElev)) return { radiusMeters: 0, areaM2: 0, boundary: [] };

  const dirs = [
    [1, 0], [1, 1], [0, 1], [-1, 1],
    [-1, 0], [-1, -1], [0, -1], [1, -1],
  ];
  const boundary: [number, number][] = [];
  let sumRadius = 0;

  /**
   * B4858b —— **追踪上限必须与网格尺寸同量纲**（B4439 口径）。
   *
   * 原实现硬编码 `s <= 50`：在 100×100 / 10m 的 DEM（≈1km 见方）上，
   * 峰顶居中时"中心到边"只有 40–50 格 ⇒ **负方向必然越界** ⇒ 8 方向只剩 5 个
   * ⇒ 恰好撞上"有效方向 <6 ⇒ 不产出"的新判据 ⇒ **真机上永远拿不到半径**（本批实测 `dirs=5`）。
   *
   * 改为按 `min(width,height) * 0.35` 取上限（夹 8–50）：
   * 100×100 ⇒ 35 格（±350m，真机 8/8 方向都在界内）；198×198 ⇒ 50 格（保持原行为，封顶）。
   */
  const maxSteps = Math.max(8, Math.min(50, Math.round(Math.min(dem.width, dem.height) * 0.35)));

  for (const [dc, dr] of dirs) {
    let prevElev = peakElev;
    let found = false;
    for (let s = 1; s <= maxSteps; s++) {
      const c = peakCol + dc * s;
      const r = peakRow + dr * s;
      const elev = getElevation(dem, c, r);
      if (isNaN(elev)) break;

      // 检测山谷：高程开始上升（反向坡）
      if (s > 2 && elev > prevElev + 2) {
        const pos = gridToCoord(dem, c, r);
        boundary.push(pos);
        sumRadius += s * dem.resolution;
        found = true;
        break;
      }
      prevElev = elev;
    }
    if (!found) {
      // 未找到山谷，取最大距离（B4858b：用 maxSteps，不用硬编码 50）
      const c = peakCol + dc * maxSteps;
      const r = peakRow + dr * maxSteps;
      if (c >= 0 && c < dem.width && r >= 0 && r < dem.height) {
        boundary.push(gridToCoord(dem, c, r));
        sumRadius += maxSteps * dem.resolution;
      }
    }
  }

  /**
   * B4858 —— **分母不足时不给半径**。
   *
   * 8 个方向各自独立追踪；峰顶靠近 bbox 边缘时，越界方向**不会 push 边界**
   * （`if (c >= 0 && c < dem.width ...)`），于是 `avgRadius` 变成"只剩几个方向的平均"——
   * 例如只有 2 个方向出界内，另 6 个越界 ⇒ 半径偏小一大截，而调用方看不出"这是半个山"。
   *
   * 判据：**有效方向 < 6/8 ⇒ 视为未测得**（返回 0，调用方据此不产出字段）。
   * 同族：B4413（坐标可疑性）/B4422（n=1 不给结论）/B4164–B4169（相对判据必须写清分母）。
   */
  if (boundary.length < 6) {
    // B4858b：**保留 boundary 供诊断**（原实现清空后，"为什么是 0"只能靠猜）
    return { radiusMeters: 0, areaM2: 0, boundary };
  }
  const avgRadius = sumRadius / boundary.length;
  const areaM2 = Math.PI * avgRadius * avgRadius;

  return { radiusMeters: Math.round(avgRadius), areaM2: Math.round(areaM2), boundary };
}

// ═══════════════════════════════════════════
// 辅助：扇形峰值搜索 / 山体形态分析 / 局部坡度
// ═══════════════════════════════════════════

/** 扇形搜索命中的峰值 */
interface FanPeak {
  col: number;
  row: number;
  elev: number;
  distance: number; // 米
  bearing: number;   // 从中心到峰的方位角（0=北，顺时针）
}

/**
 * 在以 centerDirDeg 为中轴的扇形区域内搜索最高峰
 * @param halfAngleDeg 半张角（度），搜索范围为 centerDirDeg ± halfAngleDeg
 * @param minMeters/maxMeters 搜索距离范围（米）
 * @param minRelHeight 相对中心最低高差（米），低于此值忽略
 */
function searchPeakInFan(
  dem: DEMGrid,
  centerCol: number,
  centerRow: number,
  centerElev: number,
  centerDirDeg: number,
  halfAngleDeg: number,
  minMeters: number,
  maxMeters: number,
  minRelHeight: number,
): FanPeak | null {
  const minStep = Math.max(1, Math.round(minMeters / dem.resolution));
  const maxStep = Math.round(maxMeters / dem.resolution);
  const angleStep = Math.max(5, Math.round(halfAngleDeg / 6));

  let best: FanPeak | null = null;

  for (let dist = minStep; dist <= maxStep; dist += 2) {
    for (let offDeg = -halfAngleDeg; offDeg <= halfAngleDeg; offDeg += angleStep) {
      const dir = ((centerDirDeg + offDeg + 360) % 360) * (Math.PI / 180);
      const c = Math.round(centerCol + Math.sin(dir) * dist);
      const r = Math.round(centerRow - Math.cos(dir) * dist);
      if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) continue;

      const elev = getElevation(dem, c, r);
      if (isNaN(elev)) continue;
      if (elev - centerElev < minRelHeight) continue;

      const distM = dist * dem.resolution;
      const bearing = bearingBetween(dem, centerCol, centerRow, c, r);
      if (!best || elev > best.elev) {
        best = { col: c, row: r, elev, distance: distM, bearing };
      }
    }
  }
  return best;
}

/** 山体形态度量 */
interface PeakShapeMetrics {
  /** 圆润/方正/尖锐（不含"平缓"，平缓由调用方按相对高差判定） */
  shape: '圆润' | '方正' | '尖锐';
  stdDev: number;      // 8 邻域高差标准差（米）
  equalCount: number;  // 与峰顶高差<3m 的邻域点数
  maxDiff: number;     // 最大单侧落差（米）
  minDiff: number;     // 最小单侧落差（米）
  avgDiff: number;     // 平均落差（米）
}

/**
 * 分析山峰形态（圆润/方正/尖锐）
 * 采样峰顶周围 8 个方向的高程差，依据《地理人子须知》五星山形简化分类
 * - 圆润：邻域高差均匀、梯度平滑（金形/水形）
 * - 方正：有明确平顶区域（土形）
 * - 尖锐：顶部单点突出、梯度突变（火形/木形）
 */
function analyzePeakShape(
  dem: DEMGrid,
  peakCol: number,
  peakRow: number,
  sampleRadius: number,
): PeakShapeMetrics {
  // 多尺度投票：shape 在 r/2r/3r 三个半径各判一次取多数票（平票取小半径），
  // 数值指标仍取基准半径结果，调用方阈值语义不变
  const results = [1, 2, 3].map(k =>
    analyzePeakShapeSingle(dem, peakCol, peakRow, Math.max(1, sampleRadius * k)));
  const counts = new Map<PeakShapeMetrics['shape'], number>();
  for (const r of results) counts.set(r.shape, (counts.get(r.shape) ?? 0) + 1);
  let votedShape = results[0].shape;
  let bestCount = 0;
  for (const r of results) {
    const c = counts.get(r.shape)!;
    if (c > bestCount) { votedShape = r.shape; bestCount = c; }
  }
  return { ...results[0], shape: votedShape };
}

/** 单尺度山峰形态分析（供多尺度投票调用） */
function analyzePeakShapeSingle(
  dem: DEMGrid,
  peakCol: number,
  peakRow: number,
  sampleRadius: number,
): PeakShapeMetrics {
  const peakElev = getElevation(dem, peakCol, peakRow);
  if (isNaN(peakElev)) {
    return { shape: '圆润', stdDev: 0, equalCount: 0, maxDiff: 0, minDiff: 0, avgDiff: 0 };
  }

  const directions = [
    [1, 0], [1, 1], [0, 1], [-1, 1],
    [-1, 0], [-1, -1], [0, -1], [1, -1],
  ];
  const diffs: number[] = [];
  let equalCount = 0;

  for (const [dc, dr] of directions) {
    const e = getElevation(dem, peakCol + dc * sampleRadius, peakRow + dr * sampleRadius);
    if (isNaN(e)) {
      diffs.push(0);
      continue;
    }
    const diff = peakElev - e;
    diffs.push(diff);
    if (Math.abs(diff) < 3) equalCount++;
  }

  const avg = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const variance = diffs.reduce((a, b) => a + (b - avg) ** 2, 0) / diffs.length;
  const stdDev = Math.sqrt(variance);
  const maxDiff = Math.max(...diffs);
  const minDiff = Math.min(...diffs);

  // 分类：单点突出(>10m 于全部邻域) → 尖锐；明确平顶 → 方正；梯度均匀 → 圆润
  let shape: PeakShapeMetrics['shape'];
  if (minDiff > 10 && equalCount <= 1) {
    shape = '尖锐';
  } else if (equalCount >= 3) {
    shape = '方正';
  } else if (stdDev < 3) {
    shape = '圆润';
  } else {
    shape = '圆润';
  }

  return { shape, stdDev, equalCount, maxDiff, minDiff, avgDiff: avg };
}

/**
 * 计算某点的局部最大坡度（度），取 8 邻域中最陡下降方向
 */
function computeLocalMaxSlope(dem: DEMGrid, col: number, row: number): number {
  const elev = getElevation(dem, col, row);
  if (isNaN(elev)) return 0;
  const dcArr = [1, 1, 0, -1, -1, -1, 0, 1];
  const drArr = [0, 1, 1, 1, 0, -1, -1, -1];
  let maxSlope = 0;
  for (let d = 0; d < 8; d++) {
    const ne = getElevation(dem, col + dcArr[d], row + drArr[d]);
    if (isNaN(ne)) continue;
    const dist = (d % 2 === 0) ? dem.resolution : dem.resolution * Math.SQRT2;
    const drop = (elev - ne) / dist;
    const slopeDeg = Math.atan(drop) * (180 / Math.PI);
    if (slopeDeg > maxSlope) maxSlope = slopeDeg;
  }
  return maxSlope;
}

// ═══════════════════════════════════════════
// 乐山识别（P0 完整实现）
// ═══════════════════════════════════════════

/**
 * 乐山识别 - 穴位后方可倚靠的山体
 * 依据：《地理人子须知》"乐山者，穴后之山也，如人坐之有所倚者"
 *
 * 位置：穴位后方（坐向反方向）±60°范围
 * 距离：100-500m
 * 高度：高于穴位 10-80m（不宜过高压穴，不宜过低无力）
 * 形态：圆润饱满为上，方正端庄次之，尖锐为差
 *
 * 返回类型为 MountainFeature 的超集：既含本任务要求的富信息字段
 * （found/relativeHeight/elevation/quality/description），又保留 direction/height/
 * position/distance/shape/score 等兼容字段，供现有 UI（FengshuiYinPanel/TerrainMap）消费。
 */
export interface LeShanResult {
  // === 任务要求的富信息字段 ===
  found: boolean;
  relativeHeight?: number; // 相对穴位高差（米）
  elevation?: number;       // 山峰绝对高程（米）
  distance?: number;        // 与穴位距离（米）
  quality: '上吉' | '中吉' | '次吉' | '无乐山';
  shape?: '圆润' | '方正' | '尖锐' | '平缓';
  description: string;
  // === 兼容现有 UI/地图消费的 MountainFeature 字段（found=true 时存在）===
  name?: string;
  direction?: string;        // 二十四山方位
  height?: number;           // = relativeHeight（兼容旧字段）
  position?: [number, number]; // [lat, lng]
  score?: number;            // 综合评分 0-100
}

export function findLeShan(
  dem: DEMGrid,
  xueCoord: [number, number],
  facing: number,
): LeShanResult {
  const backAngle = (facing + 180) % 360;
  const [xueCol, xueRow] = coordToGrid(dem, xueCoord[0], xueCoord[1]);
  const xueElev = getElevation(dem, xueCol, xueRow);
  if (isNaN(xueElev)) {
    return { found: false, quality: '无乐山', description: '穴位高程无效，无法识别乐山' };
  }

  // 1. 后方 ±60°、100-500m 搜索最高峰，要求高于穴位至少 5m
  const peak = searchPeakInFan(dem, xueCol, xueRow, xueElev, backAngle, 60, 100, 500, 5);
  if (!peak) {
    return {
      found: false,
      quality: '无乐山',
      description: '穴后±60°、100-500m 范围内未发现可倚靠之山，穴后空虚无乐山',
    };
  }

  const relativeHeight = peak.elev - xueElev;
  const sampleRadius = Math.max(1, Math.round(20 / dem.resolution)); // 约 20m 采样半径
  const metrics = analyzePeakShape(dem, peak.col, peak.row, sampleRadius);

  // 4. 高度评估：高差<10m → 无力，视为无乐山（平缓）
  if (relativeHeight < 10) {
    return {
      found: false,
      relativeHeight: Math.round(relativeHeight),
      elevation: Math.round(peak.elev),
      distance: Math.round(peak.distance),
      quality: '无乐山',
      shape: '平缓',
      description: `穴后发现山体但高差仅 ${Math.round(relativeHeight)}m（<10m），乐山过低无力，如《地理人子须知》所云"乐低则力微"`,
    };
  }

  // 形态定品：圆润=上吉，方正=中吉，尖锐=次吉
  let quality: LeShanResult['quality'];
  if (metrics.shape === '圆润') {
    quality = '上吉';
  } else if (metrics.shape === '方正') {
    quality = '中吉';
  } else {
    quality = '次吉';
  }

  // 高度评分：10-40m 最优(+15)，40-80m 可接受(+10)，>80m 压穴(+5)
  let heightScore: number;
  let heightNote: string;
  if (relativeHeight <= 40) {
    heightScore = 15;
    heightNote = '高度适宜';
  } else if (relativeHeight <= 80) {
    heightScore = 10;
    heightNote = '略高但可倚';
  } else {
    heightScore = 5;
    heightNote = '乐山过高，有压穴之嫌';
  }

  // 形态评分：圆润 90、方正 75、尖锐 60
  const shapeScore = metrics.shape === '圆润' ? 90 : metrics.shape === '方正' ? 75 : 60;
  const score = Math.min(100, Math.round((heightScore / 15) * 50 + (shapeScore / 100) * 50));

  const pos = gridToCoord(dem, peak.col, peak.row);
  const shapeDesc =
    metrics.shape === '圆润' ? '圆润饱满' :
    metrics.shape === '方正' ? '方正端庄' : '尖锐欠和';

  return {
    found: true,
    name: '乐山',
    direction: degreeToMountain(peak.bearing),
    height: Math.round(relativeHeight),
    relativeHeight: Math.round(relativeHeight),
    elevation: Math.round(peak.elev),
    distance: Math.round(peak.distance),
    shape: metrics.shape,
    position: pos,
    score,
    quality,
    description: `穴后${degreeToMountain(peak.bearing)}方约 ${Math.round(peak.distance)}m 处有乐山，相对高差 ${Math.round(relativeHeight)}m，形态${shapeDesc}，${heightNote}。品第：${quality}`,
  };
}

// ═══════════════════════════════════════════
// 鬼山识别（P0 完整实现）
// ═══════════════════════════════════════════

/**
 * 鬼山识别 - 穴后凶险山体
 * 依据：《葬书》"穴后有鬼者，主退败"
 *
 * 位置：穴位正后方±30°范围
 * 距离：50-300m（紧贴穴后为凶）
 * 特征：尖锐、陡峭、形如刀劈
 */
export interface GuiShanResult {
  // === 任务要求的富信息字段 ===
  found: boolean;
  elevation?: number;
  distance?: number;
  severity: '无鬼山' | '轻微' | '中等' | '严重';
  description: string;
  // === 兼容现有 UI/地图消费的 MountainFeature 字段（found=true 时存在）===
  name?: string;
  direction?: string;
  height?: number;
  shape?: '圆润' | '方正' | '尖锐';
  position?: [number, number];
  score?: number;
}

export function findGuiShan(
  dem: DEMGrid,
  xueCoord: [number, number],
  facing: number,
): GuiShanResult {
  const backAngle = (facing + 180) % 360;
  const [xueCol, xueRow] = coordToGrid(dem, xueCoord[0], xueCoord[1]);
  const xueElev = getElevation(dem, xueCol, xueRow);
  if (isNaN(xueElev)) {
    return { found: false, severity: '无鬼山', description: '穴位高程无效，无法识别鬼山' };
  }

  // 1. 搜索穴后±30°、50-300m
  const peak = searchPeakInFan(dem, xueCol, xueRow, xueElev, backAngle, 30, 50, 300, 5);
  if (!peak) {
    return {
      found: false,
      severity: '无鬼山',
      description: '穴后正后方±30°、50-300m 范围内无明显高耸山体，无鬼山之患',
    };
  }

  const relativeHeight = peak.elev - xueElev;
  // 鬼山须有一定高差方为凶
  if (relativeHeight < 20) {
    const pos = gridToCoord(dem, peak.col, peak.row);
    return {
      found: false,
      elevation: Math.round(peak.elev),
      distance: Math.round(peak.distance),
      position: pos,
      severity: '无鬼山',
      description: `穴后山体高差仅 ${Math.round(relativeHeight)}m（<20m），形柔势缓，不构成鬼山之凶`,
    };
  }

  // 2. 识别"凶险形态"：陡峭、刀劈、压穴
  const sampleRadius = Math.max(1, Math.round(20 / dem.resolution));
  const metrics = analyzePeakShape(dem, peak.col, peak.row, sampleRadius);
  const maxSlope = computeLocalMaxSlope(dem, peak.col, peak.row);
  const steep = maxSlope > 35; // 坡度>35° = 陡峭
  const knifeCut = metrics.maxDiff - metrics.minDiff > 20 && metrics.maxDiff > 30; // 一侧急剧下降 = 刀劈形
  const pressing = peak.distance < 100 && relativeHeight > 30; // 距离<100m 且高差>30m = 压穴

  // 3. 严重度评估
  let severity: GuiShanResult['severity'];
  if (peak.distance < 100 && steep && relativeHeight > 50) {
    severity = '严重';
  } else if (peak.distance < 200 && (steep || knifeCut)) {
    severity = '中等';
  } else {
    severity = '轻微';
  }

  const pos = gridToCoord(dem, peak.col, peak.row);
  const features: string[] = [];
  if (steep) features.push(`陡峭(坡度${Math.round(maxSlope)}°)`);
  if (knifeCut) features.push('形如刀劈');
  if (pressing) features.push('逼近压穴');
  const featureText = features.length > 0 ? features.join('、') : '形态尚缓';

  // 鬼山评分：越凶越低分（严重=20，中等=40，轻微=60）
  const severityScore = severity === '严重' ? 20 : severity === '中等' ? 40 : 60;

  return {
    found: true,
    name: '鬼山',
    direction: degreeToMountain(peak.bearing),
    height: Math.round(relativeHeight),
    elevation: Math.round(peak.elev),
    distance: Math.round(peak.distance),
    shape: metrics.shape,
    position: pos,
    score: severityScore,
    severity,
    description: `穴后正后方约 ${Math.round(peak.distance)}m 处有山体，相对高差 ${Math.round(relativeHeight)}m，${featureText}。依《葬书》"穴后有鬼者主退败"，定为${severity}鬼山`,
  };
}

// ═══════════════════════════════════════════
// 案朝山层级识别（P1）
// ═══════════════════════════════════════════

/**
 * 案朝山层级识别
 * 依据：《雪心赋》"近案如几案，远朝如臣朝君"
 *
 * 按距离分层搜索前方 ±30° 范围内的山体：
 *   近案: 50-150m, 高差 5-30m, 圆润为上(90), 方正次之(75)
 *   中案: 150-500m, 高差 10-60m
 *   远朝: 500-1500m, 高差 30-200m
 */
export interface MountainLayer {
  type: '近案' | '中案' | '远朝';
  distance: number;       // 距离（米）
  elevation: number;       // 山峰高程（米）
  relativeHeight: number;  // 相对穴位高差（米）
  shape: '圆润' | '方正' | '尖峰' | '平缓';
  score: number;
}

export function analyzeMountainLayers(
  dem: DEMGrid,
  xueCoord: [number, number],
  facing: number,
): MountainLayer[] {
  const [xueCol, xueRow] = coordToGrid(dem, xueCoord[0], xueCoord[1]);
  const xueElev = getElevation(dem, xueCol, xueRow);
  if (isNaN(xueElev)) return [];

  const layers: { type: MountainLayer['type']; min: number; max: number; minH: number }[] = [
    { type: '近案', min: 50, max: 150, minH: 5 },
    { type: '中案', min: 150, max: 500, minH: 10 },
    { type: '远朝', min: 500, max: 1500, minH: 30 },
  ];

  const result: MountainLayer[] = [];
  const sampleRadius = Math.max(1, Math.round(20 / dem.resolution));

  for (const layer of layers) {
    // 各层独立搜索最高峰，minRelHeight 取该层下限的一半以容差
    const peak = searchPeakInFan(
      dem, xueCol, xueRow, xueElev, facing, 30, layer.min, layer.max,
      Math.max(3, layer.minH * 0.5),
    );
    if (!peak) continue;
    const relHeight = peak.elev - xueElev;
    if (relHeight < layer.minH * 0.5) continue;

    // 形态识别：圆润(标准差<3m) / 方正(≥3等高点) / 尖峰(单点突出>10m) / 平缓(高差<5m)
    let shape: MountainLayer['shape'];
    if (relHeight < 5) {
      shape = '平缓';
    } else {
      const metrics = analyzePeakShape(dem, peak.col, peak.row, sampleRadius);
      // 映射：尖锐 → 尖峰（案朝山层级用"尖峰"称谓）
      shape = metrics.shape === '尖锐' ? '尖峰' : metrics.shape;
    }

    // 评分：圆润最高(90)，方正次之(75)，尖峰(60)，平缓(40)
    const shapeScore =
      shape === '圆润' ? 90 :
      shape === '方正' ? 75 :
      shape === '尖峰' ? 60 : 40;

    result.push({
      type: layer.type,
      distance: Math.round(peak.distance),
      elevation: Math.round(peak.elev),
      relativeHeight: Math.round(relHeight),
      shape,
      score: shapeScore,
    });
  }

  return result;
}

// ═══════════════════════════════════════════
// 官鬼禽曜检测（R15-T1.7）
// ═══════════════════════════════════════════

/**
 * 官鬼禽曜检测 - 龙气余发四类
 * 依据：《葬书》"官鬼禽曜，四者皆气之馀"；《地理人子须知》"曜星如枪尖外发"
 *
 * 官星：穴前余气发露之峰（距穴 200-800m、相对高差≥10m、坡度缓≤35°），主出贵（官星拱照）
 * 鬼星：穴后撑托之峰（距穴 50-300m、相对高差≥10m），穴场有靠
 * 禽星：水口中低峰/石（水口 3×3 邻域内相对邻域均值高 3-15m、坡度缓≤30°），主镇水守口；
 *       区别于北辰（>15m 尖体）与罗星（下游独立高锋）
 * 曜星：龙虎砂外扬支脚（砂级龙脉末端点，距穴≥50m），砂尖如枪，贵气外露
 *
 * @returns 四类条目数组（按距穴距离升序）
 */
export function detectGuanGuiQinYao(
  dem: DEMGrid,
  xueCoord: [number, number],
  facing: number,
  options: {
    /** 去水特征（水口位置取 path 末端，供禽星检测） */
    waterExit?: WaterFeature | null;
    /** 非主脉龙脉（branch+sand，供曜星末端外扬点检测；2026-08-29 候选池修复） */
    sandVeins?: { path: [number, number][] }[];
  } = {},
): GuanGuiQinYaoItem[] {
  const items: GuanGuiQinYaoItem[] = [];
  const [xueCol, xueRow] = coordToGrid(dem, xueCoord[0], xueCoord[1]);
  const xueElev = getElevation(dem, xueCol, xueRow);
  if (isNaN(xueElev)) return items;

  // 1. 官星：穴前 ±30°、200-800m 余气缓坡峰（余气不峻，故坡度≤35°）
  const guan = searchPeakInFan(dem, xueCol, xueRow, xueElev, facing, 30, 200, 800, 10);
  if (guan) {
    const slope = computeLocalMaxSlope(dem, guan.col, guan.row);
    if (slope <= 35) {
      items.push({
        kind: '官星',
        pos: gridToCoord(dem, guan.col, guan.row),
        distM: Math.round(guan.distance),
        desc: `穴前约 ${Math.round(guan.distance)}m 余气发露，相对高差 ${Math.round(guan.elev - xueElev)}m、坡度 ${Math.round(slope)}°。依《葬书》"官星者，穴前余气之山"，主出贵`,
      });
    }
  }

  // 2. 鬼星：穴后 ±30°、50-300m 撑托峰（与鬼山凶险判定不同，此处取撑托吉义）
  const backAngle = (facing + 180) % 360;
  const gui = searchPeakInFan(dem, xueCol, xueRow, xueElev, backAngle, 30, 50, 300, 10);
  if (gui) {
    items.push({
      kind: '鬼星',
      pos: gridToCoord(dem, gui.col, gui.row),
      distM: Math.round(gui.distance),
      desc: `穴后约 ${Math.round(gui.distance)}m 有撑托之峰，相对高差 ${Math.round(gui.elev - xueElev)}m。依《葬书》"鬼星者，穴后撑托之山"，穴场有靠`,
    });
  }

  // 3. 禽星：水口中低峰/石（水口 3×3 邻域内低峰，相对邻域均值高 3-15m、坡度缓）
  const waterExit = options.waterExit;
  if (waterExit?.path && waterExit.path.length > 0) {
    const gate = waterExit.path[waterExit.path.length - 1];
    const [gc, gr] = coordToGrid(dem, gate[0], gate[1]);
    let bestQin: { col: number; row: number; rel: number; slope: number } | null = null;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const c = gc + dc;
        const r = gr + dr;
        if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) continue;
        const elev = getElevation(dem, c, r);
        if (isNaN(elev)) continue;
        // 邻域均值（3×3 含自身）
        let sum = 0;
        let cnt = 0;
        for (let dr2 = -1; dr2 <= 1; dr2++) {
          for (let dc2 = -1; dc2 <= 1; dc2++) {
            const e2 = getElevation(dem, c + dc2, r + dr2);
            if (!isNaN(e2)) {
              sum += e2;
              cnt++;
            }
          }
        }
        const mean = sum / Math.max(1, cnt);
        const rel = elev - mean;
        const slope = computeLocalMaxSlope(dem, c, r);
        if (rel >= 3 && rel <= 15 && slope <= 30 && (!bestQin || rel > bestQin.rel)) {
          bestQin = { col: c, row: r, rel, slope };
        }
      }
    }
    if (bestQin) {
      const pos = gridToCoord(dem, bestQin.col, bestQin.row);
      const distM = Math.round(gridDistance(dem, xueCol, xueRow, bestQin.col, bestQin.row));
      items.push({
        kind: '禽星',
        pos,
        distM,
        desc: `水口处有中低峰/石，高出水面约 ${Math.round(bestQin.rel)}m、坡度 ${Math.round(bestQin.slope)}°。依《葬书》"禽星者，水口之石"，主镇水守口`,
      });
    }
  }

  // 4. 曜星：龙虎砂外扬支脚（非主脉末端点）——四重门控（2026-08-28，候选池 2026-08-29 修复）
  // 古法依据：《葬书》"曜星者，龙虎砂之尖"、《地理人子须知》"曜星如枪尖外发"——曜星是
  // 龙虎砂外侧少数尖砂特起的贵征。候选池为非主脉（branch+sand）末端：
  // 原 filter(level==='sand') 在分级口径（strength>25 且 >150m 即 branch）下近似空，
  // 致曜星恒 0；泛滥风险由四重门控收敛（尖削度/距穴/去重/top4）。
  // 门控参数均为 developer_note 工程标定（形家几何规则，非古籍条文映射）：
  // ①尖削度（末端高出周边 5×5 环均值，对齐 sand_extended detectGuanYao sharpDrop>8 口径）
  // ②距穴上限（穴场近案贵征）③近距同向去重 ④按尖削度降序取 top
  const sandVeins = options.sandVeins ?? [];
  interface YaoCandidate { end: [number, number]; ec: number; er: number; distM: number; sharpness: number; bearing: number; }
  const yaoCandidates: YaoCandidate[] = [];
  for (const sv of sandVeins) {
    if (!sv.path || sv.path.length < 2) continue;
    const end = sv.path[sv.path.length - 1];
    const [ec, er] = coordToGrid(dem, end[0], end[1]);
    if (ec < 0 || ec >= dem.width || er < 0 || er >= dem.height) continue;
    const distM = Math.round(gridDistance(dem, xueCol, xueRow, ec, er));
    if (distM < 50 || distM > YAO_MAX_DIST_M) continue;
    // ①形态门控：末端尖削度 = 末端高程 − 周边 5×5 环（半径 2，排除中心格）均值；
    // 「枪尖外发」要求末端显著高出四周（不尖不立曜）
    const endElev = getElevation(dem, ec, er);
    if (isNaN(endElev)) continue;
    let ringSum = 0;
    let ringCnt = 0;
    for (let dr = -2; dr <= 2; dr++) {
      for (let dc = -2; dc <= 2; dc++) {
        if (dc === 0 && dr === 0) continue;
        const e2 = getElevation(dem, ec + dc, er + dr);
        if (!isNaN(e2)) {
          ringSum += e2;
          ringCnt++;
        }
      }
    }
    const sharpness = endElev - (ringCnt > 0 ? ringSum / ringCnt : endElev);
    if (sharpness < YAO_SHARP_DROP_M) continue;
    // 方位角（穴→末端，网格系：东=+c、北=−r）供去重同向判定
    const bearing = (Math.atan2(ec - xueCol, -(er - xueRow)) * 180 / Math.PI + 360) % 360;
    yaoCandidates.push({ end, ec, er, distM, sharpness, bearing });
  }
  // ③去重：近距（≤YAO_DEDUP_M）且同向（方位差 <YAO_DEDUP_BEARING_DEG）合并取最尖
  const yaoKept: YaoCandidate[] = [];
  for (const cand of yaoCandidates.sort((a, b) => a.distM - b.distM)) {
    const dupIdx = yaoKept.findIndex(k =>
      Math.abs(((cand.bearing - k.bearing + 540) % 360) - 180) < YAO_DEDUP_BEARING_DEG &&
      gridDistance(dem, cand.ec, cand.er, k.ec, k.er) <= YAO_DEDUP_M,
    );
    if (dupIdx < 0) {
      yaoKept.push(cand);
    } else if (cand.sharpness > yaoKept[dupIdx].sharpness) {
      // 同簇保留更尖者（古法「尖砂特起」，与 ④ 尖削度口径一致）
      yaoKept[dupIdx] = cand;
    }
  }
  // ④数量上限：按尖削度降序取 top YAO_MAX_COUNT
  yaoKept.sort((a, b) => b.sharpness - a.sharpness);
  for (const cand of yaoKept.slice(0, YAO_MAX_COUNT)) {
    items.push({
      kind: '曜星',
      pos: cand.end,
      distM: cand.distM,
      desc: `龙虎砂末端外扬支脚（距穴约 ${cand.distM}m、尖削度约 ${Math.round(cand.sharpness)}m）。依《葬书》"曜星者，龙虎砂之尖"、《人子须知》"曜星如枪尖外发"，尖砂特起贵气外露`,
    });
  }

  items.sort((a, b) => a.distM - b.distM);
  return items;
}
