/**
 * B4788 —— 阴宅慢请求台账里**四个"只写不读"的字段**（B4786/B4787 同族第三次）。
 *
 * 现场：`yin_perf-*.jsonl` 每行都带
 *  - `cacheHit`（B4302：命中时 `breakdown` 为空、慢在浏览器侧）
 *  - `counts.{candidates,evaluatedPoints,veins,analysisPerPointMs}`（B4294：工作量归因）
 *  - `demGrid.{width,height,resolution}`（B4295：同 `analysisMs` 不同分辨率不是一回事）
 *  - `ua`（B4297：探针标记是否可信的事后核对）
 * 而 `logs:yin-perf` **一个都没读** ⇒ 统计 p50 时把"1ms 的缓存命中"和"10s 的冷算"混在一起。
 *
 * 这里只做纯聚合（不含 IO），工具负责打印；便于逐项断言。
 */

const quantile = (arr, f) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor((s.length - 1) * f)))];
};
const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);

export function summarizeYinPerfExtra(rows) {
  const list = Array.isArray(rows) ? rows : [];

  /**
   * ① `cacheHit` 必须把两类样本**分开**：命中时总耗时是"查缓存 + 序列化"（毫秒级），
   * 冷算才是真正的计算成本。混在一起的 p50 既不代表命中也不代表冷算。
   */
  const hit = list.filter((r) => r?.cacheHit === true);
  const cold = list.filter((r) => r?.cacheHit !== true);
  const totalOf = (arr) => arr.map((r) => num(r?.totalMs)).filter((v) => v !== null);
  const clientOf = (arr) => arr.map((r) => num(r?.client?.effectiveMs)).filter((v) => v !== null);

  const cacheSplit = {
    hit: hit.length,
    cold: cold.length,
    /** 命中样本的平均总耗时（毫秒）——用于说明"命中省了多少" */
    hitTotalP50: quantile(totalOf(hit), 0.5),
    /** 冷算（未命中）的总耗时分布 */
    coldTotalP50: quantile(totalOf(cold), 0.5),
    coldTotalP90: quantile(totalOf(cold), 0.9),
    /** 命中时用户仍在等浏览器侧（prefetch/DEM）——这是 B4302 的核心结论 */
    hitClientP50: quantile(clientOf(hit), 0.5),
  };

  /** ② 工作量：同一个 analysisMs，10 个点与 1000 个点的结论相反（B4294） */
  const pick = (path) => list.map((r) => {
    const v = path.reduce((o, k) => (o == null ? null : o[k]), r);
    return num(v);
  }).filter((v) => v !== null);
  const workload = {
    n: pick(['counts', 'evaluatedPoints']).length,
    candidatesP50: quantile(pick(['counts', 'candidates']), 0.5),
    evaluatedP50: quantile(pick(['counts', 'evaluatedPoints']), 0.5),
    veinsP50: quantile(pick(['counts', 'veins']), 0.5),
    perPointP50: quantile(pick(['counts', 'analysisPerPointMs']), 0.5),
  };

  /** ③ DEM 有效分辨率（B4445：请求值 ≠ 有效值） */
  const demResolution = {
    n: pick(['demGrid', 'resolution']).length,
    p50: quantile(pick(['demGrid', 'resolution']), 0.5),
  };

  /** ④ UA 前 3（事后核对"探针标记"是否可信，B4297/B4361） */
  const uaCount = new Map();
  for (const r of list) {
    const ua = typeof r?.ua === 'string' ? r.ua.trim() : '';
    if (!ua) continue;
    const key = ua.slice(0, 40);
    uaCount.set(key, (uaCount.get(key) ?? 0) + 1);
  }
  const uaTop = [...uaCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([ua, n]) => ({ ua, n }));

  /**
   * ⑤ B4789 —— **"引擎之外"的时间**：`totalMs` 含缓存查找 + 序列化 + 等待，
   * `engineTotalMs` 只含分析段。两者之差就是"没算东西但在等"的部分（B4294 的姊妹口径）。
   * 旧工具只读 `totalMs` ⇒ 分不清"引擎慢"与"引擎很快但我们序列化了 19MB"。
   */
  const outside = list.map((r) => {
    const t = num(r?.totalMs);
    const e = num(r?.engineTotalMs);
    if (t === null || e === null) return null;
    return Math.max(0, Math.round(t - e));
  }).filter((v) => v !== null);
  const outsideEngine = { n: outside.length, p50: quantile(outside, 0.5), p90: quantile(outside, 0.9) };

  /** ⑥ B4789：OSM 降级**是哪一部分**（B4211：只报"降级了"等于没说） */
  const parts = new Map();
  for (const r of list) {
    const d = typeof r?.osmDegradedDetail === 'string' ? r.osmDegradedDetail.trim() : '';
    if (!d) continue;
    parts.set(d, (parts.get(d) ?? 0) + 1);
  }
  const degradedParts = [...parts.entries()].sort((a, b) => b[1] - a[1]).map(([part, n]) => ({ part, n }));

  /** ⑦ B4789：DEM 来源（client 上传 / 服务端 fetch）—— 决定 terrainMs 能不能与其它样本比 */
  const demFromClient = { n: list.length, client: list.filter((r) => r?.demFromClient === true).length };

  return { cacheSplit, workload, demResolution, uaTop, outsideEngine, degradedParts, demFromClient };
}
