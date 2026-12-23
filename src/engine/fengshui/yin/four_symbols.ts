/**
 * 阴宅形势引擎 — 四象判定
 *
 * 以穴位为中心，分析玄武（后）、朱雀（前）、
 * 青龙（左）、白虎（右）四象地形特征。
 */

import type { FourSymbols, SymbolFeature } from '../types.ts';
import type { DEMGrid } from './terrain.ts';
import {
  getElevation,
  coordToGrid,
  gridDistance,
  computeOpenness,
  bearingBetween,
} from './terrain.ts';

// ═══════════════════════════════════════════
// 环抱度评估
// ═══════════════════════════════════════════

/**
 * 评估青龙/白虎的环抱程度（古籍要求"环抱有情"）
 * 沿侧前方45度方向采样，检查是否有连续高地向穴位前方弯曲
 * @param dem       DEM 网格
 * @param _slope    坡度矩阵（保留参数供未来扩展，当前未使用）
 * @param xueCoord  穴位经纬度坐标
 * @param facing    朝向角度（0=北，顺时针）
 * @param side      左侧青龙 / 右侧白虎
 */
export function evaluateEmbrace(
  dem: DEMGrid,
  _slope: Float32Array | undefined,
  xueCoord: [number, number],
  facing: number,
  side: 'left' | 'right',
): number {
  const [xueCol, xueRow] = coordToGrid(dem, xueCoord[0], xueCoord[1]);
  const xueElev = dem.data[xueRow * dem.width + xueCol];
  if (isNaN(xueElev)) return 0;

  // 侧前方角度：青龙=左前45度，白虎=右前45度
  const sideAngle = side === 'left'
    ? (facing - 45 + 360) % 360
    : (facing + 45) % 360;
  const rad = sideAngle * Math.PI / 180;

  let score = 0;
  const maxSteps = Math.min(12, Math.floor(Math.min(dem.width, dem.height) / 4));

  for (let step = 1; step <= maxSteps; step++) {
    const col = Math.round(xueCol + Math.sin(rad) * step * 2);
    const row = Math.round(xueRow - Math.cos(rad) * step * 2);
    if (col < 0 || col >= dem.width || row < 0 || row >= dem.height) break;

    const elev = dem.data[row * dem.width + col];
    if (!isNaN(elev) && elev > xueElev + 3) {
      score += 7; // 侧方有高地
    }
  }

  return Math.min(100, score);
}

// ═══════════════════════════════════════════
// 四象分析主入口
// ═══════════════════════════════════════════

/**
 * 多距离带地形统计（近/中/远三层采样）
 * 用于四象分析中的高度对比和距离评分
 */
interface MultiDistanceStats {
  nearMaxHeight: number;   // 近处最大相对高度
  midMaxHeight: number;    // 中距离最大相对高度
  farMaxHeight: number;    // 远处最大相对高度
  nearAvgHeight: number;   // 近处平均相对高度
  midAvgHeight: number;    // 中距离平均相对高度
  bestDistance: number;    // 最佳高点距离
  bestHeight: number;      // 最佳高点相对高度
  peakCol: number;         // 最佳高点列
  peakRow: number;         // 最佳高点行
  peakElev: number;        // 最佳高点高程
}

/**
 * 多距离扇形采样：在近/中/远三个距离带上搜索最高点
 */
