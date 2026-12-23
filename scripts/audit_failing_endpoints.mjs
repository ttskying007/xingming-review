/**
 * B4360 —— **"失败且很慢"的端点普查**（把 B4349/B4358/B4359 的发现过程固化成命令）
 *
 * 由来：这三个 bug 不是从代码里看出来的，而是把"失败端点 × 日期 × p50 耗时"排成一张表才显形：
 * ```
 * POST /api/dem/elevation      11th 263×(p50 12,014ms) ｜ 13th 35×(6ms)        ← 修好后 p50 掉两个数量级
 * POST /api/geo/overpass-proxy 11th 132×(10,010ms) ｜ 13th 13×(15,012ms)       ← 没修，一直等满超时
 * GET  /api/dem/ndwi           11th 484×(2,034ms)                              ← 每次失败等 2s
 * ```
 * 判据：**失败（>=400）且 p50 >= `--min-ms`（默认 1000）且次数 >= `--min-n`（默认 3）** ⇒ 值得加冷却/快失败。
 *
 * 用法：
 *   node scripts/audit_failing_endpoints.mjs [--days 3] [--min-ms 1000] [--min-n 3] [--json] [--include-probe]
 *   ACTIVITY_LOG_DIR 可指向 fixture（反证演练用）
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { detectBuildDrift } from './lib/build_drift.mjs';   // B4894：单一真源（两个工具共用）

const argv = process.argv.slice(2);
const KNOWN = new Set(['--days', '--min-ms', '--min-n', '--json', '--include-probe', '--by-build']);
const unknown = argv.filter((a) => a.startsWith('--') && !KNOWN.has(a));
if (unknown.length) {
  console.error(`✗ 未知参数：${unknown.join(' ')}`);
  console.error('用法：node scripts/audit_failing_endpoints.mjs [--days 3] [--min-ms 1000] [--min-n 3] [--json] [--include-probe]');
  process.exit(2);
}
const optNumber = (name, dflt) => {
  const i = argv.indexOf(name);
  if (i < 0) return dflt;
  const v = Number(argv[i + 1]);
  return Number.isFinite(v) && v > 0 ? v : dflt;
};
const DAYS = optNumber('--days', 3);
const MIN_MS = optNumber('--min-ms', 1000);
const MIN_N = optNumber('--min-n', 3);
const AS_JSON = argv.includes('--json');
const INCLUDE_PROBE = argv.includes('--include-probe');

const DATA_DIR = process.env.ACTIVITY_LOG_DIR ?? resolve(process.cwd(), 'server', 'data');

/** 探针/扫描器 UA（与 log_window_summary 同口径，但只用于"排除自己制造的失败"） */
const SCRIPT_UA = /^(node|curl|wget|python-requests|undici|axios|go-http-client|headlesschrome|xingming-analysis\/)/i;

export function endpointKey(path) {
  const raw = String(path ?? '');
  const method = raw.split(' ')[0] || '?';
  const p = (raw.split(' ').pop() ?? '').split('?')[0];
  return `${method} ${p}`;
}

/**
 * 核心判据（纯函数，便于单测）：返回"失败且慢"的端点。
 * @param rows `{ path, status, durationMs, ua }` 数组
 * @param opts `{ minMs, minN, includeProbe }`
 */
