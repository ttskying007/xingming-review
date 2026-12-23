/**
 * 阶段4 W3 质检层测试：断言/交叉校验/统计基线/聚合入口
 *
 * fixture 坐标约定与引擎一致：
 * - XuePoint.coordinates = [lat, lng]
 * - bbox = [minLng, minLat, maxLng, maxLat]
 */
import { describe, it, expect } from 'vitest';
import type { FengshuiReport } from '../../src/engine/fengshui/types';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import type { YinOverrideMap } from '../../src/engine/fengshui/yin/manual_merge';
import type { FullXMSYReport } from '../../src/engine/types';
import { assembleQualityReport } from '../../src/engine/quality_gate/types';
import { runYinAssertions } from '../../src/engine/quality_gate/assertions';
import { runYinCrossChecks } from '../../src/engine/quality_gate/cross_checks';
import { runYinBaselines } from '../../src/engine/quality_gate/baselines';
import { runYinQualityGate, runXmsyQualityGate, formatQualityReport } from '../../src/engine/quality_gate/report';

const BBOX: [number, number, number, number] = [116.0, 39.9, 116.1, 40.0]; // [minLng,minLat,maxLng,maxLat]

/** 合法阴宅报告 fixture（穴位在 bbox 内、坐向对宫、五维评分合法） */
function makeYinReport(overrides: Partial<Record<string, unknown>> = {}): FengshuiReport {
  const details: Record<string, unknown> = {
    dem: { bbox: BBOX },
    bestPoints: [{
      coordinates: [39.95, 116.05], // [lat, lng] 在 bbox 内
      scores: { dragon: 70, sand: 65, water: 60, xue: 75, facing: 68 },
      facing: 100,
    }],
    facing: 100,
    sitting: 280, // 对宫
    ...overrides,
  };
  return {
    type: 'yin',
    timestamp: new Date().toISOString(),
    input: { location: [39.95, 116.05], bbox: BBOX } as unknown as FengshuiReport['input'],
    results: [{
      school: 'luantou' as never, schoolName: '峦头派', score: 72, details,
      auspicious: [], inauspicious: [], recommendations: [],
    }],
    overallScore: 72,
  };
}

describe('质检层：结构/数值域断言（assertions）', () => {
  it('合法报告零 error（bestPoints 非空时无 warning）', () => {
    const issues = runYinAssertions(makeYinReport());
    expect(issues.filter(i => i.severity === 'error')).toHaveLength(0);
  });

  it('facing 越界 [0,360) 产出 yin.facing.range error', () => {
    const issues = runYinAssertions(makeYinReport({ facing: 400 }));
    expect(issues.some(i => i.id === 'yin.facing.range' && i.severity === 'error')).toBe(true);
  });

  it('穴位超出 bbox 产出 yin.xue[0].inBbox error', () => {
    const issues = runYinAssertions(makeYinReport({
      bestPoints: [{ coordinates: [45.0, 120.0], scores: { dragon: 70, sand: 65, water: 60, xue: 75, facing: 68 } }],
    }));
    expect(issues.some(i => i.id === 'yin.xue[0].inBbox' && i.severity === 'error')).toBe(true);
  });

  it('五维评分越界产出对应维度 error', () => {
    const issues = runYinAssertions(makeYinReport({
      bestPoints: [{ coordinates: [39.95, 116.05], scores: { dragon: 120, sand: 65, water: 60, xue: 75, facing: 68 } }],
    }));
    expect(issues.some(i => i.id === 'yin.xue[0].scores.dragon' && i.severity === 'error')).toBe(true);
  });

  it('bestPoints 为空仅 warning（纯手工建盘骨架期正常）', () => {
    const issues = runYinAssertions(makeYinReport({ bestPoints: [] }));
    const empty = issues.find(i => i.id === 'yin.bestPoints.empty');
    expect(empty?.severity).toBe('warning');
  });
});

