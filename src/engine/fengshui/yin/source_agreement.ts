/**
 * B4436 —— **OSM × DEM 推演水系的交叉校验**（用户重点：数据不准时如何互相校验）
 *
 * 现状（`details.waterSourceBreakdown`）：只给"各源几条"，不给**它们是否指向同一条水**。
 * 于是"OSM 没覆盖 ⇒ DEM 推演出 6 条"和"OSM 15 条 + DEM 6 条其实一致"在报告里长得一样。
 * 本模块做**位置一致性**（纯函数、不改任何评分）：
 *   · 对每条 DEM 推演水线，求它到最近 OSM 水体顶点的水平距离；
 *   · 中位距离 ≤ 阈值 且 一致比例 ≥ 0.6 ⇒ `aligned`（两源互相印证）；
 *   · 中位 > 3×阈值 或 一致比例 < 0.3 ⇒ `divergent`（两源指向不同水系 ⇒ 水上判据不可信）；
 *   · 其余 ⇒ `partial`；某源样本不足 ⇒ `single-source`；两源都不足 ⇒ `insufficient`。
 *
 * 阈值依据：DEM 网格 30m，真实河道宽度常见 10–60m，OSM 水体顶点常取岸线/中线 ⇒
 * **150m ≈ 5 个网格**，比"两个源的定位误差 + 河宽"留了余量；不追求更紧（更紧会把
 * 同一河道的两岸判成"不一致"）。
 */
export type WaterLineLike = { path?: Array<[number, number]> };

export interface WaterCrossResult {
  /**
   * - `aligned`：两源位置一致（互相印证）
   * - `complementary`：DEM 推演**全落在 OSM 未覆盖的缺口**里 ⇒ 是补盲，不是矛盾（无可比对象）
   * - `partial` / `divergent`：在 OSM 覆盖范围内却对不上
   * - `single-source`：只有一源有样本
   * - `insufficient`：两源样本都不足
   */
  status: 'aligned' | 'complementary' | 'partial' | 'divergent' | 'single-source' | 'insufficient';
  osmLines: number;
  demLines: number;
  /** DEM 推演线到最近 OSM 水体顶点的距离中位数（米）；不足样本为 null */
  medianNearestM: number | null;
  /** 距离 ≤ 阈值的比例；不足样本为 null */
  agreeRatio: number | null;
  /** 落在"OSM 未覆盖缺口"（>500m）的比例；用于区分"补盲"与"矛盾" */
  gapShare: number | null;
  /** 人可读结论（含实测数字，口径固定） */
  note: string;
}

