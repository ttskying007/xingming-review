/**
 * 阴宅 · 卫星 NDVI 植被 × DEM 童山交叉校验（B2596）
 *
 * 定位（用户需求「基于卫星图片多源交叉检查验证防止遗漏」B2517 水体姊妹篇）：
 * - 现有校验族：OSM×DEM（B1050-B1063）与 OSM×NDWI（B2517 水体）；
 *   NDVI 卫星植被栅格（satellite_index.ts BAND_PLAN.ndvi 已建）此前零消费——本模块补齐。
 * - 四源口径：
 *   ① DEM（地形骨架，几何推演）
 *   ② OSM 矢量（人工标注）
 *   ③ NDWI 卫星水体指数（B2517 已接）
 *   ④ NDVI 卫星植被指数（本模块：童山——不生草木之山——的现代物理信号验证）
 * - 古籍锚点（《葬书》五不葬，zangshu.ts ZS_038 verified_original 已收录）：
 *   「气以生和，而童山不可葬也」——童山=不生草木之山；NDVI 是「不生草木」的
 *   直接物理信号（卫星图片级证据，非 DEM 几何推演可替代）。
 *
 * 判定口径（诚实化标注，阈值经验参数 developer_note）：
 * - NDVI < 0.2：稀疏植被/裸地信号（童山候选；0.2-0.3 过渡带不计）
 * - NDVI ≥ 0.3：植被覆盖正常（非童山信号）
 * - 现行 DEM 童山判定 = 穴评分 xue<30（index.ts terrainFeatureList 注入 barren_hill），
 *   属评分推演间接量；本模块给独立物理信号，两源一致/冲突四态（对齐 B2517 status 语义）。
 * - NDVI 栅格不可用（null/validCount=0）→ unavailable 不校验（卫星源静默降级惯例 F7；
 *   NDVI 拉取失败不阻塞主流程，与 NDWI 同款 catch(() => null)）。
 *
 * 纯函数，无 DOM 依赖。采样点=穴位坐标（DEM 网格中心近似）。
 */
import { sampleSatelliteIndex } from './satellite_index';
import type { SatelliteIndexResult } from './satellite_index';

export type SatelliteVegetationCrossStatus =
  | 'confirm_lush' // DEM 未见童山 + NDVI ≥0.3：两源一致（植被正常）
  | 'confirm_barren' // DEM 判童山 + NDVI <0.2：两源一致（童山实锤，卫星图片级证据）
  | 'dem_only_barren' // DEM 判童山 + NDVI ≥0.3：仅 DEM 判童山，卫星见植被（评分推演偏严/岩石地衣区）
  | 'satellite_only_barren' // DEM 未见童山 + NDVI <0.2：仅卫星见裸地（评分未见异常——数据缺口提示）
  | 'both_normal'; // DEM 未见童山 + NDVI 0.2-0.3 过渡带（一致无异常信号，过渡带不计童山）

export interface SatelliteVegetationCross {
  status: SatelliteVegetationCrossStatus | 'unavailable';
  /** 穴位采样点 NDVI 值（unavailable 时 null） */
  ndviAtXue: number | null;
  /** 全栅格有效像元 NDVI 中位数（区域植被背景水平；unavailable 时 null） */
  ndviMedian: number | null;
  /** 全栅格有效像元中 NDVI<0.2 稀疏植被占比（0-1；unavailable 时 null） */
  barrenRatio: number | null;
  /** DEM 童山判定输入（穴评分，供前端展示两源依据） */
  demXueScore: number | null;
  /** 判读说明（去 markdown 标记，直接可展示） */
  note: string;
  /** B4443：证据来源（ndvi=NDVI 栅格；imagery_rgb=天地图影像 RGB 植被占比） */
  source?: 'ndvi' | 'imagery_rgb';
  /** B4443：影像路径的区域植被占比（0-1；NDWI 路径不给） */
  vegetationRatio?: number | null;
}

/** NDVI 童山阈值：<0.2 稀疏植被/裸地（经验参数，developer_note） */
export const NDVI_BARREN_THRESHOLD = 0.2;
/** NDVI 正常植被阈值：≥0.3（0.2-0.3 过渡带不计） */
export const NDVI_LUSH_THRESHOLD = 0.3;