describe('质检层：跨模块一致性（cross_checks）', () => {
  it('坐向对宫时四规则全部静默', () => {
    const issues = runYinCrossChecks({ report: makeYinReport() });
    expect(issues).toHaveLength(0);
  });

  it('坐向非对宫产出 yin.cross.facingSittingOpposite error', () => {
    const issues = runYinCrossChecks({ report: makeYinReport({ sitting: 200 }) });
    expect(issues.some(i => i.id === 'yin.cross.facingSittingOpposite' && i.severity === 'error')).toBe(true);
  });

  it('主穴 facing 与 details.facing 分叉产出 error（三视图数据源一致性）', () => {
    const issues = runYinCrossChecks({
      report: makeYinReport({
        bestPoints: [{ coordinates: [39.95, 116.05], scores: { dragon: 70, sand: 65, water: 60, xue: 75, facing: 68 }, facing: 150 }],
      }),
    });
    expect(issues.some(i => i.id === 'yin.cross.xueFacingVsDetails' && i.severity === 'error')).toBe(true);
  });

  it('手动穴位落在 DEM NaN 空洞产出 warning', () => {
    const dem: DEMGrid = {
      width: 2, height: 2, resolution: 90, bbox: BBOX,
      data: new Float32Array([NaN, NaN, NaN, NaN]),
    };
    const overrides: YinOverrideMap = {
      xuePosition: { key: 'xuePosition', value: [39.95, 116.05], source: 'manual', timestamp: Date.now() },
    };
    const issues = runYinCrossChecks({ report: makeYinReport(), dem, overrides });
    expect(issues.some(i => i.id === 'yin.cross.overrideElevation' && i.severity === 'warning')).toBe(true);
  });
});

describe('质检层：统计基线（baselines）', () => {
  it('条文净调整超引擎限幅 ±20 产出 error', () => {
    const report = makeYinReport();
    report.passageScoreAdjustment = 25;
    const issues = runYinBaselines(report);
    expect(issues.some(i => i.id === 'yin.baseline.passageAdjustment' && i.severity === 'error')).toBe(true);
  });

  it('综合评分在分位带内零基线问题', () => {
    expect(runYinBaselines(makeYinReport())).toHaveLength(0);
  });
});

describe('质检层：聚合与入口（report）', () => {
  it('质量分公式：100 - 15×error - 5×warning - 1×info，下限 0', () => {
    const r = assembleQualityReport('fengshui-yin', [
      { id: 'a', module: 'assertion', severity: 'error', message: 'e' },
      { id: 'b', module: 'cross_check', severity: 'warning', message: 'w' },
      { id: 'c', module: 'baseline', severity: 'info', message: 'i' },
    ]);
    expect(r.score).toBe(100 - 15 - 5 - 1);
    expect(r.passed).toBe(false);
    expect(r.counts).toEqual({ error: 1, warning: 1, info: 1 });
  });

  it('runYinQualityGate 对 null 透传 null，对合法报告 passed=true', () => {
    expect(runYinQualityGate(null)).toBeNull();
    const qr = runYinQualityGate(makeYinReport());
    expect(qr).not.toBeNull();
    expect(qr!.target).toBe('fengshui-yin');
    expect(qr!.passed).toBe(true);
  });

  it('runYinQualityGate 汇聚三模块问题（越界+非对宫+超限幅同时报出）', () => {
    const report = makeYinReport({ facing: 400, sitting: 200 });
    report.passageScoreAdjustment = 25;
    const qr = runYinQualityGate(report)!;
    const ids = qr.issues.map(i => i.id);
    expect(ids).toContain('yin.facing.range');
    expect(ids).toContain('yin.baseline.passageAdjustment');
    expect(qr.passed).toBe(false);
  });

  it('runXmsyQualityGate 对 null 透传 null，对空壳报告不抛异常', () => {
    expect(runXmsyQualityGate(null)).toBeNull();
    const empty = {} as FullXMSYReport;
    expect(() => runXmsyQualityGate(empty)).not.toThrow();
    const qr = runXmsyQualityGate(empty)!;
    expect(qr.target).toBe('xmsy');
    // 五系统数据全缺失 → 系统内一致性全 0 分 → 必然存在 error 级问题
    expect(qr.counts.error).toBeGreaterThan(0);
  });

  it('formatQualityReport 输出含通过态与计数摘要', () => {
    const qr = runYinQualityGate(makeYinReport())!;
    const text = formatQualityReport(qr);
    expect(text).toContain('质检通过');
    expect(text).toContain('质量分');
  });
});
