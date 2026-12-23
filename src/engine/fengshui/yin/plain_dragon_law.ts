/**
 * 平洋龙法（B3383）——阴宅「落平洋」后的寻龙判据
 *
 * 语证（《撼龙经》，docs/gj/txt/hanlong_jing.txt）：
 *  ①「行到平洋失踪迹，藕断丝连正好寻」——高山龙降落到平洋后脊线消失，
 *     微高串珠（藕断）之间以浅鞍相接（丝连）者仍可寻脉。
 *  ②「此是平洋看龙法，过处如丝或如线」——平洋真脉的过峡/过处细如丝线，
 *     宽阔莽荡者非真脉。
 *  ③「水绕便是龙」（引擎既有平原水龙口径，见 dragon_vein.ts 平原分支）——
 *     平洋无山可凭，以水之环绕（缠护）为护。
 *
 * 判据口径（developer_note 标定，非古籍逐字数值）：
 *  - 节点 = 沿线平滑高程的局部峰，prominence ≥ 0.5m（微高串珠）
 *  - 藕断丝连 = 节点 ≥3 且相邻节点间距 ≤400m 且沿线起伏 ≥1m
 *  - 失踪迹 = 节点 ≤2（无起伏或仅孤立一峰，平洋无从寻脉）
 *  - 散断 = 节点 ≥3 但平均间距 >800m（串珠断得太开，接不上）
 *  - 如丝如线 = 节点处中心比两侧 ±60m 均高 ≥0.4m（横向收敛成脊）
 *  - 吉/中/凶：藕断丝连+丝线+水绕≥40 → 吉；藕断丝连 → 中；失踪迹/散断 或 水绕<15 → 凶
 */

import type { DEMGrid } from './terrain.ts';
import { getElevation } from './terrain.ts';

export interface PlainDragonLaw {
  /** 形态判定：藕断丝连 / 失踪迹 / 散断 */
  pattern: '藕断丝连' | '失踪迹' | '散断';
  /** 微高节点数（串珠个数） */
  nodes: number;
  /** 相邻节点平均间距（米；节点 <2 时为 0） */
  gapMeanM: number;
  /** 沿线起伏幅度（米，平滑后 max-min） */
  reliefM: number;
  /** 过处是否细如丝线（横向收敛成脊） */
  threadLike: boolean;
  /** 水绕/缠护度（0-100，由调用方传入既有 encircl* 计算值；未知时 -1） */
  waterWrap: number;
  /** 综合：吉（可寻之真脉）/ 中（可寻但护从不足）/ 凶（无处寻脉） */
  grade: '吉' | '中' | '凶';
  /** 断语（含语证引文，供面板展示） */
  notes: string[];
  /** B3388：DEM 分辨率 >60m（平洋微起伏不可辨，判据仅供参考） */
  lowResCaveat?: boolean;
  /** B3391：路径跨度 <300m（兜底脉过短）——平洋判据不适用，不得据此判有无龙 */
  insufficientSpan?: boolean;
}

const SAMPLE_STEP_M = 20;      // 沿线采样间距
const NODE_PROMINENCE_M = 0.5; // 节点显著度
const THREAD_DELTA_M = 0.4;    // 横向高差（成脊）
const THREAD_HALF_WIDTH_M = 60;
const RODUAN_MAX_GAP_M = 400;  // 藕断：串珠间距上限
const SANDUAN_GAP_M = 800;     // 散断：间距超过即接不上
const MIN_RELIEF_M = 1;        // 有效微起伏下限

/** 米→格数（按 DEM 分辨率换算，至少 1 格） */
function metersToPx(m: number, resM: number): number {
  return Math.max(1, Math.round(m / Math.max(1, resM)));
}

/** 路径按固定米距重采样为行列坐标点 */
function resampleGridPath(path: Array<[number, number]>, stepM: number, resM: number): Array<[number, number]> {
  if (path.length < 2) return path.slice();
  const out: Array<[number, number]> = [];
  let carry = 0;
  out.push(path[0]);
  for (let i = 1; i < path.length; i++) {
    const [r0, c0] = path[i - 1];
    const [r1, c1] = path[i];
    const segM = Math.hypot(r1 - r0, c1 - c0) * resM;
    if (segM <= 0) continue;
    let d = stepM - carry;
    while (d <= segM) {
      const t = d / segM;
      out.push([r0 + (r1 - r0) * t, c0 + (c1 - c0) * t]);
      d += stepM;
    }
    carry = (segM - (d - stepM)) % stepM;
  }
  const last = path[path.length - 1];
  if (out.length === 0 || out[out.length - 1][0] !== last[0] || out[out.length - 1][1] !== last[1]) out.push(last);
  return out;
}