const R_EARTH = 6371000;
function distanceM(a: [number, number], b: [number, number]): number {
  const toRad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * toRad;
  const dLng = (b[1] - a[1]) * toRad;
  const s = Math.sin(dLat / 2) ** 2
    + Math.cos(a[0] * toRad) * Math.cos(b[0] * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * R_EARTH * Math.asin(Math.min(1, Math.sqrt(s)));
}

const vertices = (line: WaterLineLike): Array<[number, number]> =>
  Array.isArray(line?.path) ? line.path.filter((p): p is [number, number] => Array.isArray(p) && p.length >= 2) : [];

export function assessWaterCross(
  osmLines: WaterLineLike[],
  demLines: WaterLineLike[],
  opts: { thresholdM?: number; minLines?: number } = {},
): WaterCrossResult {
  const threshold = opts.thresholdM ?? 150;
  const minLines = opts.minLines ?? 3;
  const osmVerts = osmLines.flatMap(vertices);
  const demUsable = demLines.filter((l) => vertices(l).length > 0);

  const base = { osmLines: osmLines.length, demLines: demLines.length };
  if (osmLines.length < minLines && demLines.length < minLines) {
    return { ...base, status: 'insufficient', medianNearestM: null, agreeRatio: null, gapShare: null,
      note: `两源样本都不足（OSM ${osmLines.length} 条 / DEM 推演 ${demLines.length} 条，阈值 ${minLines} 条）⇒ 不做交叉校验` };
  }
  if (osmLines.length < minLines || osmVerts.length === 0) {
    return { ...base, status: 'single-source', medianNearestM: null, agreeRatio: null, gapShare: null,
      note: `仅有 DEM 推演水系（OSM ${osmLines.length} 条不足）⇒ 水上形态判据无实测印证，置信应降级` };
  }
  if (demLines.length < minLines || demUsable.length === 0) {
    return { ...base, status: 'single-source', medianNearestM: null, agreeRatio: null, gapShare: null,
      note: `仅有 OSM 实测水系（DEM 推演 ${demLines.length} 条不足）⇒ DEM 未提供独立证据，属单源结论` };
  }

  const nearest = demUsable.map((line) => {
    let best = Number.POSITIVE_INFINITY;
    for (const p of vertices(line)) {
      for (const q of osmVerts) {
        const d = distanceM(p, q);
        if (d < best) best = d;
      }
    }
    return best;
  }).filter((d) => Number.isFinite(d));

  if (nearest.length === 0) {
    return { ...base, status: 'insufficient', medianNearestM: null, agreeRatio: null, gapShare: null,
      note: 'DEM 推演水系没有可用顶点坐标 ⇒ 不做交叉校验' };
  }

  /**
   * ⚠️ B4436c —— **只在"OSM 覆盖范围内的 DEM 线"上判一致性**（第二版教训）。
   *
   * 第二版用全体 DEM 线的中位数 + `gapShare ≥ 0.8` 兜底。实测秦始皇陵 `gapShare 0.67`（4/6 在缺口）
   * 仍被判 `divergent`，而文案却写"两源在 OSM 覆盖范围内对不上" —— **自相矛盾**：
   * 被算进中位数的多数线，恰好是那些 `没有可比的对方` 的补盲线。
   *
   * 现口径：
   *   · `GAP_M = 3×阈值+50`（阈值 150 ⇒ 500m）—— 超过它视为"OSM 未覆盖"；
   *   · **覆盖内样本**（≤GAP_M）少于 3 条 ⇒ 只能判 `complementary`（补盲为主，样本不足以谈一致/矛盾）；
   *   · 覆盖内 ≥3 条才谈 aligned / partial / divergent，且**只用这些线的中位数与比例**。
   */
  const GAP_M = threshold * 3 + 50;
  const inCoverage = nearest.filter((d) => d <= GAP_M);
  const gapShare = 1 - inCoverage.length / nearest.length;
  const gapPct = Math.round(gapShare * 100);

  const medianOf = (arr: number[]) => {
    const srt = [...arr].sort((a, b) => a - b);
    return srt[Math.floor(srt.length / 2)];
  };
  const ratioOf = (arr: number[]) => (arr.length ? arr.filter((d) => d <= threshold).length / arr.length : 0);

  const covMedian = inCoverage.length ? Math.round(medianOf(inCoverage)) : null;
  const covRatio = inCoverage.length ? Math.round(ratioOf(inCoverage) * 100) / 100 : null;
  const med = Math.round(medianOf(nearest));
  const pct = Math.round(ratioOf(nearest) * 100);

  let status: WaterCrossResult['status'];
  let note: string;
  if (inCoverage.length < 3) {
    status = 'complementary';
    note = `DEM 推演以补盲为主：${nearest.length} 条中 ${gapPct}% 距最近 OSM 水体 >${GAP_M}m（OSM 未覆盖缺口），`
      + `覆盖内仅 ${inCoverage.length} 条（不足 3 条）⇒ 两源无可比样本，该区域水上判据仍属单源（DEM 推演），置信降级`;
  } else if (covRatio !== null && covRatio >= 0.6 && (covMedian ?? 0) <= threshold) {
    status = 'aligned';
    note = `OSM 与 DEM 推演互相印证：覆盖内 ${inCoverage.length} 条到最近 OSM 水体中位 ${covMedian}m（阈值 ${threshold}m），${Math.round(covRatio * 100)}% 落在阈值内`;
  } else if (covRatio !== null && covRatio <= 0.2) {
    status = 'divergent';
    note = `两源在 OSM 覆盖范围内对不上：覆盖内 ${inCoverage.length} 条中位 ${covMedian}m、仅 ${Math.round(covRatio * 100)}% 落在 ${threshold}m 内`
      + ` ⇒ 水上判据（玉带/割脚/聚水）不可单独采信，建议实地或高清影像复核`;
  } else {
    status = 'partial';
    note = `两源部分一致：覆盖内 ${inCoverage.length} 条中位 ${covMedian}m、${Math.round((covRatio ?? 0) * 100)}% 落在 ${threshold}m 内（介于印证与背离之间）`;
  }

  return { ...base, status, medianNearestM: med, agreeRatio: covRatio, gapShare: Math.round(gapShare * 100) / 100, note };
}
