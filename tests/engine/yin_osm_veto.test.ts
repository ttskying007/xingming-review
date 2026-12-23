import { describe, it, expect, vi } from 'vitest';
import { detectArcShape } from '../../src/engine/fengshui/yin/water_method';
import { scoreRoadSha, detectBaihuGap, selectBestXuePoints } from '../../src/engine/fengshui/yin/point_selection';
import type { XuePoint, FourSymbols, WaterFeature } from '../../src/engine/fengshui/types';
import type { OSMRoad } from '../../src/engine/fengshui/dem_client';
import type { WaterShapeResult } from '../../src/engine/fengshui/yin/water_method';

vi.setConfig({ testTimeout: 30000 });

// ═══════════════════════════════════════
// 几何构造工具（以穴位为原点按米偏移生成 [lat,lng] 路径）
// ═══════════════════════════════════════

const XUE: [number, number] = [30.0, 110.0];
const M_PER_LAT = 110540;
const M_PER_LNG = 111320 * Math.cos(XUE[0] * Math.PI / 180);

/** 按北向/东向米偏移生成路径点 */
function mkPath(offsets: Array<[north: number, east: number]>): [number, number][] {
  return offsets.map(([n, e]) => [XUE[0] + n / M_PER_LAT, XUE[1] + e / M_PER_LNG]);
}

/** 反弓路径：横跨穴位北侧，中段弯离穴位（中段距离 > 端点距离） */
function reverseArcPath(liftMeters = 0): [number, number][] {
  const norths = [150, 200, 350, 500, 550, 500, 350, 200, 150].map(n => n + liftMeters);
  const easts = [-200, -150, -100, -50, 0, 50, 100, 150, 200];
  return mkPath(norths.map((n, i) => [n, easts[i]]));
}

/** 环抱路径：中段向穴位弯近（中段距离 < 端点距离） */
function embracePath(): [number, number][] {
  const norths = [550, 500, 350, 200, 150, 200, 350, 500, 550];
  const easts = [-200, -150, -100, -50, 0, 50, 100, 150, 200];
  return mkPath(norths.map((n, i) => [n, easts[i]]));
}

/** 等距圆弧路径：所有点到穴位距离恒定（straight 判定） */
function arcAroundPath(radiusMeters: number): [number, number][] {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i < 9; i++) {
    const theta = (60 + i * 7.5) * Math.PI / 180; // 60°~120°
    pts.push([radiusMeters * Math.sin(theta), radiusMeters * Math.cos(theta)]);
  }
  return mkPath(pts);
}

/** 直冲路径：从北 950m 沿径向直指穴位，最近端点 150m */
function rushingPath(): [number, number][] {
  const norths = [150, 250, 350, 450, 550, 650, 750, 850, 950];
  return mkPath(norths.map(n => [n, 0]));
}

function mkRoad(coordinates: [number, number][], name = '测试路'): OSMRoad {
  return { name, type: 'secondary', distance: 0, coordinates };
}

// ═══════════════════════════════════════
// detectArcShape 几何判定
// ═══════════════════════════════════════

describe('detectArcShape 弧形几何检测', () => {
  it('中段弯离参考点 → reverse（反弓）', () => {
    const r = detectArcShape(reverseArcPath(), XUE);
    expect(r.arc).toBe('reverse');
    expect(r.ratio).toBeGreaterThan(1.15);
    expect(r.curvature).toBeLessThan(0);
    expect(r.minDistance).toBeLessThan(300);
  });

  it('中段弯近参考点 → embrace（环抱）', () => {
    const r = detectArcShape(embracePath(), XUE);
    expect(r.arc).toBe('embrace');
    expect(r.ratio).toBeLessThan(0.85);
    expect(r.curvature).toBeGreaterThan(0);
  });

  it('等距圆弧（无相对弯曲）→ straight', () => {
    const r = detectArcShape(arcAroundPath(500), XUE);
    expect(r.arc).toBe('straight');
    expect(r.ratio).toBeGreaterThan(0.9);
    expect(r.ratio).toBeLessThan(1.1);
    expect(r.isRushing).toBe(false);
  });

  it('径向直指参考点且近端 <200m → isRushing=true', () => {
    const r = detectArcShape(rushingPath(), XUE);
    expect(r.isRushing).toBe(true);
    expect(r.minDistance).toBeCloseTo(150, -1);
  });

  it('短路径（<5点）不判弧形但仍算最近距离', () => {
    const r = detectArcShape(mkPath([[100, 0], [200, 0]]), XUE);
    expect(r.arc).toBe('straight');
    expect(r.minDistance).toBeCloseTo(100, -1);
  });
});

