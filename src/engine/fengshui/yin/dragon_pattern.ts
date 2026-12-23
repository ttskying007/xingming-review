/**
 * 龙之四格 + 三势三落（R15-T1.8）
 *
 * 龙之四格依《地理人子须知》：梧桐（左右枝脚对称齐整）/ 芍药（枝脚同向顺延）/
 * 蒹葭（一侧多一侧少）/ 杨柳（枝脚长短不齐）。本实现沿主龙脉逐点取垂直剖面
 * 探测两侧"余气枝脚"（剖面下降后回升 ≥3m 的次级山体），统计左右枝脚计数与
 * 延伸长度，按对称度/占比/齐整度归入四格。
 *
 * 三势三落依《疑龙经》"龙行三步看形势"：三势=沿脉分初/中/末三段之势
 * （各段首尾高差升降，初势发祖、中势中行、末势止穴）；三落=落脉方向相对
 * 穴位坐向线（正入中落，偏左左落，偏右右落）。
 */

import type { DragonPatternInfo, DragonVein, SanShiSanLuoInfo } from '../types.ts';
import type { DEMGrid } from './terrain.ts';
import {
  getElevation,
  coordToGrid,
  bearingBetween,
} from './terrain.ts';

// ═══════════════════════════════════════════
// 龙之四格
// ═══════════════════════════════════════════

/** 枝脚探测参数：沿主脉采样间隔（格）、垂直剖面扫描半径（格）、回升判定阈值（米） */
const BRANCH_SAMPLE_STEP = 4;
const BRANCH_REACH = 4;
const BRANCH_RECOVER_M = 3;

/** 单侧剖面检测：沿垂直方向扫描 1..BRANCH_REACH 格，寻找"下降后回升 ≥3m"的枝脚次级山体 */
function detectBranchSide(
  dem: DEMGrid,
  pc: number,
  pr: number,
  peakElev: number,
  dc: number,
  dr: number,
): { exists: boolean; len: number } {
  let prevDh = Infinity;
  for (let i = 1; i <= BRANCH_REACH; i++) {
    const e = getElevation(dem, pc + dc * i, pr + dr * i);
    if (isNaN(e)) break;
    const dh = peakElev - e; // 采样点相对主脉的高差（正=低于主脉）
    // 剖面先降（dh 增大）后回升（dh 减小 ≥ 阈值）= 谷后起山，即枝脚
    if (prevDh !== Infinity && dh < prevDh - BRANCH_RECOVER_M) {
      return { exists: true, len: i };
    }
    prevDh = dh;
  }
  return { exists: false, len: 0 };
}

/**
 * 龙之四格分类（R15-T1.8）
 * 沿主龙脉每 BRANCH_SAMPLE_STEP 格取一采样点，在垂直走向的左右两翼剖面检测枝脚，
 * 统计左右枝脚计数与平均延伸长度，依《地理人子须知》四格判定：
 * - 梧桐：左右计数相近（差 ≤1）且长度比 ≥0.7（对称齐整，最贵）
 * - 芍药：枝脚有序但非对生（长度齐整但计数或长度略偏）
 * - 蒹葭：一侧枝脚占比 ≥0.68（一侧多一侧少）
 * - 杨柳：长度严重不齐（长短标准差/均值 >0.6）或长度比 <0.5
 * @returns 四格结果；主脉过短或枝脚样本过少（总数 <2）时返回 null（信息不足不误报）
 */
export function classifyDragonPattern(
  vein: DragonVein,
  dem: DEMGrid,
): DragonPatternInfo | null {
  return classifyDragonPatternDetailed(vein, dem).info;
}

/**
 * B4704 —— **带诊断信息**的龙格分类。
 *
 * 现场（2026-11-18 普查 8 个地块）：`dragonPattern` **0/8**，2D「龙格」层恒空。
 * 但 `classifyDragonPattern` 在 `total<2` 时直接返回 `null`，**把"为什么不够"丢了**
 * —— 是主脉太短、还是枝脚一次都没检出，用户/审计都无从判断（B4693 罗城同款问题）。
 * 本函数把 `leftCount/rightCount/total` 一并返回，判据**一个字未改**。
 */