/** 沿线高程（三格滑动平均，压 DEM 噪声） */
function profileElevations(points: Array<[number, number]>, dem: DEMGrid): number[] {
  const raw = points.map(([r, c]) => getElevation(dem, Math.round(c), Math.round(r)));
  return raw.map((_, i) => {
    let sum = 0;
    let n = 0;
    for (let k = -2; k <= 2; k++) {
      const v = raw[i + k];
      if (Number.isFinite(v)) { sum += v; n++; }
    }
    return n ? sum / n : raw[i];
  });
}

/** 局部峰（微高串珠）索引：prominence 与相邻左右谷底之差 ≥ 阈值 */
function findMicroNodes(elev: number[], stepM: number, prominenceM: number): { idx: number[]; gapsM: number[] } {
  const idx: number[] = [];
  for (let i = 1; i < elev.length - 1; i++) {
    const v = elev[i];
    if (!(v > elev[i - 1] && v >= elev[i + 1])) continue;
    // 向左/右找谷底
    let li = i, lv = v;
    while (li > 0 && elev[li - 1] <= lv) { li--; lv = elev[li]; }
    let ri = i, rv = v;
    while (ri < elev.length - 1 && elev[ri + 1] <= rv) { ri++; rv = elev[ri]; }
    const prominence = v - Math.max(lv, rv);
    if (prominence >= prominenceM) idx.push(i);
  }
  const gapsM: number[] = [];
  for (let i = 1; i < idx.length; i++) gapsM.push((idx[i] - idx[i - 1]) * stepM);
  return { idx, gapsM };
}

/** 横向是否收敛成脊（中心高于两侧 ±60m 均 ≥ 阈值） */
function isThreadLike(points: Array<[number, number]>, elev: number[], nodeIdx: number[], dem: DEMGrid): boolean {
  if (nodeIdx.length === 0) return false;
  const half = metersToPx(THREAD_HALF_WIDTH_M, dem.resolution);
  let ok = 0;
  for (const i of nodeIdx) {
    const [r, c] = points[i];
    const center = elev[i];
    // 取路径主方向法向：用前后各 3 个采样点的位移方向
    const a = points[Math.max(0, i - 3)];
    const b = points[Math.min(points.length - 1, i + 3)];
    const dr = b[0] - a[0];
    const dc = b[1] - a[1];
    const len = Math.hypot(dr, dc) || 1;
    const nr = -dc / len;
    const nc = dr / len;
    const sideVals: number[] = [];
    for (const s of [-1, 1]) {
      const rr = Math.round(r + nr * half * s);
      const cc = Math.round(c + nc * half * s);
      if (rr < 0 || cc < 0 || rr >= dem.height || cc >= dem.width) continue;
      sideVals.push(getElevation(dem, cc, rr));
    }
    if (sideVals.length === 2 && sideVals.every((v) => center - v >= THREAD_DELTA_M)) ok++;
  }
  return ok >= Math.max(1, Math.ceil(nodeIdx.length * 0.6));
}

/**
 * 平洋龙法判定（纯函数：输入 DEM + 网格行列路径，输出形态/断语）。
 * 仅对「落平洋」后的脉有意义；山龙不应调用本函数做结论。
 */
