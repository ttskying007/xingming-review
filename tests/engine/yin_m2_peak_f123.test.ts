/**
 * M2-T2.1/T2.2 山形与峰态（F1/F2/F3）测试：
 * - classifyMountainWuxingWithConfidence / wuxingVoteConfidence：多尺度投票一致性置信度
 *   （spec §2.1：1 - 异票数/3；≥0.7 视为投票一致）
 * - classifyPeakForm：峰态五形分类（尖/圆/方/直/曲，spec §2.1 剖面归一化判形，
 *   8 方向剖面多数票；方=峰顶100m内平台段≥50m、尖=凸段主导+首段陡、直=曲率≈0、
 *   曲=凸凹交替≥2次、圆=兜底平缓隆起）
 * - peakFormToken / peakFormScore：F3 峰态 token 与 delta（尖圆方 +4 / 直 +2 / 曲 -2）
 * - wuxingFitDelta：F1（置信度≥0.7 贴合 +6 / conflict -4）
 * - xueShapeDelta：F1+F2+F3 组合（F2 复用 nineStarScoreAdjust 既有实现）
 * - classifyNineStarPeak 接口扩展：五指标外露（spec §2.1）
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import {
  classifyPeakForm,
  peakFormToken,
  peakFormScore,
  wuxingFitDelta,
  xueShapeDelta,
  type PeakForm,
  type PeakFormResult,
  type PeakScoringContext,
} from '../../src/engine/fengshui/yin/xingjia_peak';
import {
  wuxingVoteConfidence,
  classifyMountainWuxingWithConfidence,
  classifyMountainWuxing,
  type WuxingShape,
} from '../../src/engine/fengshui/yin/mountain_method';
import { classifyNineStarPeak, nineStarScoreAdjust, type NineStarPeak } from '../../src/engine/fengshui/yin/nine_star_peaks';
import {
  evaluateXuePoint,
  WEIGHT_PRESETS,
  type ScoreFactor,
} from '../../src/engine/fengshui/yin/point_selection';
import { weightedTotal, DRAGON_W, SAND_W, WATER_W, XUE_W, FACING_W } from '../../src/engine/fengshui/yin/weights';
import { computeSlope, gridToCoord } from '../../src/engine/fengshui/yin/terrain';

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number) = 100,
  resolution: number = 30,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width, height, data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

/**
 * 旋转对称锥体 DEM（31×31，峰顶 (15,15)，高差 20m，线性坡）→ 五星三尺度投票一致。
 * 注：高差不宜过大——对角线采样距离=√2×轴向，高差 50m 时远尺度（k=3）方差增大
 * 触发木形规则，多尺度投票出现分歧（confidence=2/3）；20m 时三尺度均判金形。
 */
function coneDEM(): DEMGrid {
  return createDEM(31, 31, (c, r) => 100 + 20 * (1 - Math.hypot(c - 15, r - 15) / 15), 30);
}

/**
 * 归一化峰态剖面（峰顶=1，向外递减至 0），stepMeters 为采样间距。
 * 8 条同构剖面（旋转对称语义），断言判形稳定。
 */
function makeProfiles(base: number[]): number[][] {
  return Array.from({ length: 8 }, () => [...base]);
}

// ── 峰态五形构造剖面 ──
/** 尖：下凸剖面，首段陡峭、向外渐缓（差分递减，二阶差恒正） */
const SHARP = [1.0, 0.55, 0.35, 0.22, 0.14, 0.08, 0.04, 0.01, 0.0];
/** 圆：峰顶平缓过渡（首段差分小），中段陡、远处缓，凸凹转换仅 1 次 */
const ROUND = [1.0, 0.98, 0.90, 0.75, 0.55, 0.33, 0.16, 0.05, 0.0];
/** 方：峰顶平台（前 4 段坡度≈0，step=25 → 平台宽 75m ≥ 50m），边缘陡落 */
const SQUARE = [1.0, 1.0, 1.0, 1.0, 0.80, 0.60, 0.40, 0.20, 0.0];
/** 直：等差分线性坡（二阶差≈0） */
const STRAIGHT = [1.0, 0.875, 0.75, 0.625, 0.5, 0.375, 0.25, 0.125, 0.0];
/** 曲：凸凹交替（曲率符号变化 ≥2 次，含上升段 → 非单调） */
const CURVED = [1.0, 0.60, 0.38, 0.42, 0.55, 0.35, 0.20, 0.08, 0.0];

