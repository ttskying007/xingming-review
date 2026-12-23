/**
 * 阴宅手动干预合并层 fixture 测试（阶段1）
 *
 * 验证 applyYinOverrides 的分级重算语义：
 * - 改朝向 → 坐向/罗盘/旺衰必须变化（无需 dem）；
 * - 改穴位 → 四象/明堂重算（需 dem）；
 * - 改来去水 → 禄马贵人/三合综合重算；
 * - 任何变更 → 条文证据刷新（旧证据被替换，不残留）；
 * - 结构共享与输入不可变性。
 */
import { describe, it, expect, vi } from 'vitest';

vi.setConfig({ testTimeout: 30000 });

import {
  applyYinOverrides,
  createManualReportSkeleton,
  mountainCenterDegree,
  type YinOverrideMap,
} from '../../src/engine/fengshui/yin/manual_merge';
import { degreeToMountain, type DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import type { FengshuiReport } from '../../src/engine/fengshui/types';

// ── fixture：60x60 DEM，北高南低（坐北朝南格局），bbox 与穴位对应 ──
function makeDEM(): DEMGrid {
  const width = 60, height = 60;
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      // 北侧（高纬）抬升成玄武靠山，中部平缓，四角略起
      let h = 100 + (r / height) * 80;
      const dc = c - width / 2;
      h += Math.max(0, 30 - Math.abs(dc)) * 0.5;
      data[r * width + c] = h;
    }
  }
  return {
    width, height, data,
    bbox: [116.0, 40.0, 116.06, 40.06], // [minLng, minLat, maxLng, maxLat]
    resolution: 30,
  };
}

