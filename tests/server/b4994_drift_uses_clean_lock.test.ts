import { describe, expect, it } from 'vitest';
import { classifyBaselineDrift } from '../../scripts/lib/tomb_baseline_rules.mjs';

/**
 * B4994 —— **B4993 新增的 `medianClean` 必须有读者**（B3813 那条纪律）
 *
 * 现场：B4993 把 clean 子集中位数写进 history 并打印，但 `classifyBaselineDrift` **仍比全体 median**
 * ⇒ 降级数相差 1~2 的两次比较，会把"换了一座墓"读成"判据变了"（`judgement-suspect` 误报）。
 *
 * 本批：两边都有 `medianClean` 且 `cleanCount ≥ 60% × tombCount` ⇒ 用 clean 判，并在 notes 里说明。
 */

const base = { min: 62, median: 86, vetoCount: 0, lowCount: 0, degradedCount: 0, tombCount: 47 };

describe('B4994 基线对比优先用 clean 子集', () => {
  it('① 两边都有 clean 且样本够 ⇒ 用 clean 判，且 notes 写明', () => {
    const prev = { ...base, median: 86, medianClean: 88, cleanCount: 47 };
    // 全体 median 掉 4 分，但完整子集只掉 1 分 ⇒ 判 stable（不该报"判据变了"）
    const cur = { ...base, median: 82, medianClean: 87, cleanCount: 45, degradedCount: 2 };
    const d = classifyBaselineDrift(prev, cur);
    expect(d.notes.some((n) => n.includes('完整子集'))).toBe(true);
    expect(d.level).toBe('stable');
  });

  it('② clean 子集真变了（≥3）⇒ 必须报 judgement-suspect', () => {
    const prev = { ...base, medianClean: 88, cleanCount: 47 };
    const cur = { ...base, medianClean: 84, cleanCount: 46, degradedCount: 1 };
    expect(classifyBaselineDrift(prev, cur).level).toBe('judgement-suspect');
  });

  it('③ 老 history 行没有 clean 字段 ⇒ 退回全体 median（不报错）', () => {
    const prev = { min: 60, median: 80, vetoCount: 0, lowCount: 0, degradedCount: 0 };
    const cur = { ...base, median: 86, degradedCount: 1 };
    const d = classifyBaselineDrift(prev, cur);
    expect(d.level).toBe('judgement-suspect'); // 全体 median 变化，仍是原来的判据
    expect(d.notes.some((n) => n.includes('完整子集'))).toBe(false);
  });

  it('④ 反证：clean 样本太少（<60%）⇒ 不许用 clean 判（否则等于用 10 座代表 47 座）', () => {
    const prev = { ...base, medianClean: 90, cleanCount: 10 };
    const cur = { ...base, medianClean: 90, cleanCount: 10 };
    const d = classifyBaselineDrift(prev, cur);
    expect(d.notes.some((n) => n.includes('完整子集'))).toBe(false);
  });

  it('⑤ degradedCount 差 ≥3 仍优先判 data-condition（条件不同压倒一切）', () => {
    const prev = { ...base, medianClean: 88, cleanCount: 47 };
    const cur = { ...base, medianClean: 80, cleanCount: 46, degradedCount: 12 };
    expect(classifyBaselineDrift(prev, cur).level).toBe('data-condition');
  });
});
