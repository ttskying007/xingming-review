/**
 * B4220 — 名墓评分基线**只许全量写入**（`--limit` 子集也会写 ⇒ 假漂移）
 *
 * ## 起点
 * `audit_famous_tomb_scores.mjs` 原先只有 `if (!COMPARE_RADII) 写 history` 一道闸门
 * （B4117b 为止的是"多半径混合 median"）。但 **`--limit N` 同样会写**：
 * 子集的 `okCount 8 / median 87` 一旦落进 `famous_tomb_baseline_history.jsonl`，
 * 下一次全量跑就会拿它当"上次基准"比，直接报**假漂移**。
 *
 * ## 判据（三条，缺一不可）→ `scripts/lib/tomb_baseline_rules.mjs`
 * 1. 不是 compare 模式；
 * 2. **本次实跑名墓数 == 全部名墓数**（子集 median ≠ 全量 median）；
 * 3. **成功率 ≥ 90%**（失败地块不参与 median ⇒ 分母脏了）。
 *
 * ## 本锁
 * ①纯函数三态逐条验证（含边界 90%）；②**反证**：每条判据单独失效都必须返回 false；
 * ③源码接线：脚本必须调用该判据，且**只有一处**写 history；④拒绝时必须留痕。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { MIN_OK_RATIO, shouldAppendBaseline } from '../../scripts/lib/tomb_baseline_rules.mjs';

const SCRIPT = readFileSync(new URL('../../scripts/audit_famous_tomb_scores.mjs', import.meta.url), 'utf8');

describe('B4220 锁1：写盘判据（三种拒绝 + 允许）', () => {
  it('compare 模式 ⇒ 拒绝', () => {
    const r = shouldAppendBaseline({ compareRadii: true, ranTombs: 47, allTombs: 47, okCount: 47 });
    expect(r.ok).toBe(false);
    expect(r.reason).toContain('compare');
  });

  it('子集运行 ⇒ 拒绝（这正是本批之前漏掉的一扇门）', () => {
    for (const n of [1, 8, 46]) {
      const r = shouldAppendBaseline({ ranTombs: n, allTombs: 47, okCount: n });
      expect(r.ok).toBe(false);
      expect(r.reason).toContain('子集');
    }
  });

  it('成功率不足 ⇒ 拒绝；恰好 90% ⇒ 允许（边界写清楚）', () => {
    expect(MIN_OK_RATIO).toBe(0.9);
    expect(shouldAppendBaseline({ ranTombs: 47, allTombs: 47, okCount: 42 }).ok).toBe(false); // 89.3%
    expect(shouldAppendBaseline({ ranTombs: 47, allTombs: 47, okCount: 43 }).ok).toBe(true);  // 91.5%
    // 10 例的整数边界：9/10 = 90% 恰好允许
    expect(shouldAppendBaseline({ ranTombs: 10, allTombs: 10, okCount: 9 }).ok).toBe(true);
    expect(shouldAppendBaseline({ ranTombs: 10, allTombs: 10, okCount: 8 }).ok).toBe(false);
  });

  it('全量 + 全成功 ⇒ 允许（否则闸门变成"永远不写"）', () => {
    const r = shouldAppendBaseline({ ranTombs: 47, allTombs: 47, okCount: 47 });
    expect(r.ok).toBe(true);
  });
});

describe('B4220 锁2：反证——每条判据单独失效都必须拒绝', () => {
  const base = { runTombs: 47, allTombs: 47, okCount: 47 };
  it('去掉"全量"判据 ⇒ 子集就会被写入（证明该判据真的在起作用）', () => {
    // 只改 ranTombs，其余保持"健康"
    const r = shouldAppendBaseline({ ranTombs: 8, allTombs: 47, okCount: 47 });
    expect(r.ok).toBe(false);
    expect(base.allTombs).toBe(47);
  });

  it('去掉"成功率"判据 ⇒ 大片失败也会写（证明该判据真的在起作用）', () => {
    const r = shouldAppendBaseline({ ranTombs: 47, allTombs: 47, okCount: 1 });
    expect(r.ok).toBe(false);
  });

  it('allTombs=0（解析失败）不许当成"全量"', () => {
    expect(shouldAppendBaseline({ ranTombs: 0, allTombs: 0, okCount: 0 }).ok).toBe(false);
  });
});

describe('B4220 锁3：源码接线（判据必须被调用，且只有一处写盘）', () => {
  it('脚本导入了规则模块并调用', () => {
    expect(SCRIPT).toContain("import('./lib/tomb_baseline_rules.mjs')");
    expect(SCRIPT).toContain('shouldAppendBaseline({');
    expect(SCRIPT).toContain('allTombs: allPresets.length');
  });

  it('presets 拆成 allPresets 与 presets（否则判不出"是不是子集"）', () => {
    expect(SCRIPT).toContain('const allPresets =');
    expect(SCRIPT).toContain('const presets = allPresets.slice(0, LIMIT);');
  });

  it('写 history 只有一处，且被判据包住', () => {
    const writes = SCRIPT.match(/fs\.appendFileSync\(HISTORY/g) ?? [];
    expect(writes.length).toBe(1);
    // 判据出现在写盘之前
    const gateIdx = SCRIPT.indexOf('const historyGate = shouldAppendBaseline({');
    const writeIdx = SCRIPT.indexOf('fs.appendFileSync(HISTORY');
    expect(gateIdx).toBeGreaterThan(-1);
    expect(writeIdx).toBeGreaterThan(gateIdx);
    // 旧的"只挡 compare"写法必须消失（否则等于留了后门）
    expect(SCRIPT).not.toContain('if (!COMPARE_RADII) {\n  try {\n    fs.mkdirSync(path.dirname(HISTORY)');
  });

  it('拒绝时留痕（不许静默跳过）', () => {
    expect(SCRIPT).toContain('跳过写基线');
  });
});

// ─────────────────────────────────────────────────────────────
// B4221：基线对比要分清"判据变了"还是"取数条件变了"
// ─────────────────────────────────────────────────────────────
import { classifyBaselineDrift } from '../../scripts/lib/tomb_baseline_rules.mjs';

const P = { min: 65, median: 84, vetoCount: 0, lowCount: 0, degradedCount: 10 };

describe('B4221 基线漂移分类（不许两头都错）', () => {
  it('完全一致 ⇒ stable', () => {
    expect(classifyBaselineDrift(P, { ...P }).level).toBe('stable');
  });

  it('同条件而否决/最小值变化 ⇒ judgement-suspect（旧实现对此一声不吭）', () => {
    const r = classifyBaselineDrift(P, { ...P, min: 61, vetoCount: 2 });
    expect(r.level).toBe('judgement-suspect');
    expect(r.notes.join()).toContain('min 65 → 61');
    expect(r.notes.join()).toContain('被硬否决 0 → 2');
  });

  it('降级数差 ≥3 ⇒ data-condition（不许喊"判据漂移"）', () => {
    // 本批真实现场：min 65→61 / median 84→82 / veto 0→2，但 degraded 10→13
    const r = classifyBaselineDrift(P, { min: 61, median: 82, vetoCount: 2, lowCount: 0, degradedCount: 13 });
    expect(r.level).toBe('data-condition');
    expect(r.notes.join()).toContain('取数降级 10 → 13');
    // 反证：同样的分数变化，但降级数只差 1 ⇒ 必须升级为"判据嫌疑"
    expect(classifyBaselineDrift(P, { min: 61, median: 82, vetoCount: 2, lowCount: 0, degradedCount: 11 }).level)
      .toBe('judgement-suspect');
  });

  it('median 跌 ≥3 但条件不同 ⇒ 仍归因到条件（不制造假警报）', () => {
    const r = classifyBaselineDrift(P, { ...P, median: 78, degradedCount: 20 });
    expect(r.level).toBe('data-condition');
  });

  it('源码接线：脚本调用分类器，且 summary 记下被否决/低分的**名字**', () => {
    expect(SCRIPT).toContain("await import('./lib/tomb_baseline_rules.mjs')");
    expect(SCRIPT).toContain('classifyBaselineDrift(prev, cur)');
    expect(SCRIPT).toContain('vetoedNames: out.vetoedNames.map');
    expect(SCRIPT).toContain('判据变化嫌疑');
    expect(SCRIPT).toContain('条件不同');
  });
});
