/**
 * B4787 —— 慢推算/慢请求台账里的 `machine` 快照**必须有读者**（B4304 写、B4786 同族）。
 *
 * 现场：`yin_perf-*.jsonl` 与 `calc_perf.jsonl` 都带 `machine = { lagP95Ms, lagMaxMs, load1 }`
 * （B4304 / B4773 加的），但两个汇总工具**都没读它** —— 于是"46 秒到底是代码还是机器"仍然只能手算。
 *
 * 这里只做一件事：把一批行的 `machine` 聚成 p50/p90/max + 负载峰值，并给一句**可执行结论**
 * （lag p90 超阈 ⇒ 慢可能来自机器争用，别急着改算法）。
 */

const q = (arr, f) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor((s.length - 1) * f)))];
};

/**
 * @param rows 台账行（`machine` 可能缺失 —— 旧行/未升级构建）
 * @param opts.thresholdMs 事件循环 lag p90 的告警阈值（默认 200ms，与 event_loop_lag 同值）
 */
export function summarizeMachine(rows, opts = {}) {
  const thresholdMs = Number.isFinite(opts.thresholdMs) ? opts.thresholdMs : 200;
  const lagP95 = [];
  const lagMax = [];
  const load1 = [];
  for (const r of rows ?? []) {
    const m = r?.machine;
    if (!m || typeof m !== 'object') continue;
    if (typeof m.lagP95Ms === 'number' && Number.isFinite(m.lagP95Ms)) lagP95.push(m.lagP95Ms);
    if (typeof m.lagMaxMs === 'number' && Number.isFinite(m.lagMaxMs)) lagMax.push(m.lagMaxMs);
    if (typeof m.load1 === 'number' && Number.isFinite(m.load1)) load1.push(m.load1);
  }
  if (lagP95.length === 0) return null;   // 没有样本 ⇒ null（"未上报" ≠ "机器空闲"）
  const p90 = Math.round(q(lagP95, 0.9));
  return {
    n: lagP95.length,
    lagP50: Math.round(q(lagP95, 0.5)),
    lagP90: p90,
    lagMax: lagMax.length ? Math.max(...lagMax) : null,
    load1Max: load1.length ? Math.max(...load1) : null,
    thresholdMs,
    /** 慢是否可能由机器争用导致（只作提示，不判失败） */
    contended: p90 > thresholdMs,
  };
}

/** 一行可读结论（工具直接打印；调用方负责是否输出） */
export function describeMachine(stat) {
  if (!stat) return '机器快照：无样本（旧行未上报 / 未升级构建）';
  const load = stat.load1Max === null ? 'load1 不可用（Windows）' : `load1 峰 ${stat.load1Max}`;
  const verdict = stat.contended
    ? `⚠ lag p90 ${stat.lagP90}ms > 阈值 ${stat.thresholdMs}ms ⇒ **慢可能来自机器争用**，先别改算法`
    : `✓ lag p90 ${stat.lagP90}ms ≤ 阈值 ${stat.thresholdMs}ms（机器不忙）`;
  return `机器：lag p50 ${stat.lagP50} / p90 ${stat.lagP90} / max ${stat.lagMax ?? '?'} ms ｜ ${load}（n=${stat.n}）—— ${verdict}`;
}