export function classifyDragonPatternDetailed(
  vein: DragonVein,
  dem: DEMGrid,
): { info: DragonPatternInfo | null; leftCount: number; rightCount: number; total: number; reason?: string } {
  if (!vein || vein.path.length < 6) {
    return { info: null, leftCount: 0, rightCount: 0, total: 0, reason: '主脉采样点 <6' };
  }

  // 主脉经纬度路径 → 网格路径（用于剖面采样）
  const gridPath = vein.path.map(p => coordToGrid(dem, p[0], p[1]));

  const leftLens: number[] = [];
  const rightLens: number[] = [];
  for (let i = 0; i < gridPath.length; i += BRANCH_SAMPLE_STEP) {
    const [pc, pr] = gridPath[i];
    const peakElev = getElevation(dem, pc, pr);
    if (isNaN(peakElev)) continue;

    // 局部走向方位（相邻点切线），垂直方向 = ±90°
    const p1 = gridPath[Math.max(0, i - 2)];
    const p2 = gridPath[Math.min(gridPath.length - 1, i + 2)];
    const tangent = bearingBetween(dem, p1[0], p1[1], p2[0], p2[1]);
    const rad = tangent * Math.PI / 180;
    // 垂直剖面方向（格坐标）：法线 n=(cosθ,sinθ) 与切线 t=(sinθ,-cosθ) 点积恒 0
    // 坐标约定：bearingBetween 0=北（row 减）、90=东（col 增）；col+1=东、row+1=南
    // 沿路径前进方向：左侧=逆时针 90°=(-cosθ,-sinθ)，右侧=顺时针 90°=(cosθ,sinθ)
    const left = detectBranchSide(dem, pc, pr, peakElev, -Math.cos(rad), -Math.sin(rad));
    const right = detectBranchSide(dem, pc, pr, peakElev, Math.cos(rad), Math.sin(rad));
    if (left.exists) leftLens.push(left.len);
    if (right.exists) rightLens.push(right.len);
  }

  const leftCount = leftLens.length;
  const rightCount = rightLens.length;
  const total = leftCount + rightCount;
  if (total < 2) {
    return { info: null, leftCount, rightCount, total, reason: `左右枝脚合计 ${total} < 2（未达样本门槛）` };
  }

  const avg = (a: number[]) => (a.length === 0 ? 0 : a.reduce((s, v) => s + v, 0) / a.length);
  const leftAvgLen = avg(leftLens);
  const rightAvgLen = avg(rightLens);
  const allLens = [...leftLens, ...rightLens];
  const lenMean = avg(allLens);
  const lenStd = lenMean > 0
    ? Math.sqrt(allLens.reduce((s, v) => s + (v - lenMean) ** 2, 0) / allLens.length)
    : 0;
  const lenRatio = leftAvgLen > 0 && rightAvgLen > 0
    ? Math.min(leftAvgLen, rightAvgLen) / Math.max(leftAvgLen, rightAvgLen)
    : 0;
  const sideRatio = Math.max(leftCount, rightCount) / total; // 一侧占比

  let pattern: DragonPatternInfo['pattern'];
  let basis: string;
  if (lenStd / lenMean > 0.6 || lenRatio < 0.5) {
    pattern = '杨柳';
    basis = `枝脚长短不齐（长度标准差/均值=${(lenStd / lenMean).toFixed(2)}>0.6，左右长度比${lenRatio.toFixed(2)}<0.5）`;
  } else if (sideRatio >= 0.68) {
    pattern = '蒹葭';
    basis = `枝脚一侧多一侧少（左${leftCount}右${rightCount}，一侧占比${sideRatio.toFixed(2)}≥0.68）`;
  } else if (Math.abs(leftCount - rightCount) <= 1 && lenRatio >= 0.7) {
    pattern = '梧桐';
    basis = `左右枝脚对称齐整（左${leftCount}右${rightCount}，长度比${lenRatio.toFixed(2)}≥0.7）`;
  } else {
    pattern = '芍药';
    basis = `枝脚有序非对生（左${leftCount}右${rightCount}，长度比${lenRatio.toFixed(2)}，枝脚顺延）`;
  }

  const confidence = Math.min(0.95, 0.5 + total * 0.06);

  return {
    leftCount,
    rightCount,
    total,
    info: {
    pattern,
    leftCount,
    rightCount,
    leftAvgLen: Math.round(leftAvgLen * dem.resolution),
    rightAvgLen: Math.round(rightAvgLen * dem.resolution),
    desc: `龙身枝脚探测（采样${Math.ceil(gridPath.length / BRANCH_SAMPLE_STEP)}点，检出左枝${leftCount}右枝${rightCount}）：${basis}。`,
    confidence,
    },
  };
}

