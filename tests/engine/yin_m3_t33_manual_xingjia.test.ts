/**
 * M3-T3.3 人工标注（形家覆盖链）fixture 测试
 *
 * spec §6.2/§7：XingjiaElement.manualOverride → applyYinOverrides 覆盖链 → token 重新注入
 * → 条文重跑 → 五维 breakdown 刷新。
 *
 * 验证四件事：
 * - YinOverrideKey 四键（wuxing/kaizhangType/gorgeType/peakForm）可构造覆盖；
 * - 覆盖后 details.xingjiaElements 出现对应元素（label/tokens 更新 + manualOverride 回显）；
 * - token 注入闭环：peakForm='sharp' → peak_sharp → DERIVE spear_shaped_peak → 尖射砂条文；
 *   gorgeType='tight' → gorge_tight → DERIVE guoxia_tight → 过峡束气条文；
 * - createManualReportSkeleton 含 xingjiaElements: [] + curvatureStats: null。
 */
import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

import {
  applyYinOverrides,
  createManualReportSkeleton,
  type YinOverrideMap,
} from '../../src/engine/fengshui/yin/manual_merge';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import type { FengshuiReport } from '../../src/engine/fengshui/types';

// ── fixture 复用 yin_manual_merge.test.ts 模式：60x60 DEM，北高南低 ──
function makeDEM(): DEMGrid {
  const width = 60, height = 60;
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      let h = 100 + (r / height) * 80;
      const dc = c - width / 2;
      h += Math.max(0, 30 - Math.abs(dc)) * 0.5;
      data[r * width + c] = h;
    }
  }
  return {
    width, height, data,
    bbox: [116.0, 40.0, 116.06, 40.06],
    resolution: 30,
  };
}

function makeReport(): FengshuiReport {
  const details = {
    terrainType: 'mountain',
    dragonVeins: [{ level: 'main', path: new Array(25).fill([40.03, 116.03]), strength: 70 }],
    waterFeatures: 1,
    waterFeaturesList: [],
    candidateCount: 1,
    bestPoints: [{
      coordinates: [40.025, 116.025] as [number, number],
      score: 72,
      scores: { dragon: 60, sand: 55, water: 50, xue: 65, facing: 58 },
      features: {},
      notes: '',
      facing: 180,
      sitting: 0,
      facingMountainName: '午',
      sittingMountainName: '子',
      sittingFacing: '坐子向午',
    }],
    facing: 180,
    sitting: 0,
    facingMountainName: '午',
    sittingMountainName: '子',
    sittingFacing: '坐子向午',
    waterDetails: { entry: '艮', exit: '坤' },
  };
  return {
    type: 'yin',
    timestamp: '2025-01-01T00:00:00.000Z',
    input: { latitude: 40.025, longitude: 116.025, bbox: [116.0, 40.0, 116.06, 40.06] },
    results: [{
      school: 'luantou',
      schoolName: '峦头派（形势）',
      score: 72,
      details,
      auspicious: [],
      inauspicious: [],
      recommendations: [],
    }],
    overallScore: 72,
    passageEvidence: [{
      passageId: 'FAKE_OLD_EVIDENCE',
      passageText: '旧证据（应被刷新替换）',
      source: '测试',
      dimension: 'dragon',
      scoreDelta: 10,
      confidence: 0.9,
      reasoning: '',
      sourceVerification: 'verified',
    }],
  } as unknown as FengshuiReport;
}

const ov = (key: string, value: unknown): YinOverrideMap =>
  ({ [key]: { key, value, source: 'manual', timestamp: 1 } }) as YinOverrideMap;

/** 从合并结果取 xingjiaElements */
function xingjiaElements(report: FengshuiReport): Record<string, unknown>[] {
  const d = report.results[0].details as Record<string, unknown>;
  return (d.xingjiaElements as Record<string, unknown>[]) ?? [];
}

