/**
 * B5647 —— 分数有限性护栏 + Vitest 4 并发配置静默失效。
 *
 * 两件事同批：
 *  ① 审计 SIG-05 只修了七政年度分；人生 K 线综合分有 7 个入参，
 *     任一为 NaN/Infinity 都会让整条曲线不可读（NaN 穿透 / ∞ 被钳成 100）。
 *     本批把同一判据下沉到 `score_number_guard`，并在综合分处逐项过护栏。
 *  ② `vitest.config.ts` 里 `poolOptions: { forks: { maxForks: 5 } }` 在 **Vitest 4 已被移除**，
 *     读入后静默忽略（启动打印 DEPRECATED）⇒ "钳制 5 个 fork 降内存"这条**从未生效**。
 *     v4 的等价开关是顶层 `maxWorkers`。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { finiteScoreOr, clampScore } from '../../src/utils/score_number_guard.ts';

const read = (p: string) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

describe('B5647 · finiteScoreOr / clampScore', () => {
  it('合法数值原样返回（含 0 与负数，不把 0 当缺省）', () => {
    expect(finiteScoreOr(0)).toBe(0);
    expect(finiteScoreOr(73.4)).toBe(73.4);
    expect(finiteScoreOr(-5)).toBe(-5);
  });

  it('NaN / ±Infinity / 非数值 → fallback（默认 50）', () => {
    expect(finiteScoreOr(Number.NaN)).toBe(50);
    expect(finiteScoreOr(Number.POSITIVE_INFINITY)).toBe(50);
    expect(finiteScoreOr(Number.NEGATIVE_INFINITY)).toBe(50);
    expect(finiteScoreOr(undefined)).toBe(50);
    expect(finiteScoreOr(null)).toBe(50);
    expect(finiteScoreOr('88')).toBe(50);
  });

  it('显式 fallback 生效（置信度缺省 0.35）', () => {
    expect(finiteScoreOr(Number.NaN, 0.35)).toBe(0.35);
  });

  it('clampScore：先护栏再钳 [0,100]，NaN 不会穿透', () => {
    expect(clampScore(120)).toBe(100);
    expect(clampScore(-3)).toBe(0);
    expect(clampScore(Number.NaN)).toBe(50);
    expect(clampScore(Number.POSITIVE_INFINITY)).toBe(50);
    expect(clampScore(Number.NaN, 70)).toBe(70);
  });
});

describe('B5647 · LifeKlinePanel 接线锁（综合分七个入参都过护栏）', () => {
  const PANEL = read('src/components/panels/LifeKlinePanel.tsx');

  it('导入护栏模块', () => {
    expect(PANEL).toContain("from '../../utils/score_number_guard'");
  });

  it('综合分表达式逐项 finiteScoreOr（不是裸乘加）', () => {
    const seg = PANEL.slice(PANEL.indexOf('const composite = Math.round('));
    const block = seg.slice(0, 700);
    expect(block).toContain('finiteScoreOr(hScore) * COMPOSITE_WEIGHTS.huangji');
    expect(block).toContain('finiteScoreOr(qScore) * COMPOSITE_WEIGHTS.qizheng');
    expect(block).not.toContain('      hScore * COMPOSITE_WEIGHTS.huangji');
  });

  it('最终钳制用 clampScore（不再 Math.max(0, Math.min(100, composite) )）', () => {
    expect(PANEL).toContain('score: clampScore(composite)');
  });

  it('铁板/邵子置信度与七政/紫微/八字子项都过护栏', () => {
    expect(PANEL).toContain('finiteScoreOr(Math.max(0.35, tb.confidence), 0.35)');
    expect(PANEL).toContain('finiteScoreOr(Math.max(0.35, sz.confidence), 0.35)');
    expect(PANEL).toContain('finiteScoreOr(calculatePalaceScoreBreakdown(palace).finalScore, 50)');
    expect(PANEL).toContain('finiteScoreOr(dy.yearlyScores[idx] ?? dy.score, 50)');
    expect(PANEL).toContain('finiteScoreOr(year ? computeQizhengYearScore(astroChart, year) : 50, 50)');
  });
});

describe('B5647 · Vitest 4：并发配置必须用顶层 maxWorkers', () => {
  const CFG = read('vitest.config.ts');

  it('不再使用已移除的 poolOptions（旧写法静默无效）', () => {
    // 只禁"配置键"：注释里提到这个名字是允许的（本批注释就在解释这个坑）
    expect(CFG).not.toMatch(/^\s*poolOptions\s*:/m);
  });

  it('用顶层 maxWorkers 表达"最多 5 个 worker"', () => {
    expect(CFG).toMatch(/maxWorkers:\s*5/);
  });
});
