/**
 * B4368 —— **运维开关必须在 `.env.example` 里出现**（否则没人知道它存在）
 *
 * 由来：B4173/B4325/B4350/B4356/B4358/B4359 一共加了 8 个开关
 * （`OVERPASS_MAX_RPS`、`OVERPASS_PROXY_TIMEOUT_MS`、`OVERPASS_FAIL_CACHE_MS`、`OVERPASS_FAIL_PROBE_MS`、
 *  `OVERPASS_CHANNEL_COOLDOWN_MS`、`OVERPASS_MIRRORS`、`NDWI_FAIL_THRESHOLD`、`NDWI_FAIL_COOLDOWN_MS`），
 * 而 `.env.example` 里**一个都没有** —— 等于"只有读过这几批 commit 的人才知道能调"。
 *
 * 判据（只扫**运维开关族**，避免把内部常量也拖进来）：
 *  前缀 ∈ {OVERPASS_, NDWI_, ELEVATION_, TERRARIUM_, DEM_, GEO_, TILE_} 的 `process.env.X`
 *  必须能在 `.env.example` 里找到（注释形式 `# X=` 也算）。
 *
 * 用法：node scripts/audit_env_docs.mjs [--gate] [--json]
 */
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

const argv = process.argv.slice(2);
const KNOWN = new Set(['--gate', '--json']);
const unknown = argv.filter((a) => a.startsWith('--') && !KNOWN.has(a));
if (unknown.length) {
  console.error(`✗ 未知参数：${unknown.join(' ')}`);
  console.error('用法：node scripts/audit_env_docs.mjs [--gate] [--json]');
  process.exit(2);
}
const GATE = argv.includes('--gate');
const AS_JSON = argv.includes('--json');

const ROOT = process.env.ENV_DOCS_ROOT || process.cwd();
/**
 * B4774 —— **前缀白名单本身就是盲区**（B4099 口径）。
 *
 * 现场：B4773 加了 `CALC_PERF_SLOW_MS` / `CALC_PERF_FILE` 之后本闸门仍然全绿 ——
 * 因为原白名单只有 7 个取数前缀，而 `server/**` + `server.ts` 里**还有 47 个运维开关**没文档
 * （`YIN_PERF_*` / `ENGINE_WORKER_*` / `ERROR_LOG_*` / `HISTORY_*` / …）。
 * 一次补齐（`.env.example` 新增"运维开关"段），并把**运行噪声**显式排除。
 */
export const OPS_PREFIXES = [
  'OVERPASS_', 'NDWI_', 'ELEVATION_', 'TERRARIUM_', 'DEM_', 'GEO_', 'TILE_',
  // 引擎 worker / 预热 / 端口 / 停机
  'ENGINE_', 'PREWARM', 'PORT_BIND_', 'SHUTDOWN_TIMEOUT_MS', 'UNHANDLED_REJECTION_EXIT', 'ALLOW_REMOTE_SHUTDOWN',
  // 台账与日志
  'YIN_PERF_', 'YIN_WORKER_', 'YIN_CORRECTIONS_', 'CALC_PERF_', 'ERROR_LOG', 'ACTIVITY_LOG_', 'CHAT_LOG_',
  'HISTORY_', 'CASE_LIBRARY_', 'INPUT_DRAFT_', 'JSON_BAK_', 'XMSY_',
  // 可观测性
  'EVENT_LOOP_', 'HEALTH_PEAK_', 'DISK_WARN_MB', 'OPS_TOKEN',
  // 数据文件隔离 / 缓存 / 外部取数
  'CONFIG_FILE', 'LICENSE_DATA_FILE', 'FS_NO_CACHE', 'FS_CACHE_DEBUG',
  'IMAGERY_', 'REVERSE_TIMEOUT_MS', 'TIANDITU_', 'IP_GEOLOC', 'IP2REGION_XDB', 'LLM_PREFER_',
];

/**
 * B4774 —— **运行噪声**（不是本项目的运维开关，写进 `.env.example` 只会稀释重点）。
 * 每一项都必须能说出"为什么不是运维开关"（B3860 口径：白名单不许含糊）。
 */
export const RUNTIME_NOISE = new Set(['NODE_ENV', 'PORT', 'VITEST']);

const walk = (dir, out = []) => {
  let names = [];
  try { names = readdirSync(dir); } catch { return out; }
  for (const n of names) {
    const p = join(dir, n);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) {
      if (n === 'node_modules' || n.startsWith('.')) continue;
      walk(p, out);
    } else if (/\.(ts|mjs)$/.test(n)) out.push(p);
  }
  return out;
};

/** 抽取源码里用到的 env 名（只保留运维开关族） */
export function collectOpsEnvNames(files) {
  const names = new Set();
  const re = /process\.env\.([A-Z0-9_]+)/g;
  for (const f of files) {
    let src = '';
    try { src = readFileSync(f, 'utf8'); } catch { continue; }
    for (const m of src.matchAll(re)) {
      const name = m[1];
      if (RUNTIME_NOISE.has(name)) continue;
      if (OPS_PREFIXES.some((p) => name.startsWith(p))) names.add(name);
    }
  }
  return [...names].sort();
}

/** `.env.example` 里"出现过"的名字（`# X=` 注释形式也算） */
export function documentedEnvNames(envFileText) {
  const out = new Set();
  for (const line of String(envFileText).split('\n')) {
    const m = /^\s*#?\s*([A-Z][A-Z0-9_]+)\s*=/.exec(line);
    if (m) out.add(m[1]);
  }
  return out;
}

const files = [...walk(resolve(ROOT, 'server')), resolve(ROOT, 'server.ts')].filter((f) => existsSync(f));
const used = collectOpsEnvNames(files);
const envText = existsSync(resolve(ROOT, '.env.example')) ? readFileSync(resolve(ROOT, '.env.example'), 'utf8') : '';
const documented = documentedEnvNames(envText);
const missing = used.filter((n) => !documented.has(n));

if (AS_JSON) console.log(JSON.stringify({ used: used.length, documented: documented.size, missing }, null, 1));
else {
  console.log(`运维开关族 env：源码用到 ${used.length} 个 ｜ .env.example 记录 ${documented.size} 个 ｜ **缺文档 ${missing.length}**`);
  for (const n of missing) console.log(`  ✗ ${n}`);
}
if (GATE && missing.length > 0) {
  console.error('\n✗ 有新开关没写进 .env.example（运维不知道能调）');
  process.exit(1);
}