function multiDistanceSearch(
  dem: DEMGrid,
  centerCol: number,
  centerRow: number,
  startDeg: number,
  endDeg: number,
  nearRange: number,
  midRange: number,
  farRange: number,
): MultiDistanceStats {
  const centerElev = getElevation(dem, centerCol, centerRow);
  const result: MultiDistanceStats = {
    nearMaxHeight: 0, midMaxHeight: 0, farMaxHeight: 0,
    nearAvgHeight: 0, midAvgHeight: 0,
    bestDistance: 0, bestHeight: 0,
    peakCol: centerCol, peakRow: centerRow, peakElev: centerElev,
  };
  if (isNaN(centerElev)) return result;

  const angleSpan = ((endDeg - startDeg) % 360 + 360) % 360;
  const angleStep = Math.max(3, Math.min(12, Math.round(angleSpan / 10)));
  const steps = Math.max(1, Math.round(angleSpan / angleStep));

  let nearSum = 0, nearCount = 0, midSum = 0, midCount = 0;
  let bestElev = centerElev;

  for (let i = 0; i <= steps; i++) {
    const d = (startDeg + i * angleStep) % 360;
    const rad = d * (Math.PI / 180);
    const sinD = Math.sin(rad);
    const cosD = Math.cos(rad);
    const maxDist = Math.max(1, Math.round(farRange / dem.resolution));
    const distStep = Math.max(1, Math.round(maxDist / 25));

    for (let s = distStep; s <= maxDist; s += distStep) {
      const c = Math.round(centerCol + sinD * s);
      const r = Math.round(centerRow - cosD * s);
      if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) break;
      const elev = getElevation(dem, c, r);
      if (isNaN(elev)) continue;
      const relH = elev - centerElev;
      const distM = s * dem.resolution;

      // 分层统计
      if (distM <= nearRange) {
        if (relH > result.nearMaxHeight) result.nearMaxHeight = relH;
        nearSum += relH; nearCount++;
      } else if (distM <= midRange) {
        if (relH > result.midMaxHeight) result.midMaxHeight = relH;
        midSum += relH; midCount++;
      } else {
        if (relH > result.farMaxHeight) result.farMaxHeight = relH;
      }

      // 全局最佳
      if (elev > bestElev) {
        bestElev = elev;
        result.peakCol = c;
        result.peakRow = r;
        result.peakElev = elev;
        result.bestDistance = distM;
        result.bestHeight = relH;
      }
    }
  }

  result.nearAvgHeight = nearCount > 0 ? nearSum / nearCount : 0;
  result.midAvgHeight = midCount > 0 ? midSum / midCount : 0;
  return result;
}

/**
 * 以穴位为中心，分析四象（增强版：含多距离采样、高度对比、形态评估）
 *
 * 改进点：
 * 1. 多距离带采样（近/中/远）获取更丰富的地形信息
 * 2. 青龙白虎高度对比更精细化
 * 3. 玄武靠山多层级评估
 * 4. 朱雀前方开阔度多尺度评估
 * @param dem       DEM 网格
 * @param center    穴位经纬度坐标
 * @param facingDegree 朝向角度（0=北，顺时针）
 */
