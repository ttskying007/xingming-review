/**
 * 倒杖十二法判定 — 《葬法倒杖》（杨筠松）点穴放棺落地
 *
 * 倒杖以来脉缓急、穴位受脉方式定放棺之法：
 *   顺杖：脉缓中正，顶脉正下 / 逆杖：脉急势强，逆受来势
 *   缩杖：脉直气冲，凑上聚气 / 缀杖：势强脉急，山麓粘脉稍离
 *   开杖：脉直冲杀，分旁避杀 / 穿杖：脉偏斜横过，穿腰受气
 *   离杖：脉急直冲，脱脉就局 / 没杖：气壮突形，开井深葬
 *   对杖：不急不缓，中停对撞 / 截杖：直长余气，截其中段
 *   犯杖：气浮上聚，凿顶而葬 / 顿杖：气沉下聚，垒土成坟
 *
 * DEM 量化依据：
 *   approachSlope 入首段坡度（脉缓 <5° / 中 5-12° / 急 >12°）
 *   distToVein    穴点距脉线距离（正受 <35m / 粘脉 35-90m / 脱脉 >90m）
 *   relPos        穴点在脉上的相对位置（>0.75 尽头 / 0.3-0.75 腰部）
 *   localRelief   穴点局部起伏（突形 / 平坦气沉）
 */

import type { DEMGrid } from './terrain.ts';
import type { DragonVein } from '../types.ts';
import { getElevation, coordToGrid } from './terrain.ts';

export interface DaozhangResult {
  /** 杖法名（顺/逆/缩/缀/开/穿/离/没/对/截/犯/顿杖） */
  method: string;
  /** 判定依据说明 */
  reason: string;
  /** 置信度 0~1 */
  confidence: number;
  /** 入首段坡度（度） */
  approachSlope: number;
  /** 穴点距脉线距离（米） */
  distToVein: number;
}

/** 经纬度点间近似距离（米） */
function distMeters(a: [number, number], b: [number, number]): number {
  const dlat = (a[0] - b[0]) * 110540;
  const dlng = (a[1] - b[1]) * 111320 * Math.cos(a[0] * Math.PI / 180);
  return Math.sqrt(dlat * dlat + dlng * dlng);
}

/**
 * 倒杖十二法判定
 * @param dem   DEM 网格
 * @param coord 穴位坐标 [lat, lng]
 * @param veins 龙脉（取主脉，无主脉取最强）
 */
export function determineDaozhang(
  dem: DEMGrid,
  coord: [number, number],
  veins: DragonVein[],
): DaozhangResult | null {
  const vein = veins.find(v => v.level === 'main')
    ?? (veins.length > 0 ? veins.reduce((a, b) => (b.strength > a.strength ? b : a)) : undefined);
  if (!vein || vein.path.length < 3) return null;

  // 穴点到脉线最近点
  let nearIdx = 0;
  let distToVein = Infinity;
  for (let i = 0; i < vein.path.length; i++) {
    const d = distMeters(coord, vein.path[i]);
    if (d < distToVein) { distToVein = d; nearIdx = i; }
  }
  const relPos = nearIdx / (vein.path.length - 1);

  // 入首段坡度：最近点向来脉方向回溯 ~200m
  const [nc, nr] = coordToGrid(dem, vein.path[nearIdx][0], vein.path[nearIdx][1]);
  const nearElev = getElevation(dem, nc, nr);
  let backIdx = nearIdx;
  let backDist = 0;
  while (backIdx > 0 && backDist < 200) {
    backDist += distMeters(vein.path[backIdx], vein.path[backIdx - 1]);
    backIdx--;
  }
  const [bc, br] = coordToGrid(dem, vein.path[backIdx][0], vein.path[backIdx][1]);
  const backElev = getElevation(dem, bc, br);
  const drop = (isNaN(backElev) || isNaN(nearElev)) ? 0 : backElev - nearElev;
  const approachSlope = backDist > 10
    ? Math.atan2(Math.max(0, drop), backDist) * (180 / Math.PI)
    : 0;

  // 穴点局部起伏（3 格半径 8 向高差均值，正=突形，负/近零=平坦或凹）
  const [cc, cr] = coordToGrid(dem, coord[0], coord[1]);
  const centerElev = getElevation(dem, cc, cr);
  let reliefSum = 0;
  let reliefCnt = 0;
  const DIRS: Array<[number, number]> = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]];
  for (const [dc, dr] of DIRS) {
    const e = getElevation(dem, cc + dc * 3, cr + dr * 3);
    if (!isNaN(e) && !isNaN(centerElev)) { reliefSum += centerElev - e; reliefCnt++; }
  }
  const localRelief = reliefCnt > 0 ? reliefSum / reliefCnt : 0;

  const slow = approachSlope < 5;
  const rapid = approachSlope > 12;
  const direct = distToVein < 35;   // 正受
  const near = distToVein < 90;     // 粘脉
  const atEnd = relPos > 0.75;
  const atWaist = relPos >= 0.3 && relPos <= 0.75;

  // 判定链：从特异到一般
  let method: string;
  let reason: string;
  let confidence: number;

  if (rapid && !near) {
    method = '离杖';
    reason = `来脉急（${approachSlope.toFixed(1)}°）且穴距脉 ${Math.round(distToVein)}m，脱脉就局避其直冲`;
    confidence = 0.7;
  } else if (rapid && !direct) {
    method = '缀杖';
    reason = `势强脉急（${approachSlope.toFixed(1)}°），就低缓处粘脉稍离（距脉 ${Math.round(distToVein)}m）缓其悍急`;
    confidence = 0.7;
  } else if (rapid && direct && localRelief > 8) {
    method = '缩杖';
    reason = `脉直气冲而穴凑高处（局部突起 ${localRelief.toFixed(1)}m），缩杖凑上聚气`;
    confidence = 0.65;
  } else if (rapid && direct) {
    method = '逆杖';
    reason = `来脉急（${approachSlope.toFixed(1)}°）而正受，逆其来势倒受之`;
    confidence = 0.6;
  } else if (slow && direct && atEnd) {
    method = '顺杖';
    reason = `来脉平缓（${approachSlope.toFixed(1)}°）中正，脉尽处顶脉正下`;
    confidence = 0.75;
  } else if (direct && atWaist) {
    method = '穿杖';
    reason = `穴在脉腰（相对位置 ${(relPos * 100).toFixed(0)}%）横受脉气，穿腰而葬`;
    confidence = 0.6;
  } else if (slow && localRelief > 10) {
    method = '没杖';
    reason = `气壮突形（局部突起 ${localRelief.toFixed(1)}m），开井深葬没其气`;
    confidence = 0.6;
  } else if (slow && localRelief < 2 && localRelief > -2) {
    method = '顿杖';
    reason = `脉缓气沉、穴场平坦（局部起伏 ${localRelief.toFixed(1)}m），垒土成坟以聚气`;
    confidence = 0.6;
  } else if (!slow && !rapid && direct) {
    method = '对杖';
    reason = `来脉不急不缓（${approachSlope.toFixed(1)}°）而正受，中停对撞阴阳交界`;
    confidence = 0.65;
  } else {
    method = '截杖';
    reason = `脉有余气而穴不居尽头（相对位置 ${(relPos * 100).toFixed(0)}%），截其中段用之`;
    confidence = 0.5;
  }

  return {
    method,
    reason,
    confidence,
    approachSlope: Math.round(approachSlope * 10) / 10,
    distToVein: Math.round(distToVein),
  };
}