/** 计算栅格有效像元中位数（复用卫星栅格口径，不引统计依赖） */
function medianOf(values: number[]): number {
  if (values.length === 0) return NaN;
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/**
 * 卫星 NDVI × DEM 童山交叉校验。
 * @param ndviCtx NDVI 栅格（null/全无效 → unavailable，不校验）
 * @param xueLatLat 穴位坐标 [lat, lng]
 * @param demXueScore DEM 侧穴评分（index.ts terrainFeatureList barren_hill 同源：xue<30 判童山；null=未提供）
 */
export function crosscheckSatelliteVegetation(
  ndviCtx: SatelliteIndexResult | null | undefined,
  xuePosition: [number, number] | null | undefined,
  demXueScore: number | null,
): SatelliteVegetationCross {
  if (!ndviCtx || !ndviCtx.grid || ndviCtx.validCount === 0) {
    return {
      status: 'unavailable',
      ndviAtXue: null, ndviMedian: null, barrenRatio: null, demXueScore: demXueScore ?? null,
      note: '卫星植被指数（NDVI）不可用，童山交叉校验跳过（卫星源降级不影响主分析）',
    };
  }
  // 全栅格统计：中位数（区域背景）+ 稀疏植被占比（区域童山风险面）
  const valid: number[] = [];
  for (let i = 0; i < ndviCtx.grid.length; i++) {
    const v = ndviCtx.grid[i];
    if (!Number.isNaN(v)) valid.push(v);
  }
  const med = medianOf(valid);
  const barrenCount = valid.filter(v => v < NDVI_BARREN_THRESHOLD).length;
  const barrenRatio = valid.length ? barrenCount / valid.length : null;

  // 穴位点采样（穴坐标缺省时用栅格中心近似——DEM 中心即分析中心）
  let atXue = NaN;
  if (xuePosition) {
    atXue = sampleSatelliteIndex(ndviCtx, xuePosition[0], xuePosition[1]);
  } else {
    atXue = ndviCtx.grid[Math.floor(ndviCtx.rows / 2) * ndviCtx.cols + Math.floor(ndviCtx.cols / 2)];
  }
  const ndviAtXue = Number.isNaN(atXue) ? null : atXue;

  // DEM 侧童山判定（与 index.ts barren_hill 注入口径同源：xue<30）
  const demBarren = demXueScore != null && demXueScore < 30;
  // 卫星侧童山判定：穴位点信号优先；穴位无效时用区域占比兜底（>40% 稀疏=区域性裸地）
  const satBarren = ndviAtXue != null
    ? ndviAtXue < NDVI_BARREN_THRESHOLD
    : barrenRatio != null && barrenRatio > 0.4;

  let status: SatelliteVegetationCrossStatus;
  let note: string;
  if (demBarren && satBarren) {
    status = 'confirm_barren';
    note = `两源一致判童山：DEM 穴评分 ${demXueScore}(<30) 且穴位 NDVI ${fmt(ndviAtXue)}(<0.2 稀疏植被)——卫星图片级证据支持《葬书》五不葬「童山不可葬」，建议重罚或另寻穴场`;
  } else if (!demBarren && !satBarren) {
    status = demXueScore != null && ndviAtXue != null && ndviAtXue < NDVI_LUSH_THRESHOLD && ndviAtXue >= NDVI_BARREN_THRESHOLD
      ? 'both_normal'
      : 'confirm_lush';
    note = demXueScore != null && ndviAtXue != null && ndviAtXue < NDVI_LUSH_THRESHOLD && ndviAtXue >= NDVI_BARREN_THRESHOLD
      ? `两源无异常信号（穴位 NDVI ${fmt(ndviAtXue)} 属 0.2-0.3 过渡带不计童山），区域背景中位 ${fmt(med)}`
      : `两源一致植被正常：DEM 穴评分 ${demXueScore ?? '—'} 未见童山，穴位 NDVI ${fmt(ndviAtXue)}(≥0.3 植被覆盖)——无童山之虞`;
  } else if (demBarren && !satBarren) {
    status = 'dem_only_barren';
    note = `仅 DEM 判童山（穴评分 ${demXueScore}<30）而卫星见植被（穴位 NDVI ${fmt(ndviAtXue)}≥0.2）——评分推演偏严或岩石地衣区植被信号弱，建议实地复核草木疏密`;
  } else {
    status = 'satellite_only_barren';
    note = `仅卫星见裸地信号（穴位 NDVI ${fmt(ndviAtXue)}<0.2 或区域稀疏占比 ${pct(barrenRatio)}>40%）而 DEM 评分未见童山——数据缺口提示：评分维未覆盖草木疏密，建议实地踏勘`;
  }

  return { status, source: 'ndvi', ndviAtXue, ndviMedian: Number.isNaN(med) ? null : med, barrenRatio, demXueScore: demXueScore ?? null, note };
}

function fmt(v: number | null): string {
  return v == null ? '—' : v.toFixed(3);
}
function pct(v: number | null): string {
  return v == null ? '—' : `${Math.round(v * 100)}%`;
}

/**
 * B4443 —— **影像 RGB 植被 × DEM 童山交叉校验**（NDVI 死源后的兜底）。
 *
 * NDVI 上游 `io.biodiversity.ro` DNS 永久失效 ⇒ `satelliteVegetationCross` 恒 `unavailable`，
 * 于是"卫星图片级草木疏密证据"这条**从未参与过任何判断**。
 * 影像分析已给出 `ratios.vegetation`（RGB 启发式的植被占比，场景级）。
 *
 * 阈值依据实测（2026-11-13，z17/grid3 场景植被占比）：
 * 秦始皇陵 **0.949**、汉阳陵 **0.636**、西湖 **0.108**、舟山 **0.063** ⇒
 *   · `≥0.30` 记"见植被"（前两个）；
 *   · `≤0.10` 记"裸地/稀疏"（后两个）；
 *   · 中间为过渡带（不计童山，与 NDWI 路径的 0.2–0.3 过渡带同一处理）。
 *
 * 口径差异（写进 note）：RGB 植被占比是**场景级**，没有穴位点 NDVI；
 * 城市/硬化地面会被判成"低植被"（并非童山）⇒ 仅作**辅助提示**，不改分数。
 */
export function crosscheckVegetationWithImagery(
  imagery: unknown,
  demXueScore: number | null,
): SatelliteVegetationCross | null {
  const img = imagery as { ratios?: { vegetation?: number }; counts?: { vegetation?: number } } | null | undefined;
  const veg = typeof img?.ratios?.vegetation === 'number' && Number.isFinite(img.ratios.vegetation)
    ? img.ratios.vegetation : null;
  if (!img || veg === null) return null;

  const demBarren = demXueScore != null && demXueScore < 30;
  const satBarren = veg <= IMAGERY_VEG_BARREN_MAX;
  const satLush = veg >= IMAGERY_VEG_LUSH_MIN;
  const vegPct = `${(veg * 100).toFixed(0)}%`;

  let status: SatelliteVegetationCrossStatus;
  let note: string;
  if (demBarren && satBarren) {
    status = 'confirm_barren';
    note = `两源一致判童山：DEM 穴评分 ${demXueScore}(<30) 且影像植被占比 ${vegPct}(≤${(IMAGERY_VEG_BARREN_MAX * 100).toFixed(0)}% 裸地/稀疏)——影像级证据支持《葬书》五不葬「童山不可葬」`;
  } else if (!demBarren && satLush) {
    status = 'confirm_lush';
    note = `两源无异常：DEM 穴评分 ${demXueScore ?? '—'} 未见童山，影像植被占比 ${vegPct}(≥${(IMAGERY_VEG_LUSH_MIN * 100).toFixed(0)}%) ——无童山之虞`;
  } else if (!demBarren && !satLush && !satBarren) {
    status = 'both_normal';
    note = `两源无异常（过渡带）：DEM 穴评分 ${demXueScore ?? '—'}，影像植被占比 ${vegPct} 介于 ${(IMAGERY_VEG_BARREN_MAX * 100).toFixed(0)}%–${(IMAGERY_VEG_LUSH_MIN * 100).toFixed(0)}%，不计童山`;
  } else if (demBarren && !satBarren) {
    status = 'dem_only_barren';
    note = `仅 DEM 判童山（穴评分 ${demXueScore}<30）而影像见植被（${vegPct}）——评分推演偏严，或岩石/地衣区植被信号弱，建议实地复核草木疏密`;
  } else {
    status = 'satellite_only_barren';
    note = `仅影像见裸地信号（植被占比 ${vegPct}≤${(IMAGERY_VEG_BARREN_MAX * 100).toFixed(0)}%）而 DEM 评分未见童山——可能是城区/硬化地面（非童山），也可能评分维未覆盖草木疏密，建议实地踏勘`;
  }

  return {
    status, source: 'imagery_rgb',
    ndviAtXue: null, ndviMedian: null,
    barrenRatio: null,
    vegetationRatio: Math.round(veg * 1000) / 1000,
    demXueScore: demXueScore ?? null,
    note,
  };
}

/** 影像路径：植被占比 ≤ 该值视为裸地/稀疏（实测舟山 0.063、西湖 0.108） */
export const IMAGERY_VEG_BARREN_MAX = 0.10;
/** 影像路径：植被占比 ≥ 该值视为见植被（实测汉阳陵 0.636、秦始皇陵 0.949） */
export const IMAGERY_VEG_LUSH_MIN = 0.30;
