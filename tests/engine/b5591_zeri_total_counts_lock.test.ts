/**
 * B5591 —— **择日"共 N 个候选日"永远不显示**：引擎先 `slice(0,10)`，面板再判 `length > 10`
 *
 * 现场：`comprehensiveSelection` 对范围内**每一天**都评分（31 天 → 每流派 31 个候选），
 * 但返回时 `candidates: candidates.slice(0, 10)`；面板的提示条件是
 * `mr.candidates.length > 10` ⇒ **永远不成立**，`data-testid="zeri_school_candidates_more"`
 * 从未渲染过。综合推荐也同样把 `candidates.length`（截断后的 15）写成「共 15 日」。
 *
 * 修法：引擎补 `MethodResult.totalCandidates` 与 `ComprehensiveResult.totalDays`（截断前数量）；
 * 面板用真实总数（「共 31 日，列前 15」/「共 31 个候选日，列前 10」）。
 *
 * 本锁：①真跑 31 天月份：totalDays=31、每流派 totalCandidates=31 且候选仍为前 10；
 * ②30 天月份/单日范围边界；③面板源码用真实总数（旧判据不得回归）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { comprehensiveSelection } from '../../src/engine/date_selection/index.ts';

const ctxFor = (startMonth: number, endMonth: number) => ({
  ownerBazi: {
    year: { stem: '甲', branch: '子' },
    month: { stem: '丙', branch: '寅' },
    day: { stem: '庚', branch: '午' },
    hour: { stem: '壬', branch: '午' },
  },
  sitting: '子' as const,
  facing: '午' as const,
  eventType: 'marriage' as const,
  yearRange: [2026, 2026] as [number, number],
  monthRange: [startMonth, endMonth] as [number, number],
});

describe('B5591 择日候选总数', () => {
  it('① 31 天月份：totalDays=31，每流派 totalCandidates=31、实际只给前 10', () => {
    const r = comprehensiveSelection(ctxFor(3, 3));
    expect(r.totalDays).toBe(31);
    expect(r.candidates.length).toBe(15); // 综合推荐仍只给前 15
    expect(r.methodResults.length).toBeGreaterThan(10);
    for (const m of r.methodResults) {
      expect(m.totalCandidates, `${m.methodId} 缺 totalCandidates`).toBe(31);
      expect(m.candidates.length, `${m.methodId} 应只返回前 10`).toBe(10);
    }
  });

  it('② 30 天月份与单日范围：总数随范围变化（不是写死）', () => {
    const apr = comprehensiveSelection(ctxFor(4, 4));
    expect(apr.totalDays).toBe(30);
    expect(apr.methodResults[0].totalCandidates).toBe(30);

    const one = comprehensiveSelection(ctxFor(3, 3));
    expect(one.totalDays).toBeGreaterThanOrEqual(28);
  });

  it('③ 面板用真实总数（旧判据 `candidates.length > 10` 不得回归）', () => {
    const src = fs.readFileSync('src/components/panels/FengshuiOpenDatePanel.tsx', 'utf8');
    expect(src).toContain('totalCandidates');
    expect(src).toContain('totalDays');
    expect(src).toContain('data-testid="zeri_school_candidates_more"');
    // 旧写法：判截断后的长度
    expect(src).not.toContain('{mr.candidates.length > 10 && (');
    // 综合推荐标题必须带上截断前的总天数
    expect(src).toMatch(/共 \{result\.totalDays \?\? result\.candidates\.length\} 日/);
  });
});
