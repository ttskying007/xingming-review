/**
 * B4220 — **名墓评分基线：什么情况下不许写 history**
 *
 * ## 缺口（本批起点）
 * `audit_famous_tomb_scores.mjs` 只有一道闸门：`if (!COMPARE_RADII) 写 history`。
 * 但 **`--limit N` 的子集运行同样会写** —— 于是 `famous_tomb_baseline_history.jsonl` 里会出现
 * `okCount 8 / median 87` 这种"子集中位数"，而下次全量跑拿它当"上次基准"比，
 * 就会报出**假漂移**（B4117b 的教训换了一扇门重现：当时污染源是 `--compare-radii`）。
 *
 * ## 判据（三条，缺一不可）
 * 1. **不是 compare 模式**（多半径混合的 median 不可比，B4117b）；
 * 2. **跑的是全量名墓**（`ranTombs === allTombs`）—— 子集 median 与全量 median 不是同一件事；
 * 3. **成功率 ≥ 90%**（大片失败时的 median 同样不可比：失败的地块不参与 median，
 *    等于"只统计活下来的"，与 B4171「分母脏了结论就是反的」同族）。
 *
 * 被拒绝时**不写盘**，但脚本仍会打印 `跳过写基线（原因 …）` —— 拒绝也要留痕，
 * 否则下次又变成"为什么这次没记录"的猜谜。
 */

export const MIN_OK_RATIO = 0.9;

/**
 * @param {{ compareRadii?: boolean, ranTombs: number, allTombs: number, okCount: number }} p
 * @returns {{ ok: boolean, reason: string }}
 */
export function shouldAppendBaseline({ compareRadii = false, ranTombs, allTombs, okCount }) {
  if (compareRadii) {
    return { ok: false, reason: 'compare-radii（多半径混合 median 不可比，B4117b）' };
  }
  if (!(allTombs > 0) || ranTombs !== allTombs) {
    return { ok: false, reason: `子集运行（${ranTombs}/${allTombs} 名墓，子集 median ≠ 全量 median）` };
  }
  const ratio = okCount / Math.max(1, allTombs);
  if (ratio < MIN_OK_RATIO) {
    return {
      ok: false,
      reason: `成功率 ${Math.round(ratio * 100)}% < ${Math.round(MIN_OK_RATIO * 100)}%（失败地块不参与 median，分母已脏）`,
    };
  }
  return { ok: true, reason: '全量 + 成功率达标' };
}

/**
 * B4221 — **基线对比要说清"是判据变了"还是"取数条件变了"**。
 *
 * 现场（2026-11-10 全量重跑 vs 2026-11-08 基线）：
 * ```
 *            min  median  <60  veto  degraded
 * 11-08      65    84      0    0      10
 * 11-10      61    82      0    2      13      ← 13 个地块 OSM/DEM 降级
 * ```
 * 脚本原先**只比 median**（|Δ|≥3 才喊），于是：
 * - 否决 0→2、min 65→61 **一句话都不说**（真变化被漏掉）；
 * - 而如果 median 真变了 3 分，它又会喊"基准漂移"，可那 3 分完全可能是降级地块换了造成的
 *   （失败地块不参与 median ⇒ 分母已经不一样，B4171 同族）。
 *
 * 判据：**降级地块数（`degradedCount`）差 ≥3 ⇒ 两次运行不是同一把尺子**，
 * 此时的差异只能标"条件不同"，不能当判据漂移；反之**条件相同而变化 ⇒ 必须报"判据变化嫌疑"**。
 */

