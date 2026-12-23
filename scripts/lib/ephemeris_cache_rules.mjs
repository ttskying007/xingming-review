/**
 * B4309 —— 星历缓存巡检判据（纯函数，供 `scripts/health_patrol.mjs` 与锁共用）
 *
 * 现场（2026-11-11 巡检）：`analytical` 报 `misses 1093 / hits 0 / size 1093/2000` ⇒ WARN
 * "有请求但从未命中 … 一旦 972 个 JD 被淘汰，每张盘都要重算 2.6s"。
 *
 * 实查后这条**判据错了两处**：
 *  1. `size === misses` ⇒ 每个键都只出现过一次，**根本没有"重复请求"可命中**；
 *     `analytical` 的重复消费在上游 `SCAN_CACHE`（`qizheng_monthly_transit` 的年月帧）就被吸收了，
 *     所以新进程里 hits=0 是**正常现象**，不是键口径坏了。
 *  2. "972 个 JD / 2.6s" 那套数字属于 **orbital**（八字 `calculateMonthlyTriggers`），
 *     `analytical` 的调用面是「逐日扫描 30–31 个 JD/月」+ `processor_natal` 兜底 —— 两套风险不同。
 *
 * 判据改为三态（与 B4232 `yin_slow_insufficient` 同族：**样本不足不给结论**）：
 *  - `warn`：`size < misses`（键重复出现却仍 0 命中 ⇒ 键在两次调用间变了）或 `evictions > 0`；
 *  - `na`  ：`hits === 0 && size === misses`（每个键只出现一次 ⇒ 无从命中，样本不足）；
 *  - `ok`  ：其余（正常命中）；
 *  - `near`：占用 > 90%（与旧行为一致）。
 */

/** 每个缓存的"风险说明"（口径分开写，别把 orbital 的故事贴到 analytical 上） */
export const EPHEMERIS_CACHE_HINTS = Object.freeze({
  orbital: '八字 monthlyTriggers 覆盖 81 年×12 中气 = 972 个 JD，被淘汰后每张盘要重算 2.6s',
  analytical: 'analytical 的重复消费由上游 SCAN_CACHE（年月帧）吸收；逐日扫描 30–31 JD/月，命中率天然偏低',
});

/**
 * @param {{hits?:number,misses?:number,size?:number,maxSize?:number,evictions?:number}} st
 * @param {'orbital'|'analytical'|string} name
 * @returns {{level:'ok'|'warn'|'na', code:string, detail:string}}
 */
export function classifyEphemerisCache(st, name) {
  const hits = Number(st?.hits ?? 0);
  const misses = Number(st?.misses ?? 0);
  const size = Number(st?.size ?? 0);
  const maxSize = Number(st?.maxSize ?? 0);
  const evictions = Number(st?.evictions ?? 0);
  const pct = maxSize > 0 ? Math.round((size / maxSize) * 100) : 0;
  const hint = EPHEMERIS_CACHE_HINTS[name] ?? '';
  const base = `size ${size}/${maxSize}，hits/misses ${hits}/${misses}，淘汰 ${evictions}`;

  /** 键重复出现（size < misses）或已发生淘汰 ⇒ 才有"本可命中却没命中"可言 */
  if (hits === 0 && misses >= 20 && (size < misses || evictions > 0)) {
    return {
      level: 'warn', code: 'ephemeris_cache_no_hit',
      detail: `星历缓存 ${name} 有重复请求却**从未命中**（${base}）—— 键口径（quantizeJD）可能不一致；${hint}`,
    };
  }
  if (hits === 0 && misses >= 20) {
    return {
      level: 'na', code: 'ephemeris_cache_insufficient',
      detail: `星历缓存 ${name}：${base} —— 每个键只出现一次，**没有重复请求可命中**（样本不足，不给结论）`,
    };
  }
  if (maxSize > 0 && pct > 90) {
    return {
      level: 'warn', code: 'ephemeris_cache_near_cap',
      detail: `星历缓存 ${name} 占用 ${size}/${maxSize}（${pct}%）；${hint}`,
    };
  }
  if (misses > 0) {
    return {
      level: 'ok', code: 'ephemeris_cache',
      detail: `星历缓存 ${name}：${base}（命中率 ${Math.round((hits / Math.max(1, hits + misses)) * 100)}%）`,
    };
  }
  return { level: 'na', code: 'ephemeris_cache_idle', detail: `星历缓存 ${name} 无请求（${base}）` };
}

