/**
 * 阴宅形势引擎 — 统一入口
 *
 * 整合地形处理、龙脉识别、四象判定、水法、山法、
 * 点穴评分，输出完整阴宅风水分析报告。
 * 支持山区与平原两种寻龙模式。
 */

import { buildTerrainSkeletonSummary } from './terrain_skeleton_summary';
import { logger } from '../../../utils/logger';   // B5217：控制台输出统一走 logger（src console 棘轮归零）
import { assessWaterCross } from './source_agreement.ts';
// B4321：OSM 取数半径（单一真源，与前端预取共用；不要从本文件导出给面板——那会把引擎拉进前端 chunk）
import { buildDataTrust } from './data_trust.ts';
import { resolveOsmRadius, resolveOsmNearRadius } from '../constants.ts';
import { describeOsmDegradation } from './osm_degradation_notice.ts';
import type { GeoPolylineFeature } from './yin_terrain_3d_engine';
import type {
  YinHouseInput,
  FengshuiReport,
  SchoolResult,
  XuePoint,
  DragonVeinFeatures,
  WaterFeature,
} from '../types.ts';
// B1227：OSM 真实水体→来去水主干/形态 token 接线
import { convertOsmWaterToFeatures, mergeWaterFeatures } from './osm_water_features.ts';
// B4019：把 B4018 标为 @unwired 的「水交则龙止」检测器接进主链（仅注记，不改评分）
import { detectWaterConfluenceXue, detectTwoWatersEmbrace, detectFlatlandMound, detectFlatlandPitfalls } from './dragon_vein.ts';
import type { DEMGrid } from './terrain.ts';
import { computeSlope, computeFlowAccumulation, gridToLatLng, computeCurvature, classifySlopeForm, dominantSlopeForm } from './terrain.ts';
import { extractDragonVeins, detectTerrainType, getLastTerrainRelief, extractFlatDragonVeins, smoothPath, selectMainDragonRoute, straightenDragonRoute, simplifyMainRoute, classifyDragonShi, buildDragonRouteChain, detectPeelPoints, pathLengthMeters } from './dragon_vein.ts';
import {
  findAncestorMountain,
  findParentMountain,
  detectGorge,
  detectMultipleGorges,
  detectGorgeMorphs,
  evaluateTuoxie,
  detectCurtainSpread,
  detectCurtainSpreadDiagnostics,
  extractApproach,
  classifyApproachPattern,
  detectConstriction,
  detectFortress,
  detectFortressDetailed,
  evaluateSevenEssentials,
} from './dragon_vein.ts';
import { traceAncestors, countWrappingLayers, wrappingLayersToken } from './dragon_vein_trace.ts';
import { getFenjinAdvisory } from './fenjin_advisory.ts';
import { extractWaterSystem, findWaterGate, calculateLuMaGuiRen, evaluateSanheComprehensiveScore, detectWaterMouthSands, buildNineStarDirections } from './water_method.ts';
import { detectSuiLongWater, detectYuanChenWater } from './suilong_yuanchen_water.ts';
import {
  generateXueCandidates,
  evaluateXuePoint,
  selectBestXuePoints,
  computePointFacing,
  ANCIENT_CRITERIA,
  generateScoreSummary,
  gorgeToken,
  kaizhangToken,
} from './point_selection.ts';
import { getLastXueFilterStats } from './point_selection.ts';
import { calculateFacing, calculateSitting, findFacingMountain, findTableMountain, analyzeMingTang, findLeShan, findGuiShan, analyzeMountainLayers, detectGuanGuiQinYao } from './mountain_method.ts';
import type { MingTangFeature } from '../types.ts';
import { analyzeFourSymbols } from './four_symbols.ts';
// R15-T1.8 杨公九星+五星（九星峰形分类复用 nine_star_peaks，81 变体/五星在 star_catalog）+ 龙之四格/三势三落
import { classifyNineStarPeak } from './nine_star_peaks.ts';
import { delineateMountainRange } from './mountain_method.ts';  // B4858：星峰山体范围
import { classifyWuxingPeak, matchStarVariant } from './star_catalog.ts';
import { classifyDragonPattern, classifyDragonPatternDetailed, classifySanShiSanLuo } from './dragon_pattern.ts';
// M2-T2.2：五维权重收敛——重算总分统一走 weights.ts weightedTotal（与 point_selection/manual_merge 同源）
import { weightedTotal } from './weights.ts';
// M5-T5.1：形家量化全链编排（峰态/五星/九星/穴星/砂体 → 要素+token+评分上下文）
import { runXingjiaQuantify } from './xingjia_runner.ts';
import type { XingjiaResult } from './xingjia_runner.ts';
// G42 兜底审计打点（DEM 降级/NaN 填充/平原阈值放宽/合成龙脉等，后台 FallbackAuditTab 审计迭代）
import { recordAndFlush } from '../../audit/fallback_log.ts';
// M3-T3.2：卫星 NDWI 栅格（F7 水形验证，获取失败静默降级 null）
import { fetchSatelliteIndex } from './satellite_index.ts';
// B2596：卫星 NDVI 植被×DEM 童山交叉校验（B2517 水体交叉姊妹篇，多源相互校验补第四源）
import { crosscheckSatelliteVegetation } from './satellite_vegetation_crosscheck.ts';
import { crosscheckVegetationWithImagery } from './satellite_vegetation_crosscheck.ts';
import { crosscheckRoadsWithImagery } from './road_agreement.ts';
import { capCandidates, DEFAULT_MAX_CANDIDATES } from './candidate_cap.ts';
import { crosscheckSatelliteWater } from './satellite_water_crosscheck.ts';
import { crosscheckWaterWithImagery } from './satellite_water_crosscheck.ts';
// B3291：卫星影像派生（沿岸水缘 + 建成区提示——用户提问「地图图片/卫星图片识别是否纳入」）
import { deriveSatelliteWaterEdge, deriveBuiltUpShare, deriveShorelineShape, deriveWaterEdgeFromImagery, deriveShorelineShapeFromImagery } from './satellite_shoreline.ts';
// B3299：影像建筑 × OSM 建筑覆盖交叉校验（第五源，发现 OSM 覆盖缺口）
import { crosscheckBuildingCoverage } from './building_coverage_crosscheck.ts';
import type { SatelliteIndexResult } from './satellite_index.ts';
import { analyzeLuopan, analyzeWangXiang } from '../luopan_engine.ts';
import type { WangXiangResult } from '../luopan_engine.ts';
import { degreeToMountain, coordToGrid, computeAspect, getElevation } from './terrain.ts';
import { assembleStandardOutput, rasterizeWaterBodies, describeVeinDegradation, type CorrectionPatch } from './vein_contract.ts';
// B3288：评估模式（既有穴/坟评估——与寻龙点穴同一计算链）
import { evaluateExistingXue } from './xue_evaluation.ts';
import { detectTianxinShidao, detectZhanChun, fenJinLookup, computeQiGather } from './xue_qing.ts';
// 阶段2 W4：经供给适配层取条文（支持 W5 鉴权下发/测试注入，默认同步全量）
import { getPassagesBySource } from '../passages/passage_provider.ts';
import { executePassageRules, applyPassageEvidenceToScores } from '../passage_rule_engine.ts';
import { produceWaterMouthTokens } from './water_method.ts';
import { produceFacingTokens } from './facing_tokens.ts';
import { produceWaterDirTokens, produceSandDirTokens, produceNoSandTokens } from './water_sand_dir_tokens.ts';
import { produceYuejianTokens } from './yuejian_tokens.ts';
import { producePeriodTokens } from './period_tokens.ts';
import type { PassageEvidence } from '../passage_rule_engine.ts';
import { runYinExtendedAnalysis } from './extended_analysis.ts';
import { verdictDragonAuthenticity } from './dragon_classify.ts';   // B5402
import type { YinExtendedAnalysis } from './extended_analysis.ts';
import { resolveFamilyMembers, familySittingConflicts } from '../../family_members.ts';

// Re-export 子模块

/**
 * 对 DEM 中的 NaN 值进行最近邻插值填充
 * 确保龙脉提取不会因大量 NaN 而找不到峰值
 *
 * 阶段2 W4：由多轮四邻膨胀（最坏 O(max(w,h)×w×h)）改为两遍扫描
 * 距离变换（chamfer）传播最近有效值，复杂度 O(w×h)。
 */
function fillDEMNaN(dem: DEMGrid): DEMGrid {
  const { width, height, data } = dem;
  const filled = new Float32Array(data.length);
  filled.set(data);

  // 距离场 + 最近有效值场：有效格距离 0，NaN 格初始 Infinity
  const dist = new Float32Array(data.length);
  const src = new Float32Array(data.length);
  for (let i = 0; i < filled.length; i++) {
    if (isNaN(filled[i])) { dist[i] = Infinity; src[i] = 0; }
    else { dist[i] = 0; src[i] = filled[i]; }
  }

  const D1 = 1, D2 = 1.4142135; // 直邻/斜邻代价（chamfer 近似欧氏）
  // 前向扫描（左上→右下）：从 左/上/左上/右上 传播
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const idx = r * width + c;
      if (dist[idx] === 0) continue;
      if (c > 0 && dist[idx - 1] + D1 < dist[idx]) { dist[idx] = dist[idx - 1] + D1; src[idx] = src[idx - 1]; }
      if (r > 0) {
        const up = idx - width;
        if (dist[up] + D1 < dist[idx]) { dist[idx] = dist[up] + D1; src[idx] = src[up]; }
        if (c > 0 && dist[up - 1] + D2 < dist[idx]) { dist[idx] = dist[up - 1] + D2; src[idx] = src[up - 1]; }
        if (c < width - 1 && dist[up + 1] + D2 < dist[idx]) { dist[idx] = dist[up + 1] + D2; src[idx] = src[up + 1]; }
      }
    }
  }
  // 后向扫描（右下→左上）：从 右/下/右下/左下 传播
  for (let r = height - 1; r >= 0; r--) {
    for (let c = width - 1; c >= 0; c--) {
      const idx = r * width + c;
      if (dist[idx] === 0) continue;
      if (c < width - 1 && dist[idx + 1] + D1 < dist[idx]) { dist[idx] = dist[idx + 1] + D1; src[idx] = src[idx + 1]; }
      if (r < height - 1) {
        const down = idx + width;
        if (dist[down] + D1 < dist[idx]) { dist[idx] = dist[down] + D1; src[idx] = src[down]; }
        if (c < width - 1 && dist[down + 1] + D2 < dist[idx]) { dist[idx] = dist[down + 1] + D2; src[idx] = src[down + 1]; }
        if (c > 0 && dist[down - 1] + D2 < dist[idx]) { dist[idx] = dist[down - 1] + D2; src[idx] = src[down - 1]; }
      }
    }
  }

  // 写回：NaN 格取最近有效值；全图无有效值时补 0
  for (let i = 0; i < filled.length; i++) {
    if (isNaN(filled[i])) filled[i] = dist[i] === Infinity ? 0 : src[i];
  }

  return { ...dem, data: filled };
}

/**
 * M1-T1.1：统计 DEM 曲率场坡形占比（排除边缘一圈，避免有限差分伪影），
 * 返回凸坡/凹坡/直坡比例与平均剖面曲率；无有效样本返回 null。
 */
function summarizeCurvature(
  curvature: Float32Array,
  dem: DEMGrid,
): { convexRatio: number; concaveRatio: number; straightRatio: number; avgProfileCurvature: number } | null {
  const { width, height } = dem;
  let convex = 0, concave = 0, straight = 0;
  let sum = 0, count = 0;
  for (let r = 1; r < height - 1; r++) {
    for (let c = 1; c < width - 1; c++) {
      const idx = r * width + c;
      const cv = curvature[idx];
      if (!isFinite(cv)) continue;
      const form = classifySlopeForm(cv);
      if (form === 'convex') convex++;
      else if (form === 'concave') concave++;
      else straight++;
      sum += cv;
      count++;
    }
  }
  if (count === 0) return null;
  return {
    convexRatio: Math.round((convex / count) * 100) / 100,
    concaveRatio: Math.round((concave / count) * 100) / 100,
    straightRatio: Math.round((straight / count) * 100) / 100,
    avgProfileCurvature: Math.round((sum / count) * 1e6) / 1e6,
  };
}
export type { DEMGrid } from './terrain.ts';
export { computeSlope, computeAspect, computeFlowAccumulation, getElevationProfile, coordToGrid, coordToGridUnclamped, gridToCoord, gridToLatLng, haversineDistanceKm, withinRadius, distanceToCircleEdgeKm, sampleElevationAt } from './terrain.ts';
export {
  isRidgePoint,
  traceRidgeLine,
  traceAncestors,
  calculateUndulation,
  calculateSinuosity,
  detectTerrainRange,
  classifyDragonLevelAdvanced,
  computeDragonMorphology,
  countWrappingLayers,
  wrappingLayersToken,
} from './dragon_vein_trace.ts';
export type { AncestorMountain, DragonMorphology } from './dragon_vein_trace.ts';
export { extractDragonVeins, classifyDragonLevel, calculateDragonStrength, analyzeDragonDirection, findAncestorMountain, findParentMountain, detectGorge, detectGorgeMorphs, evaluateTuoxie, detectCurtainSpread, extractApproach, classifyApproachPattern, detectConstriction, detectFortress, detectTerrainType, extractFlatDragonVeins, smoothPath, computePathFidelity, veinRenderStyle, evaluateSevenEssentials } from './dragon_vein.ts';
export { analyzeFourSymbols } from './four_symbols.ts';
export { extractWaterSystem, determineWaterEntry, determineWaterExit, evaluateSanheWater, evaluateSanheWaterScore, evaluateNineStarWater, checkHuangQuan, findWaterGate, STAGE_FORTUNE, calculateLuMaGuiRen, evaluateSanheComprehensiveScore, detectWaterMouthSands, buildNineStarDirections } from './water_method.ts';
export type { LuMaGuiRenResult, NineStarDirection } from './water_method.ts';
export { findFacingMountain, findTableMountain, evaluateMountainShape, analyzeMingTang, calculateFacing, calculateSitting, findLeShan, findGuiShan, analyzeMountainLayers, detectGuanGuiQinYao } from './mountain_method.ts';
export type { LeShanResult, GuiShanResult, MountainLayer } from './mountain_method.ts';
export { classifyNineStarPeak, nineStarScoreAdjust } from './nine_star_peaks.ts';
export type { NineStarPeak } from './nine_star_peaks.ts';
export { runXingjiaQuantify } from './xingjia_runner.ts';
export type { XingjiaResult, XingjiaQuantifyContext } from './xingjia_runner.ts';
export { determineDaozhang } from './daozhang_method.ts';
export type { DaozhangResult } from './daozhang_method.ts';
export { generateXueCandidates, evaluateXuePoint, selectBestXuePoints, isTerrainSuitable, ANCIENT_CRITERIA, generateScoreSummary, validateFacingWuxing, collectNoVeinProximityPoints } from './point_selection.ts';
export type { WuxingValidation } from './point_selection.ts';

// ═══════════════════════════════════════════
// 主分析函数
// ═══════════════════════════════════════════

/**
 * 阴宅风水综合分析
 *
 * 流程：
 * 1. 获取/生成 DEM 数据
 * 2. 检测地形类型
 * 3. 根据地形类型提取龙脉（山区→峰值追踪，平原→水系定龙）
 * 4. 计算汇水面积 → 提取水系
 * 5. 生成候选穴位
 * 6. 评估每个候选点（龙、砂、水、穴、向）
 * 7. 选择最优穴位
 * 8. 计算精确朝向/坐向
 * 9. 组装报告
 */
/**
 * 两段式扩展重跑复用快照类型（DEFER 1）：
 * Pass 1（首轮分析）把已获取的 OSM 水体/道路 + 卫星 NDWI 快照随 details 返回，
 * Pass 2（祖山截断扩展重跑）由 useYinAnalysis 从 details 读回并透传本参数，跳过重复网络请求。
 * 仅 OSM_CACHE（dem_client 模块级缓存）在 Worker 路径下不可用（新 Worker=新模块图），
 * 故需本参数跨 Pass/跨进程桥接。
 */
export interface PrefetchedSnapshot {
  osmWaterBodies?: unknown[];
  osmRoads?: unknown[];
  /** 桥/塔/铁路要素（寻龙点穴优化 3.1，fetchOSMBridgesTowers 产出） */
  osmBridges?: unknown[];
  osmTowers?: unknown[];
  osmRailways?: unknown[];
  osmBuildings?: unknown[];
  /** B3299：服务端影像分析结果（前端取好后随请求传入，避免引擎层发网络请求） */
  imageryAnalysis?: unknown;
  /** 卫星 NDWI 栅格；经远程 JSON 往返后 grid 可能退化为普通数组（NaN→null），复用前需归一化 */
  satelliteCtx?: import('./satellite_index.ts').SatelliteIndexResult | null;
  /**
   * B3767：**降级状态必须跟着数据一起复用**。
   *
   * 实测（2026-10-26 晚 Overpass 不可达）：Pass 1 如实 `osmDegraded:true`（water 0 / roads 0），
   * 但 Pass 2 走 prefetch 复用同一批**空数组**时把 `osmFetchFailed` 重置为 false →
   * 同一份报告两段给出相反的诚实性结论（"没拿到" 被读成 "本地就没有"）。
   */
  osmFetchFailed?: boolean;
  osmFailDetail?: string;
}

/**
 * 归一化 prefetched 中的 satelliteCtx：
 * 本地 structured clone 保留 Float32Array（NaN 完好）直接返回；
 * 远程 JSON 往返后 grid 退化为普通数组（NaN→null），转回 Float32Array 且 null→NaN，
 * 避免评分层 Number.isNaN(null)===false 误判无效像元为枯水、以及 null.toFixed(3) 抛 TypeError（HTTP 500）。
 * 参考 useYinDerived.ts 同款兜底手法。
 */
export function normalizeSatelliteCtx(raw: PrefetchedSnapshot['satelliteCtx']): import('./satellite_index.ts').SatelliteIndexResult | null {
  if (!raw) return null;
  const r = raw as import('./satellite_index.ts').SatelliteIndexResult & { grid?: unknown };
  if (r.grid instanceof Float32Array) return r;
  if (Array.isArray(r.grid)) {
    return {
      ...r,
      grid: Float32Array.from(r.grid, (v: unknown) => (v === null || v === undefined || Number.isNaN(v as number) ? NaN : (v as number))),
    };
  }
  return null;
}

/**
 * B4446：OSM 要素到主穴的最小距离（米）。`coordinates` 可能是折线，取最近顶点。
 * 无法计算时返回 `undefined`（**不返回 0** —— 0 会被读成"贴穴"）。
 */
