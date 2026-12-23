/**
 * multi_point_suggestion 加权评分与排序测试（离线注入，不发网络请求）
 */

import { describe, it, expect } from 'vitest';
import {
  scoreCandidate,
  weightedOverall,
  buildRecommendationOutput,
  DEFAULT_COMMERCIAL_CONFIG,
  type CandidatePointResult,
} from '../../src/engine/fengshui/multi_point_suggestion';
import type { TerrainFeatureSummary, RoadFeature } from '../../src/engine/fengshui/osm_types';

const TARGET: [number, number] = [31.2304, 121.4737];
const LAT_M = 1 / 110540;

function emptySummary(warning?: string): TerrainFeatureSummary {
  return {
    center: TARGET, radius: 1000,
    roads: [], waterBodies: [], railways: [], buildings: [], towers: [], greenspaces: [],
    source: 'overpass', warning,
  };
}

/** 直冲店铺的道路（端点 40m） */
function rushRoad(): RoadFeature {
  const path: [number, number][] = [];
  for (let i = 0; i < 8; i++) {
    const d = 400 - (400 - 40) * (i / 7);
    path.push([TARGET[0] + d * LAT_M, TARGET[1]]);
  }
  return { id: 'r1', name: '冲煞路', highway: 'primary', coordinates: path, distance: 40, boundingBox: [0, 0, 0, 0] };
}

/** 横向经过的普通道路（150m 外） */
function normalRoad(id: string, distM = 150): RoadFeature {
  const path: [number, number][] = [];
  for (let i = 0; i <= 6; i++) {
    path.push([TARGET[0] + distM * LAT_M, TARGET[1] + (i - 3) * 0.002]);
  }
  return { id, name: `平路${id}`, highway: 'residential', coordinates: path, distance: distM, boundingBox: [0, 0, 0, 0] };
}

describe('scoreCandidate', () => {
  it('路冲场景 → risk/fengshui 显著低于干净场景', () => {
    const bad = emptySummary();
    bad.roads = [rushRoad()];
    const good = emptySummary();
    good.roads = [normalRoad('a'), normalRoad('b', 200)];

    const badScore = scoreCandidate(bad, TARGET);
    const goodScore = scoreCandidate(good, TARGET);
    expect(badScore.componentScores.risk).toBeLessThan(goodScore.componentScores.risk);
    expect(badScore.componentScores.fengshui).toBeLessThan(goodScore.componentScores.fengshui);
    expect(badScore.cons.length).toBeGreaterThan(0);
    expect(goodScore.pros).toContain('无强路冲/反弓外煞');
  });

  it('近距铁塔扣 risk 分并计入 cons', () => {
    const s = emptySummary();
    s.towers = [
      { id: 't1', name: '输电铁塔', towerType: 'pylon', position: TARGET, distance: 80 },
      { id: 't2', name: '风机', towerType: 'wind_generator', position: TARGET, distance: 150 },
    ];
    const r = scoreCandidate(s, TARGET);
    expect(r.componentScores.risk).toBeLessThanOrEqual(80);
    expect(r.cons.some(c => c.includes('铁塔'))).toBe(true);
  });

  it('聚落 + 多道路 → accessibility 提升', () => {
    const s = emptySummary();
    s.roads = [normalRoad('a'), normalRoad('b', 180), normalRoad('c', 220)];
    s.buildings = [{
      id: 'v1', name: '某村', buildingType: 'village',
      center: TARGET, coordinates: [], distance: 400,
    }];
    const r = scoreCandidate(s, TARGET);
    expect(r.componentScores.accessibility).toBeGreaterThan(60);
    expect(r.pros).toContain('邻近聚落，人气可聚');
  });

  it('数据稀疏（warning）→ terrain 中性 50 分', () => {
    const r = scoreCandidate(emptySummary('No data: 稀疏'), TARGET);
    expect(r.componentScores.terrain).toBe(50);
    expect(r.warning).toContain('No data');
  });
});

describe('weightedOverall', () => {
  it('权重归一化（全 100 分 → 100，即使权重和≠1）', () => {
    const scores = { fengshui: 100, environment: 100, risk: 100, accessibility: 100, terrain: 100 };
    expect(weightedOverall(scores, DEFAULT_COMMERCIAL_CONFIG.weights)).toBe(100);
  });

  it('单项差异按归一化权重影响综合分', () => {
    const base = { fengshui: 80, environment: 80, risk: 80, accessibility: 80, terrain: 80 };
    const worseRisk = { ...base, risk: 40 };
    const w = DEFAULT_COMMERCIAL_CONFIG.weights;
    const wSum = w.fengshui + w.environment + w.risk + w.accessibility + w.terrain;
    // risk 权重 0.25/wSum → 差 40*0.25/wSum
    expect(weightedOverall(base, w) - weightedOverall(worseRisk, w))
      .toBeCloseTo(40 * w.risk / wSum, 1);
  });
});

describe('buildRecommendationOutput', () => {
  function mkPoint(index: number, overallScore: number): CandidatePointResult {
    return {
      index, coordinates: TARGET, overallScore,
      componentScores: { fengshui: 60, environment: 60, risk: 60, accessibility: 60, terrain: 60 },
      pros: [`优势${index}`], cons: [], keyFeatures: [],
      externalShaAnalysis: { roadShaList: [], totalRiskScore: 0, dominantShaType: 'none' },
    };
  }

  it('10 个候选点 → 按综合分排序返回 Top 5', () => {
    const points = Array.from({ length: 10 }, (_, i) => mkPoint(i, 50 + i * 3));
    const out = buildRecommendationOutput(points, DEFAULT_COMMERCIAL_CONFIG);
    expect(out.candidatePoints).toHaveLength(5);
    expect(out.candidatePoints[0].overallScore).toBe(77); // 最高分
    expect(out.recommendationSummary.best?.index).toBe(9);
    expect(out.recommendationSummary.alternatives).toHaveLength(4);
    // 降序校验
    for (let i = 1; i < out.candidatePoints.length; i++) {
      expect(out.candidatePoints[i].overallScore).toBeLessThanOrEqual(out.candidatePoints[i - 1].overallScore);
    }
  });

  it('空候选集安全返回', () => {
    const out = buildRecommendationOutput([], DEFAULT_COMMERCIAL_CONFIG);
    expect(out.candidatePoints).toEqual([]);
    expect(out.recommendationSummary.best).toBeNull();
    expect(out.recommendationSummary.decisionNotes[0]).toContain('无有效候选点');
  });
});
