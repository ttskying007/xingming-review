/**
 * B3791 — **`/api/health` 巡检**：把"打点出来的数字"接到一个会读它、也会失败的地方。
 *
 * 由来：本轮（B3766–B3790）为可观测性加了一堆字段 —— `osmChannel`、`satelliteIndex`、
 * `demProxy.rangeCache*`、`elevationSource`、`enginePool.*`、`memory.*`、`tiles.byUpstream`。
 * 但这些数字此前**只有人肉 curl 才会被看到**：没有读者，等于没有观测（B3726「观测要先问这个数字覆盖了谁」）。
 *
 * 用法：
 *   node scripts/health_patrol.mjs                     # 默认查本机 3000
 *   node scripts/health_patrol.mjs --url https://xm365.top/api/health
 *   node scripts/health_patrol.mjs --advisory          # 只打报告、不因告警失败（部署流程用）
 *   node scripts/health_patrol.mjs --json              # 机器可读
 *
 * 判定分三级（**降级 ≠ 故障**，B3753）：
 *   FAIL  —— 服务不可达 / 跑的不是当前代码 / 内存或缓存越界 / 真实错误在增长
 *   WARN  —— 通道冷却中、卫星指数源不可用、配置缺失、瓦片上游未命中、高程主源降级
 *   OK    —— 其余
 *
 * 退出码：0 = 无 FAIL（可能带 WARN）；1 = 有 FAIL；3 = 不适用（站点不可达，B3718 语义）。
 */
import fs from 'node:fs';
import { evidenceDir } from './lib/out_path.mjs';   // B5576：证据目录可覆盖
import { classifyEphemerisCache, classifyYinWorker, classifyCacheHits } from './lib/ephemeris_cache_rules.mjs';
import path from 'node:path';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份
import { bucketArithmetic } from './lib/bucket_arithmetic.mjs'; // B5627：汇总行必须先完备再判定

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(name);
const opt = (name, fallback) => {
  const i = argv.indexOf(name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : fallback;
};

const advisory = flag('--advisory');
const asJson = flag('--json');
const url = opt('--url', process.env.HEALTH_URL || 'http://127.0.0.1:3000/api/health');

/**
 * 阈值：全部可用环境变量覆盖（不同机器/不同部署要能调，B3720「容量类常量要由算式得出」）。
 *
 * **B3825 按真实峰值重新标定**（此前 1800/1400 是"看数字觉得安全"拍的）。2026-10-27 实测本机：
 *   · 空载 rss **265MB** / heap 95MB
 *   · 4 次阴宅分析后 rss **350MB** / heap 151MB
 *   · 3 次完整 `/api/analyze` 后 rss **1,031MB** / heap 308MB（每次约 +200MB，主要进引擎结果缓存）
 *   · 历史值：6 次完整分析 **1,189MB**
 * ⇒ 规则：**上限 ≈ 实测峰值 × 1.3–1.5，且必须显著小于 `maxHeapMb`(4288)**。
 *   rss 1,189×1.35 ≈ 1,600；heap 308×2.9 ≈ 900（堆上限 4.3GB，留足回收余量）。
 */
const TH = {
  rssMb: Number(process.env.PATROL_RSS_MB || 1600),
  heapUsedMb: Number(process.env.PATROL_HEAP_MB || 900),
  // B4293：事件循环延迟 p95 阈值（实测空载 p95 14ms；阴宅同步 CPU 段可单次 500ms+，重地块可达数十秒）
  eventLoopP95Ms: Number(process.env.PATROL_EVENT_LOOP_MS || 200),
  /**
   * B5065 —— 磁盘**两档**（原先只有一个 500MB 的 FAIL，结果是 preflight 红绿交替）。
   *
   * 现场（2026-11-25）：本机 free 在 **450–570MB** 之间随机波动（临时文件 / vitest 产物 / git 操作），
   * 而阈值是 500MB ⇒ 同一天同一份代码，preflight 有时红有时绿（B5063c「同一构建两次红集合不同」同族）。
   * 且它与 B5064 的构建闸门（<400MB 硬阻断）**口径不一致** —— build 说“能构建”、巡检说“FAIL”。
   * ⇒ 拆两档：**<500 WARN**（构建前先清理）、**<200 FAIL**（真正的写盘危险）。
   * 构建的硬阻断仍只在 build 闸门（B5064），不在巡检重复。
   */
  diskFreeMb: Number(process.env.PATROL_DISK_FREE_MB || 500),
  diskCriticalMb: Number(process.env.PATROL_DISK_CRITICAL_MB || 200),
  /** B5130：历史库 `resultFull` 体积（每保存一张盘约 +20MB，**用量型**阈值，不是时间型） */
  historyMb: Number(process.env.PATROL_HISTORY_MB || 800),
  /** B5172：行为日志（user_activity/chat_log/…）合计上限，用量型；实测 ≈14MB/天 ⇒ 600MB ≈ 6 周 */
  logsMb: Number(process.env.PATROL_LOGS_MB || 600),
  // B3842：freeMb<500 已经"基本满了"；90% 已用而全绿是现场实测（37GB/361GB）。
  // 用占比做提前 WARN，不动 freeMb 的 FAIL 语义（那条已由 b3597 锁住）。
  diskUsedPct: Number(process.env.PATROL_DISK_USED_PCT || 92),
  // B3852：3D 重建合计耗时阈值。标定依据：B3845–B3851 实测 676（起点）→ 384–392ms；
  // 取 1500ms 作 WARN（≈4 倍余量，抓的是"回到秒级"的回归，不是噪声）。
  build3dMs: Number(process.env.PATROL_3D_BUILD_MS || 1500),
  // B3853b：缓存"装了但从没命中"的检测下限（B3789/B3831b/B3853 已三次踩到同类）
  cacheMinReq: Number(process.env.PATROL_CACHE_MIN_REQ || 20),
  // range 缓存上限与 dem_proxy 的 RANGE_CACHE_MAX_BYTES 对齐（96MB），留 10% 余量
  rangeCacheMb: Number(process.env.PATROL_RANGE_CACHE_MB || 96),
  workerMemMb: Number(process.env.PATROL_WORKER_MEM_MB || 900),
  /**
   * B4213：阴宅慢请求的 p90 阈值。标定依据（2026-11-10 实测，`yin_perf` 台账 + `user_activity`）：
   *   · 当天 89 条 `/api/fengshui/yin`：p50 **177ms**（缓存命中）/ p90 **22,749ms** / max **67,469ms**；
   *   · 拆分（南京紫金山那次 16.7s）：`demMs 5124 / osmMs 10625 / analysisMs 419` —— 大头是**取数**，不是计算。
   * ⇒ 取 **20s** 作 WARN：p50 是 177ms，正常命中根本进不了台账；能到 20s 的必然是冷取数+上游抖动，
   *   这时用户已经明显在等，值得一条 WARN 去看「是哪一段」。
   */
  yinP90Ms: Number(process.env.PATROL_YIN_P90_MS || 20000),
  /** 样本不足时的下限（太少的分位数没有意义，B4116「缩样只能给这批样本的结论」） */
  yinMinSamples: Number(process.env.PATROL_YIN_MIN_SAMPLES || 3),
};

const results = [];
/**
 * B3940：**"已接受"是独立档，不是"忽略"**。
 *
 * `PATROL_ACCEPTED_CODES=elevation_degraded,config_warning` 时，这些 code 仍会：
 * ①进结果列表 ②打印为 `◎ 已接受` ③进证据 json（level=accepted），但**不计入 warn**、不影响退出码。
 * 用途：把"用户侧已知阻塞项"（open-meteo 额度、高德 key 缺失）从每次发版的黄噪声里分离出来，
 * 同时保留痕迹 —— 等条件恢复后能立刻看出"它不再降级了"。
 */
/**
 * **B5225 —— 同一件事不能有两套判定。**
 *
 * 现场：`smoke_prod` 跑巡检时传 `PATROL_ACCEPTED_CODES=elevation_degraded,config_warning`
 * （所以冒烟里显示"已接受 1"）；而**日常巡检**（`npm run patrol:health`）不传 ⇒ 同一个
 * 「Open-Meteo 429 当日额度耗尽、已降级到 terrarium」被报成 **⚠ warn**。
 * 同一天、同一台机器，一个说"已接受"、一个说"警告"。
 *
 * 现：把**有兜底、且属外部额度**的两项设为默认已接受（仍会打印、仍进证据 json，只是不计 warn）：
 *   - `elevation_degraded`：Open-Meteo 429 额度耗尽 ⇒ 降级 terrarium（B3834 族，已接受项）
 *   - `config_warning`：配置缺失类（smoke 一直在接受）
 * **卫星指数不在此列**：它间歇性失败且直接关系"水系/植被判定"的可信度，必须保持 warn。
 */
const DEFAULT_ACCEPTED = 'elevation_degraded,config_warning';
const ACCEPTED_CODES = new Set(
  String(process.env.PATROL_ACCEPTED_CODES || DEFAULT_ACCEPTED)
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean),
);

function add(level, code, detail, hint) {
  const finalLevel = level === 'warn' && ACCEPTED_CODES.has(code) ? 'accepted' : level;
  results.push({ level: finalLevel, code, detail, ...(hint ? { hint } : {}) });
}

function diskFreeMbFromHealth(h) {
  return h?.disk?.freeMb;
}