function distanceToBestPoint(
  coords: unknown,
  xue: [number, number] | undefined,
): number | undefined {
  if (!xue || !Array.isArray(coords) || coords.length === 0) return undefined;
  const toRad = Math.PI / 180;
  let best = Number.POSITIVE_INFINITY;
  for (const pt of coords as unknown[]) {
    if (!Array.isArray(pt) || pt.length < 2) continue;
    const lat = Number(pt[0]); const lng = Number(pt[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const dLat = (lat - xue[0]) * 110540;
    const dLng = (lng - xue[1]) * 111320 * Math.cos(xue[0] * toRad);
    const d = Math.hypot(dLat, dLng);
    if (d < best) best = d;
  }
  return Number.isFinite(best) ? Math.round(best) : undefined;
}

/**
 * B5640 —— 微地形要素是否需要"局部高分辨率重算"。
 *
 * 判据：全局网格 >60m/格。依据（B5633 量化）：案山 50–300m / 朝山 300–1500m / 乐山·鬼山 100–500m /
 * 祖山链 0.5–5km 分段 —— 60m 以上时这些区间只剩 0–2 格，采不到就是"未检出"。
 */
export function needsMicroTerrainRefinement(resolutionM: number): boolean {
  return Number.isFinite(resolutionM) && resolutionM > 60;
}

export async function analyzeYinHouse(
  input: YinHouseInput,
  demData?: DEMGrid,
  onProgress?: (percent: number, message: string) => void,
  /** 两段式扩展重跑复用：Pass 2 传入 Pass 1 已获取的 OSM/NDWI，避免重复网络请求 */
  prefetched?: PrefetchedSnapshot,
): Promise<FengshuiReport> {
  const timestamp = new Date().toISOString();
  // B3754：阶段计时（dem / osm / 分析）。此前只知道"整段 22s"，OSM 分项 wall 只有 3.6s，
  // 剩下 19s 花在哪**无从判断**——没有分项就只能靠猜，而猜出来的优化往往是错的。
  const __t0 = Date.now();
  // 段边界（第一版曾把"龙脉提取 + 候选点生成"算进 osmMs，实测 osmMs 17.6s 而 OSM 扇出墙钟只有 7.4s，
  // 才露出这个错误标注——**打点必须落在真正的阶段边界上**）：
  //   demMs     = 起始 → DEM 就绪（含 HD 双源融合网络等待）
  //   terrainMs = DEM 就绪 → 候选穴点生成完（坡度/汇流/龙脉提取/候选筛选，纯计算）
  //   osmMs     = OSM/NDWI/NDVI 并行扇出的**墙钟**（= osmTimings.wall）
  //   analysisMs= 扇出等待结束 → 函数出口（逐候选评分、条文、契约装配）
  //   **B3765 起 `demMs/terrainMs/osmMs` 可能互相重叠**（OSM 扇出与寻龙并发），
  //   所以"分项相加 = totalMs"不再成立——`overlapFanout=true` 就是给消费方的显式提示。
  const phaseTimings: {
    demMs: number; terrainMs: number; osmMs: number; analysisMs: number; totalMs: number; demSource: string;
    water: number; roads: number; bridges: number; ndwi: number; ndvi: number; wall: number; radius: number;
    earlyWaterMs: number; earlyWaterRadius: number; demSynthetic: boolean; overlapFanout: boolean;
    earlyWaterSource: string;
  } = {
    demMs: 0, terrainMs: 0, osmMs: 0, analysisMs: 0, totalMs: 0,
    demSource: demData ? 'client' : (input.bbox ? 'fetch' : 'synthetic'),
    water: 0, roads: 0, bridges: 0, ndwi: 0, ndvi: 0, wall: 0, radius: 0,
    earlyWaterMs: 0, earlyWaterRadius: 0, demSynthetic: false, overlapFanout: true, earlyWaterSource: 'network',
  };

  // 1. 获取 DEM（优先传入 → 自动获取真实 DEM → 降级合成）
  let dem: DEMGrid;
  if (demData) {
    dem = demData;
  } else if (input.bbox) {
    // M4-T4.1：阴宅默认 HD 高密度网格（化生脑/球檐等微地形判定依赖密网格，spec §4.1）；
    // 回退链 hd → standard → 合成，HD 拉取失败（数据源上限/网络）时降级不中断
    try {
      const { fetchTerrainData } = await import('../dem_client');
      try {
        dem = await fetchTerrainData(input.bbox, {
          resolution: input.resolution,
          gridSize: 'hd',
          fuse: true, // 决策①：双源反方差融合（≤5s 收集第二成功源），提升低质量区脊线可靠性
          onProgress: (p, m) => onProgress?.(Math.round(p * 0.4), m),
        });
      } catch {
        dem = await fetchTerrainData(input.bbox, {
          resolution: input.resolution,
          gridSize: 'standard',
          fuse: true,
          onProgress: (p, m) => onProgress?.(Math.round(p * 0.4), m),
        });
      }
    } catch {
      dem = generateSyntheticDEM(input);
    }
  } else {
    /**
     * B4763 —— **没有 bbox 也没有 DEM** 时，之前直接产合成地形并把原因写成
     * "DEM 数据源全部不可用" —— 那是**归因错误**：真实原因是"调用方没给 DEM / 没给 bbox"
     * （实测：`POST /api/fengshui/yin` 只传 lat/lng/radiusKm ⇒ `demMs 2ms / fetch-synthetic`，
     * 而同参数 curl `/api/dem/copernicus` 200/5.9s 正常）。API 使用者会据此以为上游挂了。
     */
    dem = generateSyntheticDEM(input);
    if (dem?.metadata) {
      dem.metadata.degradationReason = '本次请求未提供 DEM 且未给 bbox（前端会自动取 DEM；纯 API 调用需自备 DEM 或改用 /api/analyze）';
      dem.metadata.warning = '未提供 DEM 也未给 bbox，已用合成地形（高斯山包）；仅供演示，不可替代真实测绘数据';
    }
  }

  // 1.3 识别合成/低质量 DEM 并给出明确警告（G42 打点：数据面描述，无用户隐私）
  if (dem.metadata?.synthetic) {
    console.warn(`[寻龙] 警告：当前使用合成 DEM 数据，${dem.metadata.warning || '不可替代真实测绘数据'}`);
    /**
     * B4764 —— 打点分类也要按**归因**分开：此前所有合成地形都记成 `DEM 数据源不可用`，
     * 于是"API 没给 DEM"与"上游真的挂"在统计里混成一类（B4763 只改了报告文案，没改这里）。
     */
    recordAndFlush(
      'yin-dem',
      /未提供 DEM/.test(String(dem.metadata.degradationReason ?? '')) ? 'DEM 未提供' : 'DEM 数据源不可用',
      '合成 DEM',
      dem.metadata.warning ?? undefined,
    );
  } else if (dem.metadata?.degraded) {
    console.warn(`[寻龙] 警告：DEM 数据质量降级，${dem.metadata.warning || '请谨慎参考'}`);
    recordAndFlush('yin-dem', 'DEM 数据质量降级', '低精度 DEM', dem.metadata.warning ?? undefined);
  }

  phaseTimings.demMs = Date.now() - __t0;
  phaseTimings.demSynthetic = !!dem.metadata?.synthetic;
  // B3754 补：`demSource` 必须反映**实际拿到什么**，而不是"我们尝试了什么"——
  // 实测：`fetchTerrainData` 内部降级为合成 DEM 时并不抛错，于是 `demSource:'fetch'`
  // 让"DEM 其实是合成地形"这件事在报告里完全看不出来（而它会一路影响所有判据的可信度）。
  phaseTimings.demSource = dem.metadata?.synthetic
    ? (demData ? 'client-synthetic' : 'fetch-synthetic')
    : dem.metadata?.degraded
      ? (demData ? 'client-degraded' : 'fetch-degraded')
      : (demData ? 'client' : 'fetch');
  // 1.5 填充 DEM 中的 NaN 值（防止龙脉提取因 NaN 而返回空）
  const nanCount = Array.from(dem.data).filter(v => isNaN(v)).length;
  if (nanCount > 0) {
    console.warn(`[寻龙] DEM 含 ${nanCount} 个 NaN 值 (${(nanCount / dem.data.length * 100).toFixed(1)}%)，执行插值填充`);
    recordAndFlush('yin-dem', 'DEM 含缺失值', 'NaN 插值填充', `NaN 数 ${nanCount}`);
    dem = fillDEMNaN(dem);
  }

  // 1.6 M1-T1.1：预热曲率场（凸/凹/直坡占比，供报告 details 与条文证据消费）
  const curvature = computeCurvature(dem);
  const curvatureStats = summarizeCurvature(curvature, dem);

  // 2. 检测地形类型
  const terrainType = detectTerrainType(dem);
  // B4043：地形判定依据（stdDev / 中心区 stdDev / 高程分位）—— 回答"凭什么判山龙"（此前无从核对）
  const terrainRelief = getLastTerrainRelief();

  // 3. 计算汇水面积 → 提取水系（水系在平原模式下也用于寻龙）
  onProgress?.(45, '正在分析水系...');
  const flowAcc = computeFlowAccumulation(dem);
  const rawWaterFeatures = extractWaterSystem(flowAcc, dem);
  // P1: 按汇水面积（distance 代理）降序排列，最多保留 15 条水系
  // B3280：DEM 汇水推演水统一标记 source='dem_inferred'（无 OSM 覆盖时的补盲源，
  //   与 OSM 实测水在置信度上分层——水上形态判据据此降级/标注）。
  let waterFeatures: WaterFeature[] = rawWaterFeatures
    .sort((a, b) => b.distance - a.distance)
    .slice(0, 15)
    .map((wf) => ({ ...wf, source: wf.source ?? ('dem_inferred' as const) }));

  // 4. 根据地形类型提取龙脉（含空结果重试机制）
  onProgress?.(50, '正在提取龙脉...');
  // 6.5 OSM 道路/水体前置获取（以 DEM 中心一次获取，半径覆盖全区），参与候选点评分
  //     失败降级为纯 DEM 分析并在结果中标注
  onProgress?.(70, '正在获取道路/水体/卫星指数数据...');
  let osmWaterBodies: any[] = [];
  let osmRoads: any[] = [];
  let osmBridges: any[] = [];
  let osmTowers: any[] = [];
  let osmRailways: any[] = [];
  let osmBuildings: any[] = []; // B3286
  let osmFetchFailed = false;
  // B3754：分项耗时统一记在 phaseTimings（见函数开头），避免多份对象不一致
  // B1246：记录具体失败部件（水体/道路/桥塔），供降级告警明示失败范围而非笼统「失败」
  let osmFailDetail = '';
  // M3-T3.2：卫星 NDWI 栅格全局获取（覆盖 DEM 范围；失败/无数据 → null，F7 静默跳过）
  // 性能优化（P0）：OSM 与 NDWI 无依赖且均为网络等待，合并并行发起（原串行减少一次网络往返）
  let satelliteCtx: SatelliteIndexResult | null = null;
  // B2596：NDVI 植被栅格（童山交叉校验用；拉取失败静默降级 null，与 NDWI 同款 F7 惯例）
  let ndviCtx: SatelliteIndexResult | null = null;

  // B3765：**这两段网络等待原本是串行的**——「3.5 水系禁区」（寻龙前）等完，
  // 才轮到「6.5 OSM 扇出」（评分前）。两段互不依赖（都只要 DEM 中心/半径），
  // 实测冷启动 earlyWater 6.6s + osm 扇出 6.0s ≈ 12.6s 全花在网络上，而地形计算只有 ~0.9s。
  // 处置：把 6.5 整段提前到寻龙之前**并发发起**（结果仍由外层变量承接，语义不变），
  // 寻龙/评分照旧在各自位置读这些变量——只是"等网络"不再叠加。
  const __osmFanout: Promise<void> = (async () => {
    // 两段式复用（DEFER 1）：Pass 2 传入 Pass 1 已获取结果时逐字段复用，跳过网络请求。
    // 字段级判断：任一字段存在即复用该字段，缺失字段补默认空值（空水体/空道路/NDWI失败均为合法状态，
    // 不能因空数组/null 而全量重拉）。satelliteCtx 经 JSON 往返后需归一化（null→NaN）。
    if (prefetched && (prefetched.osmWaterBodies !== undefined || prefetched.osmRoads !== undefined || prefetched.satelliteCtx !== undefined)) {
      osmWaterBodies = (prefetched.osmWaterBodies ?? []) as any[];
      osmRoads = (prefetched.osmRoads ?? []) as any[];
      osmBridges = (prefetched.osmBridges ?? []) as any[];
      osmTowers = (prefetched.osmTowers ?? []) as any[];
      osmRailways = (prefetched.osmRailways ?? []) as any[];
      osmBuildings = (prefetched.osmBuildings ?? []) as any[];
      satelliteCtx = normalizeSatelliteCtx(prefetched.satelliteCtx);
      // B3767：继承 Pass 1 的降级结论（缺省 false 仅为兼容旧快照；新快照会显式带这两个字段）
      osmFetchFailed = prefetched.osmFetchFailed === true;
      osmFailDetail = prefetched.osmFailDetail ?? '';
    } else {
      {
        const [centerLat, centerLng] = gridToLatLng(dem, Math.floor(dem.width / 2), Math.floor(dem.height / 2));
        const halfExtent = Math.max(dem.width, dem.height) * dem.resolution / 2;
        /**
         * B4320 —— **OSM 取数半径必须跟随寻龙范围**（用户反馈："水系只覆盖选中后的小部分范围"）。
         *
         * 原实现 `Math.min(3000, halfExtent + 500)`：20km 分析（halfExtent ≈ 8,900m）也**只取 3km 内**的水系
         * ⇒ 大河/水库落在 3–9km 时**完全不参与**（识别不全）。
         * 实测（2026-11-11，秦始皇陵，服务端代理）**半径变大几乎不增加耗时**：
         * ```
         * 3km  4,728/2,920ms  元素 23/7
         * 6km  3,865/3,080ms  元素 60/58
         * 10km 3,050/3,733ms  元素 90/81
         * 14km 3,385/3,631ms  元素 115/124
         * ```
         * ⇒ 上限改 `OSM_OSM_RADIUS_MAX_M`（默认 **15000**，env 可覆盖），下限仍 2000。
         */
        // B4321b：水系跟随范围；道路/桥塔守近场（放大到 6km 起就会 502）
        const osmRadius = resolveOsmRadius(halfExtent);
        const osmNearRadius = resolveOsmNearRadius(halfExtent);
        // B2596：NDVI 与 NDWI 并行拉取（两者独立网络等待，合并进同一次 Promise.all 不增加串行时延）
        // B2826：bbox 有限性守卫——dem 缓存回放/异常路径可能缺 bbox，此前产出
        //   "bbox=undefined,..." → 服务端 400（10-11 实录 ×3 无效出站）；守卫后静默跳过卫星指数。
        // B3275：补方向序守卫（w<e && s<n）与经纬界——10-18 实录仍有 3 次 400（durationMs=1
        //   参数校验层拒），有限性不足以挡方向序颠倒/越界，对齐服务端 400 判据前端早拒零出站。
        const __bboxRaw = dem.bbox as [number, number, number, number] | undefined;
        const __bboxOk = Array.isArray(__bboxRaw) && __bboxRaw.length === 4 &&
          __bboxRaw.every((n) => Number.isFinite(n)) &&
          __bboxRaw[0] < __bboxRaw[2] && __bboxRaw[1] < __bboxRaw[3] &&
          __bboxRaw[0] >= -180 && __bboxRaw[2] <= 180 && __bboxRaw[1] >= -85 && __bboxRaw[3] <= 85;
        const ndwiPromise = __bboxOk
          ? fetchSatelliteIndex(__bboxRaw, 'ndwi').catch(() => null)
          : Promise.resolve(null);
        const ndviPromise = __bboxOk
          ? fetchSatelliteIndex(__bboxRaw, 'ndvi').catch(() => null)
          : Promise.resolve(null);
        try {
          const { fetchOSMWaterBodies, fetchOSMRoads, fetchOSMBridgesTowers, fetchOsmRoadsBundleMerged } = await import('../dem_client');
          // B3754：**分开计时**。此前只知道"整段分析 22s"，不知道钱花在谁身上：
          // 三个 OSM 部件虽然已经 `Promise.all` 并行，但每个内部都有「2 次重试 × 3 级半径」，
          // 叠加 NDWI/NDVI 卫星栅格，实际是并行扇出后**等最慢的那个**。
          // 没有分项耗时就只能猜"是不是串行了"，所以这里就地打点，并把结果透出到报告
          // （`osmTimings`）——既服务于本次优化，也让以后"为什么慢"不用再猜。
          const tOsm = Date.now();
          const timed = async <T,>(p: Promise<T>): Promise<{ ms: number; v: T }> => {
            const t0 = Date.now();
            const v = await p;
            return { ms: Date.now() - t0, v };
          };
          // W15：用 null 区分「请求失败」与「合法空结果」，避免无水无路区域被误判为获取失败
          // 寻龙点穴优化 3.1：桥/塔单请求合并查询与水体/道路并行（不增加串行时延）
          /**
           * B4049 — **bridgetower 错开 600ms**，把瞬时 Overpass 并发从 3 降到 2。
           *
           * 现场（B4048）：`water / roads / bridgetower` 三查询并发打自代理时，bridgetower 会被
           * 判为**通道级失败**（镜像轮询耗尽/超时）⇒ 冷却 120s ⇒ 之后铁路/桥恒 0；
           * 而**单独**跑同一 ql 100% 成功（3.2s，89 条铁路 + 39 座桥）。
           * ⇒ 不是查询太大，是"同一瞬间三个大查询抢同一条出站通道"。
           *
           * 代价：bridgetower 晚 600ms 开始；总墙钟由最慢者决定，实测不影响端到端（OSM 段 ~7-8s）。
           * 计时口径：`phaseTimings.bridges` **减去** stagger，避免把"排队时间"算进查询耗时。
           */
          const BRIDGE_STAGGER_MS = 600;
          /**
           * B4328 —— **道路 + 桥塔合并成一条**（水系不动：它由 `earlyWater` 段先取，fan-out 那次是缓存命中）。
           *
           * 8×8 交替冷点（乡村、互不重叠）：`PAR2 median 7,464ms` vs **`MERGED2 4,193ms`**（快 44%）。
           * 失败（null，含 `OSM_BUNDLE_ROADS_BT=0` 关闭）⇒ 原样走两次独立查询。
           */
          const roadsBundle = await fetchOsmRoadsBundleMerged({
            lat: centerLat, lng: centerLng, nearRadius: Math.max(1000, osmNearRadius),
          }).catch(() => null);
          const [waterT, roadsT, bridgeT, ndwiT, ndviT] = await Promise.all([
            timed(fetchOSMWaterBodies(centerLat, centerLng, Math.max(2000, osmRadius)).catch(() => null)),
            roadsBundle ? Promise.resolve({ ms: 0, v: roadsBundle.roads }) : timed(fetchOSMRoads(centerLat, centerLng, osmNearRadius).catch(() => null)),
            (async () => {
              if (roadsBundle) return { ms: 0, v: roadsBundle.bridgeTower };   // B4328：合并路径无需 600ms 错峰
              await new Promise((r) => setTimeout(r, BRIDGE_STAGGER_MS));
              const t = await timed(fetchOSMBridgesTowers(centerLat, centerLng, Math.max(1000, osmNearRadius)).catch(() => null));
              return { ms: Math.max(0, t.ms - BRIDGE_STAGGER_MS), v: t.v };
            })(),
            timed(ndwiPromise),
            timed(ndviPromise),
          ]);
          phaseTimings.water = waterT.ms;
          phaseTimings.roads = roadsT.ms;
          phaseTimings.bridges = bridgeT.ms;
          phaseTimings.ndwi = ndwiT.ms;
          phaseTimings.ndvi = ndviT.ms;
          phaseTimings.wall = Date.now() - tOsm;
          phaseTimings.radius = osmRadius;
        (phaseTimings as unknown as Record<string, number>).nearRadius = osmNearRadius;   // B4321b：道路/桥塔用的近场半径
          const water = waterT.v;
          const roads = roadsT.v;
          const bridgeTower = bridgeT.v;
          osmWaterBodies = water ?? [];
          osmRoads = roads ?? [];
          osmBridges = bridgeTower?.bridges ?? [];
          osmTowers = bridgeTower?.towers ?? [];
          osmRailways = bridgeTower?.railways ?? [];
          osmBuildings = bridgeTower?.buildings ?? []; // B3286：高建筑（人工地物）
          // W15/B1246：null=请求失败（dem_client 含重试+扩半径后仍败）；[]=合法空结果。
          // 任一部件失败即标记降级，并记录具体部件（此前 water/roads 实际从不返回 null，
          // 导致 osmFetchFailed 永不触发、失败被静默吞为「无数据」——B1246 修复）
          const failedParts = [
            ...(water === null ? ['水体'] : []),
            ...(roads === null ? ['道路'] : []),
            ...(bridgeTower === null ? ['桥塔'] : []),
            /**
             * B4237：桥塔查询**降级重试成功但舍掉建筑** ⇒ 只报 `建筑`。
             * 这样"桥/塔/铁路照常参与评分"这件事在告警里说得清（B4211 的主语/后果/范围三问）。
             */
            ...(bridgeTower !== null && (bridgeTower as { buildingsSkipped?: boolean }).buildingsSkipped === true ? ['建筑'] : []),
          ];
          osmFetchFailed = failedParts.length > 0;
          osmFailDetail = failedParts.join('/') || '';
          satelliteCtx = ndwiT.v;
          ndviCtx = ndviT.v;
        } catch (osmErr) {
          // OSM数据获取失败不影响主流程，降级为纯 DEM 分析（NDWI 在途结果仍可取）
          // B3751：**必须把原因打出来**——此前这里完全静默，导致"全部失败"只报现象不报原因，
          // 排查只能靠猜（B3750 就是这样绕了一大圈才发现是相对 URL）。
          //
          // B3753：但**级别不能是 console.error**。OSM 拿不到是**降级**（结果里已带
          // `osmDegraded/detail`，界面还会提示），不是故障；而 `console.error` 会被
          // `installConsoleErrorCapture()` 收进 `server_errors-*.jsonl`，直接污染
          // `verify:prod` 的"近 10 分钟无真实错误"判据——降级一旦变成判据，真故障就被淹了。
          // 改为：warn（控制台可见，不进错误日志）+ 引擎兜底打点（`yin-osm`，可统计可检索）。
          const osmErrText = osmErr instanceof Error ? `${osmErr.name}: ${osmErr.message}` : String(osmErr);
          console.warn('[OSM] 水系/道路/桥塔获取异常，降级为纯 DEM 分析:', osmErrText);
          recordAndFlush('yin-osm', 'OSM 水系/道路/桥塔获取异常', '降级为纯 DEM 分析', osmErrText.slice(0, 200));
          osmFetchFailed = true;
          osmFailDetail = '全部';
          satelliteCtx = await ndwiPromise;
          ndviCtx = await ndviPromise;
        }
      }
    }
  })();

  // 3.5 龙脉重构 P0-1：OSM 水系禁区前置获取 + 栅格化（追踪前就绪）
  onProgress?.(48, '正在获取水系禁区...');
  const [demC_lat, demC_lng] = gridToLatLng(dem, Math.floor(dem.width / 2), Math.floor(dem.height / 2));
  const halfExtentM = Math.max(dem.width, dem.height) * dem.resolution / 2;
  // B3104：类型对齐 OsmWaterLine（type 收窄为五枚举，聚水局判定依赖 lake/reservoir 透传）
  let osmWaterEarly: Array<{ name: string; type: 'river' | 'lake' | 'stream' | 'reservoir' | 'canal'; distance: number; coordinates: [number, number][] }> = [];
  const __tEarly = Date.now();
  // B3754：半径必须与下方「6.5 OSM 前置获取」用的完全一致（那边是 `Math.max(2000, osmRadius)`，
  // osmRadius=min(3000, halfExtent+500)）。此前这里少了 `max(2000, …)`，小范围时两个半径不同
  // （950 vs 2000）→ `OSM_CACHE`（按中心+半径取整做键）必然 miss → 同一次分析把水体查两遍。
  // B4320：与主路径同口径（跟随寻龙范围，上限 OSM_RADIUS_MAX_M）
  const earlyRadius = resolveOsmRadius(halfExtentM);
  // B3771：**预取已经把水体给我了，就别再查一遍**。
  //
  // 实测（B3770 之后）：客户端预取把 `osmWaterBodies` 一起送进来了，6.5 扇出因此走 prefetch 分支（`osmMs=0`），
  // 但「3.5 水系禁区」这段仍然按老逻辑自己发一次 Overpass → `earlyWaterMs 2,957ms` 白等。
  // 复用条件：快照里**明确带了这个字段**（哪怕是空数组——那是"范围内确实没有水"，不是"没拿到"）；
  // 快照未带字段（老客户端/Pass 2 缺项）→ 照旧自己取。
  const prefetchedWater = prefetched?.osmWaterBodies;
  let earlyWaterSource: 'prefetched' | 'network' | 'skipped' = 'network';
  if (prefetchedWater !== undefined) {
    osmWaterEarly = prefetchedWater as typeof osmWaterEarly;
    earlyWaterSource = 'prefetched';
  } else {
    try {
      const { fetchOSMWaterBodies } = await import('../dem_client');
      osmWaterEarly = (await fetchOSMWaterBodies(demC_lat, demC_lng, earlyRadius).catch(() => null)) ?? [];
    } catch { /* 失败降级纯 DEM 分析 */ }
  }
  // B3754：**这次查询是网络等待，不是地形计算**——不单独计时的话 `terrainMs` 会把
  // "龙脉提取"读成 10 秒级耗时（实测踩过），优化方向就会被打到错的地方。
  phaseTimings.earlyWaterMs = Date.now() - __tEarly;
  phaseTimings.earlyWaterRadius = earlyRadius;
  // B3771：来源要写进报告——否则 `earlyWaterMs≈0` 会被读成"这次查得特别快"，
  // 而事实是"这次压根没查"（数据来自客户端预取）。
  phaseTimings.earlyWaterSource = earlyWaterSource;
  // 栅格化：水体折线缓冲 45-75m → waterMask（1=禁入）
  const bufferCells = Math.max(1, Math.round((dem.resolution <= 30 ? 45 : 75) / dem.resolution));
  const veinWaterMask = rasterizeWaterBodies(dem, osmWaterEarly, bufferCells);
  // B1227：OSM 真实水体 → 来去水主干注入（此前来去水只吃 DEM 推演虚拟水，
  // 导致玉带/割脚/缠玄武/明堂水等形态在真实河道场景大面积失效）。真实水优先，
  // DEM 推演水仅作 OSM 未覆盖区补盲；形态 token 以穴点+朝向在段 2（选穴后）重算。
  if (osmWaterEarly.length > 0) {
    /**
     * B4320b —— **`maxDist` 也必须跟随寻龙范围**（默认 3000 会把取到的大河丢掉）。
     *
     * 现场：半径已改 10,490m（B4320），但报告里水系仍是 **23 条 / 最远 9.85km**——与 3km 时一模一样。
     * 原因是这一层：`convertOsmWaterToFeatures(..., opts.maxDist = 3000)` 用「折线最近点距离 > 3km 就丢」，
     * 于是 3–10km 的河道**取回来了又被扔掉**（"两处夹死"的第二处）。
     */
    const osmConverted = convertOsmWaterToFeatures(osmWaterEarly, [demC_lat, demC_lng], 180, dem, {
      maxDist: Math.max(3000, earlyRadius),
    });
    if (osmConverted.features.length > 0) {
      waterFeatures = mergeWaterFeatures(osmConverted.features, waterFeatures, [demC_lat, demC_lng]);
    }
  }
  // strict 降级标注（诚实化：非 strict 重试时 meta.warning 记录）
  let veinRetryNonStrict = false;

  let dragonVeins;
  if (terrainType === 'flat') {
    dragonVeins = extractFlatDragonVeins(dem, waterFeatures);
    if (dragonVeins.length === 0) {
      // R4：平原空结果不再降级山区算法（会把 5m 微地形起伏识别为假主龙），
      //     改为二次放宽平洋龙阈值重试；仍空则由下方 generateSyntheticDragonVeins 兜底并标低置信
      console.warn('[寻龙] 平原模式未找到龙脉，放宽平洋龙阈值二次重试');
      recordAndFlush('yin-dragon', '平原模式未找到龙脉', '放宽平洋龙阈值二次提取', 'elevTolerance=5 / minVerifiedPoints=2');
      dragonVeins = extractFlatDragonVeins(dem, waterFeatures, { elevTolerance: 5, minVerifiedPoints: 2 });
    }
  } else {
    // 龙脉重构 P0-1：strict=true 跨谷零容忍（横向剖面验证+显式过峡+宽限收紧）+ OSM 水系禁区
    dragonVeins = extractDragonVeins(dem, { strict: true, waterMask: veinWaterMask });
    // P1-1③ 山地空结果二次放宽重试：strict 过严断链导致空结果时，放宽门槛以非 strict 重跑
    if (dragonVeins.length === 0) {
      console.warn('[寻龙] strict 模式未找到龙脉，降级非 strict 重试（60m）');
      recordAndFlush('yin-dragon', 'strict 追踪无结果', '降级非 strict 重试', 'minShortMeters=60');
      veinRetryNonStrict = true;
      dragonVeins = extractDragonVeins(dem, { minShortMeters: 60, waterMask: veinWaterMask });
    }
  }

  // 4.5 如果龙脉仍然为空，生成合成龙脉（确保报告非空）
  if (dragonVeins.length === 0) {
    console.warn('[寻龙] 未找到龙脉，生成合成龙脉路径');
    recordAndFlush('yin-dragon', '真实提取无龙脉结果', '合成龙脉路径（低置信）');
    dragonVeins = generateSyntheticDragonVeins(dem);
  }

  // 4.6 主龙保底：分级收紧可能导致 0 条主龙，此处仅从真实提取脉中升格最强一条；
  //     合成兜底脉（synthetic）永不升主龙，避免直线假龙被渲染为红色主脉
  if (dragonVeins.length > 0 && !dragonVeins.some(v => v.level === 'main')) {
    const realVeins = dragonVeins.filter(v => !v.synthetic);
    if (realVeins.length > 0) {
      // 优先升格"曲折有致"的最强脉（蜿蜒指数≥1.05），全直线时退而取最强
      const curved = realVeins.filter(v => (v.sinuosity ?? 1) >= 1.05);
      const pool = curved.length > 0 ? curved : realVeins;
      const strongest = pool.reduce((a, b) => (b.strength > a.strength ? b : a));
      strongest.level = 'main';
    } else {
      console.warn('[寻龙] 仅存在合成参考脉（低置信），不判定主龙');
      recordAndFlush('yin-dragon', '仅存在合成参考脉', '不判定主龙（低置信）');
    }
  }

  // 5. 生成候选穴位（传递 slope 和 flowAcc 供地形适宜性过滤）
  onProgress?.(65, '正在生成候选穴位...');
  const slope = computeSlope(dem);
  // B1198：用户指定寻龙范围（searchRadiusKm）→ 圆形硬约束掩码——
  // 龙穴候选必须在圆内（龙脉可超范围追远，由 6c 扩界负责）；缺省不启用（向后兼容）
  const xueCircleMask = input.searchRadiusKm && input.searchRadiusKm > 0
    ? { centerLat: input.latitude, centerLng: input.longitude, radiusKm: input.searchRadiusKm }
    : undefined;
  if (xueCircleMask) {
    logger.debug('yin', '[寻龙] B1198 穴位硬约束启用：半径 ' + input.searchRadiusKm + 'km，圆外候选排除');
  }
  // B3287：范围模式（用户需求④）——strict=圆外排除；prefer=圆内优先、允许就近外扩
  const searchRangeMode: 'strict' | 'prefer' = input.searchRangeMode === 'prefer' ? 'prefer' : 'strict';
  /**

   * B4409 —— **输入中心点必须进候选**（见 `generateXueCandidates` 的 `seedPoints` 注释）。

   * 同时把 `evaluatePoint`（评估既有穴/坟）也带上：它本来就要被评，没理由不进候选集。

   */

  const seedPoints: Array<[number, number]> = [[input.latitude, input.longitude]];

  if (input.evaluatePoint?.coord) seedPoints.push(input.evaluatePoint.coord as [number, number]);

  const candidatesGenerated = generateXueCandidates(dem, dragonVeins, slope, flowAcc, xueCircleMask, searchRangeMode, seedPoints);
  /**
   * B4459 —— **候选点上限**（默认 600；`YIN_MAX_CANDIDATES<=0` 关闭）。
   *
   * 实测（2026-11-16 真实用户）：70km 跨度 ⇒ 1757 候选 × 27ms = 47.8s 分析、端到端 52.3s；
   * 而 20km 场景 88–136 候选只要 1.9–2.6s ⇒ 候选数是唯一的线性项。
   * 种子点（中心/评估点）**无条件保留**（B4409：否则会出现"范围内最优 < 你问的那块地"）。
   */
  const maxCandidates = (() => {
    const rawEnv = typeof process !== 'undefined' ? process.env?.YIN_MAX_CANDIDATES : undefined;
    if (rawEnv === undefined || rawEnv === '') return DEFAULT_MAX_CANDIDATES;
    const n = Number(rawEnv);
    return Number.isFinite(n) ? n : DEFAULT_MAX_CANDIDATES;
  })();
  const candidateCap = capCandidates(candidatesGenerated, { seeds: seedPoints, max: maxCandidates });
  const candidates = candidateCap.kept;
  // B3765c：`terrainMs` 的文档含义是「纯计算」，而这段窗口里还夹着「3.5 水系禁区」的网络等待
  // （B3765 起它与扇出共享同一次请求，但等待仍是等待）——扣掉才不会被读成"地形计算 7.6s"。
  phaseTimings.terrainMs = Math.max(0, Date.now() - __t0 - phaseTimings.demMs - phaseTimings.earlyWaterMs);

  // 6. 确定全局默认朝向（作为回退值）
  const defaultFacing = computeDefaultFacing(dragonVeins);

  await __osmFanout;
  phaseTimings.osmMs = phaseTimings.wall;
  // B3765b：**并发之后"分项相加"不再等于总时长**（扇出与寻龙重叠），减法算 analysisMs 会得到 0，
  // 看起来像"评估穴位不用时间"，比没有这个字段更误导。改为就地打点：等完扇出之后到函数出口的墙钟。
  const __tAnalysisStart = Date.now();
  // 7. 评估每个候选点（每个穴位独立计算朝向；OSM 道路煞/真实水形参与评分）
  onProgress?.(75, '正在评估穴位...');
  // 用户手输坐向优先（input.facing 直接参与评分，不再被 computePointFacing 恒非空短路忽略）
  const resolveFacing = (coord: [number, number]): number =>
    input.facing != null ? input.facing : (computePointFacing(coord, dragonVeins, dem) ?? defaultFacing);
  // B1 并行评估（Worker 池分片；失败/少点自动回退串行——调用方正确性不变）
  // B1205（15-4）：主脉开帐真形态提前探测一次，全路径（并行/串行回退）透传「穴在帐中」评分
  const mainVeinForCurtain = dragonVeins.find(v => v.level === 'main') || dragonVeins[0];
  const curtainMain = mainVeinForCurtain ? detectCurtainSpread(mainVeinForCurtain.path, dem) : null;
  let evaluatedPoints: XuePoint[];
  try {
    const { evaluateCandidatesParallel } = await import('./yin_analysis_client.ts');
    const parallelResult = await evaluateCandidatesParallel({
      candidates,
      dem,
      dragonVeins,
      waterFeatures,
      slope,
      flowAcc,
      osm: {
        roads: osmRoads,
        waterBodies: osmWaterBodies,
        bridges: osmBridges,
        towers: osmTowers,
        railways: osmRailways,
      },
      satelliteCtx,
      inputFacing: input.facing ?? null,
      defaultFacing,
      curtain: curtainMain,
      circleMask: xueCircleMask, // B1212：并行主路径透传圆边界罚分（此前仅串行回退生效）
    });
    if (parallelResult && parallelResult.length === candidates.length) {
      evaluatedPoints = parallelResult;
    } else {
      evaluatedPoints = candidates.map(coord => {
        const pointFacing = resolveFacing(coord);
        const xj = runXingjiaQuantify({ dem, coord: { lat: coord[0], lng: coord[1] }, facing: pointFacing, dragonVeins });
        return evaluateXuePoint(dem, coord, dragonVeins, waterFeatures, pointFacing, slope, flowAcc, '综合', {
          roads: osmRoads,
          waterBodies: osmWaterBodies,
          bridges: osmBridges,
          towers: osmTowers,
          railways: osmRailways,
          buildings: osmBuildings,
        }, xueCircleMask, xj.peakCtx, xj.sandCtx, satelliteCtx, curtainMain, searchRangeMode, (input as { imageryAnalysis?: unknown }).imageryAnalysis);
      });
    }
  } catch {
    evaluatedPoints = candidates.map(coord => {
      const pointFacing = resolveFacing(coord);
      const xj = runXingjiaQuantify({ dem, coord: { lat: coord[0], lng: coord[1] }, facing: pointFacing, dragonVeins });
      return evaluateXuePoint(dem, coord, dragonVeins, waterFeatures, pointFacing, slope, flowAcc, '综合', {
        roads: osmRoads,
        waterBodies: osmWaterBodies,
        bridges: osmBridges,
        towers: osmTowers,
        railways: osmRailways,
      }, undefined, xj.peakCtx, xj.sandCtx, satelliteCtx, curtainMain, searchRangeMode, (input as { imageryAnalysis?: unknown }).imageryAnalysis);
    });
  }

  // 8. 选择最优穴位（显式 hard 模式：四象/罗盘硬否决命中时评分降档≤40，与 yin_osm_veto 测试契约一致）
  const bestPoints = selectBestXuePoints(evaluatedPoints, 5, 'hard');

  // 8.5 确保各穴位朝向差异化（避免相邻穴位坐向完全相同）
  if (bestPoints.length > 1) {
    // 提取每个穴位的朝向度数（从 luopan 字符串转回度数，或用 computePointFacing）
    const facingValues = bestPoints.map(p => {
      if (p.luopan) return degreeToMountainAngle(p.luopan.facing);
      return resolveFacing(p.coordinates);
    });
    for (let i = 1; i < facingValues.length; i++) {
      for (let j = 0; j < i; j++) {
        let diff = Math.abs(facingValues[i] - facingValues[j]);
        if (diff > 180) diff = 360 - diff;
        if (diff < 10) {
          // 朝向过于接近，偏移一山 (15°)
          const newFacingDeg = (facingValues[i] + 15) % 360;
          const newSittingDeg = (newFacingDeg + 180) % 360;
          facingValues[i] = newFacingDeg;
          // 更新该穴位的 luopan（如果存在）
          if (bestPoints[i].luopan) {
            bestPoints[i].luopan = {
              ...bestPoints[i].luopan!,
              facing: degreeToMountain(newFacingDeg),
              sitting: degreeToMountain(newSittingDeg),
            };
          }
        }
      }
    }
  }

  // 9. 组装报告
  onProgress?.(88, '正在深化龙砂水分析...');
  const topPoint = bestPoints[0];
  const overallScore = topPoint?.score ?? 0;

  // M5-T5.1：主穴形家量化结果（块内供条文 token 注入、块外供 details.xingjiaElements）
  let xingjiaResult: XingjiaResult | null = null;

  // 9.0pre E1.1-E1.4 扩展分析（龙法深化/砂法扩展/水法细分/吉凶热区）
  let extendedAnalysis: YinExtendedAnalysis | null = null;
  if (topPoint) {
    const extFacing = topPoint.luopan
      ? degreeToMountainAngle(topPoint.luopan.facing)
      : (input.facing ?? defaultFacing);
    extendedAnalysis = runYinExtendedAnalysis(
      dem, dragonVeins, waterFeatures,
      topPoint.coordinates, extFacing,
      topPoint.features?.waterEntry, topPoint.features?.waterExit,
      slope, flowAcc, curtainMain,
      // B2615 以穴辨之：合格穴候选数+最优分（bestPoints 已过硬否决过滤）
      { candidateCount: bestPoints.length, topScore: bestPoints[0]?.score ?? 0 },
    );
  }
  onProgress?.(90, '正在生成分析报告...');

  // 9.0a 条文驱动规则引擎 — 用古籍准则调整五维评分
  let passageEvidence: PassageEvidence[] = [];
  let passageAdjustedScore = overallScore;
  /**
   * B4406 —— **"水形判不出来"这件事必须可见**。
   * `convertOsmWaterToFeatures()` 的 `notes` 之前**没有任何消费者**（只取 `tokens`），
   * 于是"穴前有近水但水形未能判定、因此不做明堂水判定"这条信息到不了用户眼前。
   * 这里收集起来，随 `recommendations` 一起出（面板与导出都会全量渲染该通道，B4067）。
   */
  const osmWaterShapeNotes: string[] = [];
  if (topPoint && topPoint.scores) {
    // 构建条文规则上下文：从已有分析结果中提取地形特征
    const terrainFeatureList: string[] = [terrainType];
    const fs = topPoint.features?.fourSymbols;
    if (fs && fs.qinglong.score > 40 && fs.baihu.score > 40 && fs.zhuque.score > 40 && fs.xuanwu.score > 40) {
      terrainFeatureList.push('four_symbols_complete');
    }
    if (topPoint.features?.waterEntry) terrainFeatureList.push('water_embrace');
    // B1227：OSM 真实水形态 token（以穴点+实际朝向重算：玉带/缠玄武/明堂水/割脚/反弓/直冲）
    {
      const b1227Facing = topPoint.luopan
        ? degreeToMountainAngle(topPoint.luopan.facing)
        : (input.facing ?? defaultFacing);
      if (osmWaterEarly.length > 0) {
        const osmAtXue = convertOsmWaterToFeatures(osmWaterEarly, topPoint.coordinates, b1227Facing, dem, {
          maxDist: Math.max(3000, earlyRadius),   // B4320b：与取数半径同口径（否则取回来又被 maxDist 丢掉）
        });
        for (const note of osmAtXue.notes ?? []) {
          if (/水形未能判定|明堂水/.test(note) && !osmWaterShapeNotes.includes(note)) osmWaterShapeNotes.push(note);
        }
        for (const tok of osmAtXue.tokens) {
          if (!terrainFeatureList.includes(tok)) terrainFeatureList.push(tok);
        }
      }
    }
    if (topPoint.features?.waterExit) {
      const wg = findWaterGate(dem, topPoint.features.waterExit, topPoint.coordinates);
      if (wg && wg.isLocked) terrainFeatureList.push('water_gate_locked');
    }
    if (topPoint.dragonFeatures?.gorge) terrainFeatureList.push('dragon_peeling');
    if (topPoint.scores.dragon >= 70 && dragonVeins.some(v => v.path.length > 30)) {
      terrainFeatureList.push('dragon_undulating');
    }
    if (dragonVeins.some(v => v.level === 'main' && v.path.length > 20)) {
      terrainFeatureList.push('star_peaks_visible');
    }
    // 风口检测：砂手不足时判定为 wind_exposed
    if (topPoint.scores.sand < 45) terrainFeatureList.push('wind_exposed');
    if (terrainType === 'flat' && topPoint.scores.sand < 40) terrainFeatureList.push('no_shelter');
    // 两水夹龙
    if (waterFeatures.length >= 2) terrainFeatureList.push('two_waters_embrace');
    // 水缠特征
    if (topPoint.features?.waterEntry && topPoint.features?.waterExit) {
      terrainFeatureList.push('water_wrapping');
    }
    // 平原高起
    if (terrainType === 'flat' && topPoint.scores.dragon >= 60) {
      terrainFeatureList.push('flat_terrain', 'high_origin');
    }
    // 五不葬检测
    if (topPoint.scores.xue < 30) {
      terrainFeatureList.push('barren_hill');
    }
    // 案山/朝山/九星峰形注入（接通撼龙经·人子须知条文 feature_match）
    const tf = topPoint.features;
    if (tf?.tableMountain) terrainFeatureList.push('desk_mountain_present');
    if (tf?.facingMountain) terrainFeatureList.push('worship_mountain_present');
    // M5-T5.2：九星 9 星 token 映射补全（与 xingjia_runner.NINE_STAR_TOKEN 对齐，文曲正形蛇行样 → snake_like_dragon）
    const NINE_STAR_TOKEN: Record<string, string> = {
      '贪狼': 'greedy_wolf_peak', '巨门': 'giant_gate_peak', '廉贞': 'fire_star_peak',
      '破军': 'broken_army_shape', '禄存': 'salary_star_body',
      '武曲': 'military_star_peak', '左辅': 'left_assistant_peak', '右弼': 'right_assist_hidden',
      '文曲': 'snake_like_dragon',
    };
    for (const mt of [tf?.facingMountain, tf?.tableMountain]) {
      const tok = mt?.nineStar?.star ? NINE_STAR_TOKEN[mt.nineStar.star] : undefined;
      if (tok && !terrainFeatureList.includes(tok)) terrainFeatureList.push(tok);
    }
    // 明堂具备（面积>0 且开阔度达标）
    if (tf?.mingTang && tf.mingTang.area > 0 && tf.mingTang.openness >= 40 && !terrainFeatureList.includes('mingtang_present')) {
      terrainFeatureList.push('mingtang_present');
    }
    // 割脚水（来水贴穴过近）与去水可辨（接通放水法中文桥）
    // B3204 豁免：《地理古镜》穴前忌割脚水诀「离穴满寻不足虑，天心水聚自然休」——
    // B3208 精判：天心严格义=面状水体在朝向 ±45° 前扇区（明堂正中，waterJu.tianxin）才豁；
    // 宽松面状水体仍推聚水局条（FSLX_053 不变），但不豁割脚之劫。
    const _waterJuRes = extendedAnalysis?.waterExtended?.waterJu;
    const tianxinGather = _waterJuRes?.ju === '聚水局' && _waterJuRes?.tianxin === true;
    if (tf?.waterEntry && tf.waterEntry.distance < 50 && !tianxinGather) terrainFeatureList.push('foot_cutting_water');
    if (tf?.waterExit && tf.waterExit.distance < 9999) terrainFeatureList.push('water_exit_present');
    // 龙之缠护（支龙≥2）
    if (dragonVeins.filter(v => v.level === 'branch').length >= 2) {
      terrainFeatureList.push('dragon_escorts_present', 'main_dragon_with_branches');
    }
    // 入首五式与天门地户（E1 扩展分析产出）
    if (extendedAnalysis?.dragonClassification) {
      const RUSHOU_TOKEN: Record<string, string> = {
        '直龙入首': 'direct_entry_head', '回龙入首': 'return_dragon_facing_ancestor',
        '飞龙入首': 'flying_dragon_descent', '潜龙入首': 'hidden_dragon_underground',
      };
      const rt = RUSHOU_TOKEN[extendedAnalysis.dragonClassification.rushou.type];
      if (rt && !terrainFeatureList.includes(rt)) terrainFeatureList.push(rt);
    }
    const tmdh = extendedAnalysis?.waterExtended?.tianmenDihu;
    if (tmdh?.tianmenOpen) terrainFeatureList.push('heaven_gate_open');
    if (tmdh?.dihuClosed && !terrainFeatureList.includes('earth_door_closed')) terrainFeatureList.push('earth_door_closed');
    // E1.1-E1.3 扩展分析产出的特征标记注入（去重），接通峦头条文 feature_match
    if (extendedAnalysis) {
      for (const f of extendedAnalysis.features) {
        if (!terrainFeatureList.includes(f)) terrainFeatureList.push(f);
      }
    }
    // R2a 外环境手动标注特征词注入（去重）：面板 expandEnvFeatures 产出，接通煞气/四象/环抱条文
    if (Array.isArray(input.environFeatures)) {
      for (const f of input.environFeatures) {
        if (typeof f === 'string' && !terrainFeatureList.includes(f)) terrainFeatureList.push(f);
      }
    }
    // M5-T5.1：主穴形家量化全链编排（峰态/五星/九星/穴星/砂体/龙脉 → 要素+token，details 与条文共用）
    xingjiaResult = runXingjiaQuantify({
      dem,
      coord: { lat: topPoint.coordinates[0], lng: topPoint.coordinates[1] },
      facing: resolveFacing(topPoint.coordinates),
      dragonVeins,
    });
    // M1-T1.3：形家量化 token 注入（F4 过峡束气 / F5 开帐角度 / M1-T1.1 主导坡形）——追加于 terrainFeatureList 尾部
    const mainVeinForTokens = dragonVeins.find(v => v.level === 'main') || dragonVeins[0];
    if (mainVeinForTokens) {
      const gTok = gorgeToken(mainVeinForTokens.gorgeWidthRatio);
      if (gTok && !terrainFeatureList.includes(gTok)) terrainFeatureList.push(gTok);
      const kTok = kaizhangToken(mainVeinForTokens.kaizhangAngle);
      if (kTok) {
        if (!terrainFeatureList.includes(kTok)) terrainFeatureList.push(kTok);
        // dragon_kaizhang 为 produced 不可派生，随开帐档直注（接通开帐条文）
        if (!terrainFeatureList.includes('dragon_kaizhang')) terrainFeatureList.push('dragon_kaizhang');
      }
      // B1427：缠护重数量化（撼龙经「一重纒是一重关」）——token 直注接通缠护条文
      const wrap = countWrappingLayers(mainVeinForTokens.pathFull ?? mainVeinForTokens.path, dem);
      const wTok = wrappingLayersToken(wrap.layers);
      if (!terrainFeatureList.includes(wTok)) terrainFeatureList.push(wTok);
    }
    const sTok = dominantSlopeForm(curvatureStats);
    if (sTok && !terrainFeatureList.includes(sTok)) terrainFeatureList.push(sTok);
    // M5-T5.1：形家量化要素 tokens 注入（峰态/九星/砂体/穴星 token → 条文 feature_match，去重）
    for (const tok of xingjiaResult.tokens) {
      if (!terrainFeatureList.includes(tok)) terrainFeatureList.push(tok);
    }
    // M5-T5.2：二十四山方位 token 注入（水来/水去/砂驻/无砂/龙来向/向坐合龙，接通方位条文）
    // 数据源：WaterFeature.direction（water_method.degreeToMountain 产出）、MountainFeature.direction、
    //         mainVein.path[0]（峰顶祖山侧起点）→ calculateFacing → degreeToMountain
    const TWENTY_FOUR_SHAN = [
      '壬', '子', '癸', '丑', '艮', '寅',
      '甲', '卯', '乙', '辰', '巽', '巳',
      '丙', '午', '丁', '未', '坤', '申',
      '庚', '酉', '辛', '戌', '乾', '亥',
    ];
    const pushTok = (tok: string): void => {
      if (!terrainFeatureList.includes(tok)) terrainFeatureList.push(tok);
    };
    // B1406：水法/砂法二十四方位 token 统一由生产器产出（genWaterDir 48 条 + genSandDir sand_at/no_sand）
    // 旧内联 water_from/exit 无 flowType 守卫已移除——无水兜底占位 {direction:'子',flowType:'无'} 曾伪产 FP
    try {
      const sandTokList = [...produceWaterDirTokens(tf), ...produceSandDirTokens(tf)];
      for (const t of sandTokList) pushTok(t);
      for (const t of produceNoSandTokens(
        sandTokList.filter(x => x.startsWith('sand_at_')).map(x => x.slice('sand_at_'.length)),
      )) pushTok(t);
    } catch (e) {
      // B3753：降级 ≠ 故障——`console.error` 会被收进 server_errors → 污染 verify:prod 判据
      console.warn('[yin] 水砂方位 token 生产失败（降级不阻塞）:', e);
      recordAndFlush('yin-token', '水砂方位 token 生产失败', '跳过该批条文 token', String(e).slice(0, 160));
    }
    // B1378：三合水法四大局十二长生 token（genWaterMouth income/mouth 家族，96 条）
    // 局序 0木/1火/2金/3水，宫序=十二长生；direction 非 24 山时缺省不产（防误判）
    try {
      for (const t of produceWaterMouthTokens(topPoint.luopan?.sitting, tf?.waterEntry?.direction, tf?.waterExit?.direction)) pushTok(t);
    } catch (e) {
      console.warn('[yin] 水口长生 token 生产失败（降级不阻塞）:', e);
      recordAndFlush('yin-token', '水口长生 token 生产失败', '跳过该批条文 token', String(e).slice(0, 160));
    }
    // B1379：择日派月建 token（genYueJian 144 条）——勘察当月月支 × 坐山/来水/去水双山地支方
    // 节气月支用近似表（developer_note，节边界±1天；条文粒度整月可接受）
    try {
      for (const t of produceYuejianTokens(new Date(), [
        topPoint.luopan?.sitting, tf?.waterEntry?.direction, tf?.waterExit?.direction,
      ])) pushTok(t);
    } catch (e) {
      console.warn('[yin] 月建 token 生产失败（降级不阻塞）:', e);
      recordAndFlush('yin-token', '月建 token 生产失败', '跳过该批条文 token', String(e).slice(0, 160));
    }
    // 砂驻方位旧内联块已并入 B1404/B1405 生产器（含四象实测砂，同山去重），无砂补集逻辑上移至 B1406 块
    // 龙来向：穴点 → 主龙脉峰顶起点（祖山侧）方位角 → 二十四山
    if (mainVeinForTokens && mainVeinForTokens.path.length > 0) {
      const fromShan = degreeToMountain(calculateFacing(topPoint.coordinates, mainVeinForTokens.path[0]));
      pushTok(`dragon_from_${fromShan}`);
      // 向坐合龙：龙来向与坐山一致（《人子须知》坐穴定向，龙从坐方来）
      if (topPoint.luopan?.sitting === fromShan) pushTok(`dragon_${fromShan}_facing_match`);
    }
    // B1403：向法 token（genFacingA 可判子集 26 token/27 条：组合对/形峦/黄泉/四库/三合旺宫/龙向同卦/分金/玄空盘）
    // 诚实化：兼向替盘/空亡线/三针/辅星水法等 18 条无可靠口径，不产（见 facing_tokens.ts 头注）
    try {
      let dragonShanForFacing: string | undefined;
      if (mainVeinForTokens && mainVeinForTokens.path.length > 0) {
        dragonShanForFacing = degreeToMountain(calculateFacing(topPoint.coordinates, mainVeinForTokens.path[0]));
      }
      for (const t of produceFacingTokens(topPoint.luopan ?? null, tf, dragonShanForFacing)) pushTok(t);
    } catch (e) {
      console.warn('[yin] 向法 token 生产失败（降级不阻塞）:', e);
      recordAndFlush('yin-token', '向法 token 生产失败', '跳过该批条文 token', String(e).slice(0, 160));
    }
    // B1404：水法/砂法 token 生产（见上方 B1406 块；no_sand 相对无砂补集同源）
    // M5-T5.2：九穴形 token 注入（《地理五诀》窝/钳/乳结穴；突穴/平阳等无契约 token 不产）
    const XUE_SHAPE_TOKEN: Record<string, string> = {
      '窝穴': 'nest_point', '乳穴': 'nipple_point', '钳穴': 'hairpin_point',
    };
    if (topPoint.xueShape) {
      const xTok = XUE_SHAPE_TOKEN[topPoint.xueShape];
      if (xTok) pushTok(xTok);
    }

    // 阶段五死规则接通 P1#5：元运/双星理气 token（genYun216/genYunDetail/genDualStar 家族）
    // 诚实化：兼向替盘/无坐向/元运超覆盖区间时缺省不产（producePeriodTokens 内部裁决）
    let periodTokenNote = '';
    try {
      const periodRes = producePeriodTokens(input, topPoint.luopan ?? null);
      periodTokenNote = periodRes.note;
      for (const t of periodRes.tokens) pushTok(t);
    } catch (e) {
      console.warn('[yin] 元运理气 token 生产失败（降级不阻塞）:', e);
      recordAndFlush('yin-token', '元运理气 token 生产失败', '跳过该批条文 token', String(e).slice(0, 160));
    }
    // 阶段五死规则接通 P1#5：120 分金格 token（genFenJin120 家族，坐山维度）
    // 口径：offsetFromCenter |o|≤1.5° 正线；1.5-4.5° 兼（左负右正）；4.5-7.5° 偏（出卦）
    // 左右符号约定：offset<0 记左（工程约定，与罗盘逆时针侧对齐）
    try {
      const fp = topPoint.luopan?.fenjinPrecision;
      const sitShan = topPoint.luopan?.sitting;
      if (fp && sitShan) {
        const o = fp.offsetFromCenter;
        const kind = Math.abs(o) <= 1.5 ? 0
          : Math.abs(o) <= 4.5 ? (o < 0 ? 1 : 2)
          : (o < 0 ? 3 : 4);
        pushTok(`fenjin_${sitShan}_${kind}`);
      }
    } catch (e) {
      console.warn('[yin] 分金格 token 生产失败（降级不阻塞）:', e);
      recordAndFlush('yin-token', '分金格 token 生产失败', '跳过该批条文 token', String(e).slice(0, 160));
    }

    // B4297：条文匹配也在 analysisMs 内（且随自定义条文线性增长）——单独计时，才能区分"点评估慢"与"条文慢"
    const __tPassage = Date.now();
    passageEvidence = executePassageRules({
      type: 'yin',
      scores: topPoint.scores,
      terrainFeatures: terrainFeatureList,
      // 坐山/朝向二十四山名：接通 direction_match 条件与阴阳龙中文桥
      sittingMountain: topPoint.luopan?.sitting,
      facingDirection: topPoint.luopan?.facing,
      // 阶段五批 1：明堂平均坡度（tilted_mingtang 派生；analyzeMingTang 运行时返回 slopeAvg 扩展字段）
      mingTangSlopeAvg: (topPoint.features?.mingTang as MingTangFeature & { slopeAvg?: number } | undefined)?.slopeAvg,
    });

    // B4297：条文段耗时（含自定义条文；与 analysisMs 分开记）
    (phaseTimings as unknown as Record<string, number | string>).passageMs = Date.now() - __tPassage;
    (phaseTimings as unknown as Record<string, number | string>).passageEvidenceCount = passageEvidence.length;

    // 将条文规则的评分调整应用到五维分数
    if (passageEvidence.length > 0) {
      const { adjustedScores } = applyPassageEvidenceToScores(
        topPoint.scores,
        passageEvidence,
      );
      /**
       * B4428b —— **条文调整也要写进明细**（否则"分"与"为什么"再次对不上）。
       *
       * 实测（汉阳陵）：`scoreBreakdowns.water.totalScore 0` 而 `scores.water **29**`
       * —— 差额正是这里按条文证据一次性加的（29 分来自 5 条水法条文）。
       * 用户在「最低项为什么」里按明细求和只能得到 0。
       */
      const __prevScores = { ...topPoint.scores };
      topPoint.scores.dragon = adjustedScores.dragon;
      topPoint.scores.sand = adjustedScores.sand;
      topPoint.scores.water = adjustedScores.water;
      topPoint.scores.xue = adjustedScores.xue;
      topPoint.scores.facing = adjustedScores.facing;
      {
        const bds = topPoint.scoreBreakdowns as Record<string, { totalScore: number; factors: { name: string; measurement: string; ideal: string; contribution: number; reasoning: string }[] } | undefined> | undefined;
        for (const dim of ['dragon', 'sand', 'water', 'xue', 'facing'] as const) {
          const bd = bds?.[dim];
          if (!bd) continue;
          const delta = (topPoint.scores as Record<string, number>)[dim] - (__prevScores as Record<string, number>)[dim];
          if (!Number.isFinite(delta) || delta === 0) continue;
          bd.factors.push({
            name: '古籍条文证据调整',
            measurement: `按条文证据调整 ${delta > 0 ? '+' : ''}${delta} 分（共 ${passageEvidence.length} 条条文）`,
            ideal: '—',
            contribution: delta,
            reasoning: '条文证据按体系规则调整五维分（与总分重算同一批输入）',
          });
          bd.totalScore = (topPoint.scores as Record<string, number>)[dim];
        }
      }
      /**
       * B4040g — **重算不许覆盖硬否决降档**（P0，实测抓到）。
       *
       * 现场（2026-11-08，真实地块）：主穴 `#1` 被 `collectVetoReasons` 判出
       * 「水反弓 + 路反弓 + 明堂不纳气」三项硬否决（`selectBestXuePoints` 已把它压到 40），
       * 但这里 `weightedTotal(scores)` **整体覆盖** `topPoint.score` ⇒ 主穴重新变成 **69 分**，
       * 比其余 4 个（40）都高 —— **破败最重的穴位反而排第一**。
       *
       * 修：重算只更新"扣分前基准"，最终分仍受硬否决上限约束（与 `selectBestXuePoints` 同一口径：
       * `min(score, 40)`）。`rawWeightedScore` 同步更新，报告里才能写清「加权 69/60 ⇒ 压至 40」。
       */
      const recomputed = weightedTotal(topPoint.scores);
      topPoint.rawWeightedScore = recomputed;
      topPoint.score = topPoint.veto?.vetoed ? Math.min(recomputed, 40) : recomputed;
      /**
       * B4518 —— **`scoreExplanation` 必须跟着重算更新**（否则"构成"停在 evaluate 阶段，与记录分对不上）。
       *
       * 现场（2026-11-17 真机，秦始皇陵）：面板显示 `加权 67 -10（向不合龙） = 57（记录分 75）`
       * —— `scoreExplanation.final 57` 是 evaluate 阶段的值，而 `score` 已被条文重算成 75（未否决），
       * 于是"构成"加起来既不等于记录分，也不等于 `rawWeightedScore`。
       *
       * 处置：把重算差额记为一条 adjustment、`final = recomputed`；若被硬否决压档，
       * 把 `floor` 写成 `{from: recomputed, to: score, reason: 否决项}`（与 B4040g 的 `min(score,40)` 同源）。
       * 恒等式：`weightedBase + Σadjustments === final`，且若 `floor` 存在则 `floor.to === score`。
       */
      {
        const exp = topPoint.scoreExplanation as
          | { weightedBase: number; adjustments: Array<{ kind: string; points: number }>; floor?: { from: number; to: number; reason: string }; final: number }
          | undefined;
        if (exp) {
          const delta = Math.round((recomputed - exp.final) * 10) / 10;
          if (Number.isFinite(delta) && delta !== 0) {
            exp.adjustments.push({ kind: '五维条文重算', points: delta });
          }
          exp.final = recomputed;
          if (topPoint.score < recomputed) {
            const reasons = (topPoint.veto?.reasons ?? []).join('、') || '硬否决';
            exp.floor = { from: recomputed, to: topPoint.score, reason: reasons };
          } else {
            delete exp.floor;
          }
        }
      }
      passageAdjustedScore = topPoint.score;
    }
  }

  /**
   * B5402 —— **龙真伪的「以穴辨之」不能停在条文调整前**：
   * `runYinExtendedAnalysis` 在 9.0pre 用当时的 `bestPoints[0].score` 生成
   * `dragonAuthenticity.tertiary.topScore` 与 evidence「最优 N 分」；随后五维条文重算
   * 会改写记录分（真报告 57 → 73），但 evidence 仍写 57，与候选表 73 矛盾。
   * 这里用重算后的 bestPoints 重新裁断（同一 `curtainMain` 输入），保证两者同源。
   */
  if (extendedAnalysis?.dragonClassification && extendedAnalysis.dragonAuthenticity) {
    extendedAnalysis.dragonAuthenticity = verdictDragonAuthenticity(
      extendedAnalysis.dragonClassification.rushou,
      curtainMain ?? null,
      { candidateCount: bestPoints.length, topScore: bestPoints[0]?.score ?? 0 },
    );
  }

  /**
   * 9.0 OSM水体/道路数据已在候选点评分前获取（见 6.5），此处复用；
   * 若前置结果为空（失败或合法无数据）且已定主穴，以主穴为中心补拉一次（覆盖 DEM 中心偏远场景）。
   *
   * B4216 — **但在预取路径上必须跳过**：
   * 客户端预取（B3770）已经按选中点取过三件套，并且**整块**交给引擎复用
   * （包括"空"这个事实：空数组 = 范围内确实没有）。此时再补拉一次意味着：
   * ①同一次分析多付 3 次 Overpass 往返（B3771「同一数据只取一次」的反例）；
   * ②补拉结果会**覆盖**预取结论，并把失败部件 merge 进 `osmFailDetail`
   *    ——实测 `b3767` 锁4：预取明确说「水体/道路」失败，报告却写成「水体/道路/桥塔」
   *   （桥塔是补拉那一次失败带进来的，预取里根本没有它）；
   * ③让这条"离线断言"变成依赖上游网络状态的用例（今天 Overpass 抖动就红了）。
   *
   * 判据：**预取提供了该字段（哪怕是空数组）就等于"这个范围就这样"**，不再补拉。
   */
  const __osmFromPrefetch = prefetched !== undefined
    && (prefetched.osmWaterBodies !== undefined || prefetched.osmRoads !== undefined);
  if (topPoint && !__osmFromPrefetch && osmWaterBodies.length === 0 && osmRoads.length === 0) {
    try {
      const { fetchOSMWaterBodies, fetchOSMRoads, fetchOSMBridgesTowers } = await import('../dem_client');
      const [water, roads, bridgeTower] = await Promise.all([
        fetchOSMWaterBodies(topPoint.coordinates[0], topPoint.coordinates[1], 2000).catch(() => null),
        fetchOSMRoads(topPoint.coordinates[0], topPoint.coordinates[1], 1000).catch(() => null),
        fetchOSMBridgesTowers(topPoint.coordinates[0], topPoint.coordinates[1], 1000).catch(() => null),
      ]);
      osmWaterBodies = water ?? [];
      osmRoads = roads ?? [];
      osmBridges = bridgeTower?.bridges ?? [];
      osmTowers = bridgeTower?.towers ?? [];
      osmRailways = bridgeTower?.railways ?? [];
      // W15/B1246：任一请求成功即服务可达（即使结果为空）；仍失败则保留降级标记并更新失败部件
      if (water !== null || roads !== null || bridgeTower !== null) {
        const failedParts = [
          ...(water === null ? ['水体'] : []),
          ...(roads === null ? ['道路'] : []),
          ...(bridgeTower === null ? ['桥塔'] : []),
        ];
        // B3767：**降级标记是"粘"的**——一次部分失败不该被后面一次补拉擦掉。
        // 补拉成功只说明"通道此刻可达"，而参与评分的首批数据仍然是空的（覆盖不全这件事没变）。
        // 实测踩过：Pass 1 拉取失败（water 0/roads 0）→ 9.0 补拉到一次成功（也是空）→
        // `osmDegraded` 从 true 变 false，同一份报告两段给出相反的诚实性结论。
        osmFetchFailed = osmFetchFailed || failedParts.length > 0;
        const merged = Array.from(new Set(
          [...(osmFailDetail || '').split('/'), ...failedParts].filter(Boolean),
        ));
        osmFailDetail = merged.join('/');
      }
    } catch (osmErr) {
      /**
       * B4094 — **空 catch 会把"补拉失败"变成看不见的事**。
       *
       * 这里是 9.0 的二次补拉（Pass 1 之后按 topPoint 再取一次水系/道路/桥塔）。
       * 若它抛错而 catch 什么都不做，数据停在上一次的结果、**降级标记也不会更新**
       * ⇒ 报告可能显示"OSM 完整"而实际只用了 Pass 1 的部分数据。
       *
       * 处置：留痕 + 把降级标记设为真（B3767 口径：标记是"粘"的，只会更保守）。
       */
      console.warn('[OSM] 补拉（9.0）异常，保留上一次结果并标记降级:', String((osmErr as Error)?.message ?? osmErr).slice(0, 120));
      osmFetchFailed = true;
      osmFailDetail = [osmFailDetail, '补拉失败'].filter(Boolean).join('/');
    }
  }

  // 9a. 主穴精确朝向/坐向计算（基于明堂中心或朝山）
  let preciseFacing = topPoint?.luopan
    ? degreeToMountainAngle(topPoint.luopan.facing)
    : (input.facing ?? defaultFacing);
  let preciseSitting = calculateSitting(preciseFacing);
  // 明堂中心（穴位前方约200m；仅 area>0 时有值，供契约 nodes）
  let mingTangNodeInput: { innerCenter: [number, number]; area: number } | null = null;
  if (topPoint && topPoint.features?.mingTang && topPoint.features.mingTang.area > 0) {
    // 从穴位看向明堂中心
    const radDir = preciseFacing * (Math.PI / 180);
    const mingTangOffset = 200 / 111320; // 约200米
    const mingTangCenter: [number, number] = [
      topPoint.coordinates[0] + Math.cos(radDir) * mingTangOffset,
      topPoint.coordinates[1] + Math.sin(radDir) * mingTangOffset,
    ];
    // 龙脉重构：明堂中心坐标供契约 nodes.mingtang 消费（此前局部变量未透出）
    mingTangNodeInput = { innerCenter: mingTangCenter, area: topPoint.features.mingTang.area };
    preciseFacing = calculateFacing(topPoint.coordinates, mingTangCenter);
    preciseSitting = calculateSitting(preciseFacing);
  } else if (topPoint?.features?.facingMountain?.position) {
    // 从穴位看向朝山
    preciseFacing = calculateFacing(topPoint.coordinates, topPoint.features.facingMountain.position);
    preciseSitting = calculateSitting(preciseFacing);
  }
  // 回退：使用龙脉进入方向的反方向（已在 computeDefaultFacing 中处理）

  // 24山方位名称
  const facingMountainName = degreeToMountain(preciseFacing);
  const sittingMountainName = degreeToMountain(preciseSitting);
  const sittingFacing = `坐${sittingMountainName}向${facingMountainName}`;

  // 9b. 寻龙核心要素计算
  // 为每个最优穴位计算独立的龙脉特征
  for (const pt of bestPoints) {
    const mainVein = dragonVeins.find(v => v.level === 'main') || dragonVeins[0];
    if (mainVein && mainVein.path.length > 0) {
      // 祖山逆向追溯（依据《撼龙经》认祖归宗原则）
      // 从穴位沿龙脉反向追踪，识别少祖山/父山/祖山层级
      const ancestorChain = traceAncestors(dem, mainVein.path, pt.coordinates);

      // 优先使用逆向追溯结果，回退到原有方法
      const ancestorFromChain = ancestorChain.find(a => a.type === '祖山');
      const lesserFromChain = ancestorChain.find(a => a.type === '少祖山');
      const parentFromChain = ancestorChain.find(a => a.type === '父山');

      const ancestor = ancestorFromChain
        ? [ancestorFromChain.position.lat, ancestorFromChain.position.lng] as [number, number]
        : findAncestorMountain(mainVein, dem);
      const parent = parentFromChain
        ? [parentFromChain.position.lat, parentFromChain.position.lng] as [number, number]
        : findParentMountain(mainVein, pt.coordinates, dem);
      const gorge = detectGorge(mainVein.path, dem);
      // R15-T1.2:开帐真形态检测(垂直剖面两翼探测,不再依赖分支起点近似)
      const curtain = detectCurtainSpread(mainVein.path, dem);
      const approach = extractApproach(mainVein.path, pt.coordinates);
      // R15-T1.4 入首五格：入首段走向 vs 穴位坐向（优先 per-point 罗盘向，回退全局精确坐向）
      const ptFacingLocal = pt.luopan ? Math.round(degreeToMountainAngle(pt.luopan.facing)) : Math.round(preciseFacing);
      const approachPattern = classifyApproachPattern(approach, pt.coordinates, dem, {
        sittingDeg: calculateSitting(ptFacingLocal),
        dropThreshold: 60,
      });
      const constriction = detectConstriction(mainVein.pathFull ?? mainVein.path, dem);
      // R15-T1.3:过峡形态细分(蜂腰/鹤膝/串珠/崩洪)与束气脱卸有效性
      // 注：mainVein.path 是骨架（5-50 点），过峡检测需全路径 pathFull（骨架太平找不到低谷）
      const gorgeMorphs = detectGorgeMorphs(mainVein.pathFull ?? mainVein.path, dem);
      const tuoxie = evaluateTuoxie(mainVein.pathFull ?? mainVein.path, constriction, pt.coordinates, dem);
      // B4693：同时取覆盖度，供"罗城未合（覆盖 X°＜270°）"如实告知（判据阈值未改）
      const fortressDetail = detectFortressDetailed(pt.coordinates, dem);
      const fortress = fortressDetail.coverageDeg >= 270 ? fortressDetail.points : [];

      pt.dragonFeatures = {
        ancestorMountain: ancestor ?? undefined,
        lesserAncestorMountain: lesserFromChain
          ? [lesserFromChain.position.lat, lesserFromChain.position.lng] as [number, number]
          : undefined,
        parentMountain: parent ?? undefined,
        gorge: gorge ?? undefined,
        curtainSpread: curtain ?? undefined,
        /**
         * B4705 —— 开帐（`curtainSpread`）在 8 个地块上 **0/8**（与龙格同款）。
         * 这里用**递降门槛重试**（15→10→6m）判断"差多少"：不改变判据（对外仍用默认 15m），
         * 只把"最小需要多高"记进 `curtainSpreadBasis`，供面板/审计说明"为什么没有开帐"。
         */
        curtainSpreadBasis: curtain ? undefined : (() => {
          const path = (mainVein.pathFull ?? mainVein.path) as [number, number][];
          for (const lift of [10, 6]) {
            if (detectCurtainSpread(path, dem, { minLift: lift })) {
              return `两翼抬升不足 15m（降到 ${lift}m 才成立）`;
            }
          }
          // B4708：连 6m 都不成立时，把**实测最大抬升**说出来（区分"差一点"与"根本没有两翼"）
          /**
           * B4709 —— 用**逐项诊断**替代"猜卡在哪"：
           * samples=两侧都见"先升后降"的候选数；maxLift=最大抬升；minLiftDiff=最小两侧差；minPeakGap=最小峰位差。
           */
          const d = detectCurtainSpreadDiagnostics(path, dem);
          if (d.samples === 0) {
            return `沿主脉两侧未出现"先升后降"形态（候选 0 处，剖面半宽 6 格）`;
          }
          const lift = Math.round(d.maxLift * 10) / 10;
          const diff = Number.isFinite(d.minLiftDiff) ? Math.round(d.minLiftDiff * 10) / 10 : null;
          const gap = Number.isFinite(d.minPeakGap) ? d.minPeakGap : null;
          if (d.passLift === 0) {
            return `两翼抬升不足（候选 ${d.samples} 处，最大 ${lift}m < 15m）`;
          }
          // B4709b：按"哪一级先归零"说卡点（逐级通过数，避免用不同样本的最小值拼出"看起来都过"）
          if (d.passDrop === 0) {
            return `抬升已达标（最大 ${lift}m），但**峰后无显著下降**：需 ≥${Math.round(d.dropNeedMax * 10) / 10}m`
              + `（该门槛 = max(5, 峰高×5%)，峰高按**绝对海拔**算 ⇒ 海拔越高要求越大，已登记待领域复核）：`
              + `${d.passLift} 处过了抬升、0 处过了下降`;
          }
          if (d.passSym === 0) {
            return `抬升与峰后下降都过，但**两侧不对称**（最小两侧差 ${diff ?? '-'}m，需 ≤max(15, 0.5·max)）`;
          }
          if (d.passGap === 0) {
            return `前三项都过，但**两侧峰位差过大**（最小 ${gap ?? '-'} 格，需 ≤3）`;
          }
          return `候选 ${d.samples} 处、四级过滤后仍 0（最终判据另有条件，如迎送）`;
        })(),
        approach,
        approachPattern: approachPattern ?? undefined,
        constriction: constriction ?? undefined,
        gorgeMorphs: gorgeMorphs.length > 0 ? gorgeMorphs : undefined,
        tuoxie: tuoxie ?? undefined,
        fortress: fortress.length > 0 ? fortress : undefined,
        fortressCoverageDeg: fortressDetail.coverageDeg,
        fortressOutline: fortressDetail.coverageDeg >= 180 && fortressDetail.coverageDeg < 270 ? fortressDetail.points : undefined,
      };
      /**
       * B4703 —— **`gorge` 单体字段在 8/8 地块上恒空**（普查：`detectGorge(mainVein.path)` 全 null），
       * 而 `gorgeMorphs`（走 `pathFull`）在多数地块**能检出**过峡（2D「过峡」组有子项）。
       * 后果：寻龙序列里「④ 过峡」这一环永远缺 —— 用户看到的是序列断了一格（"标注不清楚"）。
       * 处置：`gorge` 缺省时**回退到首个 morph 的位置**（morphs 才是当前权威来源，见 B4406/B4643）。
       */
      if (!pt.dragonFeatures.gorge && gorgeMorphs.length > 0) {
        pt.dragonFeatures.gorge = gorgeMorphs[0].pos;
      }
      /**
       * B4706 —— 过峡仍为空时回答"为什么"：把门槛降到 **5m** 再跑一次
       * （`detectMultipleGorges` 支持显式 dropThreshold）。判据不变（对外仍用自适应阈值）：
       *  - 5m 能检出 ⇒ "有低谷但落差未达阈值"（说明是灵敏度问题）；
       *  - 5m 也检不出 ⇒ "沿主脉无显著双降"（说明形态/采样问题，改阈值也救不了）。
       */
      if (!pt.dragonFeatures.gorge) {
        const fullP = mainVein.pathFull ?? mainVein.path;
        const probeG = detectMultipleGorges(fullP, dem, 5);
        // B4707b：把**路径点数与最小相邻落差**一并透出——否则"0 处"仍分不清是点太少还是地形太平
        const elevs = fullP.map(([la, ln]) => {
          const g = coordToGrid(dem, la, ln);
          return getElevation(dem, g[0], g[1]);
        }).filter((e) => Number.isFinite(e));
        let minDrop = 0;
        for (let i = 1; i < elevs.length; i++) {
          const d = elevs[i - 1] - elevs[i];
          if (d > minDrop) minDrop = d;
        }
        pt.dragonFeatures.gorgeBasis = probeG.length > 0
          ? `有低谷但落差未达自适应阈值（降到 5m 门槛可检出 ${probeG.length} 处）`
          : `沿主脉无显著双降（降到 5m 门槛 0 处；路径 ${fullP.length} 点，最大相邻落差 ${minDrop.toFixed(1)}m）`;
      }

      // R15-T1.5 龙法七要：得脉/乘气/识意/审变/知势/看星/察咽（纯函数，读已装配的 dragonFeatures）
      pt.dragonFeatures.sevenEssentials = evaluateSevenEssentials(
        pt.dragonFeatures, mainVein, pt.coordinates, dem,
      ) ?? undefined;
      // R15-T1.6 水口砂六类：罗星/罗城/华表/北辰/捍门/鱼袋（纯函数，读去水口与罗城）
      pt.dragonFeatures.waterMouthSands = detectWaterMouthSands(
        pt.coordinates,
        pt.features?.waterExit,
        dem,
        { fortress: pt.dragonFeatures.fortress },
      ) ?? undefined;
      // R15-T1.7 官鬼禽曜：官星/鬼星/禽星/曜星（纯函数，读去水口与龙脉末端）
      // 曜星候选池修复（2026-08-29）：原 filter(level==='sand') 在分级口径下近似空
      // （strength>25 且 >150m 即归 branch，实测 10km 真实 DEM 62 脉仅 1 条 sand 且距穴
      // >2km）→ 曜星恒 0；改用非主脉全部末端（branch+sand），由四重门控收敛
      // （同 DEM 实测：距穴 50-2000m 内 4 条、过尖削度 3 条 → 曜星 3，无泛滥回潮）
      pt.dragonFeatures.guanGuiQinYao = detectGuanGuiQinYao(
        dem,
        pt.coordinates,
        ptFacingLocal,
        {
          waterExit: pt.features?.waterExit,
          sandVeins: dragonVeins.filter(v => v.level !== 'main'),
        },
      ) ?? undefined;

      // R15-T1.8 杨公九星+五星：祖山/少祖山/父山/朝山/案山五角色星峰分类（含 81 变体映射）
      const starPeakRoles: Array<{ type: '祖山' | '少祖山' | '父山' | '朝山' | '案山'; pos: [number, number] | undefined }> = [
        { type: '祖山', pos: ancestor ?? undefined },
        { type: '少祖山', pos: lesserFromChain ? [lesserFromChain.position.lat, lesserFromChain.position.lng] as [number, number] : undefined },
        { type: '父山', pos: parent ?? undefined },
        { type: '朝山', pos: pt.features?.facingMountain?.position },
        { type: '案山', pos: pt.features?.tableMountain?.position },
      ];
      const starPeaks: DragonVeinFeatures['starPeaks'] = [];
      for (const role of starPeakRoles) {
        if (!role.pos) continue;
        const [gc, gr] = coordToGrid(dem, role.pos[0], role.pos[1]);
        const np = classifyNineStarPeak(dem, [gc, gr]);
        if (!np) continue;
        const wx = classifyWuxingPeak(dem, [gc, gr]);
        const variant = matchStarVariant(np.star, np);
        /**
         * B4858 —— 补「山体范围」：星名/形态只说明"像什么"，不说明"有多大"。
         * `delineateMountainRange()` 从峰顶 8 方向追踪到反向坡或出界（每个方向 ≤50 格），
         * 实测单峰 <1ms（`getElevation` 是纯数组读）；失败不阻断（缺省即"未计算"）。
         */
        let range: { radiusMeters: number; areaM2: number } | undefined;
        try {
          const dr = delineateMountainRange(dem, gc, gr);
          if (dr.radiusMeters > 0) range = { radiusMeters: dr.radiusMeters, areaM2: dr.areaM2 };
        } catch { /* 未计算即可，不影响星峰其余字段 */ }
        starPeaks.push({
          peakType: role.type,
          pos: role.pos,
          star: np.star,
          variant: variant ?? undefined,
          wuxing: wx?.wuxing ?? np.wuxing,
          auspicious: np.auspicious,
          confidence: np.confidence,
          ...(range ? { rangeRadiusM: Math.round(range.radiusMeters), rangeAreaM2: Math.round(range.areaM2) } : {}),
          /**
           * B4858 —— 山体范围**挂进既有 `desc` 通道**（2D 标签/3D 弹窗/链节点描述都读它），
           * 而不是新开一个"只有 3D 读"的字段（B4082：新字段必须有可见通道）。
           * 单位：半径取整到米；面积折算"万㎡"（<1 万㎡ 时写具体平方米，避免"0.0万㎡"）。
           */
          desc: `${np.star}${variant ? `·${variant}` : ''}（五星${wx?.wuxing ?? np.wuxing}）：${np.description}${wx ? `；${wx.desc}` : ''}${range ? `｜山体范围 ${Math.round(range.radiusMeters)}m ／ ${range.areaM2 >= 10000 ? `${(range.areaM2 / 10000).toFixed(1)}万㎡` : `${Math.round(range.areaM2)}㎡`}` : ''}`,
        });
      }
      pt.dragonFeatures.starPeaks = starPeaks.length > 0 ? starPeaks : undefined;
      // R15-T1.8 龙之四格（梧桐/芍药/蒹葭/杨柳，龙身枝脚对称性）
      /**
       * B4704 —— 龙格恒空（8/8 地块）时把**原因**留下来：主脉太短？还是左右枝脚样本不足？
       * 判据未改（仍要求 total≥2），只是不再"静默为空"。
       */
      const dragonPat = classifyDragonPatternDetailed(mainVein, dem);
      pt.dragonFeatures.dragonPattern = dragonPat.info ?? undefined;
      if (!dragonPat.info) {
        pt.dragonFeatures.dragonPatternBasis = dragonPat.reason
          ?? `左右枝脚 ${dragonPat.leftCount}/${dragonPat.rightCount}（合计 ${dragonPat.total}）`;
      }
      // R15-T1.8 三势三落（初/中/末势高差趋势 + 左/右/中落脉向）
      pt.dragonFeatures.sanShiSanLuo = classifySanShiSanLuo(mainVein, dem, pt.coordinates, ptFacingLocal) ?? undefined;

      // 寻龙主线：主脉选择 + 防折返整形 + 抽稀 + 龙势十二型 + 沿线要素序列（太祖→结穴）
      // 展示层消费（TerrainMap 寻龙模式）；失败静默不阻断穴位。
      try {
        const sel = selectMainDragonRoute(dragonVeins, dem, pt.coordinates);
        if (sel.vein && sel.vein.path && sel.vein.path.length > 1) {
          const straight = straightenDragonRoute(sel.vein.path, dem, pt.coordinates);
          const simp = simplifyMainRoute(straight, dem);
          const shi = classifyDragonShi(sel.vein, dem, {
            branchCount: dragonVeins.filter(v => v.level === 'branch').length,
            xuePoint: pt.coordinates,
          });
          const peelPoints = detectPeelPoints(sel.vein.path, dem);
          const chain = buildDragonRouteChain(simp.path, pt.dragonFeatures, pt.coordinates, peelPoints);
          /**
           * B4452 —— **路线要收尾到穴**。
           *
           * 实测（2026-11-13，3 个地块）：`dragonRoute.path` 终点距主穴
           * **1275m / 422m / 649m**（而 `reason` 里写着"距穴 417m"）——
           * 因为 `straightenDragonRoute()` 只做"定向 + 去折返"，**不会把路线接到穴位**。
           * 2D/3D 上表现为"龙脉断在穴前"，与「太祖→结穴」的叙事不符。
           *
           * 处置：终点与穴相距 > 1 个 DEM 网格且 ≤3km 时，**补上穴位点**（超过 3km 不强接，
           * 只记 `endGapM` 如实说明"脉未到穴"）。
           */
          const routePath = [...simp.path] as Array<[number, number]>;
          const lastPt = routePath[routePath.length - 1];
          const endGapM = lastPt ? Math.round(
            Math.hypot(
              (lastPt[0] - pt.coordinates[0]) * 110540,
              (lastPt[1] - pt.coordinates[1]) * 111320 * Math.cos((pt.coordinates[0] * Math.PI) / 180),
            ),
          ) : 0;
          const cellM = dem.resolution ?? 30;
          const endGapFilled = endGapM > cellM && endGapM <= 3000;
          if (endGapFilled) routePath.push([pt.coordinates[0], pt.coordinates[1]]);
          pt.dragonFeatures.dragonRoute = {
            selectedVeinId: sel.vein.name ?? undefined,
            reason: sel.reason,
            score: sel.score,
            path: routePath,
            /** B4452：原路线终点与穴的距离（米）与是否补接了穴位 */
            endGapM,
            endGapFilled,
            turnPoints: simp.turnPoints,
            shi,
            chain: chain.length > 0 ? chain : undefined,
            strength: sel.vein.strength,
          };
        }
      } catch (e) {
        // 寻龙主线计算失败不阻断穴位分析（渲染端回退旧逻辑）
        console.warn('[寻龙主线] 计算失败（跳过）:', e);
      }

      // 存储详细的祖山追溯结果（供报告使用）
      pt.ancestorChain = ancestorChain.length > 0 ? ancestorChain : undefined;
    }
  }

  // 主穴（bestPoints[0]）乐山/鬼山/案朝山层级 —— 顶层 details 直接引用，
  // 避免从 bestPoints[XuePoint] 误读 leShan（旧实现此处恒为 undefined 的隐患）
  const mainPtFacing = bestPoints[0]
    ? (bestPoints[0].luopan ? Math.round(degreeToMountainAngle(bestPoints[0].luopan.facing)) : Math.round(preciseFacing))
    : Math.round(preciseFacing);

  /**
   * B5640 —— **微地形要素的局部高分辨率重算**（用户：「平缓地块的案山/朝山/乐山/鬼山/禽星/祖山链 也要有」）。
   *
   * 根因（B5633 已量化）：这些判据的尺度是 50–1500m（案山 50–300 / 朝山 300–1500 / 乐山鬼山 100–500 /
   * 祖山链 0.5–5km 分段），而 20km 范围 + 100×100 网格 = **227m/格** ⇒ 只剩 0–2 格采样，采不到就"未检出"。
   *
   * 做法：**分析网格 >60m/格 时**，仅在主穴周围取一块 **3.6km 见方**的局部 DEM（30m 源 + hd 网格），
   * 用同一批判据重算这些要素；拿到更细的层才覆盖，否则保持原判并写明原因（不静默）。
   * 成本：一次额外 DEM 请求（局部小范围，通常 <2s）+ 4 次局部扫描；失败/超时（20s）不影响主链。
   */
/** B5648：局部高清重算失败的兜底说明（把模板串从 catch 里挪出来，见 catch 处注释） */
function refineFailureNote(e: unknown): { applied: boolean; fromResolutionM?: number; toResolutionM?: number; note: string } {
  const raw = String((e as Error)?.message ?? e).slice(0, 80);
  return { applied: false, note: '局部高清重算失败：' + raw + '（保持原判）' };
}

  let featureRefinement: { applied: boolean; fromResolutionM?: number; toResolutionM?: number; note: string } | null = null;
  let refinedLeShan: ReturnType<typeof findLeShan> | null = null;
  let refinedGuiShan: ReturnType<typeof findGuiShan> | null = null;
  if (bestPoints[0]?.coordinates && needsMicroTerrainRefinement(Number(dem.resolution))) {
    try {
      const { fetchTerrainData } = await import('../dem_client');
      const [xueLat, xueLng] = bestPoints[0].coordinates;
      const halfDeg = 0.016;   // ≈1.8km 半宽（3.6km 跨度）
      const localBbox: [number, number, number, number] = [xueLng - halfDeg, xueLat - halfDeg, xueLng + halfDeg, xueLat + halfDeg];
      const local = await Promise.race([
        fetchTerrainData(localBbox, { resolution: 30, gridSize: 'hd', source: 'auto' }),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 20_000)),
      ]);
      const localRes = Number((local as { resolution?: number } | null)?.resolution ?? NaN);
      const usable = !!local && Number.isFinite(localRes) && localRes < Number(dem.resolution) * 0.7
        && !(local as { metadata?: { synthetic?: boolean } }).metadata?.synthetic;
      if (usable && local) {
        const mainVeinRefine = dragonVeins.find((v) => v.level === 'main') || dragonVeins[0];
        const t = findTableMountain(local, bestPoints[0].coordinates, mainPtFacing);
        const f = findFacingMountain(local, bestPoints[0].coordinates, mainPtFacing);
        const le = findLeShan(local, bestPoints[0].coordinates, mainPtFacing);
        const gui = findGuiShan(local, bestPoints[0].coordinates, mainPtFacing);
        if (t || f || le?.found || gui?.found) {
          if (t) {
            bestPoints[0].features = bestPoints[0].features ?? ({} as typeof bestPoints[0]['features']);
            bestPoints[0].features!.tableMountain = t as never;
          }
          if (f) {
            bestPoints[0].features = bestPoints[0].features ?? ({} as typeof bestPoints[0]['features']);
            bestPoints[0].features!.facingMountain = f as never;
          }
          if (le?.found) { bestPoints[0].leShanDetail = le as never; refinedLeShan = le; }
          if (gui?.found) { bestPoints[0].guiShanDetail = gui as never; refinedGuiShan = gui; }
          if (mainVeinRefine?.path?.length) {
            const chain = traceAncestors(local, mainVeinRefine.path, bestPoints[0].coordinates);
            if (chain.length > 0) bestPoints[0].ancestorChain = chain;
          }
          // 形态/九星也按局部层刷新（判据同源）
          featureRefinement = {
            applied: true,
            fromResolutionM: Number(dem.resolution),
            toResolutionM: localRes,
            note: `主穴周边 3.6km 已按局部 ${Math.round(localRes)}m/格 DEM 重算微地形要素（案山/朝山/乐山/鬼山/祖山链）`,
          };
        } else {
          featureRefinement = {
            applied: false,
            fromResolutionM: Number(dem.resolution),
            toResolutionM: localRes,
            note: `局部 ${Math.round(localRes)}m/格已取到，但周边 50–1500m 内仍无对应地形（该地块确无案山/朝山等，属真实未检出）`,
          };
        }
      } else {
        featureRefinement = {
          applied: false,
          note: local
            ? `局部 DEM 不够细（${Number.isFinite(localRes) ? `${Math.round(localRes)}m/格` : '无分辨率'}，未优于全局 ${Math.round(Number(dem.resolution))}m/格），保持原判`
            : '局部高分辨率 DEM 未在 20s 内返回，保持原判',
        };
      }
    } catch (e) {
      // B5648：兜底写成**一行赋值**（模板串挪进 helper）——
      // 审计脚本按 `catch 里有没有 "<变量> ="` 判定，长模板串会被误判成"只 warn"（B4091 的解析局限）
      featureRefinement = refineFailureNote(e);
    }
  }
  const mainPointLeShan = refinedLeShan ?? (bestPoints[0] ? findLeShan(dem, bestPoints[0].coordinates, mainPtFacing) : null);
  const mainPointGuiShan = refinedGuiShan ?? (bestPoints[0] ? findGuiShan(dem, bestPoints[0].coordinates, mainPtFacing) : null);
  const mainPointMountainLayers = bestPoints[0] ? analyzeMountainLayers(dem, bestPoints[0].coordinates, mainPtFacing) : [];
  /** B4730：顶层朝案分层的判定依据（三档全空时解释"为什么没有"，见点级同名注释） */
  const mainPointMountainLayersBasis = {
    facingDeg: mainPtFacing,
    fanDeg: 30,
    foundTypes: mainPointMountainLayers.map((m) => m.type),
    missingTypes: (['近案', '中案', '远朝'] as const).filter((t) => !mainPointMountainLayers.some((m) => m.type === t)),
    criteria: { 近案: '50–150m 且高差≥2.5m', 中案: '150–500m 且高差≥5m', 远朝: '500–1500m 且高差≥15m' },
  };

  // 龙脉重构阶段三：组装标准输出契约（后端唯一出口，前端零重算）
  let veinStandard: ReturnType<typeof assembleStandardOutput> | null = null;
  /** B4095: v2 契约组装失败原因（旧结构仍可用，但要让读者知道 v2 块为何缺失） */
  let veinStandardDegradedReason: string | undefined;
  // 阶段四穴情补全：天心十道 + 分金透出 + 明堂聚气（主穴坐标 + 罗盘 facing + 主流程 flowAcc/fourSymbols）
  let xueQing: Parameters<typeof assembleStandardOutput>[0]['xueQing'] | undefined;
  /** B4094: degrade reason for xueQing (panel/export can explain why the section is missing) */
  let xueQingDegradedReason: string | undefined;
  try {
    if (!bestPoints[0]) {
      /**
       * B4095b — **`xueQing` 缺失有两种原因，都要能说清**：
       * ① 计算抛错（catch 里记 reason）；② **没有主穴候选**（此前完全无痕 ——
       * 实测秦始皇陵 2km 就出现 `xueQing: none` 且 `xueQingDegradedReason: null`，读者无法判断是哪一种）。
       */
      xueQingDegradedReason = '无主穴候选（bestPoints 为空），穴情四件套未计算';
    }
    if (bestPoints[0]) {
      const tqFacing = bestPoints[0].luopan ? bestPoints[0].luopan.facingDegree : preciseFacing;
      const tianxin = detectTianxinShidao(dem, bestPoints[0].coordinates, tqFacing);
      const fenJin = fenJinLookup(tqFacing);
      const qiGather = computeQiGather(flowAcc, dem, bestPoints[0].coordinates, tqFacing, bestPoints[0].features?.fourSymbols);
      const zhanChun = detectZhanChun(dem, bestPoints[0].coordinates, tqFacing);
      xueQing = { tianxin, fenJin, qiGather, zhanChun };
    }
  } catch (err) {
    // 穴情补全失败不阻塞主分析（诚实降级：契约无 xueQing 节）
    // B3753：同上——降级日志走 warn + 打点，不进 server_errors
    console.warn('[xue-qing] 穴情补全失败（降级跳过）:', err);
    recordAndFlush('yin-xueqing', '穴情补全失败', '跳过 xueQing 节', String(err).slice(0, 160));
    xueQingDegradedReason = String((err as Error)?.message ?? err).slice(0, 100);
  }
  try {
    veinStandard = assembleStandardOutput({
      veins: dragonVeins,
      dem,
      xueCoord: bestPoints[0]?.coordinates ?? null,
      xueScore: bestPoints[0]?.score,
      facingDeg: preciseFacing,
      // 朝案明堂节点数据源（topPoint.features 识别结果，契约 nodes 消费）
      facingMountain: (bestPoints[0]?.features?.facingMountain as { position?: [number, number]; shape?: string; distance?: number; height?: number } | undefined)?.position ? (bestPoints[0]!.features!.facingMountain as never) : null,
      tableMountain: (bestPoints[0]?.features?.tableMountain as { position?: [number, number]; shape?: string; distance?: number; height?: number } | undefined)?.position ? (bestPoints[0]!.features!.tableMountain as never) : null,
      mingTang: mingTangNodeInput,
      demSources: [{
        name: String(dem.metadata?.source ?? 'copernicus-glo30'),
        resolutionM: dem.resolution,
        weight: 1,
      }],
      demQualityWarnings: [
        ...(dem.metadata?.synthetic ? ['当前使用合成 DEM 数据，不可替代真实测绘数据'] : []),
        ...(dem.metadata?.degraded ? [`DEM 质量降级：${String(dem.metadata?.warning ?? '')}`] : []),
        ...(veinRetryNonStrict ? ['strict 跨谷追踪无结果，已降级非 strict 模式重试（结果可信度降低）'] : []),
        /**
         * B5633 —— **分辨率门槛要写在报告里**（用户反馈"祖山/父母山/案山/朝山/鬼星…都看不到"）。
         *
         * 这些要素的判据都是"50–500 米级"的微地形：案山 50–300m、朝山 300–1500m、
         * 乐山/鬼山 100–500m、祖山链按 0.5–5km 分段。20km 范围 + 100×100 网格 = **227m/格**，
         * 上述区间只剩 1–2 格 ⇒ 采样不到就"未检出"，看起来像"功能没了"。
         * 判据：**>60m/格时明确提示**（不静默），并给出可执行动作（缩范围/切高清）。
         */
        ...(dem.resolution > 60
          ? [`DEM 精度 ${Math.round(dem.resolution)}m/格（>60m）：案山/朝山/乐山/鬼山/禽星/祖山链 等微地形要素分辨不出——请把寻龙范围降到 ≤5km，或切「高清 200×200」后重算`]
          : []),
      ],
      corrections: input.corrections as CorrectionPatch[] | undefined,
      // 阶段四穴情补全透出（v2 增量）
      xueQing,
      // v2 契约：形煞清单（主穴结构化 shaDetected，含现代地物形煞）+ 数据覆盖度诚实标注
      modernShas: bestPoints[0]?.shaDetected,
      coverage: {
        degraded: osmFetchFailed,
        reasons: [
          // B4211：「道路/水体」是**主语**，必须与真实失败的部件一致（只失败桥塔时不许这么说）
          ...(osmFetchFailed ? [`OSM 地理要素拉取失败（${osmFailDetail || '网络'}，已自动重试+扩半径），${describeOsmDegradation(osmFailDetail, true).affectedCriteria.join('、') || '形煞'}评估不完整`] : []),
        ],
      },
      // 阶段六 strict 观测：平原走平洋龙算法（无 strict 语义）；降级时 warnings 已标注可信度
      strictMode: terrainType !== 'flat',
      strictDegraded: veinRetryNonStrict,
    });
  } catch (e) {
    /**
     * B4095 — v2 契约组装失败同样要可解释（与 B4094 的 `xueQingDegradedReason` 一致）。
     * 旧结构（`dragonVeins` / `dragonVeinTree` 等）仍可用，但 `details.veinStandard` 会是 null，
     * 面板上依赖 v2 契约的块会消失 —— 用户需要知道"为什么没有"。
     */
    console.warn('[寻龙契约] 标准输出组装失败（不影响旧结构输出）:', e);
    veinStandardDegradedReason = String((e as Error)?.message ?? e).slice(0, 100);
  }

  // B1053：地形骨架摘要（脊/谷 + 龙脊对偶 + 水谷对偶；advisory-only，失败不阻断主流程）
  let terrainSkeletonSummary: ReturnType<typeof buildTerrainSkeletonSummary> | null = null;
  try {
    terrainSkeletonSummary = buildTerrainSkeletonSummary(dem, dragonVeins, waterFeatures, {
      xuePoint: bestPoints?.[0]?.coordinates,
      xuePoints: (bestPoints ?? []).slice(0, 5).map((p: { coordinates: [number, number] }) => p.coordinates),
      trails: osmRoads as GeoPolylineFeature[],
    });
  } catch (e) {
    console.warn('[B1053] 地形骨架摘要计算失败（advisory-only，跳过）:', e);
  }

  /**
   * B4019 — **「水交则龙止」接线**（原 `detectWaterConfluenceXue` 被 B4018 标为 `@unwired`：算得出但报告里看不到）。
   *
   * 《撼龙经》「分枝劈脉纵横去，气血钩连逢水住」：两条水系交汇处后方微隆起 = 龙止结穴候选。
   * 本批**只做注记**（写入 `details.waterConfluenceXue`），**不参与评分** ——
   * 理由：该判据依赖 OSM 水系完整性，缺 OSM 时会退化成 DEM 推演水（低精度），
   * 直接加分会把"数据缺失"变成"结论变好"（B3863/B3875 同族）。
   *
   * 性能护栏：交汇检测是 O(路径点数²)，OSM 河道可有上千点 ⇒ 每条路径**等距采样至多 24 点**、
   * 参与比较的水系**至多 8 条**（按 distance 降序，与主流程的取舍一致）。
   */
  let waterConfluenceXue: {
    count: number;
    points: { position: [number, number]; elevation: number; confluence: [number, number]; score: number }[];
    note: string;
    sampledWaterCount: number;
  } = { count: 0, points: [], note: '未计算', sampledWaterCount: 0 };
  try {
    const withPath = waterFeatures
      .filter((w) => Array.isArray(w.path) && (w.path as [number, number][]).length >= 2)
      .sort((a, b) => b.distance - a.distance)
      .slice(0, 8);
    const sampled = withPath.map((w) => {
      const path = w.path as [number, number][];
      const step = Math.max(1, Math.ceil(path.length / 24));
      const pts: [number, number][] = [];
      for (let i = 0; i < path.length; i += step) pts.push(path[i]);
      if (pts[pts.length - 1] !== path[path.length - 1]) pts.push(path[path.length - 1]);
      return { ...w, path: pts };
    });
    if (sampled.length < 2) {
      waterConfluenceXue = {
        count: 0, points: [], sampledWaterCount: sampled.length,
        note: sampled.length === 0 ? '无带路径水系，未计算' : '水系不足两条，无交汇可判',
      };
    } else {
      const pts = detectWaterConfluenceXue(dem, sampled as never);
      // B4029：`count` 是**聚类后**的处数（此前是原始命中次数，同一交汇处可被计 9 次 ⇒ 虚高）
      const rawHits = pts.reduce((a, pts1) => a + (pts1.mergedCount ?? 1), 0);
      waterConfluenceXue = {
        count: pts.length,
        points: pts.slice(0, 12),
        sampledWaterCount: sampled.length,
        note: pts.length > 0
          ? `检出 ${pts.length} 处水系交汇可能结穴${rawHits > pts.length ? `（原始命中 ${rawHits} 次，已按 150m 聚类去重）` : ''}（仅注记，不计分）`
          : '已扫描两两交汇，未见「交汇后方微隆」形态',
      };
    }
  } catch (err) {
    waterConfluenceXue = { count: 0, points: [], sampledWaterCount: 0, note: `计算失败（${String((err as Error)?.message ?? err).slice(0, 60)}）` };
  }


  /**
   * B4020 — **「两水夹一脊」接线**（原 `detectTwoWatersEmbrace` 被 B4018 标 `@unwired`）。
   *
   * 《撼龙经》「两水夹处是真龙」：两条平行水系（间距 100m–1km）之间的微隆土脊 = 龙脉候选。
   * **仅注记不计分**（同 B4019 口径：水系完整性决定判据可用性，直接加分会把“缺数据”变“结论变好”）。
   * 复用 B4019 的采样护栏（每条路径 ≤24 点、水系 ≤8 条），并限制配对数量避免 O(n²) 爆炸。
   */
  let twoWatersEmbrace: {
    count: number;
    items: { ridgePath: [number, number][]; confidence: number; waterNames: [string, string] }[];
    note: string;
    sampledWaterCount: number;
  } = { count: 0, items: [], note: '未计算', sampledWaterCount: 0 };
  try {
    const withPath2 = waterFeatures
      .filter((w) => Array.isArray(w.path) && (w.path as [number, number][]).length >= 3)
      .sort((a, b) => b.distance - a.distance)
      .slice(0, 8)
      .map((w) => {
        const path = w.path as [number, number][];
        const step = Math.max(1, Math.ceil(path.length / 24));
        const pts: [number, number][] = [];
        for (let k = 0; k < path.length; k += step) pts.push(path[k]);
        if (pts[pts.length - 1] !== path[path.length - 1]) pts.push(path[path.length - 1]);
        return { ...w, path: pts };
      });
    if (withPath2.length < 2) {
      twoWatersEmbrace = {
        count: 0, items: [], sampledWaterCount: withPath2.length,
        note: withPath2.length === 0 ? '无带路径水系，未计算' : '水系不足两条，无夹脊可判',
      };
    } else {
      const found = detectTwoWatersEmbrace(dem, withPath2 as never);
      /**
       * B4031：`found` 已剔除"中间还夹第三水"的跨对假脊线，并按 150m 中点聚类去重。
       *
       * **不要在这里承诺 "n-1 上限"** —— 那是我基于"水系平行"的推断，实测（2026-11-08）
       * 真实水系会交叉/分叉，两两间隙数可以超过 `n-1`。原始条数与去重条数一起透出即可。
       */
      const rawRidgeCount = found.length + (((found[0] as { mergedRidges?: number } | undefined)?.mergedRidges) ?? 0);
      twoWatersEmbrace = {
        count: found.length,
        // 脊线可能很长：只留前 3 条、每条裁到 40 点（报告体积）
        items: found.slice(0, 3).map((f) => ({ ...f, ridgePath: f.ridgePath.slice(0, 40) })),
        sampledWaterCount: withPath2.length,
        note: found.length > 0
          ? `检出 ${found.length} 处「两水夹一脊」龙脉候选（原始 ${rawRidgeCount} 条脊线：已剔除跨对假脊线并按 150m 去重）（仅注记，不计分）`
          : '已扫描两两水系，未见平行夹脊形态',
      };
    }
  } catch (err) {
    twoWatersEmbrace = { count: 0, items: [], sampledWaterCount: 0, note: `计算失败（${String((err as Error)?.message ?? err).slice(0, 60)}）` };
  }

  /**
   * B4022 — **平洋龙法两项接线**（原 `detectFlatlandMound` / `detectFlatlandPitfalls` 被 B4018 标 `@unwired`）。
   *
   * ① 「平中一突为穴星」（《葬书》「高一寸为山」）：平原里高出四周 1m 的台地/土墩 = 穴星候选；
   * ② 「平洋忌避」：水流直冲 / 低洼积水 / 风口等 —— 需穴点，故在选穴之后（此处）计算。
   *
   * **仍为 advisory-only 不计分**：两项都依赖 DEM 精度（30m GLO-30 在平原上 1m 微起伏接近噪声），
   * 直接加分会把“DEM 噪声”变成“龙真/地凶”的结论（B3863/B3875/B3903 同族）。
   * `demResolved` 一并透出，让读者能判断“这个判据在当前 DEM 精度下是否可信”。
   */
  const flatlandMound: { count: number; points: { position: [number, number]; elevation: number; prominence: number }[]; note: string; demResolved: boolean } = (() => {
    try {
      const moundResolved = typeof dem.resolution === 'number' && dem.resolution > 0 && dem.resolution <= 30;
      const found = detectFlatlandMound(dem);
      return {
        count: found.length,
        // 按“高出四周”的程度降序取前 8（prominence 越大越像穴星）
        points: [...found].sort((a, b) => b.prominence - a.prominence).slice(0, 8),
        demResolved: moundResolved,
        // 诚实化（B4022 实测抓到）：note 不能说“平原检出”—— 山龙地块同样会跑这段，
        // 那时它是「山中的一处微隆」，属旁证而非平洋主判据。
        note: !moundResolved
          ? `DEM 精度 ${dem.resolution}m 难以分辨 1m 微隆，结果仅供参考`
          : found.length > 0
            ? (terrainType === 'flat'
              ? `检出 ${found.length} 处「平中一突」穴星候选（仅注记，不计分）`
              : `检出 ${found.length} 处高出四周 1m 的微隆（本穴为山龙，平洋判据仅作旁证；不计分）`)
            : '未见高出四周 1m 的台地/土墩',
      };
    } catch (err) {
      return { count: 0, points: [], demResolved: false, note: `计算失败（${String((err as Error)?.message ?? err).slice(0, 60)}）` };
    }
  })();

  const flatlandPitfalls: {
    count: number;
    items: { type: string; severity: 'high' | 'medium' | 'low'; description: string; direction?: number }[];
    note: string;
  } = (() => {
    if (!topPoint) {
      return { count: 0, items: [], note: '未选出穴点，无忌避可判' };
    }
    try {
      const found = detectFlatlandPitfalls(dem, waterFeatures, topPoint.coordinates as [number, number]);
      return {
        count: found.length,
        items: found.slice(0, 8),
        note: found.length > 0
          ? (terrainType === 'flat'
            ? `检出 ${found.length} 项平洋忌避（仅注记，不计分）`
            : `检出 ${found.length} 项形法忌避（本穴为山龙，平洋判据仅作旁证；不计分）`)
          : '未见水流直冲等忌避形态',
      };
    } catch (err) {
      return { count: 0, items: [], note: `计算失败（${String((err as Error)?.message ?? err).slice(0, 60)}）` };
    }
  })();

  /**
   * B4444 —— 把三路"交叉校验"结论先算成变量（此前各自内联在 details 里），
   * 这样 `dataTrust` 与 `details` 用的是**同一份结论**，不会各算一次给出两种说法。
   */
  const waterCrossForTrust = assessWaterCross(
    waterFeatures.filter(wf => (wf.source ?? 'dem_inferred') === 'osm'),
    waterFeatures.filter(wf => (wf.source ?? 'dem_inferred') !== 'osm'),
  );
  const satelliteWaterCrossForTrust = (() => {
    const ndwi = crosscheckSatelliteWater(satelliteCtx, osmWaterBodies);
    // NDWI 不可用时返回的是**非 null 的 unavailable 对象** ⇒ 必须判 status（B4440 的坑）
    if (ndwi && ndwi.status !== 'unavailable') return ndwi;
    const img = crosscheckWaterWithImagery(
      (input as { imageryAnalysis?: unknown }).imageryAnalysis,
      osmWaterBodies,
    );
    return (img ?? ndwi) ?? undefined;
  })();
  const satelliteVegetationForTrust = (() => {
    const xueScore = typeof topPoint?.scores?.xue === 'number' ? topPoint.scores.xue : null;
    const ndvi = crosscheckSatelliteVegetation(
      ndviCtx,
      topPoint?.coordinates ? [topPoint.coordinates[0], topPoint.coordinates[1]] : null,
      xueScore,
    );
    if (ndvi.status !== 'unavailable') return ndvi;
    return crosscheckVegetationWithImagery(
      (input as { imageryAnalysis?: unknown }).imageryAnalysis,
      xueScore,
    ) ?? ndvi;
  })();
  /**
   * B4457 —— 道路 OSM × 影像（水系/植被之后最后一路）。同样**先算成变量**：
   * `details.roadCrossValidation` 与 `recommendations` 必须用同一份结论（B4444 的教训）。
   */
  /**
   * OSM 道路到底是"没标"还是"没抓到"——`osmDegradedDetail` 可能是 `桥塔`（道路其实拿到了），
   * 也可能是 `道路`/`全部`（这时 `osmRoads.length === 0` **不能**当成"地图没有路"）。
   */
  const osmRoadsUnavailable = (() => {
    if (!osmFetchFailed) return false;
    // `describeOsmDegradation()` 已把 `'全部'` 展开成 `['水体','道路','桥塔']`，这里只需查道路
    const parts = describeOsmDegradation(osmFailDetail, true).failedParts;
    return parts.includes('道路');
  })();
  const roadCrossForReport = crosscheckRoadsWithImagery(
    (input as { imageryAnalysis?: unknown }).imageryAnalysis,
    osmRoads.length,
    { osmRoadsUnavailable, osmFailDetail: osmRoadsUnavailable ? (osmFailDetail || '网络') : null },
  ) ?? undefined;

  /**
   * B4775 —— 随龙水 / 元辰水**先算成变量**（细节对象与 `recommendations` 共用同一份结论）。
   *
   * 为什么必须提出来：B4772 只在 2D 地图上画了这两条（popup 里才有读数），
   * **报告正文与导出都看不到** ⇒ 用户不点那条线就不知道"这条水是随龙的"。
   * B4067 口径：提示类内容优先挂 `recommendations`（面板与导出都全量渲染该通道 ⇒ 一次三面齐）。
   */
  const suiLongWaterReport = (() => {
    const main = dragonVeins.find(v => v.level === 'main') ?? dragonVeins[0];
    if (!main?.path || main.path.length < 2) return undefined;
    return detectSuiLongWater(main.path, waterFeatures) ?? undefined;
  })();
  const yuanChenWaterReport = (() => {
    const main = dragonVeins.find(v => v.level === 'main') ?? dragonVeins[0];
    if (!main?.path || main.path.length < 2) return undefined;
    return detectYuanChenWater(main.path, waterFeatures, bestPoints[0]?.coordinates) ?? undefined;
  })();

  const details: Record<string, unknown> = {
    veinStandard,
    /** B4095：v2 契约组装失败原因（null 时非空，便于面板/导出说明） */
    veinStandardDegradedReason,
    /**
     * B4094 — 穴情补全失败原因。此前 catch 只 `console.warn` + 打点，
     * 报告里表现为"契约无 xueQing 节" ⇒ **用户看不出是没算还是不需要**。
     */
    xueQingDegradedReason,
    dem: {
      width: dem.width,
      height: dem.height,
      resolution: dem.resolution,
      bbox: dem.bbox,
      metadata: dem.metadata,
      /**
       * B4445 —— **有效分辨率**（bbox 跨度 ÷ 列数）。
       * `resolution` 是"每格请求值"，在 gridCap 缩放 / 合成兜底时会失真数倍
       * （实测 R=10km：报 30m、实际 666m/格）；报告与可信度必须用有效值判断精度。
       */
      effectiveResolutionM: (() => {
        const bb = dem.bbox as [number, number, number, number] | undefined;
        if (!bb || !dem.width) return null;
        const midLat = ((bb[1] + bb[3]) / 2) * (Math.PI / 180);
        const spanM = Math.max((bb[2] - bb[0]) * 111000 * Math.cos(midLat), (bb[3] - bb[1]) * 111000);
        return spanM > 0 ? Math.round((spanM / dem.width) * 10) / 10 : null;
      })(),
    },
    terrainType,
    // B4043：地形判定的量化依据（12 地块曾全部判 mountain，含平原/盆地 —— 需可核对）
    terrainRelief,
    curvatureStats: curvatureStats,
    /**
     * B4070 — **龙脉投影从"白名单"改成"展开 + 黑名单"**（投影坑第 5 次后的根治）。
     *
     * 现场：`DragonVein` 接口有 20+ 字段，而这里逐个列举了 10 个 ——
     * `plainDragon`（B3383 平洋龙法判定）、`plainFallback`（B3385 零脉兜底标记）、
     * `pathFidelity` / `pathSynthetic` / `gorgeWidthRatio` / `kaizhangAngle` /
     * `segments` / `turnPoints` / `chainLinks` / `strengthGrade` **全都没透出**。
     * 实测：北京（flat）龙脉 `veinType` 是"水龙"（平洋龙法确实跑了），但 `plainDragon` 恒空。
     *
     * 白名单的天然缺陷：**新增字段默认不可见**，且每加一个都要记得回来加一行（本段已漏 5 次）。
     * 改为 `...rest` 展开，只显式排除 `pathFull`（唯一的大字段，100m 全路径，体积可达数十 KB/条）。
     */
    dragonVeins: dragonVeins.map((v) => {
      const { pathFull: _pathFull, ...rest } = v;
      return {
        ...rest,
        path: v.path,
        pathLength: v.path.length,
        // B1586：米制脉长（口径仍按 pathFull 优先，与评分一致）
        lengthMeters: Math.round(pathLengthMeters(
          ((_pathFull && _pathFull.length > 2 ? _pathFull : v.path) as [number, number][]),
        )),
        // 过峡点：空数组不占体积（B1826）
        ...(Array.isArray(v.gorges) && v.gorges.length > 0 ? { gorges: v.gorges } : {}),
      };
    }),
    // B4019：水交则龙止注记（原 @unwired 检测器，现接进报告；仅注记不计分）
    waterConfluenceXue,
    // B4020：两水夹一脊注记（同上，仅注记不计分）
    twoWatersEmbrace,
    // B4022：平洋龙法两项（《葬书》「高一寸为山」+ 平洋忌避）；仅注记不计分
    flatlandMound,
    flatlandPitfalls,
    terrainSkeleton: terrainSkeletonSummary,
    // B3282：寻龙降级归因（低分 DEM 瓶颈可读化——「寻龙层空/仅合成参考脉」不得读作「此地无龙」）
    veinDegradation: describeVeinDegradation({
      demResolution: dem.resolution,
      /** B4445：请求值 vs 有效值分开传（合成兜底/gridCap 会让两者相差数倍） */
      demRequestedResolutionM: dem.resolution ?? null,
      demEffectiveResolutionM: (() => {
        const bb = dem.bbox as [number, number, number, number] | undefined;
        if (!bb || !dem.width) return null;
        const midLat = ((bb[1] + bb[3]) / 2) * (Math.PI / 180);
        const spanM = Math.max((bb[2] - bb[0]) * 111000 * Math.cos(midLat), (bb[3] - bb[1]) * 111000);
        return spanM > 0 ? Math.round((spanM / dem.width) * 10) / 10 : null;
      })(),
      // B3310：bbox 长边（米）→ 判断「切 30m 档」是否有效（大范围下受网格上限钳制）
      bboxSpanM: (() => {
        const [minLng, minLat, maxLng, maxLat] = dem.bbox as [number, number, number, number];
        const midLat = ((minLat + maxLat) / 2) * Math.PI / 180;
        const w = (maxLng - minLng) * 111320 * Math.cos(midLat);
        const h = (maxLat - minLat) * 110540;
        return Math.max(Math.abs(w), Math.abs(h));
      })(),
      gridCap: 256,
      demSynthetic: !!dem.metadata?.synthetic,
      demDegraded: !!dem.metadata?.degraded,
      nonStrictRetry: veinRetryNonStrict,
      realVeinCount: dragonVeins.filter(v => !(v as { synthetic?: boolean }).synthetic).length,
      hasVeinFallback: dragonVeins.length > 0,
    }),
    waterFeatures: waterFeatures.length,
    waterFeaturesList: waterFeatures.map(wf => ({
      direction: wf.direction,
      /**
       * ⚠️ B4446 —— `distance` 是**相对分析中心**（引擎取数点），不是相对穴位。
       * 实测汉阳陵：某水体"中心 427m"，而距主穴 **1299m**（中心与穴相距 1.9km）。
       * 面板把它放在穴位卡里显示，读者会以为是距穴距离 ⇒ 另给 `distanceFromXueM` 并标注两者口径。
       */
      distance: wf.distance,
      distanceFromXueM: (() => {
        const xue = bestPoints[0]?.coordinates;
        const path = wf.path;
        if (!xue || !Array.isArray(path) || path.length === 0) return undefined;
        const toRad = Math.PI / 180;
        let best = Number.POSITIVE_INFINITY;
        for (const pt of path) {
          if (!Array.isArray(pt) || pt.length < 2) continue;
          const dLat = (pt[0] - xue[0]) * 110540;
          const dLng = (pt[1] - xue[1]) * 111320 * Math.cos(xue[0] * toRad);
          const d = Math.hypot(dLat, dLng);
          if (d < best) best = d;
        }
        return Number.isFinite(best) ? Math.round(best) : undefined;
      })(),
      flowType: wf.flowType,
      path: wf.path,
      // B3280：类型+来源透出（前端据此标注「实测/推演」并降级判据呈现）
      kind: wf.kind,
      source: wf.source ?? 'dem_inferred',
    })),
    // B3280：水体来源构成与诚实注记——低精度/无 OSM 覆盖区，水上判据非同等置信
    waterSourceBreakdown: {
      osm: waterFeatures.filter(wf => (wf.source ?? 'dem_inferred') === 'osm').length,
      demInferred: waterFeatures.filter(wf => (wf.source ?? 'dem_inferred') !== 'osm').length,
    },
    /**
     * B4436 —— **OSM × DEM 推演的位置一致性**（此前只给"各源几条"，看不出是否指向同一条水）。
     * 纯测量、不改评分；结论随 `recommendations` 一起出，用户能判断"这条水上判据该不该信"。
     */
    waterCrossValidation: waterCrossForTrust,
    ...(waterFeatures.some(wf => (wf.source ?? 'dem_inferred') !== 'osm')
      ? {
          waterSourceNote:
            '水体来源分层：部分水系为 DEM 汇水推演（OSM 未覆盖/无实测水系），玉带/割脚/聚水局等水上形态判据在该源上置信降级，建议结合实地或高清影像人工校核。',
        }
      : {}),
    candidateCount: candidates.length,
    // B1582：点穴过滤统计透出（剔除/合成脉跳过，前端诚实展示）
    /**
     * B4459 —— 候选抽稀必须**结构化可见**（`cappedFrom` 非空 = 这次不是逐个都评了）。
     * 面板"候选 N 个"那行与 `recommendations` 都用它，避免"用户看到 600 以为只有 600 个候选"。
     */
    xueFilterStats: (() => {
      const fs0 = getLastXueFilterStats();
      if (!fs0) return candidateCap.capped ? { total: 0, kept: 0, noVeinProximity: 0, synthSkip: false, evaluated: candidates.length, cappedFrom: candidateCap.total } : null;
      return { ...fs0, evaluated: candidates.length, ...(candidateCap.capped ? { cappedFrom: candidateCap.total } : {}) };
    })(),
    bestPoints: bestPoints.map(p => {
      // 每个穴位的独立朝向信息
      const ptFacing = p.luopan ? Math.round(degreeToMountainAngle(p.luopan.facing)) : Math.round(preciseFacing);
      const ptSitting = p.luopan ? Math.round(degreeToMountainAngle(p.luopan.sitting)) : Math.round(preciseSitting);
      const ptFacingName = degreeToMountain(ptFacing);
      const ptSittingName = degreeToMountain(ptSitting);

      // 乐山/鬼山/案朝山层级识别（每个穴位独立计算）
      const leShan = findLeShan(dem, p.coordinates, ptFacing);
      const guiShan = findGuiShan(dem, p.coordinates, ptFacing);
      const mountainLayers = analyzeMountainLayers(dem, p.coordinates, ptFacing);
      /**
       * B4730 —— **"朝案山开关打开是空的"要先能说清为什么**（与 B4425/B4729 同口径）。
       * `analyzeMountainLayers` 只在「朝向 ±30° 扇区内该层搜索到峰 && 相对高差 ≥ 该层下限一半」时才算找到：
       * 近案 50–150m / ≥2.5m、中案 150–500m / ≥5m、远朝 500–1500m / ≥15m。
       * 平原或朝向不对时三档全空是**正常结果**，但报告此前只给空数组 ⇒ 看不出来"为什么没有"。
       */
      const mountainLayersBasis = {
        facingDeg: ptFacing,
        fanDeg: 30,
        foundTypes: mountainLayers.map((m) => m.type),
        missingTypes: (['近案', '中案', '远朝'] as const).filter((t) => !mountainLayers.some((m) => m.type === t)),
        criteria: { 近案: '50–150m 且高差≥2.5m', 中案: '150–500m 且高差≥5m', 远朝: '500–1500m 且高差≥15m' },
      };

      return {
        coordinates: p.coordinates,
        score: p.score,
        scores: p.scores,
        /**
         * B4040b：**投影不能丢评分链路**（第一次实测 `base=undefined` 才发现）——
         * `details.bestPoints` 是对 `XuePoint` 的白名单投影，加字段必须同步加进来，
         * 否则引擎里算得好好的 `scoreExplanation` 到了报告里就没了（B3863 同族：算了没人看）。
         */
        ...(() => {
          const exp = (p as { scoreExplanation?: { weightedBase: number; adjustments: Array<{ kind: string; points: number }>; floor?: { from: number; to: number; reason: string }; final: number } }).scoreExplanation;
          if (!exp) return {};
          /**
           * B4518b —— **每个候选穴都要"分与构成对得上"**，不只主穴。
           *
           * 现场（修 B4518 之后仍剩）：`bestPoints[1..3] score=40`，而 `scoreExplanation.final=62/60/60`
           * 且 `floor` 为空 —— 因为 `min(score,40)` 发生在 `selectBestXuePoints`，
           * 那一步只写 `veto`、没写 `floor`。这里在**投影时**补一条 floor（不改分数）：
           * `score < final` ⇒ `floor = {from: final, to: score, reason: veto 原因 | "selectBestXuePoints 降档"}`。
           * 恒等式随之成立：`weightedBase + Σadjustments === final`，`floor.to === score`。
           */
          const scoreVal = (p as { score?: number }).score;
          const cloned = { ...exp, adjustments: [...(exp.adjustments ?? [])] };
          if (typeof scoreVal === 'number' && scoreVal < exp.final) {
            const reasons = ((p as { veto?: { reasons?: string[] } }).veto?.reasons ?? []).join('、');
            cloned.floor = { from: exp.final, to: scoreVal, reason: reasons || 'selectBestXuePoints 硬否决降档' };
          }
          return { scoreExplanation: cloned };
        })(),
        ...((p as { rawWeightedScore?: number }).rawWeightedScore !== undefined
          ? { rawWeightedScore: (p as { rawWeightedScore?: number }).rawWeightedScore }
          : {}),
        /**
         * B4040f：**硬否决降档的原因必须投影出来**。
         * 实测：5 个穴位里 4 个 `score=40`，而 `scoreExplanation` 复原是 52–59 ——
         * 因为降档发生在 `selectBestXuePoints`（`min(score,40)` + `veto`），而 `veto` 没进投影
         * ⇒ 报告里既看不到"被降档"，也看不到"为什么"，只剩一个对不上的 40。
         */
        ...((p as { veto?: unknown }).veto ? { veto: (p as { veto?: unknown }).veto } : {}),
        /**
         * B4052 — **`pitfalls` / `shaDetected` 必须投影**（第三次踩同一个坑，B4040 也是它）。
         *
         * 实测：西湖 5/5 候选 `veto.reasons = ["路反弓"]`，但报告的 `pitfalls` **是空的** ——
         * 因为 `details.bestPoints` 是白名单投影，而 `collectVetoReasons` 读的是**完整对象**的 pitfalls。
         * 后果：报告只给出"路反弓"三个字，**没有距离、没有路名、没有严重度**，读者无法核验。
         */
        ...(Array.isArray((p as { pitfalls?: unknown }).pitfalls)
          ? { pitfalls: (p as { pitfalls: string[] }).pitfalls }
          : {}),
        ...(Array.isArray((p as { shaDetected?: unknown }).shaDetected)
          ? { shaDetected: (p as { shaDetected: unknown[] }).shaDetected }
          : {}),
        /**
         * B4058 — **`waterShapes` 也必须投影**（投影坑第 4 次）。
         *
         * 实测（2026-11-08）：`details.bestPoints[].waterShapes` **恒空**，而
         * `collectVetoReasons` 的水反弓判据读的正是这个字段（完整对象里有值）。
         * ⇒ 报告只可能出现"水反弓"四个字而没有"环抱/反弓/直冲"的逐条形态，读者无从核验。
         */
        ...(Array.isArray((p as { waterShapes?: unknown }).waterShapes)
          ? { waterShapes: (p as { waterShapes: unknown[] }).waterShapes }
          : {}),
        /**
         * B4431 —— **`scoreBreakdowns` 必须投影**（投影坑第 6 次，这次是"可见性"而非"判据"）。
         *
         * 实测（历史名墓 → 分析这条**主流程**）：页面请求**不带 `evaluatePoint`** ⇒
         * 报告的 `details.existingXueEvaluation` 根本不存在 ⇒ 面板「最低项 N（x 分）为什么」
         * （B4411/B4420/B4430 三批的成果）在主流程里**一次都渲染不出来**。
         * 而每个候选点的 `scoreBreakdowns` 引擎里一直有（B4428 还补齐了恒等式），只是没投影。
         *
         * 体积：五维 × 约 5 条因子 × ~200 字 ≈ 5KB/点（`topPoints` 默认 5 个，约 25KB），可接受。
         */
        ...((p as { scoreBreakdowns?: unknown }).scoreBreakdowns
          ? { scoreBreakdowns: (p as { scoreBreakdowns?: unknown }).scoreBreakdowns }
          : {}),
        features: p.features,
        luopan: p.luopan,
        guaPosition: p.guaPosition,
        dragonFeatures: p.dragonFeatures,
        ancestorChain: p.ancestorChain,
        notes: p.notes,
        // 倒杖十二法（放棺之法）
        daozhang: p.daozhang,
        // 每个穴位独立的朝向/坐向
        facing: ptFacing,
        sitting: ptSitting,
        facingMountainName: ptFacingName,
        sittingMountainName: ptSittingName,
        sittingFacing: `坐${ptSittingName}向${ptFacingName}`,
        // B1421：兼向分金断语（二十四山罗经，逐字语证 advisory，不计分）
        fenjinAdvisory: getFenjinAdvisory(ptSittingName, p.luopan?.jianDetails?.jianSitting),
        // 每个穴位的四象、朝山、案山、明堂
        fourSymbols: p.features?.fourSymbols,
        facingMountain: p.features?.facingMountain,
        tableMountain: p.features?.tableMountain,
        mingTang: p.features?.mingTang,
        // found 时兼容现有 UI（MountainFeature 字段）；未找到时为 undefined
        leShan: leShan.found ? leShan : undefined,
        guiShan: guiShan.found ? guiShan : undefined,
        // 富信息（含未找到时的说明）
        leShanDetail: leShan,
        guiShanDetail: guiShan,
        mountainLayers,
        mountainLayersBasis,
        waterDetails: {
          entry: p.features?.waterEntry?.direction,
          exit: p.features?.waterExit?.direction,
          sanheResult: p.sanheResult?.notes,
        },
        waterGateInfo: p.features?.waterExit
          ? findWaterGate(dem, p.features.waterExit, p.coordinates)
          : undefined,
        scoreSummary: generateScoreSummary(p),
        // 五行相生 + 三元龙匹配验证结果
        wuxingValidation: p.wuxingValidation,
      };
    }),
    // 主穴（第一个穴位）的汇总信息
    leShan: mainPointLeShan?.found ? mainPointLeShan : undefined,
    guiShan: mainPointGuiShan?.found ? mainPointGuiShan : undefined,
    leShanDetail: mainPointLeShan ?? undefined,
    guiShanDetail: mainPointGuiShan ?? undefined,
    mountainLayers: mainPointMountainLayers,
    mountainLayersBasis: mainPointMountainLayersBasis,
    facing: Math.round(preciseFacing),
    sitting: Math.round(preciseSitting),
    facingMountainName,
    sittingMountainName,
    sittingFacing,
    // B1421：主穴兼向分金断语（二十四山罗经）
    fenjinAdvisory: topPoint?.luopan
      ? getFenjinAdvisory(sittingMountainName, topPoint.luopan.jianDetails?.jianSitting)
      : undefined,
    dragonFeatures: topPoint?.dragonFeatures,
    ancestorChain: topPoint?.ancestorChain,
    fourSymbols: bestPoints[0]?.features?.fourSymbols,
    facingMountain: bestPoints[0]?.features?.facingMountain,
    tableMountain: bestPoints[0]?.features?.tableMountain,
    mingTang: bestPoints[0]?.features?.mingTang,
    waterGateInfo: bestPoints[0]?.features?.waterExit
      ? findWaterGate(dem, bestPoints[0].features.waterExit, bestPoints[0].coordinates)
      : undefined,
    waterDetails: bestPoints[0] ? {
      entry: bestPoints[0].features?.waterEntry?.direction,
      exit: bestPoints[0].features?.waterExit?.direction,
      sanheResult: bestPoints[0].sanheResult?.notes,
    } : undefined,
    /**
     * B4772 —— 随龙水 / 元辰水（《疑龙经》《葬书》《平砂玉尺经》，此前「引擎无产出端」P2 挂账）。
     * 只认**主脉**：支脉/砂走向与主龙不同，拿支脉判「随龙」会把横向水都算进来。
     * 无合格水体 ⇒ null（不臆断，B3918）。
     */
    suiLongWater: suiLongWaterReport,
    yuanChenWater: yuanChenWaterReport,
    scoreSummary: topPoint ? generateScoreSummary(topPoint) : undefined,
    // 主穴五行相生 + 三元龙匹配验证
    wuxingValidation: bestPoints[0]?.wuxingValidation,
    // ── 禄马贵人 + 旺山旺向 + 三合取吉 ──
    luMaGuiRen: (() => {
      const entry = bestPoints[0]?.features?.waterEntry;
      const exit = bestPoints[0]?.features?.waterExit;
      if (!entry || !exit) return undefined;
      const waterDirs = [entry.direction];
      return calculateLuMaGuiRen(sittingMountainName, preciseFacing, waterDirs);
    })(),
    wangXiang: (() => {
      if (!sittingMountainName || !facingMountainName) return undefined;
      return analyzeWangXiang(sittingMountainName, facingMountainName);
    })(),
    /**
     * B4771 —— 九星水法八方位（此前 2D 图层 `nineStarData` 恒 undefined）。
     * 坐山非法 ⇒ `[]`（不产出「未知」，B3918）。
     */
    nineStarDirections: buildNineStarDirections(sittingMountainName),
    sanheComprehensive: (() => {
      const entry = bestPoints[0]?.features?.waterEntry;
      const exit = bestPoints[0]?.features?.waterExit;
      if (!entry || !exit) return undefined;
      return evaluateSanheComprehensiveScore(entry, exit, sittingMountainName);
    })(),
    ancientScoringCriteria: ANCIENT_CRITERIA,
    // ── M3 显示要素清单（深度设计）：节点/过峡/剥换统一产出，附 relevanceScore 供前端密度过滤 ──
    displayFeatures: buildDisplayFeatures(dragonVeins, topPoint),
    // ── OSM 水体/道路数据（始终写数组：空数组也是合法状态，供两段式复用判字段存在）──
    /**
     * ⚠️ B4446 —— 每项的 `distance` 是**相对分析中心**（OSM 取数点），不是相对穴位。
     * 实测汉阳陵：某水体"中心 427m"而距主穴 **1299m**（中心与穴相距 1.9km），
     * 面板却把它显示在结果卡里 ⇒ 现补 `distanceFromXueM`，两个口径并排显示。
     */
    osmWaterBodies: osmWaterBodies.map((w) => ({
      ...w,
      distanceFromXueM: distanceToBestPoint(w?.coordinates, bestPoints[0]?.coordinates),
    })),
    /**
     * B4457 —— **道路 OSM × 影像 交叉校验**（水系/植被之后最后一路）。
     * 城市有路线索最影响形煞判据（路冲/反弓），而 OSM 在城区也可能漏标。
     */
    roadCrossValidation: roadCrossForReport,
    osmRoads: osmRoads.map((r) => ({
      ...r,
      distanceFromXueM: distanceToBestPoint(r?.coordinates, bestPoints[0]?.coordinates),
    })),
    // ── B3287：寻穴范围报告（用户需求④透明化）──
    searchRange: xueCircleMask ? {
      mode: searchRangeMode,
      radiusKm: input.searchRadiusKm,
      center: [input.latitude, input.longitude] as [number, number],
      /** B3416：范围内是否有穴（0 候选时严格意义上「范围内无合格穴」，不是「出界 0m」） */
      noCave: bestPoints.length === 0,
      /** 最优穴是否在范围内 */
      bestInRange: bestPoints.length > 0 && !(bestPoints[0]?.outOfRangeM && bestPoints[0].outOfRangeM > 0),
      /** 最优穴出界距离（米；0=圆内） */
      bestOutOfRangeM: bestPoints[0]?.outOfRangeM ?? 0,
      note: searchRangeMode === 'strict'
        ? (bestPoints.length === 0
          ? `严格限定模式：半径 ${input.searchRadiusKm}km 内未找到合格穴（0 个候选）。可扩大范围，或切换「范围优先」就近外扩取最优。`
          : '严格限定模式：龙穴候选仅在指定范围内选取（龙脉可超范围追远）。')
        : (bestPoints[0]?.outOfRangeM && bestPoints[0].outOfRangeM > 0
          ? `范围优先模式：范围内无合格穴，已就近外扩约${bestPoints[0].outOfRangeM}m 取最优（出界已扣分）。`
          : '范围优先模式：最优穴落在指定范围内。'),
    } : undefined,
    // ── B3288：评估模式（既有穴/坟——与寻龙点穴完全相同的龙脉/砂水/穴场/外煞计算链）──
    existingXueEvaluation: input.evaluatePoint
      ? evaluateExistingXue({
          dem,
          coord: input.evaluatePoint.coord,
          ...(input.evaluatePoint.facing != null ? { facing: input.evaluatePoint.facing } : {}),
          veins: dragonVeins,
          waters: waterFeatures,
          slope,
          flowAcc,
          osm: {
            roads: osmRoads,
            waterBodies: osmWaterBodies,
            bridges: osmBridges,
            towers: osmTowers,
            railways: osmRailways,
            buildings: osmBuildings,
          },
          satCtx: satelliteCtx,
          curtain: curtainMain,
          ...(input.evaluatePoint.facingScanStep != null ? { facingScanStep: input.evaluatePoint.facingScanStep } : {}),
        })
      : undefined,
    // B1246：失败状态透出（供前端 3D 场景区分「请求失败」vs「范围内无数据」）
    /**
     * B4444 —— **数据可信度总览**：把 DEM / OSM / 水系交叉 / 卫星水体 / 卫星植被 五路证据合成一句结论。
     * 纯聚合、不改评分；用户不必自己去拼五个字段。
     */
    /**
     * B5640 —— 局部高分辨率重算的**留痕**（面板/报告可显示"这块地的微地形是按 30m 重算的，还是仍然未检出"）。
     * `null` = 全局网格已足够细（≤60m/格），无需重算。
     */
    featureRefinement,
    dataTrust: buildDataTrust({
      dem: {
        source: dem?.metadata?.source ?? null,
        resolutionM: dem?.metadata?.actualResolution ?? dem?.resolution ?? null,
        effectiveResolutionM: (() => {
          const bb = dem?.bbox as [number, number, number, number] | undefined;
          if (!bb || !dem?.width) return null;
          const midLat = ((bb[1] + bb[3]) / 2) * (Math.PI / 180);
          const spanM = Math.max((bb[2] - bb[0]) * 111000 * Math.cos(midLat), (bb[3] - bb[1]) * 111000);
          return spanM > 0 ? Math.round((spanM / dem.width) * 10) / 10 : null;
        })(),
        degraded: !!dem?.metadata?.degraded,
        partialCoverage: !!(dem?.metadata as { partialCoverage?: unknown } | undefined)?.partialCoverage,
      },
      osm: { degraded: osmFetchFailed, detail: osmFailDetail || null },
      roadCross: roadCrossForReport,
      waterCross: waterCrossForTrust,
      satelliteWater: satelliteWaterCrossForTrust,
      satelliteVegetation: satelliteVegetationForTrust,
    }) ?? undefined,
    osmDegraded: osmFetchFailed,
    osmDegradedDetail: osmFetchFailed ? (osmFailDetail || '网络') : undefined,
    /**
     * B4211 — **结构化失败部件**（`['桥塔']` / `['水体','道路']` / `[]`）。
     *
     * 为什么光有 `osmDegradedDetail` 字符串不够：面板要给"水系数据"单独判「是没抓到还是确实没有」，
     * 只能拿 `'桥塔'` 去和每一项做字符串匹配 —— 那就是 B4211 这类的文案错位源头。
     * 这里给出**已解析的列表**，消费方不必再拆字符串。
     */
    osmFailedParts: osmFetchFailed ? describeOsmDegradation(osmFailDetail, true).failedParts : [],
    // B3754：分项耗时。**放的是同一个可变对象的引用**——`analysisMs/totalMs` 只能在函数末尾算出来，
    // 早先在这里做 spread 快照，结果这两项永远报 0（"打点恒零"的经典陷阱：看着有字段，其实没值）。
    osmTimings: phaseTimings,
    // ── 桥/塔/铁路要素（寻龙点穴优化 3.1，供两段式复用与前端标注）──
    osmBridges,
    osmTowers,
    osmRailways,
    osmBuildings, // B3286：高建筑（人工地物——逼压/尖射判定源与前端清单）
    // ── B2517 卫星 NDWI × OSM 水体交叉校验（多源相互校验：栅格信号×矢量标注）
    /**
     * B4440 —— 卫星水系交叉校验：NDWI 源（`io.biodiversity.ro`）**DNS 永久失效**
     * ⇒ `crosscheckSatelliteWater()` 只会给 `unavailable`。此时改用客户端已取的
     * 天地图 18 级影像（`imageryAnalysis`，RGB 启发式）做同一件事，并在 `source` 里注明是哪一路证据。
     */
satelliteWaterCross: satelliteWaterCrossForTrust,
    // ── B3291：影像派生（沿岸水缘 + 建成区）——像元级水体掩膜/水缘距离与建成区提示 ──
    satelliteWaterEdge: (() => {
      const pts = bestPoints[0]?.coordinates ?? null;
      return deriveSatelliteWaterEdge(satelliteCtx, pts)
        ?? deriveWaterEdgeFromImagery((input as { imageryAnalysis?: unknown }).imageryAnalysis, pts)
        ?? undefined;
    })(),
    satelliteBuiltUp: deriveBuiltUpShare(ndviCtx, undefined, osmBuildings.length) ?? undefined,
    // B3293：沿岸水缘形态（多尺度环带采样 → 环抱/反弓/直水/围合；仅形态提示，不改判据口径）
    /**
     * B4442 —— 岸线形态同样"NDWI → 影像"两来源：NDWI 死源下此前恒 `undefined`。
     * 影像的 `ringWaterRatios` 与 NDWI 的环带命中率同量纲 ⇒ 同一个判定器出形态，不会两套说法。
     */
    satelliteShorelineShape: (deriveShorelineShape(satelliteCtx, bestPoints[0]?.coordinates ?? null)
      ?? deriveShorelineShapeFromImagery((input as { imageryAnalysis?: unknown }).imageryAnalysis)
      ?? undefined),
    // B3299：影像建筑 × OSM 建筑覆盖交叉校验（影像建成区显著但 OSM 建筑缺失 → 覆盖缺口告警）
    buildingCoverageCross: crosscheckBuildingCoverage(
      (input as { imageryAnalysis?: Parameters<typeof crosscheckBuildingCoverage>[0] }).imageryAnalysis ?? null,
      osmBuildings.length,
    ),
    // ── B2596 卫星 NDVI 植被 × DEM 童山交叉校验（第四源：卫星图片级草木疏密证据，
    //    与 index.ts terrainFeatureList barren_hill 注入同源 xue 评分；穴坐标取 topPoint）──
satelliteVegetationCross: satelliteVegetationForTrust,
    // ── M3-T3.2 卫星 NDWI 栅格（供前端水体可视化 overlay；64×64 降量，仅评分时无需）──
    satelliteIndex: satelliteCtx ?? null,
    // ── E1.1-E1.4 扩展分析结果（龙法深化/砂法扩展/水法细分/吉凶热区）──
    dragonClassification: extendedAnalysis?.dragonClassification ?? undefined,
    // ── B2607 龙真伪联合裁断（人子须知 L476「只入首近穴数节内察之」；三态真/存疑/假+主判据×开帐佐证）──
    dragonAuthenticity: extendedAnalysis?.dragonAuthenticity ?? undefined,
    /**
     * B4091 — **逐项降级可解释**：扩展分析的五个子块任一失败，此前只 `console.warn`
     * ⇒ 面板对应块静默消失。现把 `{section, reason}` 透到 details，面板/导出可明说"这块为什么没有"。
     */
    extendedDegradedSections: extendedAnalysis?.degradedSections,
    extendedSands: extendedAnalysis?.extendedSands,
    waterExtended: extendedAnalysis?.waterExtended,
    xueHeatmap: extendedAnalysis && extendedAnalysis.xueHeatmap.validCount > 0
      ? extendedAnalysis.xueHeatmap : undefined,
    extendedAnnotations: extendedAnalysis && extendedAnalysis.annotations.length > 0
      ? extendedAnalysis.annotations : undefined,
    // ── B805 本地姜峦头诀（E1.6 结构化结果补挂契约——原 annotations 已入地图，明细卡缺）
    bendijiang: extendedAnalysis?.bendijiang ?? undefined,
    // ── M5-T5.1 形家量化要素（峰/山/砂/穴/龙 → 标注管线 R6 与人工覆盖链 manual_merge 共用）──
    xingjiaElements: xingjiaResult?.elements,
    xingjiaTokens: xingjiaResult?.tokens,
    // ── F8 砂体朝向（评分已用，可视化补缺——青龙/白虎朝穴/反背，供 2D/3D 箭头与标签）──
    xueSandOrientation: xingjiaResult?.sandCtx ?? undefined,
  };

  const recommendations: string[] = [];
  if (osmFetchFailed) {
    // W15：仅在请求真正失败时告警；合法空结果（区域无水无路）不再触发此警告。
    // B1246：明示失败部件（dem_client 已自动重试+扩半径重拉）
    /**
     * B4086 — **必须说"分数可能偏高"**。
     *
     * 实测（47 名墓连跑）：
     *   · 取数降级 28/47 时 `median 86`；降级降到 10/47 时 `median 84`。
     *   ⇒ **降级反而把分数抬高了**：路冲/反弓/形煞这些"扣分判据"依赖 OSM，缺失就不扣。
     * 这是"缺数据给吉"在**聚合层**的又一实例 —— 只说"未参与评分"不够，
     * 用户看到 86 分不会想到"这分数是因为没扣分"。
     *
     * B4211 — **但要按"真正缺了哪一类"说**（2026-11-10 真实请求暴露）：
     * 实测 `osmDegradedDetail='桥塔'` 而 water 17 / roads 12 都在，旧文案却写
     * 「道路/水体数据获取失败…路冲/反弓等外煞未参与评分…降级为纯 DEM 分析」——
     * 主语、后果、范围三处都与事实不符。现统一由 `describeOsmDegradation()` 生成文案
     * （纯函数，面板与报告共用同一口径，B3922「修一处漏一处」）。
     */
    recommendations.push(describeOsmDegradation(osmFailDetail, true).note);
  }
  if (topPoint) {
    /**
     * B4436：水系交叉校验结论（OSM × DEM 推演）。**不改评分**，只为"水上判据该不该信"给出可核对的一句话。
     */
    /**
     * B4444：可信度结论（与 details.dataTrust 同源 —— 用同一份聚合结果，避免两处说法不一致）
     */
    const dataTrustNote = (() => {
      const trust = buildDataTrust({
        dem: {
          source: dem?.metadata?.source ?? null,
          resolutionM: dem?.metadata?.actualResolution ?? dem?.resolution ?? null,
        effectiveResolutionM: (() => {
          const bb = dem?.bbox as [number, number, number, number] | undefined;
          if (!bb || !dem?.width) return null;
          const midLat = ((bb[1] + bb[3]) / 2) * (Math.PI / 180);
          const spanM = Math.max((bb[2] - bb[0]) * 111000 * Math.cos(midLat), (bb[3] - bb[1]) * 111000);
          return spanM > 0 ? Math.round((spanM / dem.width) * 10) / 10 : null;
        })(),
          degraded: !!dem?.metadata?.degraded,
          partialCoverage: !!(dem?.metadata as { partialCoverage?: unknown } | undefined)?.partialCoverage,
        },
        osm: { degraded: osmFetchFailed, detail: osmFailDetail || null },
      roadCross: roadCrossForReport,
        waterCross: waterCrossForTrust,
        satelliteWater: satelliteWaterCrossForTrust,
        satelliteVegetation: satelliteVegetationForTrust,
      });
      return trust ? `📊 ${trust.note}` : null;
    })();
    const waterCrossNote = (() => {
      const x = assessWaterCross(
        waterFeatures.filter(wf => (wf.source ?? 'dem_inferred') === 'osm'),
        waterFeatures.filter(wf => (wf.source ?? 'dem_inferred') !== 'osm'),
      );
      if (x.status === 'aligned') return `水系交叉校验：${x.note}`;
      if (x.status === 'divergent') return `⚠ 水系交叉校验不一致：${x.note}`;
      if (x.status === 'complementary') return `水系交叉校验（补盲）：${x.note}`;
      if (x.status === 'partial') return `水系交叉校验（部分一致）：${x.note}`;
      return `水系交叉校验未进行：${x.note}`;
    })();
    // B4406：水形判定结论（含"未能判定"）随建议一起出，用户能看到"为什么没算明堂水"
    for (const n of osmWaterShapeNotes.slice(0, 4)) recommendations.push(n);
    /**
     * B4436 —— 交叉校验结论挂 `recommendations`（面板与导出都全量渲染该通道 ⇒ 一次三面齐）。
     * 只在水系两源都"有样本但结论不一致/部分一致"时提示；aligned 也报一行数字（让"互相印证"可核）。
     */
    if (waterCrossNote) recommendations.push(waterCrossNote);
    /** B4444：数据可信度一句结论（不塞细节，明细在 details.dataTrust.items） */
    if (dataTrustNote) recommendations.push(dataTrustNote);
    /**
     * B4457 —— 道路交叉校验：只在需要人注意的三态给出一行（`confirm` 也给数字，便于核对"两源确实都看到路"）；
     * `both_sparse` 是正常稀疏地块，不占提示（常显提示等于没有信息量，B4212）。
     */
    /**
     * B4775 —— 随龙水 / 元辰水进 `recommendations`（此前只在 2D popup 里，报告与导出看不到）。
     * 只报"检出"（未检出属正常地形，常显提示等于没有信息量，B4212）。
     */
    if (suiLongWaterReport) recommendations.push(`随龙水：${suiLongWaterReport.note.replace(/^随龙水：/, '')}`);
    if (yuanChenWaterReport) recommendations.push(`元辰水：${yuanChenWaterReport.note.replace(/^元辰水：/, '')}`);
    if (roadCrossForReport && roadCrossForReport.status !== 'both_sparse') {
      const prefix = roadCrossForReport.status === 'imagery_only'
        ? '⚠ 道路交叉校验（影像见路、OSM 无标注）：'
        : roadCrossForReport.status === 'osm_only'
          ? '⚠ 道路交叉校验（影像未见线状地物）：'
          : roadCrossForReport.status === 'osm_unavailable'
            ? '⚠ 道路交叉校验（OSM 未抓到，无法判定）：'
            : '道路交叉校验：';
      recommendations.push(prefix + roadCrossForReport.note);
    }
    /**
     * B4702 —— **罗城"未成"要有一行可读说明**（不画图也要能知道）。
     * 实测 10 个地块的覆盖度：min 0 / median 75 / max 225，**0/10 达到 270°**（黄山 225 最高）
     * ⇒ 「罗城」判据在真实地形上几乎永不触发；此时沉默等于"这一项没算"。
     */
    {
      const cov = topPoint?.dragonFeatures?.fortressCoverageDeg;
      const hasFortress = (topPoint?.dragonFeatures?.fortress?.length ?? 0) > 5;
      if (typeof cov === 'number' && Number.isFinite(cov) && !hasFortress) {
        recommendations.push(`罗城：覆盖 ${Math.round(cov)}°（判据需 ≥270° 才算四围罗列，本处未成环绕）`);
      }
    }
    /**
     * B4704 —— 龙格"未定"也给一行（与罗城同款口径）：判据没改，但"为什么没有"要能看见。
     */
    if (!topPoint?.dragonFeatures?.dragonPattern) {
      const basis = topPoint?.dragonFeatures?.dragonPatternBasis;
      recommendations.push(`龙格：未定${basis ? `（${basis}）` : ''} —— 需沿主脉检出左右枝脚样本 ≥2 才判四格`);
    }
    recommendations.push(`推荐穴位位于 (${topPoint.coordinates[0].toFixed(6)}, ${topPoint.coordinates[1].toFixed(6)})，综合评分 ${topPoint.score}`);
    if (topPoint.veto?.vetoed) {
      recommendations.push(`⚠ 格局有破：${topPoint.veto.reasons.join('；')}（硬否决项命中，评分已降档）`);
      /**
       * B4425 —— **硬否决要带上量**。此前只有一句「明堂不纳气」，用户与专家都无法判断
       * 判据是否过严（本仓长期挂账的一条）。现逐条给出「实测值 + 阈值」，**判据本身不动**。
       */
      for (const d of topPoint.veto.details ?? []) {
        recommendations.push(`　· ${d.reason}实测：${d.detail}`);
      }
    }
    if (topPoint.pitfalls?.length) {
      recommendations.push(`⚠ 形煞提示：${topPoint.pitfalls.join('；')}`);
    }
    recommendations.push(`地形类型：${terrainType === 'mountain' ? '山地' : terrainType === 'hilly' ? '丘陵' : '平原'}，${sittingFacing}（朝向 ${Math.round(preciseFacing)}°）`);
    /**
     * B4066 — **"范围可能不够"的可行动提示**（基于 B4065 的实测）。
     *
     * 实测（2026-11-08，同一批预设坐标，1km → 2km）：
     *   唐乾陵 `75 → 81`、黄帝陵 `76 → 89`、桥陵 `59 → 81`；候选加权从 19–44 跃到 57–67。
     * 根因不是判据偏心，而是 **1km 窗口量不到"大干龙来龙/大江大河环抱"**（那些是数公里级特征）。
     *
     * 判据：**地形非平原 + 当前半径 ≤1.2km + 主穴分 <70** ⇒ 提示"可用 2km 复核"。
     * 只在三者同时满足时出现（平原小局本来就是 1km 的用武之地，不该打扰）。
     */
    {
      /**
       * B4066b — **用"实际 DEM 半宽"而不是"请求半径"**。
       *
       * 第一次实现读 `input.requestedRadiusKm`，而 server 只在**没传 bbox** 时才写这个字段
       * （前端/探针普遍传 bbox）⇒ 提示永远不触发（实测桥陵 mountain/1km/57 分也未提示）。
       * 改为从 `halfExtentM`（= max(w,h)×resolution/2，即这张 DEM 真正覆盖的半宽）换算。
       */
      const effRk = halfExtentM / 1000;
      if (terrainType !== 'flat' && effRk > 0 && effRk <= 1.2 && topPoint.score < 70) {
        recommendations.push(
          `⚠ 当前分析范围约 ${effRk.toFixed(1)}km 半宽，可能不足以覆盖${terrainType === 'mountain' ? '山地' : '丘陵'}大格局（来龙/明堂可达数公里）；`
          + '实测同类帝陵改用 2km 复核后主穴分提高 6–22 分，建议扩大范围重算后再定穴位。',
        );
      }
    }
    /**
     * B4459 —— 抽稀**必须说出来**（静默降采样会让用户以为"范围这么大只有 600 个候选"）。
     * 同时给出可行动作（缩小范围后是逐个评估）。
     */
    if (candidateCap.capped) {
      const spanKmApprox = halfExtentM > 0 ? (halfExtentM * 2) / 1000 : 0;
      recommendations.push(
        `⚠ 分析范围较大${spanKmApprox > 0 ? `（约 ${spanKmApprox.toFixed(0)}km 跨度）` : ''}：候选点 ${candidateCap.total} 个，`
        + `已按空间等间隔抽样评估 ${candidates.length} 个（评分口径不变）；如需逐个评估，请缩小范围重算。`,
      );
    }
    if (topPoint.scores.dragon < 50) recommendations.push('来龙偏弱，建议寻找主龙更强的位置');
    if (topPoint.scores.water < 50) recommendations.push('水法欠佳，注意来去水方位');
    if (topPoint.scores.sand < 50) recommendations.push('砂手不足，四象不够完整');
    // 五行相克/出卦警告
    if (topPoint.wuxingValidation?.relation === '相克') {
      recommendations.push(`⚠ 坐向五行相克（${topPoint.wuxingValidation.sittingWuxing}克${topPoint.wuxingValidation.facingWuxing}），建议调整朝向`);
    }
    if (topPoint.wuxingValidation?.isChuGua) {
      recommendations.push(`⚠ 坐向出卦（${topPoint.wuxingValidation.sittingYuan}对${topPoint.wuxingValidation.facingYuan}），三元龙不匹配`);
    }
  } else {
    recommendations.push('未找到合适穴位，建议扩大搜索范围或调整参数');
  }

  const result: SchoolResult = {
    school: 'luantou',
    schoolName: '峦头派（形势）',
    score: passageAdjustedScore,
    details,
    auspicious: bestPoints.filter(p => p.score >= 70).map(p => `穴位(${p.coordinates[0].toFixed(4)},${p.coordinates[1].toFixed(4)})`),
    inauspicious: [],
    recommendations,
  };

  // B3754：收尾计时（分析段 + 总计）——在结果构造前落值，随报告透出
  // B3765b：analysisMs 从"扇出等待结束"起算（B3765 起 dem/terrain/osm 三段时间可重叠，
  // 用 `total - 各项` 的减法会恒 0，反而掩盖"评估穴位"的真实成本）。
  phaseTimings.analysisMs = Math.max(0, Date.now() - __tAnalysisStart);
  phaseTimings.totalMs = Date.now() - __t0;
  /**
   * B4294 —— **工作量归因**（不是耗时）：analysisMs p90 4.4s / max 40s 到底花在多少候选与点上？
   * 台账里最慢的几条全是"天安门 4km 城区"，但**没有候选/点数就无法判断**是"点多"还是"单点慢"。
   * 三个规模数并进 `osmTimings`（引擎唯一自证通道；消费方按 numeric 读，不破坏契约），
   * `server/yin_perf_store.ts` 会把它们写进台账 `counts`。
   */
  (phaseTimings as unknown as Record<string, number | string>).candidates = candidates.length;
  // B4459：抽稀前/后都要可见（"抽了多少"是可核对的事实，不是内部实现）
  (phaseTimings as unknown as Record<string, number | string>).candidatesGenerated = candidateCap.total;
  (phaseTimings as unknown as Record<string, number | string>).candidatesCapped = candidateCap.capped ? 1 : 0;
  (phaseTimings as unknown as Record<string, number | string>).evaluatedPoints = evaluatedPoints.length;
  (phaseTimings as unknown as Record<string, number | string>).veins = dragonVeins.length;
  /**
   * B4303：**龙脉采样点总数**（= Σ path.length）。
   * 动机：同 20km 框、89 个候选点，`analysisPerPointMs` 却从 58 → 447（7.7×）；
   * 而候选数与龙脉条数变化远小于此 ⇒ 单点成本更像 ∝ "要比较的脉采样点数"。
   * 把它记下来，才能验证"bbox 变大 ⇒ path 变长 ⇒ 单点变慢"这条链。
   */
  (phaseTimings as unknown as Record<string, number | string>).veinPathPoints =
    dragonVeins.reduce((n, v) => n + (Array.isArray(v.path) ? v.path.length : 0), 0);
  // B4506：家庭成员冲煞（advisory；成员解析不出则整块不出现，不猜）
  const familyYin = resolveFamilyMembers(input.familyMembers);
  // B4579：解析失败的成员也要出现（否则用户以为"没算我家人"）
  const familyFitYin = (familyYin.members.length || familyYin.skipped.length)
    ? familySittingConflicts(sittingMountainName, familyYin.members, familyYin.skipped)
    : undefined;

  (phaseTimings as unknown as Record<string, number | string>).analysisPerPointMs =
    evaluatedPoints.length > 0 ? Math.round((phaseTimings.analysisMs / evaluatedPoints.length) * 100) / 100 : 0;

  return {
    type: 'yin',
    timestamp,
    input,
    terrainType, // 4.4 山龙/平原龙标记（报告顶层，供 UI 醒目标识）
    results: [result],
    overallScore: passageAdjustedScore,
    ancientReferences: buildAncientReferences(bestPoints, terrainType, sittingMountainName),
    ancientScoringCriteria: ANCIENT_CRITERIA,
    passageEvidence: passageEvidence.length > 0 ? passageEvidence : undefined,
    passageScoreAdjustment: passageEvidence.length > 0 ? (passageAdjustedScore - overallScore) : undefined,
    /**
     * B4506 —— **家庭成员（属相/年支）× 坐山** 的冲煞提示（用户要求"风水支持家人属相"）。
     * 只写在报告上，**不参与 `overallScore` / `passageAdjustedScore`**（权重需产品裁定）。
     * 坐山取 `sittingMountainName`（24 山名）；干维坐山 ⇒ `unjudged`（不硬判，B3864）。
     */
    ...(familyFitYin ? { familyFit: familyFitYin } : {}),
  };
}

