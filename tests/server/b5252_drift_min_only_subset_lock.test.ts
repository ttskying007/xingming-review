/**
 * B5252 —— **子集一变，"min 动了"不能当判据变化**
 *
 * 现场（同一晚 18:23 / 18:27 / 18:31 三次真跑）：降级 11 → 1 → 0，可比子集 46 → 47 座，
 * `min 65 → 71` —— 工具报 **`judgement-suspect`「先查判据/阈值」**，
 * 而真因是**那一座降级的墓恢复了**（它恰是全局最低分）；median / veto / low **一个都没动**。
 *
 * 边界（刻意收窄，不动 B4994 语义）：
 *  - 只有「可比子集大小变了 **且** 只有 min 动」才是 `data-condition`；
 *  - median 动（哪怕 1 分）/ veto 动 / low 动 ⇒ 仍按 B4994 判 `judgement-suspect`。
 */
import { describe, it, expect } from 'vitest';
import { classifyBaselineDrift } from '../../scripts/lib/tomb_baseline_rules.mjs';

const base = { min: 62, median: 83, vetoCount: 0, lowCount: 0, degradedCount: 0, tombCount: 47 };

describe('B5252 min 单独变动不算判据漂移', () => {
  it('① 真实现场复现：子集 46→47、只有 min 65→71 ⇒ data-condition（不是 judgement-suspect）', () => {
    const prev = { ...base, min: 65, medianClean: 83, cleanCount: 46, degradedCount: 1 };
    const cur = { ...base, min: 71, medianClean: 83, cleanCount: 47, degradedCount: 0 };
    const d = classifyBaselineDrift(prev, cur);
    expect(d.level).toBe('data-condition');
    expect(d.notes.join('｜')).toContain('最低分随新纳入的墓变化');
  });

  it('② 结构不同：子集变了但 median 也动了 ⇒ 仍按 B4994 报 judgement-suspect', () => {
    const prev = { ...base, min: 65, medianClean: 88, cleanCount: 46 };
    const cur = { ...base, min: 71, medianClean: 84, cleanCount: 47 };
    expect(classifyBaselineDrift(prev, cur).level).toBe('judgement-suspect');
  });

  it('③ 结构不同：子集没变但 min 动了 ⇒ judgement-suspect（min 是有效信号，不能一并不看）', () => {
    const prev = { ...base, min: 65, medianClean: 83, cleanCount: 47 };
    const cur = { ...base, min: 71, medianClean: 83, cleanCount: 47 };
    expect(classifyBaselineDrift(prev, cur).level).toBe('judgement-suspect');
  });

  it('④ 反证：不带 clean 字段（老 history 行）⇒ 新分支不生效，回到老判据', () => {
    const prev = { min: 65, median: 83, vetoCount: 0, lowCount: 0, degradedCount: 1 };
    const cur = { ...base, min: 71 };
    expect(classifyBaselineDrift(prev, cur).level).toBe('judgement-suspect');
  });
});