describe('M2-T2.1: wuxingVoteConfidence 多尺度投票一致性（spec §2.1）', () => {
  it('三票全一致 → 1.0', () => {
    expect(wuxingVoteConfidence(['金形', '金形', '金形'])).toBe(1);
  });

  it('一票异（2 票一致）→ 2/3（<0.7 即 conflict）', () => {
    expect(wuxingVoteConfidence(['金形', '金形', '木形'])).toBeCloseTo(2 / 3, 5);
  });

  it('三票全异 → 1/3', () => {
    expect(wuxingVoteConfidence(['金形', '木形', '水形'])).toBeCloseTo(1 / 3, 5);
  });
});

describe('M2-T2.1: classifyMountainWuxingWithConfidence 五星置信度', () => {
  it('旋转对称锥体 DEM：三票一致 → confidence=1 且 shape 合法', () => {
    const res = classifyMountainWuxingWithConfidence(coneDEM(), 15, 15);
    expect(['金形', '木形', '水形', '火形', '土形']).toContain(res.shape);
    expect(res.confidence).toBe(1);
  });

  it('与 classifyMountainWuxing 的 shape 判定一致（不回归）', () => {
    const dem = coneDEM();
    const res = classifyMountainWuxingWithConfidence(dem, 15, 15);
    expect(res.shape).toBe(classifyMountainWuxing(dem, 15, 15));
  });
});

describe('M2-T2.1: classifyPeakForm 峰态五形（spec §2.1）', () => {
  it('尖：凸剖面（首段陡峭、向外渐缓）→ sharp', () => {
    const r = classifyPeakForm(makeProfiles(SHARP), 30);
    expect(r.form).toBe('sharp');
    expect(r.label).toBe('尖峰');
    expect(r.evidence.length).toBeGreaterThan(0);
  });

  it('圆：峰顶平缓过渡带 → round', () => {
    expect(classifyPeakForm(makeProfiles(ROUND), 30).form).toBe('round');
  });

  it('方：峰顶 100m 内平台段（坡度<3° 且宽≥50m）→ square', () => {
    expect(classifyPeakForm(makeProfiles(SQUARE), 25).form).toBe('square');
  });

  it('直：剖面近似直线（曲率≈0）→ straight', () => {
    expect(classifyPeakForm(makeProfiles(STRAIGHT), 30).form).toBe('straight');
  });

  it('曲：剖面 S 形（凸凹交替≥2次）→ curved', () => {
    expect(classifyPeakForm(makeProfiles(CURVED), 30).form).toBe('curved');
  });

  it('空剖面降级：返回 null（不抛异常）', () => {
    expect(classifyPeakForm([], 30)).toBeNull();
  });

  it('8 方向投票：votes 记录每条剖面判形，多数票胜出', () => {
    const r = classifyPeakForm(makeProfiles(SHARP), 30);
    expect(r.votes.length).toBe(8);
    expect(r.votes.every(v => v.form === 'sharp')).toBe(true);
  });
});

describe('M2-T2.2: F3 peakFormToken / peakFormScore 峰态分档', () => {
  it('token 映射：sharp→peak_sharp 等五态', () => {
    expect(peakFormToken('sharp')).toBe('peak_sharp');
    expect(peakFormToken('round')).toBe('peak_round');
    expect(peakFormToken('square')).toBe('peak_square');
    expect(peakFormToken('straight')).toBe('peak_straight');
    expect(peakFormToken('curved')).toBe('peak_curved');
  });

  it('delta 分档：尖圆方 +4 / 直 +2 / 曲 -2', () => {
    expect(peakFormScore('sharp')).toBe(4);
    expect(peakFormScore('round')).toBe(4);
    expect(peakFormScore('square')).toBe(4);
    expect(peakFormScore('straight')).toBe(2);
    expect(peakFormScore('curved')).toBe(-2);
  });
});

describe('M2-T2.2: F1 wuxingFitDelta 五星贴合', () => {
  it('置信度≥0.7（多尺度投票一致）→ +6', () => {
    expect(wuxingFitDelta(1)).toBe(6);
    expect(wuxingFitDelta(0.7)).toBe(6);
  });

  it('置信度<0.7（投票 conflict）→ -4', () => {
    expect(wuxingFitDelta(0.699)).toBe(-4);
    expect(wuxingFitDelta(2 / 3)).toBe(-4);
    expect(wuxingFitDelta(1 / 3)).toBe(-4);
  });
});