// ═══════════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════════

/**
 * 从古籍条文数据库中挑选与当前分析结果相关的条文，生成含具体内容的引用
 * 格式：《书名·卷数》"条文内容"
 */
function buildAncientReferences(
  bestPoints: XuePoint[],
  terrainType: string,
  sittingMountain: string,
): string[] {
  const refs: string[] = [];
  const topPoint = bestPoints[0];

  // 定义要引用的古籍及关键词匹配规则
  const sourceRules: { source: string; keywords: string[]; maxCount: number }[] = [
    { source: '撼龙经', keywords: ['龙', '来龙', '龙脉', '寻龙'], maxCount: 2 },
    { source: '疑龙经', keywords: ['龙', '疑龙', '寻龙', '龙脉'], maxCount: 1 },
    { source: '葬书', keywords: ['葬', '生气', '藏风', '得水', '风水'], maxCount: 2 },
    { source: '青囊经', keywords: ['气', '山水', '天地', '阴阳'], maxCount: 1 },
    { source: '地理水龙经', keywords: ['水', '水法', '来水', '去水'], maxCount: 1 },
    { source: '地理人子须知', keywords: ['穴', '龙', '砂', '水', '向'], maxCount: 1 },
    { source: '催官篇', keywords: ['官', '禄', '贵', '龙'], maxCount: 1 },
  ];

  // 根据分析结果动态添加关键词
  if (topPoint?.scores?.dragon >= 70) {
    sourceRules[0].keywords.push('强龙', '旺龙');
  }
  if (topPoint?.scores?.water >= 70) {
    sourceRules[4].keywords.push('得水', '水聚');
  }
  if (terrainType === 'mountain') {
    sourceRules[0].keywords.push('山', '峰');
  }

  for (const rule of sourceRules) {
    const passages = getPassagesBySource()[rule.source];
    if (!passages || passages.length === 0) {
      // 回退：如果数据库中没有该古籍，仅显示书名
      refs.push(`《${rule.source}》`);
      continue;
    }

    // 按关键词匹配度评分，选最相关的条文
    const scored = passages.map(p => {
      let score = 0;
      const kw = p.keywords || [];
      for (const keyword of rule.keywords) {
        if (kw.some(k => k.includes(keyword) || keyword.includes(k))) score += 2;
        if (p.text.includes(keyword)) score += 1;
      }
      // verified_original 优先
      if (p.sourceVerification === 'verified_original') score += 3;
      return { passage: p, score };
    }).sort((a, b) => b.score - a.score);

    // 选取评分最高的条文
    let count = 0;
    for (const { passage, score: _score } of scored) {
      if (count >= rule.maxCount) break;
      const chapterStr = passage.chapter ? `·${passage.chapter}` : '';
      const text = passage.text.length > 60
        ? passage.text.substring(0, 57) + '...'
        : passage.text;
      refs.push(`《${passage.source}${chapterStr}》"${text}"`);
      count++;
    }
  }

  return refs;
}