describe('M3-T3.3 形家覆盖：四键 → xingjiaElements 构造/更新', () => {
  it('peakForm=sharp → peak 元素（label 尖峰 + token peak_sharp + manualOverride 回显）', () => {
    const merged = applyYinOverrides(makeReport(), ov('peakForm', 'sharp'))!;
    const el = xingjiaElements(merged).find(e => e.type === 'peak');
    expect(el).toBeDefined();
    expect(el!.id).toBe('xingjia_peak');
    expect(el!.label).toBe('尖峰');
    expect(el!.tokens).toEqual(['peak_sharp']);
    expect(el!.manualOverride).toEqual({ key: 'peakForm', value: 'sharp' });
    expect((el!.metrics as Record<string, unknown>).source).toBe('manual');
  });

  it('gorgeType=tight → vein 元素（过峡束气 + gorge_tight）', () => {
    const merged = applyYinOverrides(makeReport(), ov('gorgeType', 'tight'))!;
    const el = xingjiaElements(merged).find(e => e.id === 'xingjia_gorge');
    expect(el).toBeDefined();
    expect(el!.type).toBe('vein');
    expect(el!.label).toBe('过峡束气');
    expect(el!.tokens).toEqual(['gorge_tight']);
    expect(el!.manualOverride).toEqual({ key: 'gorgeType', value: 'tight' });
  });

  it('kaizhangType=center → vein 元素（开帐中出 + kaizhang_center）', () => {
    const merged = applyYinOverrides(makeReport(), ov('kaizhangType', 'center'))!;
    const el = xingjiaElements(merged).find(e => e.id === 'xingjia_kaizhang');
    expect(el).toBeDefined();
    expect(el!.type).toBe('vein');
    expect(el!.label).toBe('开帐中出');
    expect(el!.tokens).toEqual(['kaizhang_center']);
    expect(el!.manualOverride).toEqual({ key: 'kaizhangType', value: 'center' });
  });

  it('wuxing=金 → mountain_shape 元素（金星 + metrics.wuxing + 回显）', () => {
    const merged = applyYinOverrides(makeReport(), ov('wuxing', '金'))!;
    const el = xingjiaElements(merged).find(e => e.type === 'mountain_shape');
    expect(el).toBeDefined();
    expect(el!.id).toBe('xingjia_wuxing');
    expect(el!.label).toBe('金星');
    expect((el!.metrics as Record<string, unknown>).wuxing).toBe('金');
    expect(el!.manualOverride).toEqual({ key: 'wuxing', value: '金' });
  });

  it('四键组合 → 4 元素并存 + manualOverrides 含四键', () => {
    const overrides = {
      ...ov('peakForm', 'round'),
      ...ov('gorgeType', 'loose'),
      ...ov('kaizhangType', 'bypass'),
      ...ov('wuxing', '木'),
    };
    const merged = applyYinOverrides(makeReport(), overrides)!;
    const els = xingjiaElements(merged);
    expect(els).toHaveLength(4);
    expect(new Set(els.map(e => e.type))).toEqual(new Set(['peak', 'vein', 'vein', 'mountain_shape']));
    const d = merged.results[0].details as Record<string, unknown>;
    expect(d.manualOverrides).toEqual(['peakForm', 'gorgeType', 'kaizhangType', 'wuxing']);
  });

  it('同键重复覆盖幂等：元素不重复且 tokens 跟随新值', () => {
    const r1 = applyYinOverrides(makeReport(), ov('peakForm', 'sharp'))!;
    expect(xingjiaElements(r1).filter(e => e.type === 'peak')).toHaveLength(1);
    const r2 = applyYinOverrides(makeReport(), ov('peakForm', 'round'))!;
    const peaks = xingjiaElements(r2).filter(e => e.type === 'peak');
    expect(peaks).toHaveLength(1);
    expect(peaks[0].tokens).toEqual(['peak_round']);
    expect(peaks[0].label).toBe('圆峰');
  });
});

describe('M3-T3.3 覆盖 → token → 条文重跑闭环', () => {
  it('peakForm=sharp → spear_shaped_peak 尖射砂条文命中（ZS_022），未覆盖时无', () => {
    // 对照：未覆盖形家键 → 无尖射砂条文
    const plain = applyYinOverrides(makeReport(), ov('facing', 90))!;
    const plainIds = (plain.passageEvidence ?? []).map(e => e.passageId);
    expect(plainIds).not.toContain('ZS_022');

    const merged = applyYinOverrides(makeReport(), ov('peakForm', 'sharp'))!;
    const evs = merged.passageEvidence ?? [];
    expect(evs.some(e => e.passageId === 'ZS_022')).toBe(true);
    expect(evs.some(e => e.passageId === 'SX_013')).toBe(true);
    // 旧 FAKE 证据被替换，不残留
    expect(evs.map(e => e.passageId)).not.toContain('FAKE_OLD_EVIDENCE');
  });

  it('gorgeType=tight → guoxia_tight 过峡束气条文命中（dragon 正 delta）', () => {
    const merged = applyYinOverrides(makeReport(), ov('gorgeType', 'tight'))!;
    const evs = merged.passageEvidence ?? [];
    expect(evs.some(e => e.dimension === 'dragon' && e.scoreDelta > 0 && e.reasoning.includes('过峡'))).toBe(true);
  });

  it('条文证据确定性：同覆盖两次合并产出一致', () => {
    const m1 = applyYinOverrides(makeReport(), ov('peakForm', 'sharp'))!;
    const m2 = applyYinOverrides(makeReport(), ov('peakForm', 'sharp'))!;
    expect(m2.passageEvidence).toEqual(m1.passageEvidence);
  });
});

describe('M3-T3.3 手工建盘骨架', () => {
  it('createManualReportSkeleton 含 xingjiaElements: [] + curvatureStats: null', () => {
    const skeleton = createManualReportSkeleton({ location: [40.025, 116.025] });
    const d = skeleton.results[0].details as Record<string, unknown>;
    expect(d.xingjiaElements).toEqual([]);
    expect(d.curvatureStats).toBeNull();
  });
});