export function analyzeFourSymbols(
  dem: DEMGrid,
  center: [number, number],
  facingDegree: number,
): FourSymbols {
  const [cc, cr] = coordToGrid(dem, center[0], center[1]);

  // 玄武（后方 ±60°）
  const xuanwu = evaluateSymbolEnhanced(dem, cc, cr, [(facingDegree + 120) % 360, (facingDegree + 240) % 360], 500, '玄武');
  // 朱雀（前方 ±60°）—— 使用专门的朱雀评估逻辑
  const zhuque = evaluateZhuque(dem, cc, cr, facingDegree);
  // 青龙（左侧 60°-135°）
  const qinglong = evaluateSymbolEnhanced(dem, cc, cr, [(facingDegree - 135 + 360) % 360, (facingDegree - 60 + 360) % 360], 400, '青龙');
  // 白虎（右侧 60°-135°）
  const baihu = evaluateSymbolEnhanced(dem, cc, cr, [(facingDegree + 60) % 360, (facingDegree + 135) % 360], 400, '白虎');

  // 青龙白虎高度对比调整（青龙宜高于白虎）
  if (qinglong.height > 0 && baihu.height > 0) {
    const ratio = qinglong.height / baihu.height;
    if (ratio >= 1.0) {
      // 青龙高于白虎，吉
      qinglong.score = Math.min(100, qinglong.score + 10);
      qinglong.notes += '，龙强虎弱，吉';
    } else if (ratio >= 0.7) {
      // 青龙略低但差距不大，可接受
      qinglong.notes += '，龙虎均衡';
      baihu.notes += '，龙虎均衡';
    } else if (ratio < 0.5) {
      // 白虎过高，凶
      baihu.score = Math.max(0, baihu.score - 10);
      baihu.notes += '，白虎压青龙，凶';
    } else {
      // 白虎略高于青龙
      baihu.score = Math.max(0, baihu.score - 5);
      baihu.notes += '，白虎稍高于青龙';
      qinglong.score = Math.min(100, qinglong.score + 3);
      qinglong.notes += '，青龙稍弱';
    }
  }

  // 对称性约束
  {
    const maxS = Math.max(qinglong.score, baihu.score);
    const minS = Math.max(1, Math.min(qinglong.score, baihu.score));
    const ratio = maxS / minS;
    if (ratio > 2) {
      if (qinglong.score < baihu.score) {
        qinglong.score = Math.min(100, qinglong.score + 10);
        qinglong.notes += '，补偿对称性';
      } else {
        baihu.score = Math.min(100, baihu.score + 10);
        baihu.notes += '，补偿对称性';
      }
    }
  }

  // ── 环抱度评估 ──
  const qinglongEmbrace = evaluateEmbrace(dem, undefined, center, facingDegree, 'left');
  const baihuEmbrace = evaluateEmbrace(dem, undefined, center, facingDegree, 'right');
  const embraceBonus = (raw: number) => Math.min(15, Math.round(raw * 0.25));
  const qlBonus = embraceBonus(qinglongEmbrace);
  const bhBonus = embraceBonus(baihuEmbrace);
  if (qlBonus > 0) {
    qinglong.score = Math.min(100, qinglong.score + qlBonus);
    qinglong.notes += `，环抱度${qinglongEmbrace}(+${qlBonus})`;
  }
  if (bhBonus > 0) {
    baihu.score = Math.min(100, baihu.score + bhBonus);
    baihu.notes += `，环抱度${baihuEmbrace}(+${bhBonus})`;
  }

  // 四象古籍断语
  const scoringCriteria = {
    qinglong: [
      '《葬书》"青龙蟠蜒" — 青龙宜环抱有情',
      '《撼龙经》"左辅右弼生欢喜"',
    ],
    baihu: [
      '《葬书》"白虎驯服" — 白虎宜低顺，不宜高压',
      '《撼龙经》"前朝后案喜重重"',
    ],
    zhuque: [
      '《撼龙经》"贪狼顿笏耸前朝"',
      '《葬书》"势如万马，自天而下"',
    ],
    xuanwu: [
      '《葬书》"气乘风则散，界水则止"',
      '《撼龙经》"龙如美女步红罗"',
    ],
  };

  return { qinglong, baihu, zhuque, xuanwu, scoringCriteria };
}

// ═══════════════════════════════════════════
// 单个四象评估
// ═══════════════════════════════════════════

/**
 * 在扇形范围内搜索最高点
 * 角度按顺时针处理，支持跨 0° 的方位范围
 */
function searchPeakInSector(
  dem: DEMGrid,
  startCol: number,
  startRow: number,
  startDeg: number,
  endDeg: number,
  rangeMeters: number,
): [number, number, number] {
  let bestCol = startCol;
  let bestRow = startRow;
  let bestElev = getElevation(dem, startCol, startRow);

  const maxDist = Math.max(1, Math.round(rangeMeters / dem.resolution));
  const distStep = Math.max(1, Math.round(maxDist / 20));
  const angleSpan = ((endDeg - startDeg) % 360 + 360) % 360;
  const angleStep = Math.max(3, Math.min(12, Math.round(angleSpan / 10)));
  const steps = Math.max(1, Math.round(angleSpan / angleStep));

  for (let i = 0; i <= steps; i++) {
    const d = (startDeg + i * angleStep) % 360;
    const rad = d * (Math.PI / 180);
    const sinD = Math.sin(rad);
    const cosD = Math.cos(rad);
    for (let s = distStep; s <= maxDist; s += distStep) {
      const c = Math.round(startCol + sinD * s);
      const r = Math.round(startRow - cosD * s);
      if (c < 0 || c >= dem.width || r < 0 || r >= dem.height) break;
      const elev = getElevation(dem, c, r);
      if (!isNaN(elev) && elev > bestElev) {
        bestElev = elev;
        bestCol = c;
        bestRow = r;
      }
    }
  }

  return [bestCol, bestRow, isNaN(bestElev) ? 0 : bestElev];
}