/**
 * 生成合成 DEM（用于演示/测试）
 * 创建一个以输入坐标为中心的模拟山地地形
 */
function generateSyntheticDEM(input: YinHouseInput): DEMGrid {
  const resolution = input.resolution ?? 10;
  const size = 100;
  const halfDeg = (size * resolution / 2) / 111320;

  const centerLng = input.longitude;
  const centerLat = input.latitude;

  const bbox: [number, number, number, number] = input.bbox ?? [
    centerLng - halfDeg,
    centerLat - halfDeg,
    centerLng + halfDeg,
    centerLat + halfDeg,
  ];

  const data = new Float32Array(size * size);

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const nx = (c / size - 0.5) * 2;
      const ny = (r / size - 0.5) * 2;

      let elev = 200 * Math.exp(-((nx + 0.1) ** 2 + (ny + 0.3) ** 2) * 3);
      elev += 80 * Math.exp(-((nx + 0.4) ** 2 + (ny) ** 2) * 5);
      elev += 70 * Math.exp(-((nx - 0.35) ** 2 + (ny + 0.05) ** 2) * 5);
      elev -= 20 * Math.exp(-((nx) ** 2 + (ny - 0.4) ** 2) * 8);
      elev += 50;

      data[r * size + c] = Math.max(0, elev);
    }
  }

  /**
   * B4043b — **合成地形必须自报家门**（P0 诚实性）。
   *
   * 现场（2026-11-08）：`audit_judgement_trigger_rate` 拿 6 个地块跑，`terrainRelief` **完全相同**
   * （`centerStd 64.75 / p50 94.6 / samples 10000`）—— 因为 DEM 拉取四源全超时，全部走了这个函数，
   * 而它返回的对象**没有 `metadata.synthetic`** ⇒
   *   ① 引擎里 `if (dem.metadata?.synthetic)` 的警告分支永不执行（日志里那份"合成 DEM"警告从没打出来）；
   *   ② `osmTimings.demSource` 报 `fetch`、`demSynthetic` 报 `false` —— **报告声称用的是真实测绘数据**。
   * ⇒ 用户看到的龙脉/穴场全部来自 100×100 的**合成高斯山包**，而报告里看不出来。
   *
   * 修：返回体带 `metadata: { synthetic: true, source: 'synthetic', warning }`，
   * 让既有警告分支、`demSource/demSynthetic` 判定与报告透出都能如实反映。
   */
  /**
   * B4445 —— 合成兜底网格恒 30×30，而 `resolution` 若照抄请求值（如 30m），
   * 10km 跨度下实际每格 **666m** ⇒ 报告里"分辨率 30m"是**假的**，下游按 30m 换算的判据全部失真。
   * 这里按 bbox 跨度推算**有效每格米数**并写回 `resolution` 与 `metadata.actualResolution`。
   */
  const __midLat = ((bbox[1] + bbox[3]) / 2) * (Math.PI / 180);
  const __spanM = Math.max(
    (bbox[2] - bbox[0]) * 111000 * Math.cos(__midLat),
    (bbox[3] - bbox[1]) * 111000,
  );
  const effectiveResolutionM = __spanM > 0 ? Math.round((__spanM / size) * 10) / 10 : resolution;
  return {
    width: size,
    height: size,
    data,
    bbox,
    resolution: effectiveResolutionM,
    metadata: {
      synthetic: true,
      source: 'synthetic' as const,
      actualResolution: effectiveResolutionM,
      validRate: 1,
      degraded: true,
      degradationReason: 'DEM 数据源全部不可用',
      warning: 'DEM 不可用，当前为合成地形（100×100 高斯山包），仅供演示，不可替代真实测绘数据',
    },
  };
}

