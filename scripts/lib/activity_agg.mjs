/**
 * B4229 — 行为遥测的**聚合规则**（纯函数，供 `scripts/activity_summary.mjs` 与锁共用）
 *
 * ## 为什么需要
 * `user_activity-*.jsonl` 里除了 `request`（API 请求）与 `stay`（页面停留）之外，还有三类
 * **只写不读**的事件（全量统计，2026-11-10）：
 * | type | n | 字段 | 读者 |
 * |---|---|---|---|
 * | `calc` | 1,681 | engine/phase/ok/ms | 只有临时脚本 |
 * | `map` | 89 | site/lat/lng | **无** |
 * | `layout` | 37 | width/depth/height | **无** |
 * | `geo` | 若干 | site/lat/lng/radius | **无** |
 * 这与 B3813「算了没人看」、B4228「打了恒 0」同族：**没有读者的事件等于没采集**，
 * 而且一旦哪天真去看，还会被"字段缺失/恒 0"骗一次。
 *
 * ## 本模块的判据（全部纯函数、可穷举）
 * - `quantiles(values)`：p50/p90/max（**只统计有值的样本**；缺 ms 不算 0，B4228 口径）；
 * - `summarizeActivity(rows)`：按 type 分组的计数 + 各自的关键分布；
 * - `isProbeRow(row, opts)`：探针识别（与 `request_context` 同一套口径：userId 白名单 / device 前缀），
 *   **探针必须能剔除**（B4171：分母脏了结论就是反的）。
 *
 * 诚实边界：`map`/`geo` 的经纬度只做**0.01° 网格聚类**（约 1km），用于回答"用户主要看哪些地方"，
 * **不当作精确位置**；`layout` 只报尺寸分位，不做业务推断。
 */