/**
 * B4311 —— 阴宅 worker 的巡检判据（纯函数）。
 *
 * 为什么需要：B4310 把阴宅搬进 worker，但"worker 到底有没有在干活"只能靠日志里没出现
 * `[yin_worker]` 回退行来**反推** —— 这不是判据。判据要能自己失败。
 *
 * 三态（与 B4232/B4309 同族：样本不足不给结论）：
 *  - `warn`：`crashes > 0` 或 `timeouts > 0` 或 `failed/jobs > 0.5`（回退率过高 ⇒ 等于没搬）；
 *  - `na`  ：`jobs === 0`（本进程还没跑过阴宅，无从判断）；
 *  - `ok`  ：`jobs > 0` 且失败率 ≤ 50%。
 */
export function classifyYinWorker(st) {
  if (!st || typeof st !== 'object') {
    return { level: 'na', code: 'yin_worker_absent', detail: '阴宅 worker 统计不可读（/api/health.yinWorker = null）' };
  }
  const jobs = Number(st.jobs ?? 0);
  const failed = Number(st.failed ?? 0);
  const timeouts = Number(st.timeouts ?? 0);
  const crashes = Number(st.crashes ?? 0);
  const base = `jobs ${jobs}｜ok ${st.ok ?? 0}｜failed ${failed}｜超时 ${timeouts}｜崩溃 ${crashes}`;
  if (crashes > 0 || timeouts > 0) {
    return {
      level: 'warn', code: 'yin_worker_unstable',
      detail: `阴宅 worker 不稳定（${base}）—— 最近错误：${String(st.lastError ?? '无').slice(0, 120)}；这些请求已回退主线程`,
    };
  }
  if (jobs > 0 && failed / jobs > 0.5) {
    return { level: 'warn', code: 'yin_worker_fallback_high', detail: `阴宅 worker 回退率过高（${base}）—— 等于没搬` };
  }
  /**
   * B4843 —— 先看三态 `state`（新）：
   * - `disabled` ⇒ **真的不用 worker**（spawn 失败 / 超时配置 0）⇒ WARN（等于"搬了没生效"）
   * - `idle`     ⇒ 惰性初始化（还没跑过）⇒ NA（不是故障）
   * 老构建无 `state` 字段时退回原来的 `jobs === 0 ⇒ NA`。
   */
  const state = typeof st.state === 'string' ? st.state : null;
  if (state === 'disabled') {
    return {
      level: 'warn', code: 'yin_worker_disabled',
      detail: `阴宅 worker 被禁用（${base}）—— 阴宅分析正跑在主线程（B4310 的收益未生效）；` +
        `查 spawn 失败原因 / YIN_WORKER_TIMEOUT_MS 是否为 0`,
    };
  }
  if (state === 'idle' || (state === null && jobs === 0)) {
    return { level: 'na', code: 'yin_worker_idle', detail: `阴宅 worker 本进程尚未处理请求（${base}）` };
  }
  return { level: 'ok', code: 'yin_worker', detail: `阴宅 worker：${base}` };
}