/** 根据龙脉走向计算默认朝向（path 格式为 [lat, lng]）；导出供快照测试固化入首段加权契约 */
export function computeDefaultFacing(dragonVeins: ReturnType<typeof extractDragonVeins>): number {
  const mainVein = dragonVeins.find(v => v.level === 'main');
  if (!mainVein || mainVein.path.length < 2) return 180;

  // 入首段加权：取近穴（路径末端）向前累计约 300m 的段落计算方位，
  // 而非全程 start→end 平均（长龙多折时全程方向失真）
  const path = mainVein.path;
  const end = path[path.length - 1];
  let approachStart = path[0];
  let accum = 0;
  for (let i = path.length - 1; i > 0; i--) {
    const dlat = (path[i][0] - path[i - 1][0]) * 110540;
    const dlng = (path[i][1] - path[i - 1][1]) * 111320 * Math.cos(path[i][0] * Math.PI / 180);
    accum += Math.sqrt(dlat * dlat + dlng * dlng);
    approachStart = path[i - 1];
    if (accum >= 300) break;
  }

  const dlng = end[1] - approachStart[1];
  const dlat = end[0] - approachStart[0];
  let bearing = Math.atan2(dlng, dlat) * (180 / Math.PI);
  if (bearing < 0) bearing += 360;

  return (bearing + 180) % 360;
}