/**
 * 计算扇形区域平均开阔度
 */
function computeOpennessSector(
  dem: DEMGrid,
  centerCol: number,
  centerRow: number,
  facingDegree: number,
  halfAngle: number,
  rangeMeters: number,
): number {
  const startDeg = (facingDegree - halfAngle + 360) % 360;
  const endDeg = (facingDegree + halfAngle) % 360;
  const angleSpan = ((endDeg - startDeg) % 360 + 360) % 360;
  const angleStep = Math.max(3, Math.min(15, Math.round(angleSpan / 5)));
  const steps = Math.max(1, Math.round(angleSpan / angleStep));

  let total = 0;
  let count = 0;
  for (let i = 0; i <= steps; i++) {
    const d = (startDeg + i * angleStep) % 360;
    total += computeOpenness(dem, centerCol, centerRow, d, rangeMeters) / 100;
    count++;
  }

  return count > 0 ? total / count : 0;
}

/**
 * 增强版单个四象评估（使用多距离带采样）
 *
 * 改进点：
 * 1. 近/中/远三层距离带采样，更丰富的地形信息
 * 2. 根据距离带分布给出更精确的评分
 * 3. 备注包含多层级信息
 *
 * @param dem       DEM 网格
 * @param centerCol 中心列
 * @param centerRow 中心行
 * @param directionRange 方位范围 [startDeg, endDeg]
 * @param range     搜索范围（米）
 * @param name      四象名称
 */
/**
 * B4423：砂峰显著性阈值（米）。`<=0` 表示关闭（沿用旧行为，所有起伏都算峰）。
 * 默认 3m —— Copernicus GLO-30 垂直精度约 ±4m，低于此值无法与噪声区分。
 */
