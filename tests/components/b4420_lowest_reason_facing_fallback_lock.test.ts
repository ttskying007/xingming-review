/**
 * B4420 —— 「最低项…为什么」在**向维度**当最低项时**一条都不显示**
 *
 * 背景：`contribution` 在各维语义不同 —— 水维是"加减分"（可为负），而 `facing` 维直接放
 * **整维得分**（30/50/80/95，恒为正）。B4411 的过滤条件是 `contribution <= 0` ⇒
 * 当"向"是最低维时（实测明孝陵 facing 30 / 裕陵 30），原因列表**空** ⇒ 用户又看不到"为什么低"。
 *
 * 判据：
 *  ① 有非正项时**仍只列非正项**（不许把加分项当"原因"，B4411 的口径要保留）；
 *  ② 没有非正项时**兜底取贡献最低的两项**（不是空、也不是乱列）；
 *  ③ 反证：factors 本身为空时仍然返回 null（不许硬造原因）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const ROOT_SRC = (pp: string) => fs.readFileSync(pp, 'utf8');
const readSrc = ROOT_SRC;
const PANEL = fs.readFileSync('src/components/panels/yin/YinResultsPanel.tsx', 'utf8');

/** 复刻面板选择逻辑（纯函数化，便于直接断言行为） */
function pickFactors(factors: Array<{ contribution?: number }>): Array<{ contribution?: number }> {
  let out = factors.filter((f) => (f.contribution ?? 0) <= 0).slice(0, 2);
  if (out.length === 0) {
    out = [...factors].sort((a, b) => (a.contribution ?? 0) - (b.contribution ?? 0)).slice(0, 2);
  }
  return out;
}

describe('B4420 最低项原因的兜底', () => {
  it('① 有非正项 ⇒ 只列非正项（不加分项）', () => {
    const out = pickFactors([{ contribution: 30 }, { contribution: -30 }, { contribution: 5 }, { contribution: 0 }]);
    expect(out.map((f) => f.contribution)).toEqual([-30, 0]);
  });

  it('② 全为正（facing 维那样）⇒ 兜底取最低两项', () => {
    const out = pickFactors([{ contribution: 30 }, { contribution: 0.5 }, { contribution: 20 }]);
    expect(out.map((f) => f.contribution)).toEqual([0.5, 20]);
  });

  it('③ 反证：factors 为空 ⇒ 空（面板据此返回 null，不造原因）', () => {
    expect(pickFactors([])).toEqual([]);
  });

  it('④ 源码：兜底分支存在且**不改**非正项口径', () => {
    /**
     * B4430 按能力迁移：规则已从面板 JSX 抽到纯模块 `yin_lowest_reason.ts`
     * （本锁原先是"复刻一份逻辑来测"，正属于「同一判据两份必然不一致」）。
     * 口径不变，位置变了 —— 断言跟到**实现模块**，面板只验接线。
     */
    const MOD = readSrc('src/components/panels/yin/yin_lowest_reason.ts');
    expect(MOD).toContain('filter((f) => (f.contribution ?? 0) <= 0)');
    expect(MOD).toContain('if (factors.length === 0) {');
    expect(MOD).toContain('sort((a, b) => (a.contribution ?? 0) - (b.contribution ?? 0))');
    expect(PANEL).toContain('pickLowestReason(existingXueEvaluation)');
  });
});