describe('M2-T2.2: xueShapeDelta F1+F2+F3 组合', () => {
  const greedyWolf: NineStarPeak = { star: '贪狼', wuxing: '木', auspicious: true, description: '', confidence: 0.9 };
  const lianzhen: NineStarPeak = { star: '廉贞', wuxing: '火', auspicious: false, description: '', confidence: 0.8 };

  it('空上下文 → 0（无形家信息不扣分）', () => {
    expect(xueShapeDelta({})).toBe(0);
  });

  it('F1 单独：投票一致 +6 / conflict -4', () => {
    expect(xueShapeDelta({ wuxing: { shape: '金形' as WuxingShape, confidence: 1 } })).toBe(6);
    expect(xueShapeDelta({ wuxing: { shape: '金形' as WuxingShape, confidence: 2 / 3 } })).toBe(-4);
  });

  it('F2 复用 nineStarScoreAdjust：吉星正 / 凶星负（廉贞作祖反转由既有函数处理）', () => {
    expect(xueShapeDelta({ nineStar: greedyWolf })).toBe(nineStarScoreAdjust(greedyWolf, false));
    expect(xueShapeDelta({ nineStar: lianzhen })).toBe(nineStarScoreAdjust(lianzhen, false));
    expect(xueShapeDelta({ nineStar: lianzhen })).toBeLessThan(0);
  });

  it('F3 单独：尖圆方 +4 / 直 +2 / 曲 -2', () => {
    const pf = (form: PeakForm): PeakFormResult => ({ form, label: '', evidence: '', votes: [] });
    expect(xueShapeDelta({ peakForm: pf('sharp') })).toBe(4);
    expect(xueShapeDelta({ peakForm: pf('square') })).toBe(4);
    expect(xueShapeDelta({ peakForm: pf('straight') })).toBe(2);
    expect(xueShapeDelta({ peakForm: pf('curved') })).toBe(-2);
  });

  it('全吉组合叠加 = F1+F2+F3 求和', () => {
    const ctx: PeakScoringContext = {
      wuxing: { shape: '金形', confidence: 1 },
      nineStar: greedyWolf,
      peakForm: { form: 'sharp', label: '尖峰', evidence: '', votes: [] },
    };
    expect(xueShapeDelta(ctx)).toBe(6 + nineStarScoreAdjust(greedyWolf, false) + 4);
  });
});

describe('M2-T2.1: classifyNineStarPeak 五指标外露（spec §2.1）', () => {
  it('返回 relHeight/topFlat/steepness/asymmetry/raggedness（原内部局部变量）', () => {
    const peak = classifyNineStarPeak(coneDEM(), [15, 15]);
    expect(peak).not.toBeNull();
    expect(typeof peak!.relHeight).toBe('number');
    expect(typeof peak!.topFlat).toBe('number');
    expect(typeof peak!.steepness).toBe('number');
    expect(typeof peak!.asymmetry).toBe('number');
    expect(typeof peak!.raggedness).toBe('number');
    expect(peak!.star.length).toBeGreaterThan(0);
  });
});

// ── M2-T2.2：权重收敛 + F1/F2/F3 挂接集成测试 ──

/**
 * 线性斜坡 DEM（31×31，东→西平、南→北每格 +4m，resolution 30m）。
 * Horn 差分：dzdy = -24/(8×30) = -0.1 → atan(0.1) ≈ 5.71°（5-12° 最佳区间），
 * 5×5 窗口内高差 16m < 30m 悬崖阈值，汇水全 0 → isTerrainSuitable 通过。
 */
function slopeDEM(): DEMGrid {
  return createDEM(31, 31, (_c, r) => 100 + r * 4, 30);
}

/** 在斜坡 DEM 中心格 (15,15) 上评分，可选透传形家上下文（第 12 参 peakCtx） */
function xueOf(peakCtx?: PeakScoringContext) {
  const dem = slopeDEM();
  const [lat, lng] = gridToCoord(dem, 15, 15);
  return evaluateXuePoint(
    dem,
    [lat, lng],
    undefined, undefined, 180,
    computeSlope(dem), new Float32Array(dem.width * dem.height),
    '综合', undefined, undefined,
    peakCtx,
  );
}