/**
 * 为单个穴位独立计算朝向
 *
 * 优先级：
 * 1. 明堂中心（朱雀得分 > 60）→ 朝向明堂中心
 * 2. 朝山/案山（距离 300-1500m）→ 朝向朝山
 * 3. 龙脉走向反方向
 * 4. 局部地形坡向（最陡下降方向）
 * 5. 默认南向
 *
 * 各优先级间做 ±15° 融合，避免朝向硬切换
 */


/** 24山名 → 该山的中心度数 */
function degreeToMountainAngle(mountainName: string): number {
  const TWENTY_FOUR = [
    '壬', '子', '癸', '丑', '艮', '寅',
    '甲', '卯', '乙', '辰', '巽', '巳',
    '丙', '午', '丁', '未', '坤', '申',
    '庚', '酉', '辛', '戌', '乾', '亥',
  ];
  const idx = TWENTY_FOUR.indexOf(mountainName);
  /**
   * B5087e —— `return 180`（正南）是**具体方位**，属"查不到给结论"。
   * 但**这里当前不可达**：入参是 `LuopanAnalysis.facing/sitting`，其类型就是 `string` 的 24 山名
   * （`luopan_engine` 产出的扁平属性），`indexOf` 恒 ≥ 0。
   * 改签名为 `number | null` 会牵动 8 个调用点（都写 `Math.round(degreeToMountainAngle(...))`），
   * 收益为零、风险为正 ⇒ **按 B3938 口径保留 + 钉住前提**：
   * `b5087` 锁4 断言"调用点都只传 `luopan.*`"，前提一变锁先红，届时再改签名。
   */
  if (idx < 0) return 180;
  // 壬 idx0 中线=345°，子 idx1 中线=0°（与 terrain.degreeToMountain 互逆）
  return (idx * 15 + 345) % 360;
}