export function assessPlainDragonLaw(
  path: Array<[number, number]>,
  dem: DEMGrid,
  waterWrap = -1,
): PlainDragonLaw {
  const notes: string[] = [];
  if (!path || path.length < 2) {
    return {
      pattern: '失踪迹', nodes: 0, gapMeanM: 0, reliefM: 0, threadLike: false,
      waterWrap, grade: '凶',
      notes: ['路径不足，无从寻脉（《撼龙经》：行到平洋失踪迹，藕断丝连正好寻）'],
    };
  }
  const resM = Math.max(1, dem.resolution || 30);
  const pts = resampleGridPath(path, SAMPLE_STEP_M, resM);
  // B3391：路径跨度（沿折线累计）——兜底脉仅 3-5 格（约 60-100m）时，
  // 「节点≥3/间距≤400m」这类判据在统计上不可能成立，出来的必然是「失踪迹·凶」。
  // 这是「判据不适用」而非「此地无龙」，必须区分（实机开封 30m DEM 取证：span 61-68m）。
  let spanM = 0;
  for (let i = 1; i < pts.length; i++) {
    spanM += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) * resM;
  }
  const insufficientSpan = spanM < 300;
  const elev = profileElevations(pts, dem);
  const finite = elev.filter((v) => Number.isFinite(v));
  const reliefM = finite.length ? Math.max(...finite) - Math.min(...finite) : 0;
  const { idx: nodeIdx, gapsM } = findMicroNodes(elev, SAMPLE_STEP_M, NODE_PROMINENCE_M);
  const gapMeanM = gapsM.length ? gapsM.reduce((a, b) => a + b, 0) / gapsM.length : 0;
  const threadLike = isThreadLike(pts, elev, nodeIdx, dem);

  let pattern: PlainDragonLaw['pattern'];
  if (nodeIdx.length >= 3 && gapMeanM <= RODUAN_MAX_GAP_M && reliefM >= MIN_RELIEF_M) {
    pattern = '藕断丝连';
    notes.push(`沿线微高串珠 ${nodeIdx.length} 个、平均间距 ${Math.round(gapMeanM)}m、起伏 ${reliefM.toFixed(1)}m——藕断丝连可寻（《撼龙经》「行到平洋失踪迹，藕断丝连正好寻」）`);
  } else if (nodeIdx.length >= 3) {
    pattern = '散断';
    notes.push(`串珠 ${nodeIdx.length} 个但平均间距 ${Math.round(gapMeanM)}m > ${SANDUAN_GAP_M}m——断而难续，非藕断丝连（《撼龙经》同上句反面）`);
  } else {
    pattern = '失踪迹';
    notes.push(`微高节点仅 ${nodeIdx.length} 个、起伏 ${reliefM.toFixed(1)}m——平洋失踪迹，无脊可寻（《撼龙经》「行到平洋失踪迹」）`);
  }

  if (threadLike) {
    notes.push('横向 ±60m 收敛成脊——过处如丝如线（《撼龙经》「此是平洋看龙法，过处如丝或如线」）');
  } else if (pattern === '藕断丝连') {
    notes.push('横向散漫未成丝线——平洋脉形宽泛，护从力弱（《撼龙经》同上句，反面）');
  }

  if (waterWrap >= 0) {
    if (waterWrap >= 60) notes.push(`水绕度 ${Math.round(waterWrap)}（环抱）——水绕便是龙，缠护有力`);
    else if (waterWrap < 15) notes.push(`水绕度 ${Math.round(waterWrap)}（近无水）——平洋无护，纵有微脉亦难结作`);
    else notes.push(`水绕度 ${Math.round(waterWrap)}（半绕）`);
  }

  // B3386：低分辨率 DEM 下平洋微起伏不可辨——判据仅供参考，不得读作「此地无气」
  let lowResCaveat = false;
  if (resM > 60) {
    lowResCaveat = true;
    notes.push(`DEM 分辨率 ${Math.round(resM)}m（>60m）：平洋微起伏不可辨，本判据仅供参考，不构成「无龙/无气」结论；建议切 30m 或 ≤10m DEM 复评`);
  }

  // B3392 分级修订：《撼龙经》「行到平洋失踪迹，藕断丝连正好寻」是**寻法指引**，
  // 「失踪迹」= 无明脊可循（需按藕断丝连另寻），不等于凶地。故：
  //   吉 = 藕断丝连 + 如丝 + 水绕≥40；凶 = 散断 或（失踪迹 且 水绕<15）；
  //   其余（含失踪迹、藕断丝连护从不足）一律「中」，并由 insufficientSpan 单独说明样本不足。
  let grade: PlainDragonLaw['grade'];
  if (insufficientSpan) {
    notes.push(`路径仅 ${Math.round(spanM)}m（<300m）：平洋龙法判据不适用，勿据此判断此地有无龙；请扩大寻龙范围或沿长脉复评`);
  }
  if (pattern === '藕断丝连' && threadLike && waterWrap >= 40) grade = '吉';
  else if (pattern === '散断') grade = '凶';
  else if (waterWrap >= 0 && waterWrap < 15) grade = '凶'; // 平洋无护（无论藕断丝连或失踪迹）

  else grade = '中';

  // 路径过短时不给吉凶结论（中性），避免把「样本不足」读成「凶地」
  if (insufficientSpan) grade = '中';
  // B3393：低分 DEM（>60m）下同样不判凶——190m 网格会把 1-2km 的微高串珠采成「散断」，
  // 据此断言凶地属于数据能力越界。形态可展示，结论降为中性并保留免责注。
  if (lowResCaveat && grade === '凶') grade = '中';
  return { pattern, nodes: nodeIdx.length, gapMeanM, reliefM, threadLike, waterWrap, grade, notes, lowResCaveat, insufficientSpan };
}