/** 分位数（只取有限数；全丢则返回 null） */
export function quantiles(values) {
  const v = values.filter((x) => typeof x === 'number' && Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const q = (f) => v[Math.min(v.length - 1, Math.max(0, Math.floor((v.length - 1) * f)))];
  // 下限索引（floor）——与本仓其它分位数口径一致（名墓 median 也是 floor），
  // 所以 n=2 时 p90 可能等于较小值：**小样本下分位数不可信**，输出里同时给 n 与 max。
  return { n: v.length, p50: q(0.5), p90: q(0.9), max: v[v.length - 1] };
}

/** 计数并取 Top N（返回 [[key, count], …]） */
export function topCounts(counter, n = 10) {
  return [...counter.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);
}

/** 经纬度 → 0.01° 网格（约 1km；只用于"用户主要看哪些地方"） */
export function geoCell(lat, lng) {
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return `${lat.toFixed(2)},${lng.toFixed(2)}`;
}

/**
 * 探针识别：与 `server/request_context.ts` 的 `isProbeContext` 同口径
 * （userId 白名单 + device 前缀）。行为日志里没有 deviceId，只有 userId，所以只用前者，
 * **不按 IP 判**（本部署真实用户经反代进来，ip 也是 127.0.0.1，B3688）。
 */
export function isProbeRow(row, { probeUserIds = [], devicePrefixes = [] } = {}) {
  const uid = String(row?.userId ?? '');
  if (uid && probeUserIds.includes(uid)) return true;
  if (uid && devicePrefixes.some((p) => p && uid.startsWith(p))) return true;
  // 匿名会话无法归因 ⇒ 不算探针（从严：宁可把探针留成"真实"，也不把真实用户剔掉）
  return false;
}

/**
 * @param {Array<{type?: string, payload?: Record<string, any>, durationMs?: number, path?: string, userId?: string}>} rows
 * @param {{ probeUserIds?: string[], devicePrefixes?: string[] }} opts
 */
export function summarizeActivity(rows, opts = {}) {
  const kept = [];
  let probeCount = 0;
  for (const r of rows) {
    if (!r || typeof r !== 'object') continue;
    if (isProbeRow(r, opts)) { probeCount += 1; continue; }
    kept.push(r);
  }

  const byType = new Map();
  const calcByEngine = new Map();
  const calcMsByEngine = new Map();
  const calcCandsByEngine = new Map();
  const calcCapped = new Map();
  const calcDemGrids = new Map();
  const stayByPath = new Map();
  const stayMsByPath = new Map();
  const mapBySite = new Map();
  const mapCells = new Map();
  const layoutDims = { width: [], depth: [], height: [] };

  for (const r of kept) {
    const t = String(r.type ?? 'unknown');
    byType.set(t, (byType.get(t) ?? 0) + 1);
    const p = r.payload ?? {};

    if (t === 'calc') {
      const eng = String(p.engine ?? '(none)');
      calcByEngine.set(eng, (calcByEngine.get(eng) ?? 0) + 1);
      if (typeof p.ms === 'number' && Number.isFinite(p.ms)) {
        if (!calcMsByEngine.has(eng)) calcMsByEngine.set(eng, []);
        calcMsByEngine.get(eng).push(p.ms);
      }
      /**
       * B4937 —— **B4936 新加的三个规模数必须有读者**（B3813）。
       * `candidates` / `cappedFrom` / `demGrid` 是"前端 15 秒能不能被解释"的关键：
       * 候选多 ⇒ 降上限；单点慢 ⇒ 优化评估；demGrid 不同 ⇒ 不可跨地块比较（B4295）。
       */
      if (typeof p.candidates === 'number' && Number.isFinite(p.candidates)) {
        if (!calcCandsByEngine.has(eng)) calcCandsByEngine.set(eng, []);
        calcCandsByEngine.get(eng).push(p.candidates);
      }
      if (typeof p.cappedFrom === 'number' && Number.isFinite(p.cappedFrom)) {
        calcCapped.set(eng, Math.max(calcCapped.get(eng) ?? 0, p.cappedFrom));
      }
      if (typeof p.demGrid === 'string' && p.demGrid) {
        calcDemGrids.set(p.demGrid, (calcDemGrids.get(p.demGrid) ?? 0) + 1);
      }
    } else if (t === 'stay') {
      const path = String(r.path ?? '(none)');
      stayByPath.set(path, (stayByPath.get(path) ?? 0) + 1);
      if (typeof r.durationMs === 'number' && Number.isFinite(r.durationMs)) {
        if (!stayMsByPath.has(path)) stayMsByPath.set(path, []);
        stayMsByPath.get(path).push(r.durationMs);
      }
    } else if (t === 'map' || t === 'geo') {
      /**
       * B4946 —— **`geo`/`map` 是"位置上报"，不是"耗时事件"**（payload 只有 `site`/`lat`/`lng`/`radius`）。
       * 实测 11-23 的 49 条 `geo` 记录**全部没有 `ms`** —— 那不是缺陷，是**语义**。
       * 想看"取数等了多久"要看 `calc`（`fengshui-yin` 的 p50）或服务端的 `yin_perf`/`geo` 慢路径（B4317）。
       */
      const site = String(p.site ?? '(none)');
      mapBySite.set(site, (mapBySite.get(site) ?? 0) + 1);
      const cell = geoCell(Number(p.lat), Number(p.lng));
      if (cell && Number(p.lat) !== 0 && Number(p.lng) !== 0) mapCells.set(cell, (mapCells.get(cell) ?? 0) + 1);
    } else if (t === 'layout') {
      for (const k of ['width', 'depth', 'height']) {
        const v = Number(p[k]);
        if (Number.isFinite(v) && v > 0) layoutDims[k].push(v);
      }
    }
  }

  const calcMs = {};
  for (const [eng, vals] of calcMsByEngine) calcMs[eng] = quantiles(vals);

  return {
    rows: rows.length,
    kept: kept.length,
    probe: probeCount,
    byType: Object.fromEntries(topCounts(byType, 20)),
    calc: {
      byEngine: Object.fromEntries(topCounts(calcByEngine, 20)),
      ms: calcMs,
      /** B4937：**规模数分位** + 被抽稀的最大值 + DEM 网格分布（B4936 的字段终于有读者） */
      candidates: Object.fromEntries([...calcCandsByEngine.entries()].map(([e, v]) => [e, quantiles(v)])),
      cappedFromMax: Object.fromEntries([...calcCapped.entries()]),
      demGrids: Object.fromEntries(topCounts(calcDemGrids, 10)),
      /** 有多少条 calc **没有 ms**（B4228 之前那三类引擎全在此列） */
      missingMs: [...calcByEngine.entries()]
        .filter(([eng]) => !calcMs[eng])
        .map(([eng, n]) => ({ engine: eng, n })),
    },
    stay: {
      byPath: Object.fromEntries(topCounts(stayByPath, 15)),
      msTop: Object.fromEntries([...stayMsByPath.entries()]
        .map(([p, v]) => [p, quantiles(v)])
        .sort((a, b) => (b[1]?.p50 ?? 0) - (a[1]?.p50 ?? 0))
        .slice(0, 10)),
    },
    map: {
      bySite: Object.fromEntries(topCounts(mapBySite, 10)),
      topCells: Object.fromEntries(topCounts(mapCells, 10)),
    },
    layout: {
      width: quantiles(layoutDims.width),
      depth: quantiles(layoutDims.depth),
      height: quantiles(layoutDims.height),
    },
  };
}