export function findSlowFailingEndpoints(rows, opts = {}) {
  const minMs = opts.minMs ?? MIN_MS;
  const minN = opts.minN ?? MIN_N;
  const includeProbe = opts.includeProbe ?? INCLUDE_PROBE;
  const byEp = new Map();
  const statusByEp = new Map();
  /** B4892：`byBuild` 时把构建号拼进 key（B4890 的痛点：不区分构建时"回归"判断可能全错） */
  const byBuild = opts.byBuild ?? false;
  for (const r of rows) {
    const st = r?.status;
    if (typeof st !== 'number' || st < 400) continue;
    /**
     * 排除"自己制造的失败"：
     *  ① `probe === true`（探针自报，B4361 —— 最可靠：Playwright 用的是真 Chrome UA，靠 UA 分不出来）；
     *  ② 脚本 UA（node/curl/…）。
     */
    if (!includeProbe && (r?.probe === true || SCRIPT_UA.test(String(r?.ua ?? '').trim()))) continue;
    const base = endpointKey(r?.path);
    const key = byBuild ? `${base} @${String(r?.buildId ?? 'unknown')}` : base;
    if (!byEp.has(key)) { byEp.set(key, []); statusByEp.set(key, new Set()); }
    byEp.get(key).push(Number(r?.durationMs) || 0);
    statusByEp.get(key).add(st);
  }
  const out = [];
  for (const [endpoint, durs] of byEp) {
    if (durs.length < minN) continue;
    const sorted = [...durs].sort((a, b) => a - b);
    const p50 = sorted[Math.floor(sorted.length / 2)];
    if (p50 < minMs) continue;
    const m = byBuild ? /^(.*) @(.+)$/.exec(endpoint) : null;
    out.push({
      endpoint: m ? m[1] : endpoint,
      ...(m ? { buildId: m[2] } : {}),
      n: durs.length, p50, max: sorted[sorted.length - 1],
      statuses: [...(statusByEp.get(endpoint) ?? [])].sort(),
    });
  }
  out.sort((a, b) => b.p50 - a.p50);
  return out;
}

/** 读最近 `days` 个 `user_activity-*.jsonl` 的请求行 */
export function readRecentRequestRows(dir = DATA_DIR, days = DAYS) {
  let names = [];
  try { names = readdirSync(dir).filter((n) => /^user_activity-\d{8}\.jsonl$/.test(n)).sort(); } catch { return { files: [], rows: [] }; }
  const files = names.slice(-days);
  const rows = [];
  for (const n of files) {
    const p = join(dir, n);
    if (!existsSync(p)) continue;
    for (const line of readFileSync(p, 'utf8').split('\n')) {
      if (!line.trim()) continue;
      try {
        const r = JSON.parse(line);
        if (r?.type === 'request') rows.push(r);
      } catch { /* 半行/损坏行跳过 */ }
    }
  }
  return { files, rows };
}

/** 是否作为脚本入口直接运行（被 import 时不跑 CLI） */
const isMain = (() => {
  const entry = process.argv[1] ? String(process.argv[1]).replace(/\\/g, '/').toLowerCase() : '';
  return entry.endsWith('/scripts/audit_failing_endpoints.mjs');
})();

if (isMain) {
  const { files, rows } = readRecentRequestRows();
  /**
   * B4892 —— `--by-build`：**按构建号分组**（B4890 的痛点：25s 是旧构建，混在一起会被读成"回归"）。
   * 用法：`... --by-build`
   */
  const byBuild = argv.includes('--by-build');
  const found = findSlowFailingEndpoints(rows, { byBuild });
  if (AS_JSON) {
    console.log(JSON.stringify({ files, requests: rows.length, minMs: MIN_MS, minN: MIN_N, includeProbe: INCLUDE_PROBE, byBuild, found, buildDrift: byBuild ? detectBuildDrift(found) : [] }, null, 1));
  } else {
    console.log(`日志：${files.join(', ') || '(无)'} ｜ 请求 ${rows.length} 条 ｜ 判据：失败且 p50 ≥ ${MIN_MS}ms、n ≥ ${MIN_N}${INCLUDE_PROBE ? '（含探针）' : '（已排除探针/扫描器）'}`);
    /**
     * B4893 —— `--by-build` 时**自动对比构建**：同端点跨构建 p50 差 ≥1.5× 且 ≥5s ⇒ 告警。
     * 这是 B4890 那次"25s vs 15s"的自动化（人肉对比花了 5 轮）。
     */
    const drift = byBuild ? detectBuildDrift(found) : [];
    if (drift.length) {
      console.log('  ⚠ 构建漂移（同端点跨构建）：');
      for (const d of drift) {
        console.log(`    ${d.endpoint}  ${d.slowBuild}(${d.slowP50}ms) vs ${d.fastBuild}(${d.fastP50}ms)  ${d.ratio}×`);
      }
    }
    if (found.length === 0) console.log('✓ 没有"失败且很慢"的端点');
    for (const f of found) {
      console.log(`  ⚠ ${f.endpoint}${f.buildId ? ` @${f.buildId}` : ''}  n=${f.n}  p50=${f.p50}ms  max=${f.max}ms  状态 ${f.statuses.join('/')}`);
    }
  }
}
