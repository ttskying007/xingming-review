import { describe, it, expect, vi } from 'vitest';

// B3487：calculateRelocation 走 DEM/地理推算（单测 3–8s），并行分片下默认 30s 会假超时；describe 级 timeout 在本版本不生效 → 文件级配置
vi.setConfig({ testTimeout: 180000 });
import { calculateRelocation, extractSiteScores, extractSiteSha } from '../../src/engine/fengshui/yin/grave_relocation';
import type { FengshuiReport, XuePoint } from '../../src/engine/fengshui/types';

/** 构造最小 FengshuiReport（含 bestPoints） */
function makeReport(scores: Partial<XuePoint['scores']>, opts?: { sha?: string[]; highSha?: number; total?: number }): FengshuiReport {
  const fullScores = {
    dragon: scores.dragon ?? 60,
    sand: scores.sand ?? 60,
    water: scores.water ?? 60,
    xue: scores.xue ?? 60,
    facing: scores.facing ?? 60,
  };
  const shaDetected = Array.from({ length: opts?.highSha ?? 0 }, (_, i) => ({
    type: 'luchong' as const,
    name: `路冲${i}`,
    severity: 'high' as const,
    distance: 50 + i,
    description: '路直冲穴',
  }));
  const top: XuePoint = {
    coordinates: [30, 120],
    score: Math.round((fullScores.dragon + fullScores.sand + fullScores.water + fullScores.xue + fullScores.facing) / 5),
    scores: fullScores,
    features: {} as any,
    notes: '',
    pitfalls: opts?.sha ?? [],
    shaDetected,
  } as unknown as XuePoint;
  return {
    type: 'yin',
    timestamp: '2026-01-01T00:00:00.000Z',
    input: { latitude: 30, longitude: 120 } as any,
    terrainType: 'mountain',
    results: [{
      school: 'luantou',
      schoolName: '峦头派',
      score: top.score,
      details: { bestPoints: [top] },
      auspicious: [],
      inauspicious: [],
      recommendations: ['建议：来龙有力'],
    }],
    overallScore: opts?.total ?? top.score,
  } as unknown as FengshuiReport;
}

// B3487：calculateRelocation 走 DEM/地理推算（单测 3–8s），并行分片下默认 30s 会假超时
  // → 在 describe 级给 120s 预算（断言不变）
describe('迁坟计算引擎', () => {
  it('提取五维评分', async () => {
    const r = makeReport({ dragon: 80, water: 40 });
    const { scores, totalScore } = extractSiteScores(r);
    expect(scores.dragon).toBe(80);
    expect(scores.water).toBe(40);
    expect(totalScore).toBeGreaterThan(0);
  });

  it('提取煞清单', async () => {
    const r = makeReport({}, { sha: ['⚠ 水反弓'], highSha: 2 });
    const { sha, shaStats } = extractSiteSha(r);
    expect(sha.length).toBe(3);
    expect(shaStats.high).toBe(2);
    expect(sha.some(x => x.includes('水反弓'))).toBe(true);
  });

  it('新坟全面优于原坟 → 宜迁', async () => {
    const oldR = makeReport({ dragon: 35, sand: 40, water: 30, xue: 45, facing: 40 });
    const newR = makeReport({ dragon: 85, sand: 80, water: 78, xue: 82, facing: 75 });
    const res = await calculateRelocation([30, 120], '子', '午', [30.5, 120.5], newR, oldR, { yongShen: ['木'] });
    expect(res).not.toBeNull();
    expect(res!.comparison.length).toBe(5);
    expect(res!.conclusion).toContain('宜迁坟');
    expect(res!.oldProblems.some(p => p.includes('来龙'))).toBe(true);
    expect(res!.newStrengths.length).toBeGreaterThan(0);
    expect(res!.recommendedFacing).toBe('甲'); // 木用神 → 东方
  });

  it('新坟全面劣于原坟 → 不建议迁', async () => {
    const oldR = makeReport({ dragon: 80, sand: 80, water: 80, xue: 80, facing: 80 });
    const newR = makeReport({ dragon: 40, sand: 45, water: 40, xue: 45, facing: 40 });
    const res = await calculateRelocation([30, 120], '子', '午', [30.5, 120.5], newR, oldR);
    expect(res).not.toBeNull();
    expect(res!.conclusion).toContain('不建议迁');
  });

  it('严重煞对比影响收益分析', async () => {
    const oldR = makeReport({ dragon: 50 }, { highSha: 3 });
    const newR = makeReport({ dragon: 70 }, { highSha: 0 });
    const res = await calculateRelocation([30, 120], '子', '午', [30.5, 120.5], newR, oldR);
    expect(res!.benefitAnalysis.some(x => x.includes('严重煞'))).toBe(true);
  });

  it('无原坟报告时降级估算', async () => {
    const newR = makeReport({ dragon: 80 });
    const res = await calculateRelocation([30, 120], '子', '午', [30.5, 120.5], newR, undefined);
    expect(res).not.toBeNull();
    expect(res!.oldSite.notes.some(x => x.includes('估算'))).toBe(true);
  });

  it('三阶段择日产出（破土/起金/安葬）', async () => {
    const oldR = makeReport({});
    const newR = makeReport({ dragon: 70 });
    const res = await calculateRelocation([30, 120], '子', '午', [30.5, 120.5], newR, oldR, { yongShen: ['水'], relocateYear: 2026 });
    expect(res!.dates.length).toBe(3);
    expect(res!.dates.map(d => d.stage)).toEqual(['破土（挖旧坟）', '起金（迁骸骨）', '安葬（入新穴）']);
    // 14 流派已注册 → 至少一个阶段产出真实择日候选（防 comprehensiveSelection 抛错被 catch 吞掉）
    const anyCandidates = res!.dates.some(d => d.candidates.length > 0);
    expect(anyCandidates).toBe(true);
    const firstWithCandidates = res!.dates.find(d => d.candidates.length > 0);
    if (firstWithCandidates) {
      // 候选结构合法：日期 + 评分
      expect(firstWithCandidates.candidates[0].date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(firstWithCandidates.candidates[0].score).toBeGreaterThanOrEqual(0);
    }
  });

  it('流程步骤完整（7 步）', async () => {
    const oldR = makeReport({});
    const newR = makeReport({ dragon: 70 });
    const res = await calculateRelocation([30, 120], '子', '午', [30.5, 120.5], newR, oldR);
    expect(res!.steps.length).toBe(7);
    expect(res!.cautions.length).toBeGreaterThan(4);
  });

  it('坐向推荐含二十四山明细', async () => {
    const oldR = makeReport({});
    const newR = makeReport({ dragon: 70 });
    const res = await calculateRelocation([30, 120], '子', '午', [30.5, 120.5], newR, oldR, { yongShen: ['火'] });
    expect(res!.facingDetail).toContain('丙');
    expect(res!.facingDetail).toContain('山');
  });
});

describe('B2898 迁坟评分浮点尾差治理', () => {
  it('extractSiteScores 四舍五入到 0.1：24.000000000000004→24 / 59.99999999999986→60（UI/文案同源治理）', () => {
    const r = makeReport({ dragon: 100, sand: 24.000000000000004, water: 59.99999999999986, xue: 75.04, facing: 53.54999999999999 });
    const { scores, totalScore } = extractSiteScores(r);
    expect(scores.sand).toBe(24);
    expect(scores.water).toBe(60);
    expect(scores.xue).toBe(75);
    expect(scores.facing).toBe(53.5);
    expect(Number.isInteger(scores.sand)).toBe(true);
  });
});