/**
 * B4994 —— **降级数相差不足 3 时，也优先比"取数完整子集"的中位数**。
 *
 * 现场（B4993）：同一天同代码三次运行降级 8/0/12 —— 相差 ≥3 的两次会被判 `data-condition`（对）；
 * 但**相差 1~2 的两次**仍会用全体 median 比，而全体 median 的分母里恰好含那 1~2 座墓
 * ⇒ 会把"换了一座墓"读成"判据变了"（`judgement-suspect` 误报）。
 *
 * 判据：两边都有 `medianClean` 且 `cleanCount` 都 ≥ 全体的 60%（样本够）⇒ 用 `medianClean` 判，
 * 并在 notes 里写明"已用完整子集比较"；否则退回全体 median（老 history 行没有该字段）。
 *
 * @param {{ min: number, median: number, vetoCount: number, lowCount: number, degradedCount: number,
 *           medianClean?: number|null, cleanCount?: number, tombCount?: number }} prev
 * @param {typeof prev} cur
 * @returns {{ level: 'stable'|'data-condition'|'judgement-suspect', notes: string[] }}
 */
export function classifyBaselineDrift(prev, cur) {
  const notes = [];
  /** 能否用 clean 子集比较（两边都有值且样本够） */
  const canUseClean = (r) => typeof r?.medianClean === 'number'
    && typeof r?.cleanCount === 'number'
    && r.cleanCount >= Math.ceil((r.tombCount ?? r.cleanCount) * 0.6);
  const useClean = canUseClean(prev) && canUseClean(cur);
  const prevMed = useClean ? prev.medianClean : prev.median;
  const curMed = useClean ? cur.medianClean : cur.median;
  if (useClean) notes.push(`已用取数完整子集比较（${prev.cleanCount} → ${cur.cleanCount} 座）`);
  const dMedian = (curMed ?? 0) - (prevMed ?? 0);
  const dMin = (cur.min ?? 0) - (prev.min ?? 0);
  const dVeto = (cur.vetoCount ?? 0) - (prev.vetoCount ?? 0);
  const dLow = (cur.lowCount ?? 0) - (prev.lowCount ?? 0);
  const dDegraded = (cur.degradedCount ?? 0) - (prev.degradedCount ?? 0);

  if (dMedian !== 0) notes.push(`${useClean ? 'clean median' : 'median'} ${prevMed} → ${curMed}`);
  if (dMin !== 0) notes.push(`min ${prev.min} → ${cur.min}`);
  if (dVeto !== 0) notes.push(`被硬否决 ${prev.vetoCount ?? 0} → ${cur.vetoCount ?? 0}`);
  if (dLow !== 0) notes.push(`<60 ${prev.lowCount ?? 0} → ${cur.lowCount ?? 0}`);
  if (dDegraded !== 0) notes.push(`取数降级 ${prev.degradedCount ?? 0} → ${cur.degradedCount ?? 0}`);

  // 条件变了 ⇒ 差异无法归因给判据（"同一把尺子"不成立）
  // 条件变了 ⇒ 差异无法归因给判据（"同一把尺子"不成立）
  if (Math.abs(dDegraded) >= 3) return { level: 'data-condition', notes };

  /**
   * **B5252 —— 子集一变，"min 动了"不能当判据变化。**
   *
   * 现场（同一晚 18:23/18:27/18:31 三次）：降级 11 → 1 → 0，可比子集 46 → 47 座，
   * `min 65 → 71` —— 工具报 `judgement-suspect`「先查判据/阈值」，
   * 而真因是**那一座降级的墓恢复了**（它恰是全局最低分）。median/veto/low 全没动。
   * 现：**可比子集大小变了 且 只有 min 动**（median/veto/low 都不动）⇒ 判 `data-condition`。
   * 其余情况仍按 B4994 的语义走（不动它）。
   */
  const subsetChanged = useClean
    && typeof cur.cleanCount === 'number' && typeof prev.cleanCount === 'number'
    && cur.cleanCount !== prev.cleanCount;
  if (subsetChanged && dMin !== 0 && dMedian === 0 && dVeto === 0 && dLow === 0) {
    notes.push(`可比子集 ${prev.cleanCount} → ${cur.cleanCount} 座：最低分随新纳入的墓变化，非判据漂移`);
    return { level: 'data-condition', notes };
  }
  const judgementMoved = Math.abs(dMedian) >= 3 || dMin !== 0 || dVeto !== 0 || dLow !== 0;
  if (judgementMoved) return { level: 'judgement-suspect', notes };
  return { level: 'stable', notes };
}
