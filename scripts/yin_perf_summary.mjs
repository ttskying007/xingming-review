#!/usr/bin/env node
/**
 * B4210 — 阴宅慢请求台账汇总（回答「慢在哪一段」）
 *
 * 数据源：`server/data/yin_perf-YYYYMMDD.jsonl`（由 `server/yin_perf_store.ts` 在
 * `POST /api/fengshui/yin` 耗时 ≥ `YIN_PERF_SLOW_MS`（默认 10s）时写入）。
 *
 * 为什么需要这个工具：`user_activity-*.jsonl` 只能回答「这次 67 秒」，
 * 回答不了「67 秒里 DEM / OSM / 计算各占多少」，也分不清真实用户与探针（B4171 踩过）。
 *
 * 用法：
 *   node scripts/yin_perf_summary.mjs                     # 今天
 *   node scripts/yin_perf_summary.mjs 20261110 20261110   # 指定日期区间
 *   node scripts/yin_perf_summary.mjs --all               # 全部文件
 *   node scripts/yin_perf_summary.mjs --json              # 机读
 *   node scripts/yin_perf_summary.mjs --real-only         # 只统计非探针（真实用户）
 *
 * 判据（口径写死，避免每次重新解释）：
 *   - 分位只在**同一口径**内比较：`--real-only` 与默认（含探针）不能混着说（B4171）；
 *   - 「最大一段」按**中位数**取（单次极值会被一次网络抖动带偏）；
 *   - `wall` 是 OSM 扇出墙钟，`osmMs` 是引擎记账的 OSM 段；两者不等说明有重叠（B3765b）。
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const KNOWN = new Set(['--all', '--json', '--real-only', '--help', '-h']);
const DATE_RE = /^\d{8}$/;
for (const a of args) {
  if (a.startsWith('--') && !KNOWN.has(a)) {
    // B3947：静默丢弃未知参数 = 把「我用错了」伪装成「没有数据」
    console.error(`未知参数：${a}\n用法：node scripts/yin_perf_summary.mjs [YYYYMMDD [YYYYMMDD]] [--all] [--json] [--real-only]`);
    process.exit(2);
  }
}
if (args.includes('--help') || args.includes('-h')) {
  console.log(readFileSync(new URL(import.meta.url)).toString().split('*/')[0].replace(/^#![^\n]*\n/, ''));
  process.exit(0);
}

const dates = args.filter((a) => DATE_RE.test(a));
const ALL = args.includes('--all');
const JSON_OUT = args.includes('--json');
const REAL_ONLY = args.includes('--real-only');
const DIR = process.env.YIN_PERF_DIR || path.resolve(process.cwd(), 'server', 'data');

const files = existsSync(DIR)
  ? readdirSync(DIR).filter((n) => /^yin_perf-\d+\.jsonl$/.test(n)).sort()
  : [];