function makeReport(): FengshuiReport {
  const fourSymbols = { marker: 'auto-four-symbols' };
  const details = {
    dem: { marker: 'dem-branch-untouched' },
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
    fourSymbols,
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

describe('applyYinOverrides — 透传与不可变性', () => {
  it('null report 与空覆盖直接透传（同引用）', () => {
    expect(applyYinOverrides(null, ov('facing', 90))).toBeNull();
    const report = makeReport();
    expect(applyYinOverrides(report, {})).toBe(report);
  });

  it('不修改原 report（输入不可变），未覆盖分支保持原引用（结构共享）', () => {
    const report = makeReport();
    const origDetails = report.results[0].details as Record<string, unknown>;
    const merged = applyYinOverrides(report, ov('facing', 90))!;
    // 原对象未被改动
    expect(origDetails.facing).toBe(180);
    expect((report.results[0].details as Record<string, unknown>).sittingFacing).toBe('坐子向午');
    // 结构共享：dem 大分支同引用
    const mergedDetails = merged.results[0].details as Record<string, unknown>;
    expect(mergedDetails.dem).toBe(origDetails.dem);
    expect(merged).not.toBe(report);
  });
});

describe('applyYinOverrides — 分级重算 A（坐向语义，无需 dem）', () => {
  it('改朝向后坐向/山名/罗盘/旺衰必须变化', () => {
    const report = makeReport();
    const merged = applyYinOverrides(report, ov('facing', 90))!;
    const d = merged.results[0].details as Record<string, unknown>;
    expect(d.facing).toBe(90);
    expect(d.sitting).toBe(270);
    expect(d.facingMountainName).toBe('卯');
    expect(d.sittingMountainName).toBe('酉');
    expect(d.sittingFacing).toBe('坐酉向卯');
    const pt = (d.bestPoints as Record<string, unknown>[])[0];
    expect(pt.facing).toBe(90);
    expect(pt.luopan).toBeDefined();
    expect(d.wangXiang).toBeDefined();
    expect(d.manualOverrides).toEqual(['facing']);
  });
});

describe('applyYinOverrides — 分级重算 B（地形要素，需 dem）', () => {
  it('改穴位坐标后四象/明堂用 dem 重算（引用与内容更新）', () => {
    const report = makeReport();
    const origFS = (report.results[0].details as Record<string, unknown>).fourSymbols;
    const dem = makeDEM();
    const merged = applyYinOverrides(report, ov('xuePosition', [40.02, 116.03]), { dem })!;
    const d = merged.results[0].details as Record<string, unknown>;
    const pt = (d.bestPoints as Record<string, unknown>[])[0];
    expect(pt.coordinates).toEqual([40.02, 116.03]);
    // 四象被重算：不再是原 marker 对象，且含四象方位键
    expect(d.fourSymbols).not.toBe(origFS);
    expect(d.fourSymbols).toHaveProperty('xuanwu');
    expect(d.fourSymbols).toHaveProperty('qinglong');
    expect(d.mingTang).toBeDefined();
    expect(d.mountainLayers).toBeDefined();
  });

  it('无 dem 时跳过地形重算但坐向语义仍生效', () => {
    const report = makeReport();
    const origFS = (report.results[0].details as Record<string, unknown>).fourSymbols;
    const merged = applyYinOverrides(report, ov('xuePosition', [40.02, 116.03]))!;
    const d = merged.results[0].details as Record<string, unknown>;
    expect(d.fourSymbols).toBe(origFS); // 未重算
    const pt = (d.bestPoints as Record<string, unknown>[])[0];
    expect(pt.coordinates).toEqual([40.02, 116.03]);
  });
});

describe('applyYinOverrides — 水法与条文证据', () => {
  it('改来去水后禄马贵人/三合综合重算', () => {
    const report = makeReport();
    const overrides = { ...ov('waterEntry', '乙'), ...ov('waterExit', '辛') };
    const merged = applyYinOverrides(report, overrides)!;
    const d = merged.results[0].details as Record<string, unknown>;
    expect((d.waterDetails as Record<string, unknown>).entry).toBe('乙');
    expect((d.waterDetails as Record<string, unknown>).exit).toBe('辛');
    expect(d.luMaGuiRen).toBeDefined();
    expect(d.sanheComprehensive).toBeDefined();
  });

  it('条文证据必须刷新：旧证据不残留，重算确定性', () => {
    const report = makeReport();
    const merged1 = applyYinOverrides(report, ov('facing', 90))!;
    const merged2 = applyYinOverrides(report, ov('facing', 90))!;
    // 旧 FAKE 证据被替换，不残留
    const ids = (merged1.passageEvidence ?? []).map(e => e.passageId);
    expect(ids).not.toContain('FAKE_OLD_EVIDENCE');
    // 确定性：同输入两次合并产出一致
    expect(merged2.passageEvidence).toEqual(merged1.passageEvidence);
    expect(merged2.overallScore).toBe(merged1.overallScore);
    // 分数在合法域
    expect(merged1.overallScore).toBeGreaterThanOrEqual(0);
    expect(merged1.overallScore).toBeLessThanOrEqual(100);
  });
});

describe('mountainCenterDegree / createManualReportSkeleton', () => {
  it('mountainCenterDegree 与 degreeToMountain 互逆（24山全验）', () => {
    const TWENTY_FOUR = ['壬','子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳','丙','午','丁','未','坤','申','庚','酉','辛','戌','乾','亥'];
    for (const m of TWENTY_FOUR) {
      expect(degreeToMountain(mountainCenterDegree(m))).toBe(m);
    }
  });

  it('纯手工建盘骨架结构合法且可被覆盖合并', () => {
    const skeleton = createManualReportSkeleton({
      location: [40.025, 116.025],
      bbox: [116.0, 40.0, 116.06, 40.06],
    });
    expect(skeleton.type).toBe('yin');
    expect(skeleton.results).toHaveLength(1);
    const d = skeleton.results[0].details as Record<string, unknown>;
    expect((d.bestPoints as unknown[]).length).toBe(1);
    expect(d.manualSkeleton).toBe(true);
    // 骨架可直接吃覆盖
    const merged = applyYinOverrides(skeleton, ov('facing', 90))!;
    const md = merged.results[0].details as Record<string, unknown>;
    expect(md.facing).toBe(90);
    expect(md.sittingFacing).toBe('坐酉向卯');
  });
});