// ═══════════════════════════════════════════
// 三势三落
// ═══════════════════════════════════════════

/** 三势段首尾高差阈值（米）：>此值=升，<-此值=降 */
const SANSHI_DROP_THRESHOLD_M = 15;
/** 三落中落判定夹角阈值（度）：入首方位与坐向线夹角 ≤此值=中落 */
const SANLUO_CENTER_DEG = 25;

/** 角度差归一化到 [-180, 180) */
function angleDiff(a: number, b: number): number {
  return ((a - b + 540) % 360) - 180;
}

/**
 * 三势三落分类（R15-T1.8）
 * 三势：龙脉路径按索引三等分，每段取首尾高程差（DEM 采样）——升/平/降（初势发祖、中势中行、末势止穴）；
 * 三落：入首段（末段）走向方位 vs 穴位坐向线方位（facing+180），夹角 ≤25°=中落、顺时针偏=左落、逆时针偏=右落。
 * @param vein      主龙脉（path 为经纬度坐标数组）
 * @param dem       高程网格（三势段首尾高差采样源）
 * @param xueCoord  穴位坐标 [lat, lng]（用于 desc 落点描述）
 * @param facingDeg 穴位坐向（度，0=北顺时针）
 * @returns 三势三落结果；龙脉过短（<6 点）时返回 null
 */
export function classifySanShiSanLuo(
  vein: DragonVein,
  dem: DEMGrid,
  xueCoord: [number, number],
  facingDeg: number,
): SanShiSanLuoInfo | null {
  if (!vein || vein.path.length < 6) return null;

  const n = vein.path.length;
  const gridPath = vein.path.map(p => coordToGrid(dem, p[0], p[1]));
  const elevAt = (idx: number): number => {
    const [c, r] = gridPath[idx];
    const e = getElevation(dem, c, r);
    return isNaN(e) ? 0 : e;
  };

  // 三势：按路径点索引三等分，每段取首尾高程差
  const bounds: Array<[number, number]> = [
    [0, Math.floor(n / 3)],
    [Math.floor(n / 3), Math.floor((2 * n) / 3)],
    [Math.floor((2 * n) / 3), n - 1],
  ];
  const sections: Array<'初势' | '中势' | '末势'> = ['初势', '中势', '末势'];
  const sanShi = bounds.map(([s, e], idx) => {
    const drop = elevAt(e) - elevAt(s);
    const trend: '升' | '平' | '降' = drop > SANSHI_DROP_THRESHOLD_M ? '升' : drop < -SANSHI_DROP_THRESHOLD_M ? '降' : '平';
    return { section: sections[idx], trend, elevDrop: Math.round(drop) };
  });

  // 三落：入首段（末段）走向方位 vs 坐向线方位（穴位坐向的反方向）
  const ls = gridPath[Math.floor((2 * n) / 3)];
  const le = gridPath[n - 1];
  const luoBearing = bearingBetween(dem, ls[0], ls[1], le[0], le[1]);
  const sittingDeg = ((facingDeg + 180) % 360 + 360) % 360;
  const diff = angleDiff(luoBearing, sittingDeg);
  const sanLuo: SanShiSanLuoInfo['sanLuo'] = Math.abs(diff) <= SANLUO_CENTER_DEG
    ? '中落'
    : diff > 0 ? '左落' : '右落';

  const desc = `穴位 ${xueCoord[0].toFixed(5)},${xueCoord[1].toFixed(5)} 龙分三势：${sanShi.map(s => `${s.section}${s.trend === '升' ? '升' : s.trend === '降' ? '降' : '平'}${Math.abs(s.elevDrop)}m`).join('、')}（末势近穴渐缓为佳）；` +
    `入首方位 ${Math.round(luoBearing)}° 与坐向线 ${Math.round(sittingDeg)}° 夹角 ${Math.round(Math.abs(diff))}°→${sanLuo}（${sanLuo === '中落' ? '脉正入穴，最贵' : '脉偏侧落，次之'}）。`;

  return { sanShi, sanLuo, desc };
}