/**
 * B4314 —— 进程内缓存命中率的三态判据（`engine` / `fengshui`）。
 *
 * 现场（2026-11-11 巡检）：`缓存 fengshui：16/384MB，淘汰 0 次，hits/req 0/6（0%）` 显示为 ✓，
 * 但 0% 读起来像缺陷。实查（`FS_CACHE_DEBUG=1` 临时实例，同 body 连打两次）：
 * ```
 * run1 11.9s → [fs-cache] key=fs:yin:2026-11-08-39:f3ff4d67e55398d2 … fields: latitude=…bbox=…
 * run2 0.047s → [fs-cache] HIT 同一 key
 * ```
 * ⇒ 缓存**是好的**；生产 0/6 是因为**6 个请求 6 个不同 key**（不同地块/范围）。
 *
 * 判据要能区分这两件事（与 B4309 星历缓存同族）：
 *  - `requests > 0 && hits === 0 && size === requests - hits && evicted === 0` ⇒ **NA（无重复请求）**；
 *  - 同上但 `size < requests - hits` ⇒ 有过重复请求却没命中 ⇒ **WARN（键不稳定）**；
 *  - 其余按占用/命中率正常报告。
 */
export function classifyCacheHits(st, name) {
  const hits = Number(st?.hits ?? 0);
  const requests = Number(st?.requests ?? 0);
  const evicted = Number(st?.evicted ?? 0);
  const size = Number(st?.size ?? 0);
  const misses = Math.max(0, requests - hits);
  const hitPct = requests > 0 ? Math.round((hits / requests) * 100) : 0;
  const base = `hits/req ${hits}/${requests}（${hitPct}%），条目 ${size}，淘汰 ${evicted}`;
  /**
   * B4314：`size` 缺失 = **跑的是旧构建**（`stats()` 里还没有该字段）。
   * 这时**不能**下"键不稳定"的结论 —— 那会把"版本没跟上"报成"缓存坏了"（与 B3838 同族）。
   */
  /**
   * B5054 —— **`requests === 0` 不是"命中率 0%"，是"还没有请求"**。
   *
   * 现场（每次重启后）：巡检打 `✓ [cache_hits] 占用 0/256MB；缓存 engine：hits/req 0/0（0%），条目 0` ——
   * 读者会把它读成"缓存命中率是 0，缓存没起作用"，而实际只是**本进程还没处理过任何请求**。
   * 与 B5053（AI"未调用"判 na）、B4983（`reported:false` 判 na）同一条：**未测不许报绿/报警**。
   */
  if (requests === 0) {
    /**
     * B5140 —— **"重启后正常现象"对 `engine` 是错话**。
     *
     * 实测（本机，B5140）：`smoke_prod` 全绿、巡检跑过两轮之后，`engine` 缓存仍是 `hits/req 0/0`。
     * 直接 POST `/api/calculate`：未登录 ⇒ 401；用探针账号登录后 ⇒ **403 未持有模块授权**
     * （`bazi/ziwei/qizheng/shenshu`）。也就是说**本仓自带的任何命令都无法给它制造流量** ——
     * 它只能在"真实持照用户做一次计算"或"人工兑换模块授权"之后才会变成可判。
     * 把它们写成同一句"重启后正常现象"，等于让读者以为"再过一会儿就有了"。
     *
     * 另外记一笔探测坑：`curl 127.0.0.1:3000` 会走系统 `HTTP_PROXY`（本机 7897）返回 **502 空体**，
     * 加 `--noproxy '*'` 才是 200 —— 别把这个 502 当成服务挂了。
     */
    const NOTE = {
      /**
       * B5140/B5178b：engine 缓存的 na 既要写清「它自己好不了」，也要写清「拿到流量后这流量是谁的」——
       * smoke_prod 的两次实算探针（B5141）会先把它填上，所以命中率里必然含探针那 2 次：
       * 它证明「缓存机制在工作」，不能证明「真实用户在命中」。
       */
      engine: '（需要**带模块授权的真实计算**才会填充；本机探针账号无模块授权 ⇒ 不跑授权计算时会长期 na，**不等于缓存坏了**。命中率里含 smoke_prod 的实算探针 2 次 —— 证明机制在工作，不代表真实用户命中率）',
      fengshui: '（需要一笔**阴宅/阳宅分析**请求；抗压探针与巡检都不会打它）',
    };
    const note = NOTE[name] ?? '（重启后第一笔请求进来即可判）';
    return {
      level: 'na', code: 'cache_no_traffic',
      detail: `缓存 ${name}：本进程还没有请求（hits/req 0/0）—— 无法判定命中率${note}`,
    };
  }
  if (typeof st?.size !== 'number') {
    return {
      level: 'na', code: 'cache_size_unknown',
      detail: `缓存 ${name}：${base} —— health 里没有 size 字段（旧构建），无法区分"无重复请求"与"键不稳定"`,
    };
  }

  /**
   * B4314b：`size < misses` **不足以**判定"键不稳定"——降级报告按策略不写缓存（B4222）也会这样。
   * 实测：3 个地块请求 → `hits 0 / requests 3 / size 2`，其中 1 次是降级报告被跳过。
   * 所以必须把"跳过次数"算进去：`size + skipped === misses` ⇒ 全部账都对得上 ⇒ **NA**。
   */
  // 注意：`skippedWrites` 是**对象** `{degraded:N}`；把对象直接 `Number()` 会得 NaN
  // （首版就是这么写的 ⇒ `accounted` 变 NaN ⇒ 比较恒 false ⇒ 反证锁当场红）
  const rawSkipped = typeof st?.skippedWrites === 'object' ? Number(st?.skippedWrites?.degraded ?? 0)
    : Number(st?.skippedWrites ?? 0);
  const skipped = Number.isFinite(rawSkipped) && rawSkipped > 0 ? rawSkipped : 0;
  /**
   * B4414 —— **"有过重复请求"必须直接测量，不能从 `size < misses` 推断**。
   *
   * 反例（本批实测）：`hits 0 / requests 22 / size 15 / evicted 0 / skipped 1` 被判成"键不稳定"，
   * 而同一 body 连发两次是 **13,725ms → 368ms（命中）** —— 键是稳的，只是那 22 次输入各不相同。
   * 现在用 `overwrites`（set 时 key 已存在）直接判断：
   *   · `overwrites > 0 && hits === 0` ⇒ 真有同键重复却没命中 ⇒ WARN `cache_key_unstable`；
   *   · `overwrites === 0` ⇒ 输入本就不同 ⇒ **NA `cache_no_repeat`**（样本不足，不下结论）。
   * 旧构建没有 `overwrites` 字段 ⇒ 也走 NA（不许把"字段缺失"读成"键不稳定"，与上面 `size` 同口径）。
   */
  const overwrites = typeof st?.overwrites === 'number' ? st.overwrites : null;
  if (requests > 0 && hits === 0) {
    if (overwrites !== null && overwrites > 0) {
      return {
        level: 'warn', code: 'cache_key_unstable',
        detail: `缓存 ${name} 同一个 key 被写过 ${overwrites} 次却**从未命中**（${base}）—— 要么 key 每次都不一样，要么存进去就读不出来`,
      };
    }
    const why = overwrites === null ? '（旧构建无 overwrites 字段）' : '（同键重复写入 0 次）';
    return {
      level: 'na', code: 'cache_no_repeat',
      detail: `缓存 ${name}：${base} —— 每个请求都是新输入或按策略跳过写入${why}（**没有重复请求可命中**，样本不足，不给结论）`,
    };
  }
  if (requests > 0 && hits === 0 && evicted === 0) {
    return {
      level: 'na', code: 'cache_no_repeat',
      detail: `缓存 ${name}：${base} —— 每个请求都是新输入或按策略跳过写入（**没有重复请求可命中**，样本不足，不给结论）`,
    };
  }
  return { level: 'ok', code: 'cache_hits', detail: `缓存 ${name}：${base}` };
}
