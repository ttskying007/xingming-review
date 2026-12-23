/**
 * B5534 —— oracle 对拍公共层（紫微/阳宅共用）
 *
 * 两份 `compare_*.mjs` 各自写了一遍「分类 / 计数 / 输出」，判定口径容易漂。
 * 这里只放纯函数，不做 IO，便于单测。
 */

/** B5570：稳定序列化（对象键排序），用于对象/数组比较 */
export function stable(v) {
  if (Array.isArray(v)) return v.map(stable);
  if (v && typeof v === 'object') {
    return Object.fromEntries(Object.keys(v).sort().map((k) => [k, stable(v[k])]));
  }
  return v;
}

/** B5570：与键序无关的相等 */
export function stableEqual(a, b) {
  return JSON.stringify(stable(a)) === JSON.stringify(stable(b));
}

/** 四态判定：显式 verdict（如 caliber_mismatch）优先；否则按 diffs/missing */
export function classifyVerdict({ diffs = [], missing = [], explicit } = {}) {
  if (explicit) return explicit;
  if (diffs.length) return 'implementation_diff';
  if (missing.length) return 'oracle_missing';
  return 'match';
}

/** 汇总每类计数（稳定顺序：match 在前） */
export function summarizeResults(results) {
  const order = ['match', 'oracle_missing', 'caliber_mismatch', 'implementation_diff', 'implementation_error'];
  const counts = {};
  for (const r of results) counts[r.verdict] = (counts[r.verdict] ?? 0) + 1;
  const out = {};
  for (const k of order) if (counts[k]) out[k] = counts[k];
  for (const [k, v] of Object.entries(counts)) if (!(k in out)) out[k] = v;
  return out;
}

/** 统一输出结构（dir 脱敏） */
export function buildOracleOutput({ cases, results, note = '只读对拍，不自动改分；implementation_diff 需人工判定' }) {
  // B5543：case 上登记的 knownDifference 要进报告，不能只躺在 JSON 注释里
  const knownDifferences = cases
    .filter((c) => c && c.knownDifference)
    .map((c) => ({ id: String(c.id ?? '?'), note: String(c.knownDifference) }));
  return {
    cases: cases.length,
    dir: '<外部目录>',
    summary: summarizeResults(results),
    ...(knownDifferences.length ? { knownDifferences } : {}),
    results,
    note,
  };
}

/**
 * B5539 —— `--fail-on-diff` 的统一语义：只有**显式开启**且存在 `implementation_diff` 才失败。
 * 三个 oracle 共用，避免「某个脚本把 caliber_mismatch 也当失败」这类漂移。
 */
export function shouldFailOnDiff(out, failOnDiff) {
  return Boolean(failOnDiff) && (out?.summary?.implementation_diff ?? 0) > 0;
}

/** 人类可读输出（只列非 match） */
export function formatOracleText(out) {
  const head = `对拍 ${out.cases} 盘：${Object.entries(out.summary).map(([k, v]) => `${k}=${v}`).join(' / ')}`;
  const lines = [head];
  for (const r of out.results.filter((x) => x.verdict !== 'match')) {
    lines.push(`- ${r.id}: ${r.verdict}${r.diffs?.length ? ` ${JSON.stringify(r.diffs).slice(0, 180)}` : ''}`);
  }
  for (const k of out.knownDifferences ?? []) lines.push(`· 已知口径差异 ${k.id}: ${k.note}`);
  return lines.join('\n');
}
