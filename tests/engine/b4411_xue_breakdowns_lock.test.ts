/**
 * B4411 —— 评估卡只给五个数字，**"为什么这一维这么低"看不见**
 *
 * 现场（B4409/B4410 名墓实测）：卡片显示 `龙75 砂62 水0 穴81 向47`，
 * 用户无从判断 `水 0` 是"范围里没水"、"水法不合"还是"被外煞扣光"。
 * 而评分链里**本来就有** `scoreBreakdowns`（候选点的 `XuePoint.scoreBreakdowns`，面板早已在候选点上渲染），
 * 评估链（`evaluateExistingXue`）只是没把它带出来。
 *
 * 判据：
 *  ① 引擎：`evaluateExistingXue()` 返回 `breakdowns`，且 water 维 `factors` 非空；
 *  ② 类型：`existingXueEvaluation` 派生类型含 `breakdowns`（面板才能读）；
 *  ③ 面板：渲染"最低项 … 为什么"，并带 `data-testid="yin_xue_lowest_reason"`；
 *  ④ **反证**：没有 breakdowns 时不许崩（返回 null），也不许凭空造原因。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { evaluateExistingXue } from '../../src/engine/fengshui/yin/xue_evaluation.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const LAT = 30, LNG = 120, N = 100, RES = 30;
const cos = Math.cos((LAT * Math.PI) / 180);
const bbox: [number, number, number, number] = [
  LNG - (N / 2) * RES / (111320 * cos), LAT - (N / 2) * RES / 110540,
  LNG + (N / 2) * RES / (111320 * cos), LAT + (N / 2) * RES / 110540,
];
const dem = (): DEMGrid => {
  const data = new Float32Array(N * N);
  for (let r = 0; r < N; r += 1) for (let c = 0; c < N; c += 1) data[r * N + c] = 100 + (N / 2 - r) * 0.5;
  return { width: N, height: N, data, bbox, resolution: RES };
};

describe('B4411 评估卡五维明细', () => {
  it('① 引擎带出 breakdowns，且最低维（此处无水）有 factors 说明', () => {
    const ev = evaluateExistingXue({ dem: dem(), coord: [LAT, LNG], facing: 180 } as never);
    expect(ev.breakdowns).toBeTruthy();
    const water = (ev.breakdowns as Record<string, { factors: unknown[] }>).water;
    expect(water).toBeTruthy();
    expect(water.factors.length).toBeGreaterThan(0);
  });

  it('② 派生类型含 breakdowns（面板才读得到）', () => {
    const src = fs.readFileSync('src/components/panels/yin/useYinDerived.ts', 'utf8');
    expect(src).toContain('breakdowns?: Record<string, { dimension: string; totalScore: number; factors:');
  });

  /**
   * B4430 按能力迁移：过滤/兜底规则已从面板 JSX 抽到纯模块 `yin_lowest_reason.ts`
   * （原锁"复刻一份逻辑"正是「同一判据两份必然不一致」）。口径不变，位置变了 ——
   * 面板验接线，规则验模块；B4431 起面板另有"候选兜底"渲染位（主流程不带 evaluatePoint）。
   */
  it('③ 面板渲染"最低项…为什么"（含 testid）', () => {
    const panel = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(panel).toContain('data-testid="yin_xue_lowest_reason"');
    expect(panel).toContain('最低项');
    expect(panel).toContain('pickLowestReason(');
    // 只列贡献 ≤0 的因子（不许把加分项当"原因"）—— 规则在模块里
    const mod = fs.readFileSync('src/components/panels/yin/yin_lowest_reason.ts', 'utf8');
    expect(mod).toContain('(f.contribution ?? 0) <= 0');
  });

  it('④ 反证：没有明细时必须安全返回（不崩、不造原因）', () => {
    const mod = fs.readFileSync('src/components/panels/yin/yin_lowest_reason.ts', 'utf8');
    expect(mod).toContain('if (!dims || !bds) return null;');
    expect(mod).toContain('if (factors.length === 0) return null;');
    const panel = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');
    expect(panel).toContain('if (!picked) return null;');
  });
});