async function main() {
  let resp;
  try {
    // B5169：巡检自己的 /api/health 请求也自报身份（否则会混进"真实用户"的请求计数）
    resp = await fetch(url, { headers: probeHeaders('b5169-health-patrol'), signal: AbortSignal.timeout(15_000) });
  } catch (e) {
    add('na', 'unreachable', `无法访问 ${url}：${String(e?.message || e).slice(0, 120)}`);
    return finish();
  }
  if (!resp.ok) {
    add('na', 'unreachable', `${url} 返回 HTTP ${resp.status}`);
    return finish();
  }
  let h;
  try {
    h = await resp.json();
  } catch {
    add('fail', 'bad_json', `${url} 返回的不是 JSON`);
    return finish();
  }

  // ── FAIL：跑的是不是当前代码（B3614 的同款判据，但这里是"巡检"而非"发布"）──
  if (h.staleBuild === true) {
    add('fail', 'stale_build', `buildId=${h.buildId} 与 boot=${h.buildIdAtBoot} 不一致（进程跑旧代码）`,
      'npm run restart:prod');
  }

  // ── FAIL：内存与缓存越界（容量类阈值靠 env 调）──
  const mem = h.memory || {};
  /**
   * B3825：**先报峰值与占用比**，再判越界。
   * 阈值是"绝对上限"，而 `peakRssMb` 是本进程启动以来的真实最高点 —— 两者一起看才知道
   * "现在离上限还有多远"以及"这个上限是不是拍出来的"。
   */
  if (typeof mem.peakRssMb === 'number' && typeof mem.rssMb === 'number' && mem.peakRssMb > 0) {
    const capPct = Math.round((mem.peakRssMb / TH.rssMb) * 100);
    add('ok', 'memory_peak',
      `内存：当前 rss ${mem.rssMb}MB ｜ 启动以来峰值 ${mem.peakRssMb}MB（占阈值 ${capPct}%）｜ heap 峰值 ${mem.peakHeapUsedMb ?? '?'}MB`);
  }
  if (typeof mem.peakRssMb === 'number' && mem.peakRssMb > TH.rssMb * 0.8) {
    add('warn', 'memory_peak_near_cap',
      `内存峰值 ${mem.peakRssMb}MB 已达阈值 ${TH.rssMb}MB 的 ${Math.round((mem.peakRssMb / TH.rssMb) * 100)}%（阈值按实测峰值×1.3–1.5 标定，见脚本注释）`,
      '查 engineResultCache / fengshuiCache 条目数与历史库 blob');
  }
  /**
   * B4293：**事件循环延迟**（阴宅分析等同步 CPU 段会阻塞全进程）。
   * 实测：空载 p95 14ms；5×5km 合成地形单次分析段落阻塞 613ms；台账 `analysisMs` max 40,444ms。
   * 判 WARN 不判 FAIL —— 阻塞是"性能事实"，是否可接受取决于并发与产品预期（观测不是判据）。
   */
  const el = h.eventLoop || {};
  if (typeof el.lagP95Ms === 'number' && el.samples > 0) {
    const over = el.overThreshold || 0;
    if (el.lagP95Ms > TH.eventLoopP95Ms) {
      add('warn', 'event_loop_lag',
        `事件循环 p95 ${el.lagP95Ms}ms > ${TH.eventLoopP95Ms}ms（max ${el.lagMaxMs}ms，超阈值采样 ${over}/${el.samples}）`,
        '多为阴宅同步 CPU 段（/api/fengshui/yin 未走 worker）；查 docs/evidence/_tmp_b4293_yin_event_loop.json');
    } else {
      add('ok', 'event_loop_lag',
        `事件循环 p95 ${el.lagP95Ms}ms（max ${el.lagMaxMs}ms，超阈值采样 ${over}/${el.samples}）`);
    }
  } else {
    add('na', 'event_loop_lag', '服务端未提供 eventLoop 快照（旧构建）');
  }

  if (typeof mem.rssMb === 'number' && mem.rssMb > TH.rssMb) {
    add('fail', 'rss_high', `rss ${mem.rssMb}MB > ${TH.rssMb}MB`, '查 /api/health.enginePool 与历史库 blob 是否在内存里');
  }
  if (typeof mem.heapUsedMb === 'number' && mem.heapUsedMb > TH.heapUsedMb) {
    add('fail', 'heap_high', `heapUsed ${mem.heapUsedMb}MB > ${TH.heapUsedMb}MB`);
  }
  const rssPct = typeof mem.rssMb === 'number' && typeof mem.totalMemMb === 'number' && mem.totalMemMb > 0
    ? Math.round((mem.rssMb / mem.totalMemMb) * 100) : null;
  if (rssPct !== null && rssPct > 40) {
    add('warn', 'rss_share', `rss 占宿主内存 ${rssPct}%（${mem.rssMb}/${mem.totalMemMb}MB）`);
  }

  const dem = h.demProxy || {};
  if (typeof dem.rangeCacheBytes === 'number' && dem.rangeCacheBytes > TH.rangeCacheMb * 1024 * 1024) {
    add('fail', 'range_cache_over', `rangeCache ${(dem.rangeCacheBytes / 1048576).toFixed(1)}MB > ${TH.rangeCacheMb}MB`);
  }
  /**
   * 缓存"装了但没命中"是可诊断的（B3790 三步验证）。
   *
   * B4415 —— **必须要求"缓存里确实有条目"**：`lookups>=20 && hits===0` 在"全是冷读"时也成立
   * （实测同一进程里先 22 次冷读 ⇒ 判 WARN；紧接着两次 copernicus 请求后
   *  `lookups 31 / hits 12` —— 缓存是好的）。
   * 现：只有 `rangeCacheEntries > 0` 仍 0 命中才 WARN；否则 NA（样本不足，不下结论）。
   */
  if (typeof dem.rangeCacheLookups === 'number' && dem.rangeCacheLookups >= 20 && (dem.rangeCacheHits || 0) === 0) {
    if ((dem.rangeCacheEntries || 0) > 0) {
      add('warn', 'range_cache_idle',
        `rangeCache lookups=${dem.rangeCacheLookups} 但 hits=0（条目 ${dem.rangeCacheEntries} 却从未命中）`,
        'DEM_RANGE_DEBUG=1 看逐条 hit/miss');
    } else {
      add('na', 'range_cache_idle',
        `rangeCache lookups=${dem.rangeCacheLookups} 全部是冷读（条目 0 ⇒ 还没有可命中的东西，样本不足）`);
    }
  }

  /**
   * B4724 —— **瓦片级失败冷却**（B4721）只做信息输出，不判失败：
   * 冷却是"已知必然超时的瓦片，省掉每轮 25s 白等"的正常机制；有条目说明正在生效，
   * 但若长期大量条目存在，说明该区域的 Copernicus 通道确实不可用（值得人看）。
   */
  {
    const tc = dem.tileCooldown;
    if (tc && typeof tc.entries === 'number') {
      if (tc.entries === 0) {
        add('ok', 'dem_tile_cooldown', 'DEM 瓦片冷却：无条目（没有已知必然超时的瓦片）');
      } else if (tc.entries >= 5) {
        add('warn', 'dem_tile_cooldown_many',
          `DEM 瓦片冷却条目 ${tc.entries} 个（最近一个 ${tc.nextResumeSec ?? '?'}s 后解冻）——该区域 Copernicus 通道可能不可用`,
          '看 /api/health.demProxy.tileCooldown 与 server_errors');
      } else {
        add('ok', 'dem_tile_cooldown', `DEM 瓦片冷却：${tc.entries} 个条目（生效中，最近 ${tc.nextResumeSec ?? '?'}s 后解冻）`);
      }
    }
  }

  const diskFree = diskFreeMbFromHealth(h);
  /**
   * B5065 —— 磁盘提示必须是**真能做的动作**。
   *
   * 原提示是 `npm run trim:history-full`，而本机实测 `trim_history_full` 报 `rowsTrimmed: 0`
   * （25 行、每用户 ≤3 条）⇒ **点了什么也不会发生**（B4344「指向不存在的动作」同族）。
   */
  if (typeof diskFree === 'number' && diskFree < TH.diskCriticalMb) {
    add(
      'fail',
      'disk_critical',
      `磁盘剩余 ${diskFree}MB < 严重下限 ${TH.diskCriticalMb}MB —— 写日志/历史库会失败`,
      '先量：`node scripts/audit_disk_usage.mjs`（仓库分桶 vs 卷已用）；' +
        '可安全回收：`node scripts/prune_retained_assets.mjs --apply`、`node scripts/prune_tmp_artifacts.mjs --apply`、`dist/*.map`（服务端源码映射，运行时不用）；' +
        '`npm run trim:history-full` 只对“历史库 resultFull 超量”有效（本机实测 0 行可裁）；' +
        '卷上其它数据（D:\\backup 108.7GB / baiduyundownload 47.3GB）需人工决定',
    );
  } else if (typeof diskFree === 'number' && diskFree < TH.diskFreeMb) {
    add(
      'warn',
      'disk_low',
      `磁盘剩余 ${diskFree}MB < 预警 ${TH.diskFreeMb}MB（构建硬阻断在 build 闸门 <400MB，B5064）`,
      '构建前先清：`node scripts/prune_retained_assets.mjs --apply`、`node scripts/prune_tmp_artifacts.mjs --apply`；' +
        '本机 450–570MB 属正常波动带（临时文件）—— 这正是它不该做 FAIL 的原因（B5065）',
    );
  }
  // B3842：占比提前预警（freeMb=500 的门槛只在"真的快满"时才响）
  const diskUsedPct = h?.disk?.usedPct;
  if (typeof diskUsedPct === 'number' && diskUsedPct > TH.diskUsedPct) {
    add('warn', 'disk_used_pct', `磁盘已用 ${diskUsedPct}% > ${TH.diskUsedPct}%（剩余 ${diskFree ?? '?'}MB）`,
      '先跑 `node scripts/audit_disk_usage.mjs` 比"仓库足迹 vs 卷已用"：本仓约 17GB / 卷 369GB ⇒ 若差距这么大，压力来自卷上其它数据（补充资料是用户资料，勿删）；' +
      '我们自己的增长已由 B5063 封顶（prod.log 启动轮转 + 开机 logs:retention）');
  }

  /**
   * B3853b：**"装了但从不命中"要能自己报警**（B3789 range 缓存、B3831b 命中位置、B3853 阴宅 key 三次同类）。
   * 判据：请求够多（默认 ≥20）而命中恒 0 ⇒ 值得一条 WARN（不判 FAIL：可能输入本就每次不同）。
   */
  const fsCache = h?.caches?.fengshui;
  if (fsCache && typeof fsCache.requests === 'number' && typeof fsCache.hits === 'number') {
    /**
     * B4414 —— **"占了却没用上"要先看"有没有同键重复"**。
     * 旧的 `requests>=20 && hits===0` 会把"22 次输入全不同"报成缓存问题
     * （实测同一 body 连发两次 13,725ms → 368ms，是**命中**的）。
     * 现在只有 `overwrites > 0`（同 key 被写过多次却 0 命中）才 WARN；否则记 NA（样本不足）。
     */
    const ow = typeof fsCache.overwrites === 'number' ? fsCache.overwrites : null;
    if (fsCache.requests >= TH.cacheMinReq && fsCache.hits === 0 && ow !== null && ow > 0) {
      add('warn', 'cache_no_hit',
        `风水缓存 requests=${fsCache.requests} 但 hits=0（同 key 写入 ${ow} 次，${(fsCache.bytes / 1048576).toFixed(1)}MB 占了却没用上）`,
        'FS_CACHE_DEBUG=1 重启后看 [fs-cache] 逐字段指纹，确认是"输入真变"还是"key 过度分桶"');
    } else if (fsCache.requests >= TH.cacheMinReq && fsCache.hits === 0) {
      add('na', 'cache_no_hit', `风水缓存 requests=${fsCache.requests} 但 hits=0（同 key 重复写入 ${ow ?? '未知'} 次 ⇒ 输入各不相同，样本不足，不给结论）`);
    }
  }

  // ── FAIL：worker 池崩过 / 被禁用 ──
  const pool = h.enginePool || {};
  if (pool.disabled === true) {
    add('fail', 'engine_pool_disabled', `引擎线程池已禁用（lastCrashReason=${pool.lastCrashReason ?? 'n/a'}）`);
  } else if (typeof pool.crashes === 'number' && pool.crashes > 0) {
    add('warn', 'engine_pool_crashes', `worker 崩溃 ${pool.crashes} 次（recycled=${pool.recycled ?? 0}）`);
  }
  if (typeof pool.workerMemMb === 'number' && pool.workerMemMb > TH.workerMemMb) {
    add('warn', 'worker_mem_high', `worker 内存 ${pool.workerMemMb}MB > ${TH.workerMemMb}MB`);
  }

  // ── WARN：外部通道/源（"现在不通"是通道属性，不是故障，B3766/B3769）──
  const osm = h.osmChannel || {};
  const failedUntil = osm.failedUntil || {};
  const now = Date.now();
  const deadPrefixes = Object.entries(failedUntil).filter(([, ts]) => typeof ts === 'number' && ts > now);
  if (deadPrefixes.length > 0) {
    const soonest = Math.min(...deadPrefixes.map(([, ts]) => ts));
    add('warn', 'osm_channel_dead',
      `OSM 通道冷却中：${deadPrefixes.map(([p]) => p).join('/')}（剩余 ${Math.ceil((soonest - now) / 1000)}s，已跳过 ${osm.skipped ?? 0} 次）`);
  }
  const sat = h.satelliteIndex || {};
  /**
   * B4779 —— **「还没自报」≠「源正常」**（B4778 的口径再往前一步）：
   * worker 没跑过阴宅任务时退回主线程读数（全 0），直接判 ok 会把"未知"读成"健康"。
   */
  if (sat.reported === false) {
    add('na', 'satellite_index_unreported', '卫星指数源健康：本进程还没跑过阴宅任务（worker 未自报，无法判定）');
  } else if (sat.available === false) {
    /**
     * B4779 —— **「刚抖动」与「已死很久」分开说**：常显同一句等于没信息量（B4212）。
     * `downSinceMs` 是 B4779 新增字段；旧构建没有 ⇒ 不显示时长（不臆造）。
     */
    const downMin = Number.isFinite(sat.downSinceMs) && sat.downSinceMs > 0
      // <1 分钟按秒说（否则会出现「已持续 0 分钟」这种自相矛盾的读数）
      ? `**本进程内**已持续 ${sat.downSinceMs < 60000 ? `${Math.max(1, Math.round(sat.downSinceMs / 1000))} 秒` : `${Math.round(sat.downSinceMs / 60000)} 分钟`}，`
      : '';
    /**
     * B5058 —— **下限必须写清**：`downSinceMs` 的起点是**本进程**的 `satFirstFailureAt`
     * （`satellite_index.ts` 模块级变量，重启即归零）。
     *
     * 现场：重启后 4 秒，巡检打出「已持续 4 秒」，而 NDWI 源其实**已经坏了几周** ——
     * 读者会把它读成"刚出问题"。跨进程的真实时长要看日志：`npm run audit:failing-endpoints`。
     * **不改阈值**：想做"长期不可用就降级"的方案在本部署里几乎永不触发（今天重启 20+ 次），
     * 所以正确做法是**把口径写在提示里**，而不是加一个不会响的阈值。
     */
    add('warn', 'satellite_index_down',
      `卫星指数源不可用（${downMin}连续失败 ${sat.consecutiveFailures ?? 0} 次，${Math.ceil((sat.resumeInSec ?? 0))}s 后重试）：${sat.lastReason ?? ''}`
      /**
       * B5059 —— **指向工具时必须给出"能看见这一类"的参数**。
       *
       * 实测（B5058 之后核对）：`npm run audit:failing-endpoints --days 3`（默认**排除探针**）
       * 打出「✓ 没有"失败且很慢"的端点」——因为 `/api/dem/ndwi` 全是**服务端自调用**（UA 被归为探针/自有 UA）。
       * 加 `--include-probe` 才看到真相：`GET /api/dem/ndwi n=1433 p50=1883ms 状态 400/502`。
       * ⇒ 提示里必须写 `--include-probe`，否则"要看真实时长"会把读者引到一份**看不到它**的报告上。
       */
      + '—— 时长**只算本进程**；跨进程真实时长看 `npm run audit:failing-endpoints -- --include-probe`'
      + '（服务端自调用会被默认排除）');
  }
  /**
   * B4786 —— **B4785 的退避状态此前没有读者**（健康面加了 `failStreak/cooldownMs` 却没人读）。
   * 三态：冷却中 ⇒ WARN 并给「退避到第几档 + 已省下多少请求」；无记录 ⇒ 不产出（不是 ok 噪音）。
   */
  const ovpChannel = ((h.overpassProxy || {}).failCache || {}).channel || null;
  if (ovpChannel && ovpChannel.resumeInSec > 0) {
    add('warn', 'overpass_channel_cooling',
      `Overpass 通道冷却中（退避第 ${ovpChannel.failStreak ?? 0} 档 / 本档 ${Math.round((ovpChannel.cooldownMs ?? 0) / 1000)}s，` +
      `已省下 ${ovpChannel.skipped ?? 0} 次出站，${ovpChannel.resumeInSec}s 后重试）：${ovpChannel.reason ?? ''}`);
  }
  const elev = h.elevationSource || {};
  if (elev.degraded === true) {
    add('warn', 'elevation_degraded', `高程主源降级：${elev.degradedReason ?? elev.primary ?? 'unknown'}（${elev.resumeInSec ?? 0}s 后重试，兜底 ${elev.fallback ?? '-'}）`);
  }

  // ── 瓦片：**真失败**才告警；"缓存 miss 出站成功"是健康信号（B4352 纠错）──
  const t = h.tiles || {};
  if (typeof t.total === 'number' && t.total > 0) {
    const layers = Object.entries(t.byLayer || {}).map(([name, c]) => ({ name, ...(c || {}) }));
    /**
     * B4352 —— **判据误读纠错**。
     *
     * 现场（2026-11-12 20:5x）：巡检报「瓦片上游未命中 11/27（41%）」，指向 `webst01.is.autonavi.com`，
     * 读起来像"41% 的卫星图取不到"。查实现：`upstreamMiss` 统计的是 `hit.from === 'upstream'`，
     * 即"**缓存 miss、上游出站成功（200）**"——它是**出站取图次数**，不是失败。
     * 27 次里 11 次出站 ⇒ 其实意味着**缓存命中率 59%**（健康）。
     *
     * 现口径：
     *   · 失败 = `miss404`（上游全败）+ `errors`（异常）；
     *   · `cacheMissServed`（= 旧 `upstreamMiss`）只作为**信息**输出缓存命中率，不告警。
     */
    const failTotal = layers.reduce((n, c) => n + (c.miss404 || 0) + (c.errors || 0), 0);
    const served = typeof t.cacheMissServed === 'number' ? t.cacheMissServed : (t.upstreamMiss || 0);
    if (failTotal / t.total > 0.2) {
      const worst = layers.sort((a, b) => ((b.miss404 || 0) + (b.errors || 0)) - ((a.miss404 || 0) + (a.errors || 0)))[0];
      const up = worst && worst.byUpstream ? Object.entries(worst.byUpstream).sort((a, b) => b[1] - a[1]).slice(0, 3) : [];
      add('warn', 'tiles_upstream_fail',
        `瓦片上游失败 ${failTotal}/${t.total}（${((failTotal / t.total) * 100).toFixed(0)}%）` +
        (worst ? `；最多：${worst.name}（404 ${worst.miss404 || 0} / 异常 ${worst.errors || 0}）` : '') +
        (up.length ? `（曾供图上游 ${up.map(([k, v]) => `${k}×${v}`).join(' / ')}）` : ''));
    } else if (typeof served === 'number') {
      // 只在"有出站取图"时给一行信息，避免每次巡检都多一条 noise
      add('ok', 'tiles_cache_ratio',
        `瓦片缓存命中 ${(100 * (1 - served / t.total)).toFixed(0)}%（出站取图 ${served}/${t.total}，失败 ${failTotal}）`);
    }
  }
  if (typeof t.bad400 === 'number' && t.bad400 > 0) {
    add('warn', 'tiles_bad400', `瓦片 400 × ${t.bad400}（索引/参数错误，通常是自己的契约问题）`);
  }

  // ── WARN：业务配置缺失（能自己说话就算合格，B3645）──
  if (Array.isArray(h.configWarnings) && h.configWarnings.length > 0) {
    for (const w of h.configWarnings.slice(0, 5)) add('warn', 'config_warning', String(w));
  }

  /**
   * B3812：**3D 图层自证**（最近一次上报）。三条判据：
   *  - 从未上报 / 超过 PATROL_SELFCHECK_MAX_AGE_H（默认 168h）⇒ WARN（"没人验过图层是否画出来"）；
   *  - 上报结果 `ok === false` ⇒ WARN（`emptyIntended`/`subEmpty` 非空，preflight 会拦，但线上也可能已部署旧版）；
   *  - 上报里有 pageErrors>0 ⇒ WARN。
   * 注意：**不判 FAIL**——自证失败说明"图层画错"，而站点本身仍可用（与"降级 ≠ 故障"同口径）。
   */
  const sc = h.selfCheck3d || {};
  const maxAgeH = Number(process.env.PATROL_SELFCHECK_MAX_AGE_H || 168);
  if (!sc.at) {
    /**
     * B4315 —— **新进程的"从未上报"不该报警**。
     *
     * 结构原因：`smoke_prod` 把 3D 探针指向**它自己的临时实例**（`PROBE_BASE: BASE`），
     * 生产进程要收到上报，只有"有人手动对 :3000 跑一次探针"。
     * 于是**每次 restart 之后**这条都会 WARN —— 而它描述的其实是"我刚重启，还没人跑过探针"，
     * 不是缺陷。宽限期内判 NA，超过宽限期仍从未上报才 WARN（那才是"这个进程活了很久没人验过"）。
     */
    const graceMin = Number(process.env.PATROL_SELFCHECK_GRACE_MIN || 60);
    const uptimeMin = Math.round(Number(h.uptime ?? 0) / 60);
    if (Number.isFinite(graceMin) && uptimeMin < graceMin) {
      add('na', 'selfcheck3d_pending',
        `本进程启动 ${uptimeMin} 分钟，尚无 3D 自证上报（宽限期 ${graceMin} 分钟；要提前验：node scripts/probe_yin3d_layer_stats.mjs）`);
    } else {
      add('warn', 'selfcheck3d_never', `从未收到 3D 图层自证上报（已运行 ${uptimeMin} 分钟；跑一次探针即可）`);
  }

  /**
   * B4904 —— **`probe:panels` 多久没跑**（B4315 `selfcheck3d_never` 的同族）。
   *
   * 由来：`probe:panels` 7 项是**手动**入口（B4903 已把其中 2 项接进冒烟，但另外 5 项仍是手动）。
   * 没有"最后运行时间"就没人能回答"面板复检已经 N 天没做"。
   *
   * 判据三态（**不判 FAIL**：手动步骤，缺席不等于故障）：
   * - 文件不存在 ⇒ NA（从未跑过）
   * - `at` 超过 `PATROL_PANELS_MAX_AGE_H`（默认 **336h = 14 天**）⇒ WARN
   * - 最近一次有 `failed` ⇒ WARN（比"过期"更紧急）
   */
  try {
    const { readFile: _rf } = await import('node:fs/promises');
    const panelsPath = process.env.PATROL_PANELS_LAST_RUN || 'docs/evidence/_panels_last_run.json';
    let last = null;
    try { last = JSON.parse(await _rf(panelsPath, 'utf8')); } catch { last = null; }
    if (!last || !last.at) {
      add('na', 'panels_never', `从未跑过 ${'`npm run probe:panels`'}（手动入口，缺席不等于故障；要跑一次：npm run probe:panels）`);
    } else {
      const ageH = Math.round((Date.now() - Date.parse(last.at)) / 3_600_000);
      const maxAgeH = Number(process.env.PATROL_PANELS_MAX_AGE_H || 336);
      if (Array.isArray(last.failed) && last.failed.length > 0) {
        add('warn', 'panels_red', `最近一次 probe:panels 有失败：${last.failed.join(',')}（${ageH}h 前）`);
      } else if (Number.isFinite(ageH) && ageH > maxAgeH) {
        add('warn', 'panels_stale', `probe:panels 已 ${ageH}h 未跑（阈值 ${maxAgeH}h；要跑一次：npm run probe:panels）`);
      } else {
        add('ok', 'panels_fresh', `probe:panels ${ageH}h 前 ${last.passed}/${last.total} 通过`);
      }
    }
  } catch { /* 巡检不能因此失败 */
    }
  } else {
    const ageH = Math.round((sc.ageSec ?? 0) / 3600);
    if (ageH > maxAgeH) {
      add('warn', 'selfcheck3d_stale', `3D 图层自证已 ${ageH}h 未更新（阈值 ${maxAgeH}h）`);
    }
    if (sc.ok === false) {
      add('warn', 'selfcheck3d_red',
        `最近一次 3D 自证为红：empty=[${(sc.empty ?? []).join(',')}] subEmpty=[${(sc.subEmpty ?? []).join(',')}]`);
    }
    if (typeof sc.pageErrors === 'number' && sc.pageErrors > 0) {
      add('warn', 'selfcheck3d_pageerror', `3D 自证页面上报 pageErrors=${sc.pageErrors}`);
    }
    /**
     * B4357 —— **"自证通过"不等于"该画的画出来了"**。
     *
     * 现场（2026-11-13）：`ok:true / empty [] / subEmpty []` 全绿，但 `waterRenderPaths` 只有 **1**（基线 82）
     * —— 因为那次分析的水系查询命中了负缓存（B4356）。级的"空/不空"判据抓不到"数量塌了"。
     *
     * 判据（用同一份 counters，不另造口径）：
     *   · `waterOsmBodies > 0 && waterRenderPaths === 0` ⇒ **有输入却一条没画** ⇒ WARN；
     *   · `landmarksUntyped > 0` ⇒ 有对象没命名（B3822 的闸门口径）⇒ WARN；
     *   · 其余只输出一行信息（water/objects），让"数量"在每次巡检里被看见一次。
     */
    const c = sc.counters || {};
    // B4588：OSM 水体被上限丢弃时**必须可见**（西湖实测 62 条而旧上限 20 ⇒ 42 条静默不见）
    if (typeof c.waterOsmDropped === 'number' && c.waterOsmDropped > 0) {
      warns.push({ code: 'selfcheck3d_water_dropped', msg: `3D 自证：OSM 水体有 ${c.waterOsmDropped} 条因上限未绘制（上限 120）` });
    }
    // B4589：车行道路被上限丢弃时要可见（西湖 461 条 vs 旧上限 30）
    if (typeof c.depressionBasinsDropped === 'number' && c.depressionBasinsDropped > 0) {
      warns.push({ code: 'selfcheck3d_basins_dropped', msg: `3D 自证：洼地有 ${c.depressionBasinsDropped} 个因上限未绘制（上限 60）` });
    }
    if (typeof c.roadsVehicleDropped === 'number' && c.roadsVehicleDropped > 0) {
      warns.push({ code: 'selfcheck3d_roads_dropped', msg: `3D 自证：车行道路有 ${c.roadsVehicleDropped} 条因上限未绘制（上限 400）` });
    }
    if (typeof c.waterOsmBodies === 'number' && c.waterOsmBodies > 0 && c.waterRenderPaths === 0) {
      add('warn', 'selfcheck3d_water_missing',
        `3D 自证：OSM 水体 ${c.waterOsmBodies} 条输入，但 waterRenderPaths=0（该画的一条没画）`);
    }
    // B4718：开帐兜底（3D）——有输入却 0 环 ⇒ WARN
    if (typeof c.kaizhangPointsIn === 'number' && c.kaizhangPointsIn > 0 && !(c.kaizhangRings > 0)) {
      add('warn', 'selfcheck3d_kaizhang_missing',
        `3D 自证：开帐点 ${c.kaizhangPointsIn} 处输入，但 kaizhangRings=${c.kaizhangRings ?? '-'}（该画的没画）`);
    }
    // B4677：普查后补齐的三对"输入 vs 画出"（B4676 同口径）
    if (typeof c.roadsTrailIn === 'number' && c.roadsTrailIn > 0 && !(c.roadsTrailKept > 0)) {
      add('warn', 'selfcheck3d_trails_missing',
        `3D 自证：步道 ${c.roadsTrailIn} 条输入，但 roadsTrailKept=${c.roadsTrailKept ?? '-'}（该画的没画）`);
    }
    if (typeof c.roadsVehicleIn === 'number' && c.roadsVehicleIn > 0 && !(c.roadsVehicleMeshes > 0)) {
      add('warn', 'selfcheck3d_roads_missing',
        `3D 自证：车行道 ${c.roadsVehicleIn} 条输入，但 roadsVehicleMeshes=${c.roadsVehicleMeshes ?? '-'}（缎带一个没画）`);
    }
    if (typeof c.osmBuildingsIn === 'number' && c.osmBuildingsIn > 0 && !(c.osmBuildingsDrawn > 0)) {
      add('warn', 'selfcheck3d_buildings_missing',
        `3D 自证：OSM 建筑 ${c.osmBuildingsIn} 条输入，但 osmBuildingsDrawn=${c.osmBuildingsDrawn ?? '-'}（该画的没画）`);
    }
    // B4676：脊/谷带与洼地——"有输入却 0 画出"必须能被看见（白名单此前没有这三个键）
    if (typeof c.ridgeValleyRidgesIn === 'number' && c.ridgeValleyRidgesIn > 0 && !(c.ridgeValleyRidges > 0)) {
      add('warn', 'selfcheck3d_ridges_missing',
        `3D 自证：脊骨架 ${c.ridgeValleyRidgesIn} 条输入，但 ridgeValleyRidges=${c.ridgeValleyRidges ?? '-'}（该画的没画）`);
    }
    if (typeof c.ridgeValleyValleysIn === 'number' && c.ridgeValleyValleysIn > 0 && !(c.ridgeValleyValleys > 0)) {
      add('warn', 'selfcheck3d_valleys_missing',
        `3D 自证：谷骨架 ${c.ridgeValleyValleysIn} 条输入，但 ridgeValleyValleys=${c.ridgeValleyValleys ?? '-'}（该画的没画）`);
    }
    if (typeof c.depressionBasinsIn === 'number' && c.depressionBasinsIn > 0 && !(c.depressionWaterMeshes > 0)) {
      add('warn', 'selfcheck3d_depression_missing',
        `3D 自证：洼地盆地 ${c.depressionBasinsIn} 处输入，但 depressionWaterMeshes=${c.depressionWaterMeshes ?? '-'}（水面一个没画）`);
    }
    // B4377：形家层"有输入却没画"（B4372/B4374 两次栽在这层的空白上，必须可观测）
    if (typeof c.xingjiaInputs === 'number' && c.xingjiaInputs > 0 && !(c.xingjiaDrawn > 0)) {
      add('warn', 'selfcheck3d_xingjia_missing',
        `3D 自证：形家要素 ${c.xingjiaInputs} 条输入，但 xingjiaDrawn=${c.xingjiaDrawn ?? '-'}（该画的没画）`);
    }
    // B4378：**风尾迹整路为空**（水有、风 0）⇒ 多半是 `windField` 数据没进来（用户反馈的正是"风的粒子"）
    if (typeof c.flowTrailWaterParticles === 'number' && c.flowTrailWaterParticles > 0
        && c.flowTrailWindParticles === 0) {
      add('warn', 'selfcheck3d_wind_trails_missing',
        `3D 自证：水尾迹 ${c.flowTrailWaterParticles} 个粒子，但风尾迹 0 个（风场数据可能缺失）`);
    }
    if (typeof c.landmarksUntyped === 'number' && c.landmarksUntyped > 0) {
      add('warn', 'selfcheck3d_untyped', `3D 自证：landmarksUntyped=${c.landmarksUntyped}（有对象没命名，B3822 口径）`);
    }
    if (typeof c.waterRenderPaths === 'number' || typeof c.totalObjects === 'number'
        || typeof c.xingjiaDrawn === 'number' || typeof c.flowTrailWaterParticles === 'number') {
      add('ok', 'selfcheck3d_counters',
        `3D 层内计数：water ${c.waterRenderPaths ?? '-'}（osm ${c.waterOsmBodies ?? '-'} / 推演 ${c.waterInferredBands ?? '-'}）`
        + ` ｜ 水文 ${c.hydrologyRibbons ?? '-'} 条 ｜ 形家 ${c.xingjiaDrawn ?? '-'}/${c.xingjiaInputs ?? '-'}`
        + ` ｜ 尾迹 水${c.flowTrailWaterParticles ?? '-'}/风${c.flowTrailWindParticles ?? '-'}`
        + ` ｜ 脊谷 ${c.ridgeValleyRidges ?? '-'}/${c.ridgeValleyRidgesIn ?? '-'}·${c.ridgeValleyValleys ?? '-'}/${c.ridgeValleyValleysIn ?? '-'}`
        + ` ｜ 洼地 ${c.depressionWaterMeshes ?? '-'}/${c.depressionBasinsIn ?? '-'}`
        + ` ｜ 路 车${c.roadsVehicleMeshes ?? '-'}/${c.roadsVehicleIn ?? '-'}·步${c.roadsTrailKept ?? '-'}/${c.roadsTrailIn ?? '-'}`
        + ` ｜ 建筑 ${c.osmBuildingsDrawn ?? '-'}/${c.osmBuildingsIn ?? '-'} ｜ 对象 ${c.totalObjects ?? '-'}`);
    }
    /**
     * B4744 —— **占位标记也进巡检**（census 式：不写死键名，扫 `*UnresolvedMarks`）。
     * 它们本身不是缺陷（判据不成立/不适用），但**数量异常多**说明"判据在所有地块上都不成立"，
     * 那是需要人看的事（例如 DEM 精度不足导致枝脚/朝案全线落空）。
     */
    {
      const keys = Object.keys(c).filter((k) => /UnresolvedMarks$/.test(k));
      if (keys.length > 0) {
        const total = keys.reduce((a, k) => a + (Number(c[k]) || 0), 0);
        const parts = keys.map((k) => `${k.replace(/UnresolvedMarks$/, '')} ${c[k]}`).join(' ｜ ');
        if (total > 5) {
          add('warn', 'selfcheck3d_placeholders_many',
            `3D 占位标记 ${total} 个（${parts}）——可能"判据在所有地块上都不成立"，值得核查 DEM 精度/门限`,
            '看 docs/交接_20261118_B4723-B4739.md 的空层三分类');
        } else {
          add('ok', 'selfcheck3d_placeholders', `3D 占位标记 ${total} 个（${parts}）`);
        }
      }
    }
    // B3852：性能也进巡检（阈值来自实测标定，不是拍脑袋）
    if (typeof sc.buildTotalMs === 'number' && sc.buildTotalMs > TH.build3dMs) {
      add('warn', 'selfcheck3d_slow', `3D 重建合计 ${sc.buildTotalMs}ms > ${TH.build3dMs}ms`, '看 getLayerStats().buildMs 分解');
    }
    if (sc.ok === true) {
      add('ok', 'selfcheck3d_ok', `3D 图层自证：${ageH}h 前通过（build=${sc.buildId ?? 'n/a'}）`);
    }
  }

  /**
   * B4233 — **星历缓存命中率**（"装了但从没命中"最难发现的一类）。
   *
   * `calculateMonthlyTriggers` 每张盘要算 **972 个 JD**（81 年 × 12 中气）：冷 2,666ms / 暖 ~10ms，
   * 也就是说这两级缓存直接决定 `/api/calculate` 是 3s 还是 6s。判据同 B3853b：
   * **有量（misses ≥ 20）而命中恒 0** ⇒ WARN（可能被容量/键口径打穿，或新实例刚起）。
   * 容量逼近上限（>90%）也 WARN —— 一旦淘汰 972 个 JD 就会退化成"每张盘都重算"。
   */
  /**
   * B4233b — **优先读 worker 自报的那份**。
   * 引擎跑在 worker 线程（独立模块实例），主线程的星历缓存永远是 `size 0 / hits 0`；
   * 直接拿主线程的数去判"从未命中"会得出**恒 0 的假读数**（B4228 同型）。
   */
  const ephRaw = h.caches?.ephemeris;
  const eph = (ephRaw && ephRaw.worker) ? ephRaw.worker : ephRaw;
  if (eph && typeof eph.orbital === 'object' && eph.orbital) {
    for (const [name, st] of Object.entries({ orbital: eph.orbital, analytical: eph.analytical })) {
      // B4309：判据抽成纯函数（三态；样本不足不给结论；两种缓存的风险说明分开）
      const v = classifyEphemerisCache(st, name);
      if (v.level === 'warn') add('warn', v.code, v.detail);
      else if (v.level === 'na') add('na', v.code, v.detail);
      else add('ok', v.code, v.detail);
    }
  }

  /**
   * B4311 —— 阴宅 worker 是否真在干活（B4310 的观测面）。
   */
  {
    const v = classifyYinWorker(h.yinWorker);
    if (v.level === 'warn') add('warn', v.code, v.detail);
    else if (v.level === 'na') add('na', v.code, v.detail);
    else add('ok', v.code, v.detail);
  }

  /**
   * B3826：**缓存占用**（`bytes / maxBytes / evicted`）。
   * 判据：占用超过 `PATROL_CACHE_BYTES_PCT`（默认 80%）⇒ WARN；有淘汰说明上限真的在生效（正常，但要能看见）。
   */
  const caches = h.caches || {};
  const cachePct = Number(process.env.PATROL_CACHE_BYTES_PCT || 80);
  for (const [name, st] of Object.entries(caches)) {
    if (!st || typeof st.bytes !== 'number') continue;
    const mb = Math.round(st.bytes / 1048576);
    const capMb = typeof st.maxBytes === 'number' && st.maxBytes > 0 ? Math.round(st.maxBytes / 1048576) : 0;
    const hitPct = st.requests > 0 ? Math.round((st.hits / st.requests) * 100) : 0;
    const pct = capMb > 0 ? Math.round((mb / capMb) * 100) : 0;
    if (capMb > 0 && pct > cachePct) {
      add('warn', 'cache_bytes_high', `缓存 ${name} 占用 ${mb}MB（上限 ${capMb}MB，${pct}%）hits/req ${st.hits}/${st.requests}（${hitPct}%）`);
      const ku = classifyCacheHits(st, name);
      if (ku.level === 'warn') add('warn', ku.code, ku.detail);
    } else {
      // B4314：命中率 0% 要分清"没有重复请求"与"键不稳定"（`size` 由 stats() 提供）
      const v = classifyCacheHits(st, name);
      const sizeLine = `占用 ${mb}${capMb ? `/${capMb}` : ''}MB；`;
      // B4314：三态要**原样映射**（首版把 warn 落进了 ok 分支，输出成 `✓ [cache_key_unstable]`）
      if (v.level === 'warn') add('warn', v.code, sizeLine + v.detail);
      else if (v.level === 'na') add('na', v.code, sizeLine + v.detail);
      else add('ok', v.code, sizeLine + v.detail);
    }
  }

  /**
   * B4202 — **AI 上游"配了但用不了"也要进巡检**（用户反馈驱动的观测补齐）。
   *
   * 原有判据只看 `configured === false`（没配），而现场是 `configured:true` + **`ready:false`**
   * （免费视觉模型每日需签到，HTTP 402）—— 这种情况巡检**一句话都不说**。
   * 现在分三态：未配置（可选能力，warn 保留原义）／配置了但不可用（**这是要人动手的**）／就绪。
   * **不判 FAIL**：AI 是可选增强，主流程不受影响（与"降级 ≠ 故障"同口径）。
   */
  const ai = h.aiLlm || {};
  if (ai.configured === false) {
    add('warn', 'llm_not_configured', 'AI 未配置（AI 阐释会降级）');
  } else if (ai.ready === false) {
    const st = ai.lastFailureStatus ?? 'n/a';
    const why = ai.lastFailureReason ? `：${ai.lastFailureReason}` : '';
    add('warn', 'ai_llm_not_ready', `AI 文本通道不可用（最近失败 HTTP ${st}${why}）`,
      st === 402 ? '免费模型需每日签到：到 apinex.bond 签到后重试' : undefined);
  } else if (ai.ready === true) {
    /**
     * B5053 —— **"配了 + 没记录失败" ≠ "验证过可用"**。
     *
     * 现场：新进程刚起时 `aiLlm = {configured:true, ready:true, lastSuccessAt:null, lastFailureAt:null}`，
     * 巡检直接打 `✓ AI 文本通道就绪` —— 而首次调用很可能 402（免费模型每日需签到）。
     * ⇒ 与 B4983（`satelliteIndex.reported:false` 必须判 NA）同一条：**未测不许报绿**。
     */
    const neverTried = ai.lastSuccessAt == null && ai.lastFailureAt == null;
    if (neverTried) {
      /**
       * **B5148**：光说"首次调用可能 402"不够 —— 本机 2026-11-27 实测 **8 个候选组合全部不可用**：
       *   primary `free/gemini-3.8-flash` → **402**（需订阅）
       *   ExperientialLabs（无 key）→ **401**
       *   apinex 3 个模型 → **402**（需充 $5）
       *   xkiro `mistralai/ministral-14b` → **404**（模型已不存在）
       * ⇒ `可用组合 0/8`，AI 对话/阐释/审计实质**全部不可用**（每个请求最终 503 model_missing）。
       * 巡检不能出站 8 次（每次 ~5s），所以**指到那条一次跑完的命令**，并说明"0/8 是什么意思"。
       */
      add('na', 'ai_llm_unverified',
        `AI 文本通道已配置（${ai.provider}/${ai.model}），但本进程**尚未调用过** ⇒ 无法判定；`
        + `要看通道到底能不能用：\`npm run check:llm-endpoints\`（逐个候选出站一次，报出可用组合 N/M；`
        + `本机 2026-11-27 实测 **0/13**（2 个模型名已被上游下架：free/gpt-5.6-luna / mistralai/ministral-14b）`
        + ` —— 402 订阅/充值 + 401 缺 key + 404 模型名失效；`
        + `**怎么变成可判定**：apinex.bond 签到/充值后正常调用一次，成功一次本项自动转为 ok）`);
    } else if (ai.lastSuccessAt != null) {
      add('ok', 'ai_llm_ready', `AI 文本通道就绪（${ai.provider}/${ai.model}）`);
    } else {
      /**
       * **B5167 —— 只有失败记录时必须报"不可用"，不能报"就绪"。**
       *
       * 现场（本机）：`lastSuccessAt=null` 而 `lastFailureAt` 有值（我打过的 chat 全 503），
       * 原判据 `neverTried = 两个都空` ⇒ 落进 else ⇒ 打出 **`✓ AI 文本通道就绪`** ——
       * 一个 0/13 可用、每次请求 503 的通道被报成"就绪"。这是 B5053「未测不许报绿」的镜像：
       * **测过并且失败了，更不许报绿**。
       */
      const st = ai.lastFailureStatus ?? "n/a";
      add('warn', 'ai_llm_not_ready',
        `AI 文本通道最近一次调用失败（HTTP ${st}）：${ai.lastFailureReason ?? "原因未记录"} —— `
        + "看全量候选：`npm run check:llm-endpoints`");
    }
  }
  /**
   * B4203 — **视觉通道单独报**（B4201 时两者共用一个状态 ⇒ 视觉 402 会误报"AI 全挂"）。
   * 实测：文本 `/api/chat` 200/11.7s 可用，而视觉 `/api/vision/assist` 402 ⇒ 必须分开。
   * 视觉不可用时**只影响"AI 视觉辅助"这个可选增强**，不影响 AI 阐释/对话。
   */
  if (ai.configured === true && ai.visionReady === false) {
    const vst = ai.visionLastFailureStatus ?? 'n/a';
    const vwhy = ai.visionLastFailureReason ? `：${ai.visionLastFailureReason}` : '';
    add('warn', 'ai_vision_not_ready', `AI 视觉通道不可用（最近失败 HTTP ${vst}${vwhy}）`,
      vst === 402 ? '免费视觉模型需每日签到：到 apinex.bond 签到后重试（文本 AI 不受影响）' : undefined);
  }

  /**
   * B4213 — **阴宅慢请求台账要有自动读者**（否则 B4210 只是"多了一个没人看的文件"）。
   *
   * AGENTS 的老口径：**"没有读者的观测等于没有观测"**（B3791 就是这么把 `/api/health` 接进巡检的）。
   * B4210 把 `details.osmTimings` 落成了 `server/data/yin_perf-*.jsonl`，但只有手工 `npm run logs:yin-perf` 会读。
   *
   * 判据（三态，全部可调）：
   *  - 近 24h **真实用户**（非探针）样本 < `PATROL_YIN_MIN_SAMPLES` ⇒ **NA**（样本不够，不给结论）；
   *  - p90 > `PATROL_YIN_P90_MS`（默认 20s）⇒ **WARN**，并直接指出**最大的一段**（这才是能动手的地方）；
   *  - 否则 ⇒ OK（顺带把 p50/p90 打出来，形成基线）。
   * **不判 FAIL**：慢不等于坏（与"降级 ≠ 故障"同口径）；而且 `p50 177ms` 说明大部分请求是被缓存接住的。
   */
  try {
    const perfDir = process.env.YIN_PERF_DIR || path.resolve(process.cwd(), 'server', 'data');
    const nowMs = Date.now();
    const rows = [];
    if (fs.existsSync(perfDir)) {
      for (const name of fs.readdirSync(perfDir)) {
        if (!/^yin_perf-\d+\.jsonl$/.test(name)) continue;
        const p = path.join(perfDir, name);
        let st;
        try { st = fs.statSync(p); } catch { continue; }
        // 只看近 24h 内更新过的文件（按日轮转 ⇒ 最多两天）
        if (nowMs - st.mtimeMs > 36 * 3600_000) continue;
        for (const line of fs.readFileSync(p, 'utf8').split('\n')) {
          if (!line.trim()) continue;
          try {
            const r = JSON.parse(line);
            if (r?.probe) continue;                       // 探针稀释分母（B4171 的教训）
            if (typeof r?.totalMs !== 'number') continue;
            if (nowMs - Number(r.ts) > 24 * 3600_000) continue;
            rows.push(r);
          } catch { /* 坏行跳过 */ }
        }
      }
    }
    const pct = (arr, f) => {
      const s2 = [...arr].sort((a, b) => a - b);
      return s2[Math.min(s2.length - 1, Math.max(0, Math.floor((s2.length - 1) * f)))];
    };
    /**
     * B4223 — **按"用户等待"报警，而不是按服务端耗时**。
     * 实测：客户端 7,530ms / 服务端 1,402ms ⇒ 只看服务端会永远不报警。
     * 优先用 `client.effectiveMs`（浏览器上报），没有该字段时才退回服务端 `totalMs`（老数据）。
     */
    const waitOf = (r) => (typeof r?.client?.effectiveMs === 'number' ? r.client.effectiveMs : r.totalMs);
    if (rows.length < TH.yinMinSamples) {
      add('na', 'yin_slow_insufficient',
        `阴宅慢请求样本 ${rows.length} 条（< ${TH.yinMinSamples}，近 24h 真实用户）——样本不足，不给结论`);
    } else {
      const totals = rows.map(waitOf).filter((x) => typeof x === 'number');
      const p50 = Math.round(pct(totals, 0.5));
      const p90 = Math.round(pct(totals, 0.9));
      /**
       * B4315 —— **"最大一段"必须包含浏览器侧预取**。
       *
       * 现场：`p90 20,426ms`，而"最大一段 analysisMs 666ms" —— 读者会以为"分析很快但整体很慢"，
       * 却看不出**慢在浏览器取数**（B4305 起台账已有 `client.prefetchParts`：water/roads/bridgeTower 各自耗时）。
       * 把 `prefetchMs` 与三件套的 p50 一并纳入，提示才可动作（"是 roads 拖的"→ 去查 Overpass 通道）。
       */
      const segs = ['demMs', 'terrainMs', 'osmMs', 'analysisMs', 'earlyWaterMs', 'wall'];
      let top = null;
      for (const k of segs) {
        const v = rows.map((r) => r?.breakdown?.[k]).filter((x) => typeof x === 'number');
        if (!v.length) continue;
        const m = pct(v, 0.5);
        if (!top || m > top.p50) top = { k, p50: Math.round(m) };
      }
      const prefetchVals = rows.map((r) => r?.client?.prefetchMs).filter((x) => typeof x === 'number');
      const prefetchP50 = prefetchVals.length ? Math.round(pct(prefetchVals, 0.5)) : null;
      let slowPart = null;
      for (const k of ['waterMs', 'roadsMs', 'bridgeTowerMs']) {
        const v = rows.map((r) => r?.client?.prefetchParts?.[k]).filter((x) => typeof x === 'number');
        if (!v.length) continue;
        const m = pct(v, 0.5);
        if (!slowPart || m > slowPart.p50) slowPart = { k, p50: Math.round(m) };
      }
      // 用户等待里更"贵"的那一段（预取 vs 服务端任一分段）
      const topDesc = prefetchP50 !== null && prefetchP50 > (top?.p50 ?? -1)
        ? `浏览器预取 prefetchMs ${prefetchP50}ms${slowPart ? `（其中 ${slowPart.k.replace('Ms', '')} ${slowPart.p50}ms）` : ''}`
        : (top ? `${top.k} ${top.p50}ms` : 'n/a');
      const degraded = rows.filter((r) => r.osmDegraded === true).length;
      if (p90 > TH.yinP90Ms) {
        add('warn', 'yin_slow_p90',
          `阴宅**用户等待** p90 ${p90}ms > ${TH.yinP90Ms}ms（n=${rows.length}，p50 ${p50}ms）`
          + `｜最大一段 ${topDesc}｜降级 ${degraded}/${rows.length}`,
          '看 `npm run logs:yin-perf -- --real-only` 的逐段分解（大头通常在取数，不在计算）');
      } else {
        add('ok', 'yin_slow_p90',
          `阴宅**用户等待** p90 ${p90}ms ≤ ${TH.yinP90Ms}ms（n=${rows.length}，p50 ${p50}ms，最大一段 ${topDesc}）`);
      }
    }
  } catch (e) {
    add('na', 'yin_slow_unavailable', `阴宅慢请求台账读取失败：${String(e?.message ?? e).slice(0, 80)}`);
  }

  /**
   * B5112 —— **公网可达性进巡检**。
   *
   * 痛点（2026-11-26 实测）：站点公网 521 已经持续多轮，而 `patrol:health` **一次都没报** ——
   * 它只查本机 `/api/health`。而"用户打不开站点"恰恰是最该被每天看见的那件事。
   *
   * 分级（刻意用 **warn** 而不是 fail）：521 是**运维/隧道侧**的事，不是代码坏了；
   * `fail` 留给"跑旧代码/内存越界"这类代码侧问题，否则两类混在一起，"fail 0"就失去含义了。
   */
  const publicUrl = process.env.PATROL_PUBLIC_URL || 'https://xm365.top/api/health';
  if (process.env.PATROL_SKIP_PUBLIC === '1') {
    add('na', 'public_skipped', '按 PATROL_SKIP_PUBLIC=1 跳过了公网探测');
  } else {
    const proxyEnv = process.env.HTTPS_PROXY || process.env.https_proxy || process.env.HTTP_PROXY || process.env.http_proxy;
    if (proxyEnv) {
      try {
        const undici = await import('undici');
        const noProxy = [process.env.NO_PROXY || process.env.no_proxy || '', 'localhost', '127.0.0.1', '::1'].filter(Boolean).join(',');
        undici.setGlobalDispatcher(new undici.EnvHttpProxyAgent({ noProxy }));
      } catch { /* 代理初始化失败就直连（不阻断巡检） */ }
    }
    try {
      const pr = await fetch(publicUrl, { signal: AbortSignal.timeout(10_000) });
      const cfPop = (() => {
        const m = /-([A-Z]{3})$/.exec(String(pr.headers.get('cf-ray') || '').trim());
        return m ? m[1] : null;
      })();
      if (pr.status === 200) {
        add('ok', 'public_reachable', `公网 ${publicUrl} → 200${cfPop ? `（CF-RAY POP ${cfPop}）` : ''}`);
      } else if ([520, 521, 522, 523, 524].includes(pr.status)) {
        add('warn', 'public_unreachable_cf',
          `公网 ${publicUrl} → HTTP ${pr.status}（Cloudflare「源站不可达」，**不是应用返回的**；本地 /api/health 正常）`,
          '管理员 `Restart-Service Cloudflared`；仍红就在 Cloudflare 面板看该 hostname 的 connector 是否在线/隧道目标是否被改');
      } else {
        add('warn', 'public_unreachable', `公网 ${publicUrl} → HTTP ${pr.status}`,
          '先用 curl 对照：`www.cloudflare.com` 通不通（区分“出网坏了”与“只有隧道坏了”）');
      }
    } catch (e) {
      add('warn', 'public_unreachable',
        `公网 ${publicUrl} 不可达：${String(e?.message || e).slice(0, 100)}`,
        '先对照 `https://www.cloudflare.com/cdn-cgi/trace`：通 ⇒ 问题在隧道侧；不通 ⇒ 修出网/代理');
    }
  }

  /**
   * B5130 —— **历史库 `resultFull` 体积进巡检**。
   *
   * 现场：`server/data/history_full/` 现 **22 个文件 / 493MB**（每保存一张盘约 +20MB），
   * 而巡检此前只报 rows/blobs/problems、**不报体积** —— 卷上最大的可控增长项反而看不见。
   * 阈值是**用量型**（默认 800MB），不是"几天没裁就红"那种时间炸弹（B5065 的教训）。
   * 提示给的动作是**真有效的**：先看分桶，再决定是否 `trim`（B5065：不要把 no-op 写成建议）。
   */
  try {
    const histDir = process.env.HISTORY_FULL_DIR || path.resolve('server', 'data', 'history_full');
    let bytes = 0;
    let files = 0;
    if (fs.existsSync(histDir)) {
      for (const n of fs.readdirSync(histDir)) {
        const st = fs.statSync(path.join(histDir, n));
        if (st.isFile()) { bytes += st.size; files += 1; }
      }
    }
    /**
     * **B5231 —— 历史相关的"备份 gz"也要算：它们和 history_full 是同一批数据的不同形态。**
     *
     * 实测（2026-11-28）：`server/data/history_data.json.bak.gz` 15.5MB +
     * `history_data.json.pre-external-*.gz` 14.5MB + `history_data.pre-restore.gz` 12.0MB = **42MB**，
     * 而 `history_size` 只数 `history_full/`（532MB）⇒ 报告值**少 42MB**（B5230 同族：搬家/备份没算）。
     */
    let backupBytes = 0;
    let backupFiles = 0;
    try {
      /**
       * **B5236**：备份目录必须跟着 `HISTORY_FULL_DIR` 走（不要写死 `server/data`）。
       * 实测后果：测试把 history 指到临时目录（30MB），本行仍去扫真实的 `server/data`，
       * 把 42MB 备份加进来 ⇒ 明细变 72MB、断言 /30MB/ 红。**"读数来自另一个目录"是最难发现的一类假红。**
       */
      const dataDir =
        process.env.HISTORY_BACKUP_DIR ||
        (process.env.HISTORY_FULL_DIR
          ? path.dirname(path.resolve(process.env.HISTORY_FULL_DIR))
          : path.resolve('server', 'data'));
      for (const n of fs.readdirSync(dataDir)) {
        if (!/^history_data.*\.gz$/.test(n)) continue;   // 只认 .gz（B5231）
        const st = fs.statSync(path.join(dataDir, n));
        if (!st.isFile()) continue;
        backupBytes += st.size;
        backupFiles += 1;
      }
    } catch { /* 没有备份 */ }
    bytes += backupBytes;
    files += backupFiles;
    const mb = Math.round(bytes / (1024 * 1024));
    if (mb > TH.historyMb) {
      add('warn', 'history_large',
        `历史库 resultFull ${mb}MB / ${files} 个文件（**含备份 gz ${Math.round(backupBytes / (1024 * 1024))}MB**）> ${TH.historyMb}MB（每保存一张盘约 +20MB）`,
        '先量分桶：`node scripts/audit_disk_usage.mjs`；确需裁时 `npm run trim:history-full`（按用户保留最近 N 条）');
    } else {
      add('ok', 'history_size', `历史库 resultFull ${mb}MB / ${files} 个文件（含备份 gz ${Math.round(backupBytes / (1024 * 1024))}MB）≤ ${TH.historyMb}MB`);
    }
  } catch (e) {
    add('na', 'history_size_unavailable', `历史库体积读取失败：${String(e?.message ?? e).slice(0, 80)}`);
  }


  /**
   * **B5172 —— 行为日志体积也要进巡检。**
   *
   * 现场（2026-11-27）：`user_activity-*.jsonl` **8 天 110.8MB（≈14MB/天）**，
   * 而 `scripts/log_retention.mjs`（B3594，默认 dry-run）**没接进任何门禁、也没排程** ⇒
   * 「有工具没人跑」（B5131/B5132 同族），一年后就是 5GB。
   * `history_size`（B5130）只覆盖 `history_full`，不含这些行为日志。
   * 阈值是**用量型**（不是时间型）：超了先给 dry-run 命令，不自动删。
   */
  try {
    const logDir = path.resolve('server', 'data');
    let logBytes = 0;
    let logFiles = 0;
    for (const n of fs.readdirSync(logDir)) {
      if (!/^(user_activity|chat_log|client_errors|server_errors|yin_perf)-[0-9]{8}.jsonl$/.test(n)) continue;
      const st = fs.statSync(path.join(logDir, n));
      if (!st.isFile()) continue;
      logBytes += st.size;
      logFiles += 1;
    }
    /**
     * **B5230 —— 压缩只是搬家，不是删除：`log-archive/*.gz` 必须一起算。**
     *
     * 现场：B5172 的 `logs_size` 只数 `user_activity|chat_log|client_errors|server_errors|yin_perf`
     * 的 **.jsonl**，**不含** `log-archive/` 里被 gzip 的同一批日志（实测归档 13.3MB / 72 个 .gz）。
     * 于是"跑一次 retention"会让这个数**看起来变小**，而磁盘一点没省 —— 正是"分母少算一项"。
     */
    let archiveBytes = 0;
    let archiveFiles = 0;
    try {
      const arcDir = path.join(logDir, 'log-archive');
      for (const n of fs.readdirSync(arcDir)) {
        const st = fs.statSync(path.join(arcDir, n));
        if (!st.isFile()) continue;
        archiveBytes += st.size;
        archiveFiles += 1;
      }
    } catch { /* 还没归档过 */ }
    logBytes += archiveBytes;
    logFiles += archiveFiles;

    const logMb = Math.round(logBytes / (1024 * 1024));
    if (logMb > TH.logsMb) {
      add('warn', 'logs_large',
        `行为日志 ${logMb}MB / ${logFiles} 个文件（**含 log-archive ${Math.round(archiveBytes / (1024 * 1024))}MB**）> ${TH.logsMb}MB（实测 ≈14MB/天）`,
        /**
         * B5205：提示必须与**行为**一致 —— B5188 起 restart:prod 每天自动跑一次 retention，
         * 旧文案仍教人手跑，读者会以为没人管。超阈值只可能是：自动化没生效 / 阈值设得太小。
         */
        '已自动化：restart:prod 每天跑一次 logs:retention --apply（stamp=server/data/.log-retention.stamp）；'
        + '仍超阈值 ⇒ 先看 stamp 日期是否今天（没更新=自动化未生效），再看 npm run logs:retention 的计划；'
        + '要长期压小：调低 PATROL_LOGS_MB 或把 retention 的 --days 从 7 调小。算账：约 14MB/天、到阈值约 6 周；跑一次后按 7 天保留会稳定在约 100MB 以内');
    } else {
      add('ok', 'logs_size', `行为日志 ${logMb}MB / ${logFiles} 个文件（含归档 ${Math.round(archiveBytes / (1024 * 1024))}MB）≤ ${TH.logsMb}MB`);
    }
  } catch (e) {
    add('na', 'logs_size_unavailable', `行为日志体积读取失败：${String(e?.message ?? e).slice(0, 80)}`);
  }
  add('ok', 'collected', `pid=${h.pid} uptime=${Math.round((h.uptime || 0) / 60)}min build=${h.buildId ?? 'n/a'}`);
  return finish(h);
}