function symbolMinProminenceM(): number {
  const n = Number(process.env.YIN_SYMBOL_MIN_PROMINENCE_M ?? 3);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function evaluateSymbolEnhanced(
  dem: DEMGrid,
  centerCol: number,
  centerRow: number,
  directionRange: [number, number],
  range: number,
  name: string,
): SymbolFeature {
  const centerElev = getElevation(dem, centerCol, centerRow);

  // 多距离带搜索（近=range*0.3, 中=range*0.6, 远=range）
  const nearRange = range * 0.3;
  const midRange = range * 0.6;
  const stats = multiDistanceSearch(
    dem, centerCol, centerRow,
    directionRange[0], directionRange[1],
    nearRange, midRange, range,
  );

  const relHeight = stats.bestHeight;
  const distance = stats.bestDistance;

  /**
   * B4423 —— **显著性下限**：低于 `symbolMinProminenceM()` 的"起伏"是 DEM 噪声，不是砂手。
   *
   * 现场（宋陵，平原）：`青龙 距离30m、高度 **0.07m**`、`白虎 30m、0.04m` ——
   * Copernicus GLO-30 的垂直精度约 **±4m**，7 厘米的"峰"完全不可分辨，
   * 但 `scoreSymbol()` 仍按"有砂 + 形态平岗"给出 56/46 分，`sand` 维度因此被噪声撑起来。
   *
   * 处置：低于阈值 ⇒ 按"**无明显砂峰**"处理（height 0 / distance 0 / shape '无'），
   * 并把这处的实测起伏写进 notes（**不静默**）。阈值 3m：高于 ±4m 噪声带的下沿，
   * 又不会把平原上真实的 3–5m 微高一刀切掉。`YIN_SYMBOL_MIN_PROMINENCE_M` 可调。
   */
  const sectorMaxRiseM = Math.max(stats.nearMaxHeight, stats.midMaxHeight, stats.farMaxHeight);
  const minProm = symbolMinProminenceM();
  if (!(relHeight >= minProm)) {
    const zero = { height: 0, distance: 0, shape: '无' as const, score: scoreSymbol(name, 0, 0, range, '无') };
    return {
      ...zero,
      sectorMaxRiseM: Math.round(sectorMaxRiseM * 10) / 10,
      notes: `${name}：无明显砂峰（实测起伏 ${relHeight.toFixed(2)}m，低于显著性阈值 ${minProm}m —— 在 ±4m 精度的 DEM 上不可分辨）`,
    };
  }

  // 形态判定
  const span = ((directionRange[1] - directionRange[0]) % 360 + 360) % 360;
  const midDirection = (directionRange[0] + span / 2) % 360;
  const shape = determineShape(dem, stats.peakCol, stats.peakRow, midDirection);

  // 评分（含多距离带因子）
  const baseScore = scoreSymbol(name, relHeight, distance, range, shape);
  // 多距离带加成：近处有护+5分，中层有靠+3分
  let bonus = 0;
  if (name === '玄武' && stats.nearMaxHeight > 5) bonus += 5; // 近处有靠山
  if ((name === '青龙' || name === '白虎') && stats.nearMaxHeight > 3 && stats.midMaxHeight > 5) bonus += 3;
  const score = Math.min(100, baseScore + bonus);

  // 多层级备注
  const notes = generateEnhancedNotes(name, relHeight, distance, score, stats);

  // B1405：回填砂峰实测方位角（搜索到异于穴点的峰值才填，供 sand_at_XX 条文 token）
  const direction = (stats.peakCol !== centerCol || stats.peakRow !== centerRow)
    ? Math.round(bearingBetween(dem, centerCol, centerRow, stats.peakCol, stats.peakRow))
    : undefined;

  return { height: relHeight, distance, shape, score, notes, direction, sectorMaxRiseM: Math.round(sectorMaxRiseM * 10) / 10 };
}

/**
 * 朱雀专项评估：前方宜开阔，有朝山则需距离适中
 */
function evaluateZhuque(
  dem: DEMGrid,
  centerCol: number,
  centerRow: number,
  facingDegree: number,
): SymbolFeature {
  const centerElev = getElevation(dem, centerCol, centerRow);

  // 搜索前方 ±60° 扇形范围内的山峰
  const [peakC, peakR, peakElev] = searchPeakInSector(
    dem, centerCol, centerRow, (facingDegree - 60 + 360) % 360, (facingDegree + 60) % 360, 1500,
  );
  const relHeight = isNaN(peakElev) || isNaN(centerElev) ? 0 : peakElev - centerElev;
  const distance = gridDistance(dem, centerCol, centerRow, peakC, peakR);
  const shape = determineShape(dem, peakC, peakR, facingDegree);

  // 评分：有朝山且距离300-1500m→80分，100-2000m→60分，无朝山开阔→65分，逼仄→30分
  const hasChaoShan = relHeight > 10;
  let score: number;
  if (hasChaoShan && distance >= 300 && distance <= 1500) {
    score = 80;
  } else if (hasChaoShan && distance >= 100 && distance <= 2000) {
    score = 60;
  } else {
    // 无朝山：检查前方 ±60° 平均开阔度
    const openness = computeOpennessSector(dem, centerCol, centerRow, facingDegree, 60, 500) / 100; // computeOpenness返回0-100，除以100归一化到0-1
    if (openness > 0.7) score = 65;
    else if (openness > 0.4) score = 50;
    else score = 30;
  }

  score = Math.min(100, Math.max(0, Math.round(score)));
  const notes = generateNotes('朱雀', relHeight, distance, score);

  // B1405：回填朝山实测方位角（峰异于穴点才填）
  const direction = (peakC !== centerCol || peakR !== centerRow)
    ? Math.round(bearingBetween(dem, centerCol, centerRow, peakC, peakR))
    : undefined;

  return { height: relHeight, distance, shape, score, notes, direction };
}

// ═══════════════════════════════════════════
// 形态与评分
// ═══════════════════════════════════════════

/** 判定山体形态 */
function determineShape(
  dem: DEMGrid,
  peakC: number,
  peakR: number,
  _direction: number,
): string {
  const peakElev = getElevation(dem, peakC, peakR);
  if (isNaN(peakElev)) return '无';

  // 检测山顶形状（圆/尖/方/扁）
  const offsets = [[-1, 0], [1, 0], [0, -1], [0, 1]];
  const diffs: number[] = [];
  for (const [dc, dr] of offsets) {
    const e = getElevation(dem, peakC + dc, peakR + dr);
    diffs.push(isNaN(e) ? 0 : peakElev - e);
  }

  const avgDiff = diffs.reduce((a, b) => a + b, 0) / diffs.length;
  const variance = diffs.reduce((a, b) => a + (b - avgDiff) ** 2, 0) / diffs.length;

  if (avgDiff < 2) return '平岗';
  if (variance < 4) return '圆润';
  if (avgDiff > 20) return '尖峰';
  if (Math.abs(diffs[0] - diffs[1]) > 10 || Math.abs(diffs[2] - diffs[3]) > 10) return '偏斜';
  return '方正';
}

/**
 * 四象评分（增强版：含距离渐变、高度渐变、形态评分）
 *
 * 评分结构：
 * - 距离分（0-40）：越接近理想区间中心越高分
 * - 高度分（0-30）：适中高度最优，过高/过低递减
 * - 形态分（0-30）：圆润>方正>平岗>偏斜>尖峰
 */
function scoreSymbol(
  name: string,
  relHeight: number,
  distance: number,
  idealRange: number,
  shape?: string,
): number {
  // ── 形态评分（0-30分）──
  let shapeScore = 15; // 默认中等
  if (shape) {
    switch (shape) {
      case '圆润': shapeScore = 28; break;
      case '方正': shapeScore = 25; break;
      case '平岗': shapeScore = 20; break;
      case '偏斜': shapeScore = 12; break;
      case '尖峰': shapeScore = 8; break;
      case '无':   shapeScore = 5; break;
    }
  }

  let distScore = 0;
  let heightScore = 0;

  switch (name) {
    case '玄武': {
      // 玄武宜高、近，有靠山
      // 距离评分（0-40）：最佳 100-300 米
      const xuCenter = 200;
      const xuRange = 100;
      if (distance >= 100 && distance <= 300) {
        distScore = 40 - Math.abs(distance - xuCenter) / xuRange * 15;
      } else if (distance > 0 && distance < 100) {
        distScore = 20 + (distance / 100) * 15;
      } else if (distance > 300 && distance <= idealRange) {
        distScore = Math.max(8, 30 - (distance - 300) / (idealRange - 300) * 22);
      } else {
        distScore = 5;
      }
      // 高度评分（0-30）：玄武宜高
      if (relHeight > 0) {
        heightScore = Math.min(30, relHeight * 1.2 + 5);
      } else {
        heightScore = Math.max(0, 5 + relHeight * 0.5); // relHeight 为负时扣分
      }
      break;
    }

    case '朱雀': {
      // 朱雀评分：有朝山且距离 300-1500m → 高分，无朝山开阔 → 中等
      const hasChaoShan = relHeight > 10;
      const isOpen = relHeight <= 0 || distance > idealRange * 0.5;
      if (hasChaoShan && distance >= 300 && distance <= 1500) {
        const center = 900;
        const range = 600;
        distScore = 35 - Math.abs(distance - center) / range * 10;
        heightScore = Math.min(25, relHeight * 0.5 + 10);
      } else if (hasChaoShan && distance >= 100 && distance <= 2000) {
        distScore = 20;
        heightScore = Math.min(18, relHeight * 0.3 + 5);
      } else if (!hasChaoShan && isOpen) {
        distScore = 22;
        heightScore = 10;
      } else {
        distScore = 8;
        heightScore = 5;
      }
      break;
    }

    case '青龙':
    case '白虎': {
      // 砂手宜有护（中等高度），不宜太近太远
      // 距离评分（0-40）：最佳 80-250 米
      const sandCenter = 165;
      const sandRange = 85;
      if (distance >= 80 && distance <= 250) {
        distScore = 40 - Math.abs(distance - sandCenter) / sandRange * 15;
      } else if (distance > 0 && distance < 80) {
        distScore = 15 + (distance / 80) * 15;
      } else if (distance > 250 && distance <= idealRange) {
        distScore = Math.max(8, 28 - (distance - 250) / (idealRange - 250) * 20);
      } else {
        distScore = 5;
      }
      // 高度评分（0-30）：砂手宜中等高度（10-50m 最佳）
      if (relHeight >= 10 && relHeight <= 50) {
        const hCenter = 30;
        const hRange = 20;
        heightScore = 30 - Math.abs(relHeight - hCenter) / hRange * 8;
      } else if (relHeight > 5 && relHeight < 10) {
        heightScore = 15 + (relHeight - 5) / 5 * 10;
      } else if (relHeight >= 50 && relHeight < 80) {
        heightScore = 22 - (relHeight - 50) / 30 * 10;
      } else if (relHeight >= 80) {
        heightScore = Math.max(5, 12 - (relHeight - 80) / 50 * 7);
      } else if (relHeight > 0) {
        heightScore = 5 + relHeight / 5 * 10;
      } else {
        heightScore = 3;
      }
      break;
    }
  }

  return Math.min(100, Math.max(0, Math.round(distScore + heightScore + shapeScore)));
}

/** 生成增强版四象备注（含多距离带信息） */
function generateEnhancedNotes(
  name: string,
  relHeight: number,
  distance: number,
  score: number,
  stats: MultiDistanceStats,
): string {
  const baseNote = generateNotes(name, relHeight, distance, score);
  const extras: string[] = [];

  // 多距离带补充信息
  if (name === '玄武') {
    if (stats.nearMaxHeight > 10) extras.push(`近靠${stats.nearMaxHeight.toFixed(0)}m`);
    if (stats.midMaxHeight > 15) extras.push(`中靠${stats.midMaxHeight.toFixed(0)}m`);
    if (stats.farMaxHeight > 20) extras.push(`远山${stats.farMaxHeight.toFixed(0)}m`);
  } else if (name === '青龙' || name === '白虎') {
    if (stats.nearAvgHeight > 3) extras.push(`近护均高${stats.nearAvgHeight.toFixed(0)}m`);
    if (stats.midMaxHeight > 10) extras.push(`中层${stats.midMaxHeight.toFixed(0)}m`);
  }

  if (extras.length > 0) {
    return baseNote + '，' + extras.join('，');
  }
  return baseNote;
}

/** 生成四象备注 */
function generateNotes(
  name: string,
  relHeight: number,
  distance: number,
  score: number,
): string {
  if (score >= 80) {
    switch (name) {
      case '玄武': return `靠山高耸（+${relHeight.toFixed(0)}米），距离${distance.toFixed(0)}米，玄武有力`;
      case '朱雀': return `前方开阔，朱雀明堂宽广`;
      case '青龙': return `青龙砂手环抱，护卫得力`;
      case '白虎': return `白虎砂手驯服，左右均衡`;
    }
  }
  if (score >= 50) {
    switch (name) {
      case '玄武': return `后方有靠但稍远（${distance.toFixed(0)}米），玄武尚可`;
      case '朱雀': return `前方尚可，朱雀稍近`;
      case '青龙': return `青龙砂手偏弱，护卫不足`;
      case '白虎': return `白虎砂手偏高或偏低`;
    }
  }
  switch (name) {
    case '玄武': return `后方无靠或低陷，玄武无力`;
    case '朱雀': return `前方逼仄或遮挡，朱雀不展`;
    case '青龙': return `青龙方空旷无护，砂手缺失`;
    case '白虎': return `白虎方空旷无护或过于高压`;
  }
  return '';
}
