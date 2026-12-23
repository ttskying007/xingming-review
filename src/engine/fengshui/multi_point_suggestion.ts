/**
 * 多点选址推荐系统 — 加权评分 + Top-K 排序
 *
 * 对候选坐标批量执行：OSM 地理要素查询 → 外煞几何分析 → 五维加权评分，
 * 输出按综合分排序的推荐列表与决策摘要。
 *
 * 五维评分（0~100）：
 * - fengshui      环抱水/无路冲/无尖射煞等风水格局
 * - environment   水体/绿地宜居度，铁路/反弓水扣分
 * - risk          外煞总罚分 + 近距铁塔风机
 * - accessibility 道路通达度 + 聚落人气
 * - terrain       地形要素均衡度（数据稀疏时中性分）
 */

import logger from '../../utils/logger';
import { fetchGeoSpatialData } from './geospatial_fetch';
import { analyzeExternalShas, type ExternalShaAnalysis } from './road_sha_analysis';
import { detectArcShape } from './yin/water_method';
import type { TerrainFeatureSummary } from './osm_types';

// ═══════════════════════════════════════
// 类型
// ═══════════════════════════════════════

export interface ScoringWeights {
  fengshui: number;
  environment: number;
  risk: number;
  accessibility: number;
  terrain: number;
}

export interface ScoringModelConfig {
  name: 'commercial_store' | 'yin_house' | 'yang_house';
  weights: ScoringWeights;
  /** 返回前 K 个候选点，默认 5 */
  topK?: number;
  /** 单点查询半径（米），默认 1000 */
  radius?: number;
}

export interface ComponentScores {
  fengshui: number;
  environment: number;
  risk: number;
  accessibility: number;
  terrain: number;
}

export interface CandidatePointResult {
  index: number;
  coordinates: [number, number];
  overallScore: number;
  componentScores: ComponentScores;
  pros: string[];
  cons: string[];
  keyFeatures: string[];
  externalShaAnalysis: ExternalShaAnalysis;
  warning?: string;
}

export interface MultiPointSuggestionResult {
  candidatePoints: CandidatePointResult[];
  recommendationSummary: {
    best: CandidatePointResult | null;
    alternatives: CandidatePointResult[];
    decisionNotes: string[];
  };
  scoringModel: ScoringModelConfig;
}

/** 默认商铺选址权重（与计划一致） */
export const DEFAULT_COMMERCIAL_CONFIG: ScoringModelConfig = {
  name: 'commercial_store',
  weights: { fengshui: 0.3, environment: 0.25, risk: 0.25, accessibility: 0.15, terrain: 0.1 },
  topK: 5,
  radius: 1000,
};

// ═══════════════════════════════════════
// 单点评分（纯函数，供测试离线注入）
// ═══════════════════════════════════════

const clamp = (v: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, v));

/**
 * 基于地理要素汇总对单个候选点评分（无网络副作用）
 */
export function scoreCandidate(
  summary: TerrainFeatureSummary,
  coordinates: [number, number],
): Omit<CandidatePointResult, 'index' | 'overallScore'> {
  const pros: string[] = [];
  const cons: string[] = [];
  const keyFeatures: string[] = [];

  // ── 外煞几何分析（含建筑/塔类：天斩/壁刀/尖角/高压线塔） ──
  const sha = analyzeExternalShas(summary.roads, coordinates, {
    buildings: summary.buildings,
    towers: summary.towers,
  });

  // ── risk：外煞罚分 + 近距铁塔/风机（尖射煞源） ──
  let risk = 100 - Math.min(100, sha.totalRiskScore * 2);
  // 近距 pylon（<100m）已计入 totalRiskScore（power_pylon），此处只补计远处塔
  const farTowers = summary.towers.filter(t => t.distance >= 100 && t.distance < 200);
  risk -= farTowers.length * 10;
  const shaPenalties = [
    ...sha.roadShaList.slice(0, 3).map(r => r.description),
    ...(sha.buildingShaList ?? []).slice(0, 3).map(b => b.description),
  ];
  if (sha.roadShaList.length === 0) pros.push('无强路冲/反弓外煞');
  else cons.push(...sha.roadShaList.slice(0, 3).map(r => r.description));
  cons.push(...(sha.buildingShaList ?? []).slice(0, 3).map(b => b.description));
  if (farTowers.length > 0) {
    cons.push(`${farTowers.length}座铁塔/风机近逼（100-200m），有尖射之嫌`);
  }
  risk = clamp(risk);

  // ── 水形分析（环抱加分 / 反弓扣分） ──
  let embraceWater = 0, reverseWater = 0;
  for (const w of summary.waterBodies) {
    if (w.distance > 300 || w.coordinates.length < 5) continue;
    const arc = detectArcShape(w.coordinates, coordinates);
    if (arc.arc === 'embrace') embraceWater++;
    else if (arc.arc === 'reverse') reverseWater++;
  }
  if (embraceWater > 0) { pros.push('水形环抱有情'); keyFeatures.push('玉带水'); }
  if (reverseWater > 0) cons.push('近处水形反弓');

  // ── environment ──
  let environment = 60;
  environment += Math.min(15, embraceWater * 15) - reverseWater * 20;
  const nearGreen = summary.greenspaces.filter(g => g.distance < 300);
  if (nearGreen.length > 0) { environment += 10; pros.push('绿地环绕，藏风聚气'); }
  const nearRail = summary.railways.filter(r => r.distance < 100);
  if (nearRail.length > 0) { environment -= 15; cons.push('铁路近逼（<100m），声煞振动'); }
  const nearWater = summary.waterBodies.filter(w => w.distance < 300);
  if (nearWater.length > 0) { environment += 5; keyFeatures.push(`近水${nearWater.length}处`); }
  environment = clamp(environment);

  // ── accessibility：道路通达 + 聚落人气 ──
  let accessibility = 40;
  accessibility += Math.min(30, summary.roads.length * 5);
  const settlements = summary.buildings.filter(b =>
    ['village', 'hamlet', 'town'].includes(b.buildingType));
  const buildings = summary.buildings.length;
  if (settlements.length > 0) { accessibility += 15; pros.push('邻近聚落，人气可聚'); }
  else if (buildings >= 10) { accessibility += 10; keyFeatures.push('建筑密度高，人气旺'); }
  if (summary.roads.length === 0) cons.push('周边无道路，通达性差');
  accessibility = clamp(accessibility);

  // ── fengshui：格局综合 ──
  let fengshui = 60;
  fengshui += embraceWater * 20 - reverseWater * 15;
  if (sha.dominantShaType === 'none') fengshui += 10;
  else fengshui -= sha.dominantShaType === 'luchong' ? 20 : 12;
  fengshui -= (sha.buildingShaList?.filter(b => b.shaType === 'power_pylon').length ?? 0) * 8;
  if (buildings >= 3 && buildings <= 40) fengshui += 5; // 有护无逼
  fengshui = clamp(fengshui);

  // ── terrain：数据均衡度（稀疏则中性分） ──
  const featureKinds =
    (summary.roads.length > 0 ? 1 : 0) + (summary.waterBodies.length > 0 ? 1 : 0) +
    (summary.buildings.length > 0 ? 1 : 0) + (summary.greenspaces.length > 0 ? 1 : 0);
  const terrain = summary.warning ? 50 : clamp(50 + featureKinds * 10);

  return {
    coordinates,
    componentScores: { fengshui, environment, risk, accessibility, terrain },
    pros, cons, keyFeatures,
    externalShaAnalysis: sha,
    warning: summary.warning,
  };
}

