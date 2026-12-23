import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4993 —— **跨运行比基准要用「取数完整子集」**
 *
 * 现场（B4992）：同一天同代码三次运行，降级 **8 → 0 → 12**，median 跟着 **86 → 84 → 83**。
 * 那不是判据在变，是**分母在换**（哪些墓这次缺 OSM）。
 * B4221 已经提示过这一点，但当年**没有名字**所以做不了；B4992 补了 `degradedNames`，
 * 本批顺手把"只在完整子集上算 median"也落下来，让跨运行比较有个不漂的数。
 */

const SRC = 'scripts/audit_famous_tomb_scores.mjs';

describe('B4993 名墓 clean 子集统计', () => {
  const s = fs.readFileSync(SRC, 'utf8');

  it('① clean 子集定义 = 成功且非 OSM 降级且非合成 DEM', () => {
    expect(s).toContain('const cleanRows = rows.filter((r) => r.ok && !r.osmDegraded && !r.demSynthetic)');
  });

  it('② history 行落 cleanCount / medianClean / minClean', () => {
    for (const k of ['cleanCount: cleanRows.length', 'medianClean: medianOf(cleanRows)', 'minClean:']) {
      expect(s.includes(k), `history 缺 ${k}`).toBe(true);
    }
  });

  it('③ 打印是**无条件**的（首版放在 degraded>0 分支里 ⇒ 零降级那次反而不打）', () => {
    // 从"开条件"那一行往后切（往前切会把上一个 degraded 分支的正文圈进来 ⇒ 首版就假红了一次）
    const cond = s.indexOf('if (!COMPARE_RADII && summary.medianClean !== null) {');
    expect(cond).toBeGreaterThan(0);
    const print = s.indexOf('取数完整子集：');
    const block = s.slice(cond, print);
    expect(print).toBeGreaterThan(cond);
    // 反证：这个块里不许再出现 degraded 的门 —— 否则等于还是挂在降级分支上
    expect(block).not.toContain('degraded');
  });

  it('④ 反证：clean 子集口径不得把降级墓算进去（口径写错会让新字段失去意义）', () => {
    expect(s).not.toMatch(/cleanRows = rows\.filter\(\(r\) => r\.ok\)\s*;/);
  });
});