/**
 * 生成合成龙脉路径（当真实提取返回空时回退）
 * 基于 DEM 中的最高区域生成一条从北到南的参考脉（导出供测试）
 */
export function generateSyntheticDragonVeins(dem: DEMGrid): ReturnType<typeof extractDragonVeins> {
  const { width, height, data, bbox } = dem;

  // 找到 DEM 中最高点的区域
  let maxElev = -Infinity;
  let maxCol = Math.floor(width / 2);
  let maxRow = Math.floor(height / 4); // 默认从上方 1/4 开始
  for (let r = 0; r < height; r += 3) {
    for (let c = 0; c < width; c += 3) {
      const v = data[r * width + c];
      if (!isNaN(v) && v > maxElev) {
        maxElev = v;
        maxCol = c;
        maxRow = r;
      }
    }
  }

  // 从最高点向下追踪一条路径
  const path: [number, number][] = [];
  let cr = maxRow, cc = maxCol;
  for (let step = 0; step < Math.max(20, Math.floor(height / 3)); step++) {
    const [lat, lng] = gridToLatLng(dem, cc, cr);
    path.push([lat, lng]);
    // 向下走（增加 row），微调 col
    cr = Math.min(height - 2, cr + 2);
    // 向地势更低的方向微调
    const leftElev = cc > 1 ? data[cr * width + (cc - 1)] : NaN;
    const rightElev = cc < width - 2 ? data[cr * width + (cc + 1)] : NaN;
    if (!isNaN(leftElev) && !isNaN(rightElev)) {
      cc += leftElev < rightElev ? -1 : 1;
    }
    cc = Math.max(1, Math.min(width - 2, cc));
    if (cr >= height - 2) break;
  }

  if (path.length < 3) {
    // 最终回退：基于 bbox 生成对角线（bbox 顺序为 [minLng, minLat, maxLng, maxLat]）
    const [minLng, minLat, maxLng, maxLat] = bbox;
    const steps = 20;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      path.push([maxLat - t * (maxLat - minLat), minLng + t * (maxLng - minLng)]);
    }
  }

  const smoothed = smoothPath(path);
  // 合成脉为低置信兜底：标记 synthetic、降级为 branch、低强度，
  // 渲染端不会将其画成红色主脉（此前直接标 main 导致"笔直红线"假龙）
  return [{
    path: smoothed,
    level: 'branch' as const,
    name: '合成参考脉（低置信）',
    strength: 30,
    ridgeContinuity: 0.3,
    synthetic: true,
  }];
}