function finish(h) {
  const fails = results.filter((r) => r.level === 'fail');
  const warns = results.filter((r) => r.level === 'warn');
  const nas = results.filter((r) => r.level === 'na');

  if (asJson) {
    process.stdout.write(JSON.stringify({ url, at: new Date().toISOString(), threshold: TH, results }, null, 1) + '\n');
  } else {
    // B3940：`accepted` 档有自己的图标（◎），不是被隐藏
    const icon = { ok: '✓', warn: '⚠', fail: '✗', na: '·', accepted: '◎' };
    process.stdout.write(`\n健康巡检 ${url}\n`);
    for (const r of results) {
      process.stdout.write(`${icon[r.level]} [${r.code}] ${r.detail}${r.hint ? `  → ${r.hint}` : ''}\n`);
    }
    const accepted = results.filter((r) => r.level === 'accepted');
    const okCount = results.filter((r) => r.level === 'ok').length;
    /**
     * **B5153 —— 汇总行补 `ok` 与总数（分母）。**
     *
     * 旧输出只给 fail/warn/na：读者无法判断这次跑了 10 项还是 30 项，也看不到多少项是绿的。
     * B5152 刚在别处踩过同一件事（0/8 实为 0/13）：**没有分母的分数会骗人**。
     */
    /**
     * B5627 —— **先完备、后判定**：`ok/warn/fail/na/accepted` 五类之和必须等于 `results.length`。
     * 旧实现只把五个数拼成一行，**没有加法** —— 一旦新增档位（或某个 `level` 拼错），
     * 那一项就从汇总里静默消失，退出码仍然看 fail（=0）⇒ 假绿。
     */
    const arith = bucketArithmetic([
      ['ok', okCount], ['warn', warns.length], ['fail', fails.length],
      ['na', nas.length], ['accepted', accepted.length],
    ], results.length);
    const summary = `fail ${fails.length} / warn ${warns.length} / na ${nas.length} / ok ${okCount}`
      + (accepted.length ? ` / 已接受 ${accepted.length}（${accepted.map((r) => r.code).join(',')}）` : '')
      + `（共 ${results.length} 项）`;
    process.stdout.write("\n" + '汇总：' + summary + "\n");
    if (!arith.ok) process.stdout.write(`✗ 分类之和 ${arith.sum} ≠ 总数 ${results.length}（${arith.detail}）\n`);
  }

  const snapshot = {
    at: new Date().toISOString(),
    url,
    fail: fails.length,
    warn: warns.length,
    // B3940：已接受档单独计数（证据里可查"哪些是已知阻塞项"）
    accepted: results.filter((r) => r.level === 'accepted').length,
    /** B5627：分类完备证据（各类之和 = 总数；不等说明有档位没被统计） */
    arithmeticOk: (() => {
      const sum = results.filter((r) => ['ok', 'warn', 'fail', 'na', 'accepted'].includes(r.level)).length;
      return sum === results.length;
    })(),
    results,
    ...(h ? { health: { pid: h.pid, buildId: h.buildId, uptime: h.uptime } } : {}),
    // B3941：瓦片成败明细（层 × 结果 × 上游），事后可复盘"33% 是谁造成的"
    ...(h && h.tiles ? { tiles: h.tiles } : {}),
  };
  try {
    /**
     * **B5153b —— 证据目录可覆盖（`PATROL_EVIDENCE_DIR`）**：原来只允许改**文件名**，
     * 于是任何"真跑一次巡检"的测试都必然写进 `docs/evidence/`（被证据隔离闸门判红 ——
     * `b5153` 首次就是这样被抓的）。目录可指向系统临时目录后，测试不再污染跟踪证据。
     */
    // B5576：默认目录也走 evidencePath 的解析链（`XMSY_EVIDENCE_DIR` 可让整仓预检不写仓库）
    const dir = process.env.PATROL_EVIDENCE_DIR
      ? path.resolve(process.env.PATROL_EVIDENCE_DIR)
      : path.resolve(evidenceDir());
    fs.mkdirSync(dir, { recursive: true });
    // B3939：证据文件名可覆盖 —— 发布门禁（smoke 内跑巡检）写自己的一份，不覆盖日常巡检证据
    const name = process.env.PATROL_EVIDENCE_NAME || '_tmp_health_patrol.json';
    fs.writeFileSync(path.join(dir, name), JSON.stringify(snapshot, null, 1));
  } catch { /* 归档失败不影响判定 */ }

  /**
   * B4230 — **NA 不许压过 FAIL**（现场：B4213 新增 `yin_slow_insufficient` 之后，所有带 NA 的情形
   * 一律 exit 3「不适用」，于是"内存越界/跑的是旧代码"这类真 FAIL 也会被读成"不适用"）。
   *
   * 语义重排（与文件头 B3718 口径一致）：
   * - **站点不可达**才是"不适用"（3）——它已由上面的 `unreachable` NA 单独判定；
   * - 其余 NA（样本不足/取不到）只是**信息**，不影响退出码；
   * - 有 FAIL ⇒ 1（advisory 模式下不阻断 ⇒ 0）。
   */
  const onlyUnreachableNa = nas.length > 0 && nas.every((r) => r.code === 'unreachable');
  if (fails.length > 0 && !advisory) process.exit(1);
  if (onlyUnreachableNa && !advisory) process.exit(3);
  process.exit(0);
}

main().catch((e) => {
  add('fail', 'crash', `巡检脚本自身异常：${String(e?.message || e).slice(0, 200)}`);
  finish(undefined);
});