// ═══════════════════════════════════════
// scoreRoadSha 道路煞评分
// ═══════════════════════════════════════

describe('scoreRoadSha 道路煞', () => {
  it('300m 内反弓道路 → -30 重罚并标记 hasReverseArc', () => {
    const r = scoreRoadSha(XUE, [mkRoad(reverseArcPath(), '环城路')]);
    expect(r.penalty).toBe(-30);
    expect(r.hasReverseArc).toBe(true);
    expect(r.pitfalls.some(t => t.includes('道路反弓'))).toBe(true);
  });

  it('300m 外道路不参与形煞判定', () => {
    const r = scoreRoadSha(XUE, [mkRoad(reverseArcPath(2000), '远路')]);
    expect(r.penalty).toBe(0);
    expect(r.hasReverseArc).toBe(false);
    expect(r.pitfalls).toHaveLength(0);
  });

  it('道路直冲 → -20 枪煞', () => {
    const r = scoreRoadSha(XUE, [mkRoad(rushingPath(), '直冲巷')]);
    expect(r.penalty).toBe(-20);
    expect(r.pitfalls.some(t => t.includes('直冲'))).toBe(true);
  });

  it('近距贴穴（<80m）→ -10 割脚', () => {
    const r = scoreRoadSha(XUE, [mkRoad(arcAroundPath(60), '割脚道')]);
    expect(r.penalty).toBe(-10);
    expect(r.pitfalls.some(t => t.includes('割脚'))).toBe(true);
  });

  it('300m 内环抱道路 → +10 正分（路为虚水环抱有情）', () => {
    const r = scoreRoadSha(XUE, [mkRoad(embracePath(), '环抱路')]);
    expect(r.penalty).toBeGreaterThan(0);
    expect(r.pitfalls.some(t => t.includes('道路环抱'))).toBe(true);
    expect(r.pitfalls.some(t => t.includes('+'))).toBe(true);
  });

  it('直冲路不误判环抱（isRushing 优先）', () => {
    const r = scoreRoadSha(XUE, [mkRoad(rushingPath(), '直冲巷')]);
    expect(r.penalty).toBeLessThan(0);
    expect(r.pitfalls.some(t => t.includes('道路环抱'))).toBe(false);
  });

  it('多条煞路罚分累加但下限 -40', () => {
    const r = scoreRoadSha(XUE, [
      mkRoad(reverseArcPath(), '反弓路'),
      mkRoad(rushingPath(), '直冲巷'),
    ]);
    expect(r.penalty).toBe(-40);
  });
});

// ═══════════════════════════════════════
// 硬否决项：detectBaihuGap + selectBestXuePoints
// ═══════════════════════════════════════

function mkSymbol(over: Partial<FourSymbols['baihu']> = {}): FourSymbols['baihu'] {
  return { height: 50, distance: 300, shape: '环抱', score: 80, notes: '', ...over };
}

function mkFourSymbols(over: Partial<FourSymbols> = {}): FourSymbols {
  return {
    qinglong: mkSymbol(),
    baihu: mkSymbol(),
    zhuque: mkSymbol(),
    xuanwu: mkSymbol(),
    ...over,
  };
}

const mkWater = (flowType: string): WaterFeature =>
  ({ direction: '子', distance: 500, flowType } as unknown as WaterFeature);

function mkXue(score: number, over: Partial<XuePoint> = {}): XuePoint {
  return {
    coordinates: XUE,
    score,
    scores: { dragon: score, sand: score, water: score, xue: score, facing: score },
    features: {
      dragonVein: [],
      waterEntry: mkWater('来水'),
      waterExit: mkWater('去水'),
      fourSymbols: mkFourSymbols(),
      mingTang: { area: 5000, shape: '开阔', openness: 60 },
    },
    notes: `综合${score}分`,
    ...over,
  } as XuePoint;
}

describe('detectBaihuGap 白虎开口', () => {
  it('白虎低分且无砂体高度 → 开口', () => {
    expect(detectBaihuGap(mkFourSymbols({ baihu: mkSymbol({ score: 20, height: 0 }) }))).toBe(true);
  });

  it('白虎低分且砂体过远 → 开口', () => {
    expect(detectBaihuGap(mkFourSymbols({ baihu: mkSymbol({ score: 20, distance: 900 }) }))).toBe(true);
  });

  it('白虎有力护卫 → 无开口', () => {
    expect(detectBaihuGap(mkFourSymbols())).toBe(false);
  });
});