/** 加权综合分（权重自动归一化，容忍用户配置之和≠1） */
export function weightedOverall(scores: ComponentScores, weights: ScoringWeights): number {
  const wSum = weights.fengshui + weights.environment + weights.risk +
    weights.accessibility + weights.terrain;
  if (wSum <= 0) return 0;
  const total =
    scores.fengshui * weights.fengshui +
    scores.environment * weights.environment +
    scores.risk * weights.risk +
    scores.accessibility * weights.accessibility +
    scores.terrain * weights.terrain;
  return Math.round((total / wSum) * 10) / 10;
}

// ═══════════════════════════════════════
// 主入口
// ═══════════════════════════════════════

/**
 * 多点选址推荐：批量评估候选坐标并按综合分排序（串行限流复用 OSM 缓存）
 */
export async function recommendMultiPointLocations(
  candidates: Array<[number, number]>,
  config: ScoringModelConfig = DEFAULT_COMMERCIAL_CONFIG,
  onProgress?: (done: number, total: number) => void,
): Promise<MultiPointSuggestionResult> {
  const ranked: CandidatePointResult[] = [];

  for (let i = 0; i < candidates.length; i++) {
    const [lat, lng] = candidates[i];
    const summary = await fetchGeoSpatialData(lat, lng, { radius: config.radius ?? 1000 });
    const scored = scoreCandidate(summary, [lat, lng]);
    ranked.push({
      index: i,
      ...scored,
      overallScore: weightedOverall(scored.componentScores, config.weights),
    });
    onProgress?.(i + 1, candidates.length);
    // Overpass 限流：仅真实请求后等待
    if (summary.source === 'overpass' && i < candidates.length - 1) {
      await new Promise(r => setTimeout(r, 300));
    }
  }

  return buildRecommendationOutput(ranked, config);
}

/**
 * 排序 + 摘要构建（纯函数，供测试直接调用）
 */
export function buildRecommendationOutput(
  rankedPoints: CandidatePointResult[],
  config: ScoringModelConfig,
): MultiPointSuggestionResult {
  const sorted = [...rankedPoints].sort((a, b) => b.overallScore - a.overallScore);
  const topK = sorted.slice(0, config.topK ?? 5);
  const best = topK[0] ?? null;

  const decisionNotes: string[] = [];
  if (best) {
    decisionNotes.push(
      `最优候选 #${best.index + 1}（综合 ${best.overallScore} 分）：${best.pros.slice(0, 3).join('；') || '各项均衡'}`,
    );
    if (best.cons.length > 0) decisionNotes.push(`需留意：${best.cons.slice(0, 2).join('；')}`);
    for (const alt of topK.slice(1, 3)) {
      decisionNotes.push(`备选 #${alt.index + 1}（${alt.overallScore} 分）：${alt.pros[0] ?? '无明显优势'}`);
    }
  } else {
    decisionNotes.push('无有效候选点，请检查坐标或网络');
  }
  logger.info('geo', `多点选址完成: ${rankedPoints.length} 候选 → Top ${topK.length}`);

  return {
    candidatePoints: topK,
    recommendationSummary: { best, alternatives: topK.slice(1), decisionNotes },
    scoringModel: config,
  };
}
