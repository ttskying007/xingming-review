/**
 * B4040 — 硬否决降档后：**排序信息不许丢**，且「score 40 与分项对不上」必须有解释
 *
 * 实测（2026-11-08 真实地块）：5 个穴位里 4 个被 `min(score,40)` 压到 **40**，
 * 而它们的五维加权分是 52 / 55 / 59 / 58 —— 两个后果：
 * ① 用户看到 score 40 与分项（龙 99/砂 47/水 12…）对不上，像算错了；
 * ② 4 个点同为 40 ⇒ 排序退化成数组原序，"最优 5 穴"后 4 名顺序没有意义。
 *
 * 处置：`rawWeightedScore` 保留降档前分数；排序改「降档分 → 原始分」二级比较；导出显示"硬否决压分"说明。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { selectBestXuePoints } from '../../src/engine/fengshui/yin/point_selection';
import { weightedTotal } from '../../src/engine/fengshui/yin/weights';

const SRC = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');
const PDF = fs.readFileSync('src/utils/fengshui_pdf_export.ts', 'utf8');

/** 构造一个必然被硬否决的点（水反弓）与若干干净点 */
function mkPoint(i: number, score: number, scores: Record<string, number>, vetoed = false) {
  return {
    coordinates: [34.38 + i * 0.0005, 109.25 + i * 0.0005] as [number, number],
    score,
    scores: { dragon: 100, sand: 50, water: 50, xue: 50, facing: 50, ...scores },
    ...verdictedFeatures(vetoed),
    notes: '',
    luopan: undefined,
  } as never;
}

/**
 * 造会触发 hard 否决的字段（按 `collectVetoReasons` 的真实判据，不是猜的）：
 * ① `waterShapes` 里有 `shape:'反弓'` 且 `scoreAdjustment ≤ -30` 且 `details.avgDist ≤ 500`
 * ② 或 `pitfalls` 里含「道路反弓」
 */
function verdictedFeatures(vetoed: boolean) {
  return vetoed
    ? { waterShapes: [{ shape: '反弓', scoreAdjustment: -35, details: { avgDist: 220 } }] }
    : { waterShapes: [{ shape: '横水', scoreAdjustment: 5, details: { avgDist: 220 } }] };
}

describe('B4040 硬否决降档', () => {
  it('锁1（能力）：降档点保留 rawWeightedScore，且等于其五维加权分', () => {
    const pts = [mkPoint(0, 58, {}, true), mkPoint(1, 90, {})];
    const out = selectBestXuePoints(pts as never, 5, 'hard');
    const flagged = out.find((p: any) => p.veto?.vetoed) as any;
    expect(flagged).toBeTruthy();
    expect(flagged.score).toBe(40);                                     // 压分仍在
    expect(flagged.rawWeightedScore).toBe(58);                          // 原始分保留
    expect(weightedTotal(flagged.scores)).toBeGreaterThanOrEqual(40);    // 与分项自洽的方向
  });

  it('锁2（排序）：同为 40 分的降档点，按原始加权分降序（不再退化成数组原序）', () => {
    const low = mkPoint(0, 48, {}, true);
    const high = mkPoint(1, 61, {}, true);
    const out = selectBestXuePoints([low, high] as never, 5, 'hard');
    const flagged = out.filter((p: any) => p.veto?.vetoed) as any[];
    expect(flagged.length).toBe(2);
    expect(flagged[0].rawWeightedScore).toBeGreaterThan(flagged[1].rawWeightedScore); // 高者在前（尽管都 40）
  });

  it('锁3（不误伤·soft 模式）：soft 不压分，rawWeightedScore 仅作记录', () => {
    const out = selectBestXuePoints([mkPoint(0, 58, {}, true)] as never, 5, 'soft');
    const p = out[0] as any;
    expect(p.score).toBe(58);
    expect(p.rawWeightedScore).toBe(58);
  });

  it('锁4（评分链路·契约）：evaluateXuePoint 返回 scoreExplanation，且 final 可由 base+调整复算', () => {
    // 评分发生在 `evaluateXuePoint`（需要 DEM），单测里不做全链路；
    // 这里锁两件事：①源码确实产出该字段 ②公式与字段语义一致（纯算术验证）
    expect(SRC).toContain('scoreExplanation: {');
    expect(SRC).toContain('weightedBase,');
    expect(SRC).toContain('final: totalScore');
    const recompute = (ex: { weightedBase: number; adjustments: Array<{ points: number }>; floor?: { to: number }; final: number }) => {
      const sum = ex.weightedBase + ex.adjustments.reduce((a, x) => a + x.points, 0);
      return ex.floor ? ex.floor.to : Math.max(0, Math.min(100, sum));
    };
    // 情形 A：外煞扣分（55 − 25 = 30）
    expect(recompute({ weightedBase: 55, adjustments: [{ points: -25 }], final: 30 })).toBe(30);
    // 情形 B：扣分后被底线抬起（55 − 25 = 30 ⇒ 40）
    expect(recompute({ weightedBase: 55, adjustments: [{ points: -25 }], floor: { to: 40 }, final: 40 })).toBe(40);
    // 情形 C：无调整
    expect(recompute({ weightedBase: 69, adjustments: [], final: 69 })).toBe(69);
  });

  it('锁5（可见性）：导出把「加权 N … = final」写进报告', () => {
    expect(PDF).toContain('scoreExplanation');
    expect(PDF).toContain('加权 ${Math.round(ex.weightedBase)}');
    expect(PDF).toContain('硬否决压至');
    expect(PDF).toContain('rawWeightedScore');
    expect(SRC).toContain('rawWeightedScore: p.score');
  });
});

describe('B4040g 硬否决上限不许被重算覆盖（P0）', () => {
  const IDX = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');

  it('锁6：passage 重算后仍受硬否决上限约束（不再整体覆盖 topPoint.score）', () => {
    // 源码契约：重算结果要先落 rawWeightedScore，再按 veto 取 min(...,40)
    expect(IDX).toContain('topPoint.rawWeightedScore = recomputed;');
    expect(IDX).toContain('topPoint.score = topPoint.veto?.vetoed ? Math.min(recomputed, 40) : recomputed;');
    // 反证：不许再出现"重算直接赋值"的裸写法
    expect(IDX).not.toContain('topPoint.score = weightedTotal(topPoint.scores);');
  });

  it('锁7（口径一致）：与 selectBestXuePoints 的上限同为 40', () => {
    const ps = fs.readFileSync('src/engine/fengshui/yin/point_selection.ts', 'utf8');
    expect(ps).toContain('Math.min(p.score, 40)');
    expect(IDX).toContain('Math.min(recomputed, 40)');
  });
});