describe('selectBestXuePoints 硬否决降档', () => {
  it('路反弓高分点被降档（≤40）且干净点排前', () => {
    /**
     * B4052：路反弓硬否决加了**贴穴门槛（≤100m）**，判据改用结构化 `shaDetected`。
     * 本用例原写 250m（旧判据会否）—— 现必须给 ≤100m + shaDetected，否则不触发。
     */
    const bad = mkXue(95, {
      pitfalls: ['道路反弓（环城路，距穴80m）'],
      shaDetected: [{ type: 'fanbo', name: '路反弓', severity: 'high', distance: 80 }],
    });
    const pts = [bad, mkXue(80), mkXue(70), mkXue(60)];
    const top = selectBestXuePoints(pts, 3);

    expect(top).toHaveLength(3);
    // 干净点占满前 3，反弓 95 分点被剔出
    expect(top.every(p => !p.veto?.vetoed)).toBe(true);
    expect(top[0].score).toBe(80);
    // 降档后的副本通过回补返回（克隆语义：原对象不被污染）
    const [flagged] = selectBestXuePoints([bad], 1);
    expect(flagged.veto?.vetoed).toBe(true);
    expect(flagged.veto?.reasons).toContain('路反弓');
    expect(flagged.score).toBeLessThanOrEqual(40);
    expect(flagged.notes.startsWith('⚠格局有破')).toBe(true);
    // 原候选对象保持原分与原备注
    expect(bad.score).toBe(95);
    expect(bad.veto).toBeUndefined();
  });

  it('B4052 反证：反弓路在 250m 外 ⇒ **不**硬否决（旧判据会否）', () => {
    const far = mkXue(88, {
      pitfalls: ['道路反弓（环城路，距穴250m）'],
      shaDetected: [{ type: 'fanbo', name: '路反弓', severity: 'high', distance: 250 }],
    });
    const top = selectBestXuePoints([far], 1);
    expect(top[0].veto?.vetoed ?? false).toBe(false);
  });

  it('水反弓（近距高罚）触发否决', () => {
    const shape: WaterShapeResult = {
      shape: '反弓', curvature: -40, scoreAdjustment: -30,
      description: '',
      details: { startDist: 300, midDist: 450, endDist: 300, avgDist: 300, isConvexToXue: false },
    };
    const bad = mkXue(90, { waterShapes: [shape] });
    const [flagged] = selectBestXuePoints([bad], 1);
    expect(flagged.veto?.reasons).toContain('水反弓');
  });

  it('白虎开口/玄武低陷/明堂不纳气均触发否决', () => {
    const baihuBad = mkXue(85);
    baihuBad.features.fourSymbols.baihu = mkSymbol({ score: 20, height: 0 });
    const xuanwuBad = mkXue(85);
    xuanwuBad.features.fourSymbols.xuanwu = mkSymbol({ score: 20, height: -10 });
    const mingtangBad = mkXue(85);
    mingtangBad.features.mingTang = { area: 0, shape: '倾泻', openness: 5 };

    const [f1] = selectBestXuePoints([baihuBad], 1);
    const [f2] = selectBestXuePoints([xuanwuBad], 1);
    const [f3] = selectBestXuePoints([mingtangBad], 1);
    expect(f1.veto?.reasons).toContain('白虎开口');
    expect(f2.veto?.reasons).toContain('玄武低陷');
    expect(f3.veto?.reasons).toContain('明堂不纳气');
  });

  it('干净候选不足时以降档候选回补（保证报告非空）', () => {
    const clean = mkXue(60);
    // B4052：硬否决需 ≤100m + 结构化 shaDetected（旧写法只给 pitfalls 文本，不再触发）
    const bad1 = mkXue(90, {
      pitfalls: ['道路反弓（A路，距穴60m）'],
      shaDetected: [{ type: 'fanbo', name: '路反弓', severity: 'high', distance: 60 }],
    });
    const bad2 = mkXue(85, {
      pitfalls: ['道路反弓（B路，距穴75m）'],
      shaDetected: [{ type: 'fanbo', name: '路反弓', severity: 'high', distance: 75 }],
    });
    const top = selectBestXuePoints([clean, bad1, bad2], 3);

    expect(top).toHaveLength(3);
    expect(top[0]).toBe(clean);
    expect(top[1].veto?.vetoed).toBe(true);
    expect(top[2].veto?.vetoed).toBe(true);
  });

  it('无破败候选照常按分排序', () => {
    const top = selectBestXuePoints([mkXue(55), mkXue(75), mkXue(65)], 2);
    expect(top.map(p => p.score)).toEqual([75, 65]);
  });
});
