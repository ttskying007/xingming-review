/**
 * B5551 —— 择日候选日契约的纯校验函数（脚本与反证测试共用）
 */
export function validateCandidates(candidates, prefix) {
  const violations = [];
  if (!Array.isArray(candidates) || candidates.length === 0) return ['candidates_empty'];
  const seen = new Set();
  for (const [i, c] of candidates.entries()) {
    const date = String(c?.date ?? '');
    if (!date.startsWith(prefix)) violations.push(`date_out_of_range:${date}`);
    if (seen.has(date)) violations.push(`duplicate_date:${date}`);
    seen.add(date);
    const score = Number(c?.score);
    if (!Number.isFinite(score) || score < 0 || score > 100) violations.push(`bad_score:${date}:${c?.score}`);
    if (i > 0) {
      const prev = Number(candidates[i - 1]?.score);
      if (Number.isFinite(prev) && Number.isFinite(score) && score > prev) violations.push(`not_sorted:${date}`);
    }
  }
  return violations;
}
