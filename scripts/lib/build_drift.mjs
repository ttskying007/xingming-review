/**
 * **构建漂移检测**（B4893 起，B4894 抽为单一真源）
 *
 * 由来（B4890）：`overpass-proxy p50=25026ms` 与实测 15s 差 1.67×，**只能靠人肉对比**才发现
 * （而当时还有一种更坏的可能：**真回归**）。本函数把"跨构建对比"自动化。
 *
 * 判据（**阈值标定**）：
 * - 同端点的**最快构建**与**最慢构建**比，比值 ≥ `minRatio`（默认 **1.5**）
 *   且**绝对差 ≥ `minAbsMs`（默认 5000）** 且两边 n 都 ≥ `minN`（默认 3）⇒ 报；
 * - 输出**方向**（哪个构建更慢），避免"只报比值"看不出谁坏。
 *
 * 依据：B4890 实测 25s vs 15s = **1.67×**（若取 2 会漏）；5s 绝对差排除"1.5× 但只差 10ms"的噪声。
 * **`unknown`（旧行）与真构建可以互比** —— 恰恰是"新构建立刻变慢"最需要看见的场景。
 *
 * 两个消费方（B4894 起共用本文件）：
 * - `scripts/audit_failing_endpoints.mjs`（`--by-build`）；
 * - `scripts/log_window_summary.mjs`（`buildDistribution` 的真请求 p50）。
 *
 * @param {Array<{endpoint:string, buildId?:string, n:number, p50:number}>} byBuildRows
 * @param {{minRatio?:number, minN?:number, minAbsMs?:number}} [opts]
 * @returns {Array<{endpoint:string, slowBuild:string, fastBuild:string, slowP50:number, fastP50:number, ratio:number, slowN:number, fastN:number}>}
 */
export function detectBuildDrift(byBuildRows, opts = {}) {
  const minRatio = opts.minRatio ?? 1.5;
  const minN = opts.minN ?? 3;
  const minAbsMs = opts.minAbsMs ?? 5000;
  const groups = new Map();
  for (const r of byBuildRows ?? []) {
    const ep = String(r?.endpoint ?? '');
    if (!ep) continue;
    if (!groups.has(ep)) groups.set(ep, []);
    groups.get(ep).push(r);
  }
  const out = [];
  for (const [endpoint, rows] of groups) {
    const usable = rows.filter((r) => Number(r.n) >= minN && Number(r.p50) >= 0);
    if (usable.length < 2) continue;
    const sorted = [...usable].sort((a, b) => Number(a.p50) - Number(b.p50));
    const fast = sorted[0];
    const slow = sorted[sorted.length - 1];
    const ratio = Number(fast.p50) > 0 ? Number(slow.p50) / Number(fast.p50) : Infinity;
    if (ratio < minRatio) continue;
    if (Number(slow.p50) - Number(fast.p50) < minAbsMs) continue;
    out.push({
      endpoint,
      slowBuild: String(slow.buildId ?? 'unknown'),
      fastBuild: String(fast.buildId ?? 'unknown'),
      slowP50: Number(slow.p50),
      fastP50: Number(fast.p50),
      ratio: Math.round(ratio * 100) / 100,
      slowN: Number(slow.n),
      fastN: Number(fast.n),
    });
  }
  out.sort((a, b) => b.ratio - a.ratio);
  return out;
}

/**
 * **按构建聚合**（把原始请求行压成 `{buildId, n, p50, max}`）—— 供"想比 p50 但手里只有原始行"的消费方。
 *
 * B4894：`log_window_summary` 的 `buildDistribution` 原来只有**计数**（`{buildId: n}`），
 * 无法直接喂给 `detectBuildDrift`（它要 p50）—— 这里给出可复用的聚合。
 *
 * @param {Array<{buildId?:string, durationMs?:number}>} rows
 * @param {number} [topN] 只返回条数最多的 N 个构建（默认 5）
 */
export function aggregateByBuild(rows, topN = 5) {
  const m = new Map();
  for (const r of rows ?? []) {
    const k = String(r?.buildId ?? 'unknown');
    if (!m.has(k)) m.set(k, []);
    m.get(k).push(Number(r?.durationMs) || 0);
  }
  const out = [];
  for (const [buildId, durs] of m) {
    const sorted = [...durs].sort((a, b) => a - b);
    out.push({
      buildId,
      n: durs.length,
      p50: sorted[Math.floor(sorted.length / 2)] ?? 0,
      max: sorted[sorted.length - 1] ?? 0,
    });
  }
  out.sort((a, b) => b.n - a.n);
  return out.slice(0, topN);
}

/**
 * **按 (端点, 构建) 聚合**（B4895）
 *
 * `aggregateByBuild` 把**所有端点混在一起**算 p50 —— 那个数只能看"整体快慢"，
 * **无法回答"哪个端点在哪个构建上变慢"**（B4890 的完整答案需要后者）。
 *
 * `log_window_summary` 之前用 `endpoint: 'REAL'` 占位 ⇒ `detectBuildDrift` 的
 * `endpoint` 字段对它的输出没有信息量。本函数按 `path` 拆开。
 *
 * @param {Array<{path?:string, buildId?:string, durationMs?:number}>} rows
 * @param {{minN?:number, topN?:number}} [opts] `minN` 默认 3（与漂移判据一致）
 * @returns {Array<{endpoint:string, buildId:string, n:number, p50:number, max:number}>}
 */
export function aggregateByEndpointBuild(rows, opts = {}) {
  const minN = opts.minN ?? 3;
  const topN = opts.topN ?? 50;
  const g = new Map();
  for (const r of rows ?? []) {
    const ep = String(r?.path ?? '').split('?')[0] || '(unknown path)';
    const b = String(r?.buildId ?? 'unknown');
    const k = `${ep} @${b}`;
    if (!g.has(k)) g.set(k, { endpoint: ep, buildId: b, durs: [] });
    g.get(k).durs.push(Number(r?.durationMs) || 0);
  }
  const out = [];
  for (const { endpoint, buildId, durs } of g.values()) {
    if (durs.length < minN) continue;
    const sorted = [...durs].sort((a, b) => a - b);
    out.push({ endpoint, buildId, n: durs.length, p50: sorted[Math.floor(sorted.length / 2)] ?? 0, max: sorted[sorted.length - 1] ?? 0 });
  }
  out.sort((a, b) => b.p50 - a.p50);
  return out.slice(0, topN);
}

/**
 * **漂移的人类可读行**（B4896）
 *
 * 由来：`buildDrift` 只在 JSON 里，**人类读的路径上看不到** —— 而这是"哪个端点在哪个构建上变慢"
 * 的唯一答案（B3813：「加了字段没人读」= 0 消费者）。
 * 抽纯函数是为了**可测**（脚本是 import 就跑，没法直接断言打印）。
 *
 * @param {Array<{endpoint:string,slowBuild:string,fastBuild:string,slowP50:number,fastP50:number,ratio:number}>} drift
 * @param {number} [max] 最多几条（默认 5，防日志刷屏）
 * @returns {string} 空数组 ⇒ 空串（调用方据此不打印）
 */
export function formatBuildDrift(drift, max = 5) {
  const rows = Array.isArray(drift) ? drift.slice(0, max) : [];
  if (rows.length === 0) return '';
  return rows
    .map((x) => `${x.endpoint} ${x.slowBuild}(${x.slowP50}ms) vs ${x.fastBuild}(${x.fastP50}ms) ${x.ratio}×`)
    .join(' ｜ ');
}
