/**
 * B4667 —— 触发率审计的**判定口径**（纯函数，便于单测）。
 *
 * 背景：2026-11-18 晚上游 Overpass 返回 504 期间，12 个地块 **全部** OSM 降级（无道路/无水系），
 * 而脚本仍打印「✓ 无恒真判据」—— 那是**在没有输入的数据上签字**。
 * 外煞类判据（路反弓/水反弓/桥塔煞）此时没有输入，"0% 触发"既不能证明判据正常、也不能证明恒真。
 *
 * 三级结论：
 *   - 无成功地块（取数/登录失败） ⇒ 3（不适用）
 *   - 降级地块 > 1/3 ⇒ 3（不适用：没有输入，不下结论）
 *   - 任一判据 > 80% 地块触发 ⇒ 1（恒真判据）
 *   - 否则 ⇒ 0
 */
export function triggerRateGate({ okCount, degradedPlots, rows = [], threshold = 0.8, degradedRatioMax = 1 / 3 } = {}) {
  const ok = Number(okCount) || 0;
  const degraded = Number(degradedPlots) || 0;
  if (ok === 0) return { code: 3, kind: 'no-sites', message: '没有成功地块（取数/登录失败）⇒ 不适用' };
  if (degraded > ok * degradedRatioMax) {
    return {
      code: 3,
      kind: 'degraded',
      message: `取数降级 ${degraded}/${ok}（> ${Math.round(degradedRatioMax * 100)}%）⇒ 本次不判定触发率`
        + '（外煞类判据没有输入，"0% 触发"不代表判据正常）',
    };
  }
  const suspects = (rows ?? []).filter((r) => Number(r?.siteRate) > threshold);
  if (suspects.length > 0) {
    return {
      code: 1,
      kind: 'always-true',
      suspects,
      message: `${suspects.length} 条判据在 >${Math.round(threshold * 100)}% 地块上触发（恒真判据＝没在测量它声称测量的东西）`,
    };
  }
  return { code: 0, kind: 'ok', message: '无恒真判据（无 >80% 地块触发）' };
}

/**
 * B4803 —— **证据落点**（纯函数）：「这次读数算不算数」决定它能不能当基线。
 *
 * 现场：写证据在 gate 之前 ⇒ 一次 10/12 降级的运行（`exit 3` 不判定）把
 * `_tmp_b4042_trigger_rate.json` 覆盖成一片 0%，而那份正是上一次"有输入"的基线。
 * 现在：`no-verdict` ⇒ 写 `_degraded.json`（留档但**不当基线**）；`ok/fail/ad-hoc` ⇒ 写 canonical。
 */
export function chooseTriggerRateEvidencePath({ verdict, canonical, degraded } = {}) {
  const base = String(canonical || 'docs/evidence/_tmp_b4042_trigger_rate.json');
  const degradedDefault = base.replace(/\.json$/i, '') + '_degraded.json';
  const degradedPath = degraded || degradedDefault;
  if (verdict === 'no-verdict') return { path: degradedPath, isBaseline: false };
  return { path: base, isBaseline: true };
}
