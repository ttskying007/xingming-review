/**
 * **B5233 —— 巡检的 `na` 必须"可翻"或"写明为什么永远翻不了"。**
 *
 * 背景：B5140 只要求「结构性 na 写清为什么不会自己变好」，但没要求**写清怎么让它变好**。
 * 结果是 summary 里 `na 9` 读起来像"9 项坏掉"，实测**两条命令就能把 9 变 5**
 * （`audit:warm-engine-cache` + `audit:warm-yin-cache`），剩下的才是真结构性。
 *
 * 本表是唯一真源：`PATROL_NA_REGISTRY[reason] = { why, flip? , structural? }`
 * - `flip`：一条**当场能翻绿**的命令（跑完立刻可判）
 * - `structural`：为什么它**永远不会自己变好**（必须写，不能空）
 * 闸门 `scripts/audit_patrol_na_registry.mjs` 校验：
 * ① 巡检源码里出现的每个 na reason 都登记 ② 每条都要有 why ③ flip / structural 至少有一个 ④ 不许两者都空
 */

/** @typedef {{ why: string, flip?: string, structural?: string }} NaEntry */

/** @type {Record<string, NaEntry>} */
export const PATROL_NA_REGISTRY = {
  unreachable: {
    why: '服务不可达（/api/health 拿不到）',
    structural: '进程没起 / 端口不通 —— 只有"把服务起起来"能改变，巡检本身无法自愈',
  },
  satellite_index_unreported: {
    why: '本进程还没跑过阴宅任务，卫星源未自报',
    flip: 'npm run audit:warm-yin-cache',
  },
  'selfcheck3d_pending': {
    why: '本进程启动未满宽限期（60min），3D 自证还没上报',
    flip: 'node scripts/probe_yin3d_layer_stats.mjs（或 npm run probe:panels）',
  },
  'ephemeris_cache_idle': {
    why: '星历缓存本进程无请求（size 0，hits/misses 0/0）',
    flip: 'npm run audit:warm-engine-cache（/api/calculate 会带七政）',
  },
  cache_size_unknown: {
    why: '缓存容量读数拿不到（health.caches.<x> 缺 size）',
    structural: '要服务端在 /api/health 里暴露该字段；巡检无法自己补',
  },
  yin_worker_absent: {
    why: '阴宅 worker 未启用（enabled=false / 未部署）',
    structural: 'worker 由服务端按环境启用；巡检不负责拉起（B5051 起 enabled 语义为 state!=="disabled"）',
  },
  yin_worker_idle: {
    why: '阴宅 worker 本进程尚未处理请求',
    flip: 'npm run audit:warm-yin-cache',
  },
  cache_no_traffic: {
    why: '缓存本进程还没有请求 —— 命中率无从判定',
    flip: 'npm run audit:warm-engine-cache（engine）/ npm run audit:warm-yin-cache（fengshui）',
  },
  cache_no_hit: {
    why: '缓存有请求但一次都未命中（每个请求都是首见键）',
    flip: 'npm run audit:warm-engine-cache（同键再打一次 ⇒ hits+1）',
  },
  cache_no_repeat: {
    why: '只有 1 次请求，重复率无从判定',
    flip: 'npm run audit:warm-engine-cache（同键再打一次）',
  },
  range_cache_idle: {
    why: '区间读缓存无请求',
    flip: 'npm run audit:warm-yin-cache（阴宅会读 DEM 区间）',
  },
  ai_llm_unverified: {
    why: 'AI 文本通道已配置，但本进程尚未调用过',
    structural: '需要一次真实 LLM 调用；当前 0/13 通道可用（402/401/404）⇒ 要充值或装本地 Ollama，见 docs/外部依赖与待办_20261127.md ①',
  },
  yin_slow_insufficient: {
    why: '阴宅慢请求样本 < 3',
    structural: '只统计**真实用户**（探针被排除，B5178）⇒ 只能等真实用户；脚本无法伪造',
  },
  yin_slow_unavailable: {
    why: '阴宅慢请求日志不存在',
    structural: '日志目录里没有 yin_perf-*.jsonl ⇒ 需要先有阴宅请求（真实用户或 audit:warm-yin-cache 不写该文件）',
  },
  'ephemeris_cache_insufficient': {
    why: '星历缓存每键只用一次，重复率无从判定',
    flip: 'npm run audit:warm-engine-cache（同键再打一次）',
  },
  'panels_never': {
    why: 'probe:panels 从没跑过',
    flip: 'npm run probe:panels',
  },
  public_skipped: {
    why: '公网可达性被跳过（PATROL_PUBLIC=0 或未配置）',
    structural: '默认不出站；要看公网必须显式开启 PATROL_PUBLIC=1',
  },
  logs_size_unavailable: {
    why: '日志目录读不到',
    structural: 'server/data 不存在或权限问题 ⇒ 只能修环境',
  },
  history_size_unavailable: {
    why: '历史库目录读不到',
    structural: 'server/data/history_full 不存在 ⇒ 只能修环境',
  },
  event_loop_lag: {
    why: '事件循环还没有采样（刚启动）',
    flip: '打一笔请求后再跑（npm run audit:warm-engine-cache）',
  },
};