let picked;
if (ALL) picked = files;
else if (dates.length === 0) {
  const d = new Date();
  const today = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(d.getUTCDate()).padStart(2, '0')}`;
  picked = files.filter((n) => n === `yin_perf-${today}.jsonl`);
} else {
  const [from, to = from] = dates;
  picked = files.filter((n) => {
    const d = n.match(/(\d{8})/)[1];
    return d >= from && d <= to;
  });
}

const rows = [];
for (const name of picked) {
  for (const line of readFileSync(path.join(DIR, name), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    try {
      const r = JSON.parse(line);
      if (REAL_ONLY && r.probe) continue;
      rows.push(r);
    } catch { /* 坏行跳过（与日志读取器同口径） */ }
  }
}

import { summarizeMachine, describeMachine } from './lib/machine_stats.mjs';   // B4787：machine 必须有读者
import { summarizeYinPerfExtra } from './lib/perf_rollup.mjs';   // B4788：cacheHit/counts/demGrid/ua 四个只写不读

const q = (arr, f) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.floor((s.length - 1) * f)))];
};
const nums = (key) => rows.map((r) => r?.breakdown?.[key]).filter((v) => typeof v === 'number');
const stat = (key) => {
  const v = nums(key);
  if (!v.length) return null;
  return { n: v.length, p50: Math.round(q(v, 0.5)), p90: Math.round(q(v, 0.9)), max: Math.max(...v) };
};

/** B4787：机器快照（B4304 起台账就有，此前无读者） */
const machineStat = summarizeMachine(rows);
/** B4788：命中/冷算必须分开（否则 p50 既不代表命中也不代表冷算）+ 工作量/DEM/UA */
const extra = summarizeYinPerfExtra(rows);

const SEGMENTS = ['demMs', 'terrainMs', 'osmMs', 'analysisMs', 'earlyWaterMs', 'wall', 'ndwi', 'ndvi'];
const segStats = Object.fromEntries(SEGMENTS.map((k) => [k, stat(k)]));
const withP50 = SEGMENTS.filter((k) => segStats[k]).sort((a, b) => segStats[b].p50 - segStats[a].p50);
const topSegment = withP50[0] ?? null;

/**
 * B4223 — **用户真实等待**（客户端上报）与**服务端耗时**分开统计。
 * 实测一例：客户端 7,530ms / 服务端 1,402ms ⇒ 只看后者会把"用户等了 7.5 秒"记成 1.4 秒。
 * 客户端数字缺失（老版本前端/未上报）时该列显示 n 更小 —— 不许拿服务端值填上去。
 */
const clientStat = (() => {
  const v = rows.map((r) => r?.client?.effectiveMs).filter((x) => typeof x === 'number');
  if (!v.length) return null;
  return { n: v.length, p50: Math.round(q(v, 0.5)), p90: Math.round(q(v, 0.9)), max: Math.max(...v) };
})();
const prefetchStat = (() => {
  const v = rows.map((r) => r?.client?.prefetchMs).filter((x) => typeof x === 'number');
  if (!v.length) return null;
  return { n: v.length, p50: Math.round(q(v, 0.5)), p90: Math.round(q(v, 0.9)), max: Math.max(...v) };
})();
/**
 * B4316 —— **预取三件套的分段统计**（B4305 起台账有 `client.prefetchParts`，但本工具只读总数 ⇒ 等于没读者）。
 *
 * 价值：`prefetchMs 20s` 到底是 water / roads / bridgeTower 哪一条慢，直接决定去查什么
 * （水体=Overpass waterway 查询；道路=highway 查询；桥塔=含 building 子查询的重查询）。
 * 同时统计 `slowest` 分布与 `failed` 出现次数 —— 失败项会静默回退 null，不统计就看不出来。
 */
const PREFETCH_PART_KEYS = ['waterMs', 'roadsMs', 'bridgeTowerMs'];
const prefetchParts = (() => {
  const parts = {};
  for (const k of PREFETCH_PART_KEYS) {
    const v = rows.map((r) => r?.client?.prefetchParts?.[k]).filter((x) => typeof x === 'number');
    parts[k] = v.length
      ? { n: v.length, p50: Math.round(q(v, 0.5)), p90: Math.round(q(v, 0.9)), max: Math.max(...v) }
      : null;
  }
  const slowestHist = {};
  let failedCount = 0;
  const failedKinds = {};
  for (const r of rows) {
    const pp = r?.client?.prefetchParts;
    if (!pp) continue;
    if (typeof pp.slowest === 'string' && pp.slowest) slowestHist[pp.slowest] = (slowestHist[pp.slowest] || 0) + 1;
    if (typeof pp.failed === 'string' && pp.failed) {
      failedCount += 1;
      for (const k of pp.failed.split(',').map((x) => x.trim()).filter(Boolean)) failedKinds[k] = (failedKinds[k] || 0) + 1;
    }
  }
  const any = PREFETCH_PART_KEYS.some((k) => parts[k]);
  return any ? { parts, slowestHist, failedCount, failedKinds } : null;
})();
const totalStat = (() => {
  const v = rows.map((r) => r.totalMs).filter((x) => typeof x === 'number');
  if (!v.length) return null;
  return { n: v.length, p50: Math.round(q(v, 0.5)), p90: Math.round(q(v, 0.9)), max: Math.max(...v) };
})();

const degraded = rows.filter((r) => r.osmDegraded === true).length;
const synthetic = rows.filter((r) => r.demSynthetic === true).length;
const probes = rows.filter((r) => r.probe).length;
const demSourceHist = {};
for (const r of rows) {
  const k = r.demSource || '(null)';
  demSourceHist[k] = (demSourceHist[k] || 0) + 1;
}

const out = {
  dir: DIR,
  files: picked,
  rows: rows.length,
  probes,
  realRows: rows.length - probes,
  realOnly: REAL_ONLY,
  totalMs: totalStat,
  clientMs: clientStat,
  clientPrefetchMs: prefetchStat,
  prefetchParts,
  segments: segStats,
  topSegment,
  osmDegraded: degraded,
  demSynthetic: synthetic,
  demSourceHist,
  bboxSpanKmP50: (() => {
    const v = rows.map((r) => r.bboxSpanKm).filter((x) => typeof x === 'number');
    return v.length ? Math.round(q(v, 0.5) * 10) / 10 : null;
  })(),
  /** B4788：命中/冷算分开 + 工作量 + DEM 分辨率 + UA Top */
  cacheSplit: extra.cacheSplit,
  workload: extra.workload,
  demResolution: extra.demResolution,
  uaTop: extra.uaTop,
  /** B4789：引擎之外的时间 / OSM 降级部件 / DEM 来源 */
  outsideEngine: extra.outsideEngine,
  degradedParts: extra.degradedParts,
  demFromClient: extra.demFromClient,
  /** B4787：机器快照（无样本 ⇒ null，不冒充「机器空闲」） */
  machine: machineStat,
  prefetchedShare: rows.length ? Math.round((rows.filter((r) => r.prefetched).length / rows.length) * 100) : null,
};

if (JSON_OUT) {
  console.log(JSON.stringify(out, null, 1));
} else {
  if (!picked.length) {
    console.log(`目录：${DIR}`);
    console.log('没有找到 yin_perf-*.jsonl —— 说明这段时间没有 ≥10s 的阴宅分析（或 YIN_PERF_LOG=0 已关闭）');
  } else {
    console.log(`阴宅慢请求台账：${picked.join(', ')}（${REAL_ONLY ? '仅真实用户' : '含探针'}）`);
    console.log(`  记录 ${rows.length} 条（探针 ${probes} / 真实 ${rows.length - probes}）`);
    if (clientStat) {
      console.log(`  **用户等待（客户端）** p50 ${clientStat.p50}ms / p90 ${clientStat.p90}ms / max ${clientStat.max}ms（n=${clientStat.n}）`);
      if (prefetchStat) console.log(`    其中 OSM 预取 p50 ${prefetchStat.p50}ms / p90 ${prefetchStat.p90}ms / max ${prefetchStat.max}ms`);
      console.log(`  ${describeMachine(machineStat)}`);
      /**
       * B4788 —— **命中与冷算的 p50 不是一个东西**：命中是"查缓存+序列化"（毫秒），冷算是真计算。
       * 混在一起算 p50，会把"缓存命中率"读成"计算变快"。
       */
      const cs = extra.cacheSplit;
      if (cs.hit > 0 || cs.cold > 0) {
        console.log(`  样本构成：冷算 ${cs.cold} 条（p50 ${cs.coldTotalP50 ?? '?'}ms / p90 ${cs.coldTotalP90 ?? '?'}ms）` +
          ` ｜ 缓存命中 ${cs.hit} 条（p50 ${cs.hitTotalP50 ?? '?'}ms${cs.hitClientP50 === null ? '' : `，但用户仍在等 ${cs.hitClientP50}ms 的浏览器侧`}）`);
      }
      const w = extra.workload;
      if (w.n > 0) {
        console.log(`  工作量：候选 ${w.candidatesP50 ?? '?'} ｜ 评估点 ${w.evaluatedP50 ?? '?'} ｜ 龙脉 ${w.veinsP50 ?? '?'} ｜ 单点 ${w.perPointP50 ?? '?'}ms`);
      }
      if (extra.demResolution.n > 0) {
        console.log(`  DEM 有效分辨率 p50：${extra.demResolution.p50}m（请求值 ≠ 有效值，B4445）`);
      }
      const oe = extra.outsideEngine;
      if (oe.n > 0) {
        console.log(`  引擎之外：p50 ${oe.p50}ms / p90 ${oe.p90}ms（totalMs − engineTotalMs：缓存查找 + 序列化 + 等待，n=${oe.n}）`);
      }
      if (extra.degradedParts.length) {
        console.log(`  OSM 降级部件：${extra.degradedParts.map((d) => `${d.part}×${d.n}`).join(' ｜ ')}`);
      }
      console.log(`  DEM 来源：客户端上传 ${extra.demFromClient.client}/${extra.demFromClient.n}`);
      if (extra.uaTop.length) {
        console.log(`  UA Top：${extra.uaTop.map((u) => `${u.ua.slice(0, 24)}×${u.n}`).join(' ｜ ')}`);
      }
      // B4316：三件套分段（"20 秒是 water 还是 roads 拖的"——这才是可动作的信息）
      if (prefetchParts) {
        const seg = PREFETCH_PART_KEYS
          .filter((k) => prefetchParts.parts[k])
          .map((k) => `${k.replace('Ms', '')} p50 ${prefetchParts.parts[k].p50}/p90 ${prefetchParts.parts[k].p90}`)
          .join(' ｜ ');
        console.log(`      三件套：${seg}`);
        const slow = Object.entries(prefetchParts.slowestHist).sort((a, b) => b[1] - a[1]);
        if (slow.length) console.log(`      最慢项分布：${slow.map(([k, v]) => `${k}×${v}`).join(' ｜ ')}`);
        /**
         * B4988 —— **`slowest: 'idb'` 恒为 0 不是缓存坏了，而是"没有重复地点"**
         *
         * 现场（2026-11-21~23）：15 条真实行里 `slowest` 全是 `merged`（14）/`bridgeTower`（1），
         * **`idb` 一次都没有** —— B4463 的浏览器预取缓存（24h / 同 lat3+lng3+radius）看起来"从未命中"。
         * 按 (lat,lng) 3 位小数分组：**15 行 → 15 个不同地点** ⇒ 每次都是首访，
         * **缓存本来就无处可中**。所以这条读数既不能证明缓存好，也不能证明它坏。
         *
         * ⇒ 本行固定打印"去重地点数"：只有当 `重复 > 0` 时，"idb 命中 0"才值得怀疑。
         */
        const sites = new Set(rows.filter((r) => r?.client?.prefetchMs != null).map((r) => `${Number(r.lat ?? 0).toFixed(3)},${Number(r.lng ?? 0).toFixed(3)}`));
        const withPf = rows.filter((r) => r?.client?.prefetchMs != null).length;
        const repeats = withPf - sites.size;
        console.log(`      地点去重：${withPf} 次分析 → ${sites.size} 个不同地点（重复 ${repeats}）`
          + (repeats === 0 ? ' —— **全是首访**，浏览器预取缓存本来就无处可中（`idb` 恒 0 ≠ 缓存坏了）' : ''));
        if (prefetchParts.failedCount) {
          console.log(`      ⚠ 预取失败 ${prefetchParts.failedCount} 行（回退 null，判据会少参与）：`
            + Object.entries(prefetchParts.failedKinds).map(([k, v]) => `${k}×${v}`).join(' ｜ '));
        }
      }
    } else {
      console.log('  （客户端耗时未上报：老前端或非浏览器调用，无法回答"用户等了多久"）');
    }
    if (totalStat) {
      console.log(`  服务端耗时 p50 ${totalStat.p50}ms / p90 ${totalStat.p90}ms / max ${totalStat.max}ms`);
    }
    console.log('  分段（中位数 ms）：');
    for (const k of SEGMENTS) {
      const s = segStats[k];
      if (!s) continue;
      console.log(`    ${k.padEnd(12)} n=${String(s.n).padStart(3)}  p50 ${String(s.p50).padStart(6)}  p90 ${String(s.p90).padStart(6)}  max ${String(s.max).padStart(6)}`);
    }
    console.log(`  ⇒ 最大一段（按 p50）：${topSegment ?? '(无数据)'}`);
    console.log(`  降级：osmDegraded ${degraded} / ${rows.length}｜合成地形 ${synthetic}｜DEM 源 ${JSON.stringify(demSourceHist)}`);
    console.log(`  bbox 跨度中位 ${out.bboxSpanKmP50 ?? '?'} km｜前端预取 ${out.prefetchedShare ?? '?'}%`);
  }
}
