/**
 * B4814 —— **探针"有没有失败路径"的判据**（此前我用错了一个正则，得出了错误结论）。
 *
 * 纠错（重要）：B4813 台账写"110 个探针里 48 个没有失败路径"——**那是错的**。
 * 当时只找 `process.exit(1)` / `PROBE_ASSERT fail`，而本仓最常见的写法是
 * **三元退出** `process.exit(out.ok ? 0 : 1)`，以及 `finish()` 在 `lib/probe_assert` 内部退出。
 * 按下面三条重算：**110 个里只有 4 个没有失败路径**，且都是"报告型"（测量/截图/帧率）。
 *
 * 判据（三条任一即"有失败路径"）：
 *  1. 引入 `lib/probe_assert.mjs` 或调用 `createProbeReport(` —— `finish()` 内部 `process.exit(1)`；
 *  2. 存在 `process.exit(x)` 且 `x` **不是常量 0**（覆盖 `1`、`0:1` 三元、变量、`applicable?3:1`）；
 *  3. 其余视为"报告型"，必须在 `PROBE_REPORT_ONLY` 里登记理由（否则闸门红）。
 */

/** 允许"只出报告、不判红"的探针 —— 必须有理由（≥8 字） */
export const PROBE_REPORT_ONLY = {
  'probe_analyze_memory.mjs': '内存/耗时测量：输出冷/暖/峰值读数供人比对，本身不构成通过与否的判据',
  'probe_b3720_cache_quota.mjs': '缓存配额容量测量：按当时配额取样并打印命中率，阈值随配置变化',
  'probe_yin3d_fps.mjs': '帧率/draw call 测量：fps 是噪声指标（同版本可 58/27/24），只作对比参考',
  'probe_vite7_panel_smoke.mjs': '面板冒烟由调用方判定（smoke_prod 读 failed[] 决定退出码），探针自身只输出 JSON',
};

/** 是否"有失败路径"（三条任一） */
export function hasFailPath(src) {
  const s = String(src ?? '');
  if (/from '\.\/lib\/probe_assert\.mjs'/.test(s)) return true;
  if (/createProbeReport\s*\(/.test(s)) return true;
  for (const m of s.matchAll(/process\.exit\(([^)]*)\)/g)) {
    if (!/^0+$/.test(m[1].trim())) return true;
  }
  return false;
}

/**
 * @returns {{file:string, hasFail:boolean, registered:boolean, reason:string}[]}
 */
export function auditProbeVerdicts(files = []) {
  const rows = [];
  for (const { file, src } of files) {
    if (!/^probe_.*\.mjs$/.test(file)) continue;
    const hasFail = hasFailPath(src);
    const reason = PROBE_REPORT_ONLY[file] ?? '';
    rows.push({ file, hasFail, registered: !!reason, reason });
  }
  return rows;
}

/** 既没有失败路径、也没有登记理由的探针（空数组 = 通过） */
export function findUnjudgedProbes(files = []) {
  return auditProbeVerdicts(files)
    .filter((r) => !r.hasFail && !r.registered)
    .map((r) => r.file);
}

/** 登记了理由但**其实有失败路径**的（白名单腐化：多余的登记要删） */
export function findStaleRegistrations(files = []) {
  return auditProbeVerdicts(files)
    .filter((r) => r.hasFail && r.registered)
    .map((r) => r.file);
}