describe('M2-T2.2: 权重收敛一致性（spec §5.3）', () => {
  it('weightedTotal 与五维字面量公式一致（行为不变，仅去重）', () => {
    const scores = { dragon: 88, sand: 76, water: 60, xue: 82, facing: 70 };
    expect(weightedTotal(scores)).toBe(Math.round(88 * 0.25 + 76 * 0.20 + 60 * 0.20 + 82 * 0.20 + 70 * 0.15));
  });

  it('常量值符合 spec §5.3：龙 .25 / 砂 .20 / 水 .20 / 穴 .20 / 向 .15', () => {
    expect([DRAGON_W, SAND_W, WATER_W, XUE_W, FACING_W]).toEqual([0.25, 0.20, 0.20, 0.20, 0.15]);
  });

  it("'综合' 预设引用 weights.ts 常量（三处收敛去重）", () => {
    expect(WEIGHT_PRESETS['综合']).toEqual({
      dragon: DRAGON_W, sand: SAND_W, water: WATER_W, xue: XUE_W, xiang: FACING_W,
    });
  });

  it('其他流派预设未被收敛改动（不回归）', () => {
    expect(WEIGHT_PRESETS['峦头派']).toEqual({ dragon: 0.30, sand: 0.25, water: 0.20, xue: 0.15, xiang: 0.10 });
    expect(WEIGHT_PRESETS['水法派']).toEqual({ dragon: 0.20, sand: 0.15, water: 0.35, xue: 0.15, xiang: 0.15 });
    expect(WEIGHT_PRESETS['理气派']).toEqual({ dragon: 0.15, sand: 0.15, water: 0.20, xue: 0.25, xiang: 0.25 });
  });
});

describe('M2-T2.2: evaluateXuePoint 透传 peakCtx（F1/F2/F3 挂接 xue 评分）', () => {
  it('无 peakCtx / 空上下文：分数不变（向后兼容，空上下文不扣分）', () => {
    expect(xueOf().scores.xue).toBe(xueOf({}).scores.xue);
  });

  it('全吉 ctx：xue 分数提升，明细因子与 delta 同源', () => {
    const greedyWolf: NineStarPeak = { star: '贪狼', wuxing: '木', auspicious: true, description: '', confidence: 0.9 };
    const ctx: PeakScoringContext = {
      wuxing: { shape: '金形', confidence: 1 },
      nineStar: greedyWolf,
      peakForm: { form: 'sharp', label: '尖峰', evidence: '8/8', votes: [] },
    };
    const base = xueOf();
    const g = xueOf(ctx);
    expect(g.scores.xue).toBeGreaterThan(base.scores.xue);

    const factors: ScoreFactor[] = g.scoreBreakdowns!.xue!.factors;
    const f1 = factors.find(f => f.name === '五星贴合')!;
    const f2 = factors.find(f => f.name === '九星吉凶')!;
    const f3 = factors.find(f => f.name === '峰态')!;
    expect(f1.contribution).toBe(6);
    expect(f2.contribution).toBe(nineStarScoreAdjust(greedyWolf, false));
    expect(f3.contribution).toBe(4);
    expect(f1.contribution + f2.contribution + f3.contribution).toBe(xueShapeDelta(ctx));
  });

  it('凶星 ctx：九星吉凶因子为负（round(-8×0.8)=-6）', () => {
    const ctx: PeakScoringContext = {
      nineStar: { star: '廉贞', wuxing: '火', auspicious: false, description: '', confidence: 0.8 },
    };
    const l = xueOf(ctx);
    const f2 = l.scoreBreakdowns!.xue!.factors.find(f => f.name === '九星吉凶')!;
    expect(f2.contribution).toBe(-6);
    expect(l.scores.xue).toBeLessThan(xueOf().scores.xue);
  });

  it('冲突 ctx（五星 conflict + 曲峰）：xue 分数下降约 -6（round 容差 ±1）', () => {
    const ctx: PeakScoringContext = {
      wuxing: { shape: '金形', confidence: 2 / 3 },
      peakForm: { form: 'curved', label: '曲峰', evidence: '', votes: [] },
    };
    const base = xueOf().scores.xue;
    const b = xueOf(ctx).scores.xue;
    const diff = base - b;
    expect(diff).toBeGreaterThanOrEqual(5);
    expect(diff).toBeLessThanOrEqual(7);
    expect(xueShapeDelta(ctx)).toBe(-6);
  });

  it('夹逼不变量：任意 ctx 下 xue 分数恒在 [0,100]', () => {
    const maxCtx: PeakScoringContext = {
      wuxing: { shape: '金形', confidence: 1 },
      nineStar: { star: '贪狼', wuxing: '木', auspicious: true, description: '', confidence: 1 },
      peakForm: { form: 'square', label: '方峰', evidence: '', votes: [] },
    };
    const maxed = xueOf(maxCtx);
    expect(maxed.scores.xue).toBeGreaterThanOrEqual(0);
    expect(maxed.scores.xue).toBeLessThanOrEqual(100);
    expect(xueShapeDelta(maxCtx)).toBe(18); // 6 + 8 + 4
  });
});