/** @returns {NaEntry | undefined} */
export function lookupNa(reason) {
  return PATROL_NA_REGISTRY[reason];
}

/**
 * 校验注册表：每条都要 why，且 flip / structural 至少一个。
 * @returns {string[]} 问题列表（空 = 通过）
 */
export function validateRegistry(reg = PATROL_NA_REGISTRY) {
  const problems = [];
  for (const [k, v] of Object.entries(reg)) {
    if (!v || typeof v !== 'object') { problems.push(`${k}: 不是对象`); continue; }
    if (!v.why || !v.why.trim()) problems.push(`${k}: 缺 why`);
    if (!v.flip && !v.structural) problems.push(`${k}: flip 与 structural 都空`);
  }
  return problems;
}

/**
 * 从巡检源码 + 它用到的 `scripts/lib/*.mjs` 里提取所有 na reason。
 *
 * 为什么要扫 lib：部分 na 不是巡检自己 `add()` 的，而是 helper 返回
 * `{ level: 'na', code: 'ephemeris_cache_idle' }`（`scripts/lib/ephemeris_cache_rules.mjs`）。
 * 只扫巡检会**漏掉 5 个**，闸门却照样 ✅ —— 「枚举器自己看不见」的老毛病（B5137 同族）。
 *
 * @param {string} src 巡检源码
 * @param {string[]} libSources scripts/lib/*.mjs 的源码数组
 * @returns {{ literal: string[], fromLib: string[], all: string[] }}
 */
export function extractNaReasons(src, libSources = []) {
  const literal = new Set();
  const re = /add\(\s*'na'\s*,\s*'([a-z0-9_]+)'/g;
  let m;
  while ((m = re.exec(src)) !== null) literal.add(m[1]);

  const fromLib = new Set();
  for (const lib of libSources) {
    /**
     * 按"行窗口"取，而不是按 `{...}` 匹配：多行对象里常带嵌套 `{`，
     * `[^{}]*` 会整段错过（B5233 实测漏 `cache_no_repeat` / `ephemeris_cache_insufficient`）。
     */
    const lines = lib.split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      if (!/level:\s*'na'/.test(lines[i])) continue;
      for (let k = i; k < Math.min(i + 4, lines.length); k += 1) {
        const c = /code:\s*'([a-z0-9_]+)'/.exec(lines[k]);
        if (c) { fromLib.add(c[1]); break; }
      }
    }
  }

  const all = [...new Set([...literal, ...fromLib])].sort();
  return { literal: [...literal].sort(), fromLib: [...fromLib].sort(), all };
}
