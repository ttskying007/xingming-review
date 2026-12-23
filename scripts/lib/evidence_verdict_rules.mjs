/**
 * B4804 —— **"能 exit(3) 的审计脚本，写进证据的必须是'自己知道算不算数'"**。
 *
 * 由来（B4803 的类级复查）：`audit_judgement_trigger_rate.mjs` 曾把"不判定"的运行
 * **原样覆盖**到可判定基线上；而 `audit_water_vs_imagery.mjs` 则做对了 ——
 * 它在 JSON 里写 `discriminative:false + noPowerReason`，再 `exit 3`。
 * 两种写法的差别不在"有没有写"，而在**证据本身有没有标注这次读数能不能用**。
 *
 * 判据（静态、可单测）：
 * - 只看 `scripts/audit_*.mjs`；
 * - 同时满足「会写 docs/evidence」+「存在 `process.exit(3)`」⇒ 必须出现至少一个**自我标注**键：
 *   `verdict / isBaseline / degradedPlots / discriminative / noPowerReason / noVerdictReason`。
 * - 只有 `reason/note` 这种泛化词**不算**（太容易蒙混）。
 */
const SELF_ANNOTATION_KEYS = [
  'verdict',
  'isBaseline',
  'degradedPlots',
  'noVerdictReason',
  'discriminative',
  'noPowerReason',
];

export { SELF_ANNOTATION_KEYS };

/** @returns {{file:string, hasExit3:boolean, writesEvidence:boolean, annotated:boolean, missing:string[]}[]} */
export function inspectAuditScripts(files = []) {
  const rows = [];
  for (const { file, src } of files) {
    if (!/^audit_.*\.mjs$/.test(file)) continue;
    const writesEvidence = /writeFileSync\(/.test(src) && /docs\/evidence\//.test(src);
    const hasExit3 = /process\.exit\(3\)/.test(src);
    const missing = SELF_ANNOTATION_KEYS.filter((k) => !new RegExp(`\\b${k}\\b`).test(src));
    rows.push({
      file,
      hasExit3,
      writesEvidence,
      annotated: missing.length < SELF_ANNOTATION_KEYS.length,
      missing,
    });
  }
  return rows;
}

/** 需要"自我标注"却没标注的脚本（空数组 = 通过） */
export function findUnannotatedEvidenceScripts(files = []) {
  return inspectAuditScripts(files)
    .filter((r) => r.writesEvidence && r.hasExit3 && !r.annotated)
    .map((r) => r.file);
}