/**
 * 显示要素清单（深度设计 M3）：节点/过峡/剥换统一产出，附 relevanceScore。
 * 供前端 density 过滤（display_filter.applyDensity），不参与评分（纯显示层元数据）。
 */
function buildDisplayFeatures(
  dragonVeins: ReturnType<typeof extractDragonVeins>,
  topPoint: XuePoint | null,
): Array<{
  id: string;
  kind: 'node' | 'gorge' | 'peel' | 'independent';
  score: number;
  relevanceScore: number;
  chainRole?: string;
  level?: string;
  pos: [number, number];
  label: string;
}> {
  const out: Array<{
    id: string;
    kind: 'node' | 'gorge' | 'peel' | 'independent';
    score: number;
    relevanceScore: number;
    chainRole?: string;
    level?: string;
    pos: [number, number];
    label: string;
  }> = [];
  const xueCoord = topPoint?.coordinates;
  // 距离估算（米）
  const distM = (a: [number, number], b: [number, number]): number => {
    const dLat = (a[0] - b[0]) * 110540;
    const dLng = (a[1] - b[1]) * 111320 * Math.cos(a[0] * Math.PI / 180);
    return Math.sqrt(dLat * dLat + dLng * dLng);
  };
  // 相关性：链节点按角色权重；其余按距离×强度组合
  const CHAIN_W: Record<string, number> = {
    taizu: 90, shaozu: 92, fumu: 94, bohuan: 95, guoxia: 96,
    kaizhang: 97, suqi: 98, rushou: 99, xue: 100,
  };
  /** B3880：未识别链角色的记录（空 = 全部识别；非空说明有节点被按最低档 60 计） */
  const chainRoleFallbacks: string[] = [];
  /**
   * B3880：**未识别的链角色不许拿"高相关性"**（B3863–B3879 同类）。
   * `CHAIN_W[chainRole] ?? 90`：`90` 已经是「祖山」级别的高权重；角色没认出来反而被抬到 90，
   * 与"越靠穴越重要"的语义相反（同表里 xue=100 / taizu=90）。缺键时按**最低档 60** 计，
   * 并把未识别角色记进 `chainRoleFallbacks`（自证可查）。
   */
  const relevanceOf = (score: number, pos: [number, number], chainRole?: string): number => {
    if (chainRole) {
      const w = CHAIN_W[chainRole];
      if (typeof w === 'number') return w;
      chainRoleFallbacks.push(chainRole);
      return 60;
    }
    if (!xueCoord) return Math.max(0, Math.min(100, score));
    const d = distM(pos, xueCoord);
    let distScore = d < 300 ? 80 : d < 1000 ? 55 : d < 3000 ? 30 : 10;
    return Math.max(0, Math.min(100, Math.round(distScore * 0.6 + score * 0.4)));
  };
  let nodeIdx = 0;
  let gorgeIdx = 0;
  let peelIdx = 0;
  for (const v of dragonVeins) {
    const veinScore = v.strength ?? 50;
    // 过峡点（gorges 数组，v.gorges 由 detectMultipleGorges 产出）
    const gorges = (v as any).gorges as [number, number][] | undefined;
    if (Array.isArray(gorges)) {
      for (const g of gorges) {
        out.push({
          id: `gorge_${v.level}_${gorgeIdx++}`,
          kind: 'gorge',
          score: veinScore,
          relevanceScore: relevanceOf(veinScore, g),
          level: v.level,
          pos: g,
          label: `过峡${gorgeIdx}`,
        });
      }
    }
    // 龙脉链节点（主脉 chain 要素：太祖→结穴）——B886：剥换（bohuan）单列 kind:'peel'，
    // 使前端「剥换」图层开关/密度调节生效（B822 待办收口：此前剥换混入节点图层）
    if (v.level === 'main') {
      const route = (v as any).dragonRoute as { chain?: Array<{ key: string; label: string; pos: [number, number] }> } | undefined;
      const chain = route?.chain ?? [];
      for (const fc of chain) {
        if (fc.key === 'bohuan') {
          out.push({
            id: `peel_bohuan_${peelIdx++}`,
            kind: 'peel',
            score: 90,
            relevanceScore: CHAIN_W['bohuan'] ?? 60, // B3880：缺键按最低档，不抬到 95
            chainRole: 'bohuan',
            level: 'main',
            pos: fc.pos,
            label: fc.label,
          });
          continue;
        }
        out.push({
          id: `node_${fc.key}_${nodeIdx++}`,
          kind: 'node',
          score: 90,
          relevanceScore: CHAIN_W[fc.key] ?? 60, // B3880：缺键按最低档（未识别角色已记 chainRoleFallbacks）
          chainRole: fc.key,
          level: 'main',
          pos: fc.pos,
          label: fc.label,
        });
      }
    }
  }
  // B888：独立散点接入——朝山/案山等未入链星峰产 kind:'independent'，
  // 使前端「独立散点」图层开关/密度调节生效（与 B886 剥换同型收口）
  const starPeaks = topPoint?.dragonFeatures?.starPeaks;
  if (Array.isArray(starPeaks)) {
    // 链节点已占位（同格去重：祖山/少祖/父山已在链内）
    const chainPosKey = new Set(
      out.filter(f => f.kind === 'node').map(f => `${f.pos[0]},${f.pos[1]}`),
    );
    for (const sp of starPeaks) {
      if (!sp?.pos || !Number.isFinite(sp.pos[0])) continue;
      const key = `${sp.pos[0]},${sp.pos[1]}`;
      if (chainPosKey.has(key)) continue;
      out.push({
        id: `indep_star_${sp.peakType}_${out.length}`,
        kind: 'independent',
        score: sp.auspicious ? 80 : 55,
        relevanceScore: relevanceOf(sp.auspicious ? 80 : 55, [sp.pos[0], sp.pos[1]]),
        pos: [sp.pos[0], sp.pos[1]],
        label: `${sp.peakType}·${sp.star}`,
      });
    }
  }
  return out;
}
