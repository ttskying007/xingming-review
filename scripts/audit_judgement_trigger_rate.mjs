#!/usr/bin/env node
/**
 * B4042 — **判据触发率审计**：哪条判据"永远触发/永不触发"？
 *
 * 由来（B4041，P0）：阴宅硬否决里「明堂不纳气」与「水反弓」在**4 个完全不同地块上 100% 触发**，
 * 导致所有分析都落到 `overallScore=40`（不宜立穴）—— 功能实质失效，而**测试全绿、日志干净**。
 *
 * 判据：拿 N 个**明显不同**的地块（山陵/都会/湖山/南方/高原/盆地…）跑同一功能，
 * 统计每条判据的触发率：
 *   - `> 80%` ⇒ **高度可疑**（要么它测的东西确实普遍成立，要么判据在测"别的东西"）；
 *   - `0%`   ⇒ 也要看一眼（是不是根本没接上 / 数据永远缺失）。
 *
 * 用法：
 *   node scripts/audit_judgement_trigger_rate.mjs [--url http://127.0.0.1:3000] [--radius 2] [--json] [--gate] [--no-bbox]
 *
 *   --gate  任一判据在 >80% 地块上触发 ⇒ exit 1（恒真判据＝没在测量它声称测量的东西）；
 *           成功地块 0 ⇒ exit 3（不适用）。此前只打印 ⚠、**永远 exit 0**（B4393）。
 *
 * 说明：
 *   - 需要已运行的实例 + 探针账号（默认 13800002700 / Probe2757#ok，可用 env 覆盖）；
 *   - **会写服务端缓存**（引擎结果缓存），不会写用户历史（阴宅分析不入库）；
 *   - 点间默认间隔 5.5s（`/api/fengshui/yin` 限流 60/min 量级）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
import { chooseTriggerRateEvidencePath, triggerRateGate } from './lib/trigger_rate_gate.mjs';   // B4667 / B4803
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份
installOfflineProbeAuth();

const args = process.argv.slice(2);
const pick = (flag, dflt) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : dflt;
};
const BASE = pick('--url', 'http://127.0.0.1:3000');
const RADIUS = Number(pick('--radius', '2'));
/** B4433：输入口径（默认 null = 引擎自动，保持旧行为） */
const FACING = process.env.TRIGGER_FACING !== undefined && process.env.TRIGGER_FACING !== '' ? Number(process.env.TRIGGER_FACING) : null;
const SITTING = process.env.TRIGGER_SITTING !== undefined && process.env.TRIGGER_SITTING !== '' ? Number(process.env.TRIGGER_SITTING) : null;
const GRID = process.env.TRIGGER_GRID || null;
/** B4434：是否把"地块中心"作为候选种子传入（B4409 的 seedPoints）—— **会改变候选来源与结论** */
const EVAL_POINT = (process.env.TRIGGER_EVAL_POINT ?? '') === '1';
const AS_JSON = args.includes('--json');
/**
 * B4393 —— **`--gate`：把"恒真判据"变成会失败的门禁**。
 *
 * 由来（B4041/B4044）：判据"在地块未解析时恒真"曾让「明堂不纳气」在 5/5 地块上触发，
 * 而它的输出长得像结论（"不纳气"），没人会怀疑。此后这条审计只打印 ⚠，**脚本永远 exit 0**
 * ⇒ 它不会拦住任何回归，只剩"下次记得手动看"。
 *
 * 判据（只放一条，避免变成噪音）：
 *   · 任一判据在 **>80% 地块**上触发 ⇒ exit 1（"总是成立"通常意味着"没有在测量"）；
 *   · 成功地块数为 0（取数/登录失败）⇒ exit 3（**不适用**，不是结论）。
 * 0% 不判红：有的判据本来就罕见，需要人工结合语料判断（B4041 的反方向误判）。
 */
const GATE = args.includes('--gate');
/**
 * B4045 — **必须传 bbox**（模拟真实前端）。
 * 实测教训（B4044）：纯 API 只传 `radiusKm` 时引擎**根本不尝试网络**，直接 `generateSyntheticDEM`
 * ⇒ 12 个地块测的是同一份合成高斯山包（`centerStd` 恒 64.75），据此得出的"判据触发率"没有意义。
 */
const USE_BBOX = !args.includes('--no-bbox');
const IDENT = process.env.PROBE_USER || '13800002700';
const PASS = process.env.PROBE_PASS || 'Probe2757#ok';

/** 12 个刻意分散的地块（山陵/都会/湖山/南方/高原/盆地/滨海/东北…） */
const SITES = [
  ['秦始皇陵(山陵)', 34.3814, 109.2546],
  ['北京(平原都会)', 39.9075, 116.3972],
  ['杭州西湖(湖山)', 30.2741, 120.1551],
  ['广州(珠江三角洲)', 23.1291, 113.2644],
  ['拉萨(高原河谷)', 29.6520, 91.1721],
  ['乌鲁木齐(内陆)', 43.8256, 87.6168],
  ['成都(盆地)', 30.5728, 104.0668],
  ['哈尔滨(东北平原)', 45.8038, 126.5349],
  ['桂林(喀斯特)', 25.2736, 110.2900],
  ['舟山(海岛)', 29.9853, 122.2072],
  ['黄土高原(塬)', 35.5000, 109.5000],
  ['武夷山(山地)', 27.7300, 117.6700],
];

const login = await fetch(`${BASE}/api/auth/login`, {
  method: 'POST',
  headers: { ...probeHeaders('b5169-audit_judgement_trigger_rate'), 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: IDENT, password: PASS, deviceId: 'probe-trigger-rate' }),
});
if (!login.ok) {
  console.error(`✗ 登录失败 ${login.status}（检查实例是否在跑 / 账号密码）`);
  process.exit(2);
}
const { token } = await login.json();

const results = [];
for (const [name, latitude, longitude] of SITES) {
  const t0 = Date.now();
  /**
   * B4433 —— **输入口径可显式指定**（默认不传 = 引擎自动定朝向，与旧行为一致）。
   * 由来：同一地块（武夷山）`facing 180` 实测 `明堂不纳气`、overall **40**，
   * 而本审计（自动朝向）同一地块 **81 分 / 0 veto** —— 两套输入给出相反结论，
   * 而基线里**没记自己用了什么输入** ⇒ 数字不可比。现支持 `--facing/--sitting/--grid`，
   * 并把实际口径写进证据（`inputsUsed`）。
   */
  const body = { latitude, longitude, radiusKm: RADIUS };
  if (FACING !== null) body.facing = FACING;
  if (SITTING !== null) body.sitting = SITTING;
  if (GRID !== null) body.gridSize = GRID;
  if (EVAL_POINT) body.evaluatePoint = { coord: [latitude, longitude] };
  if (USE_BBOX) {
    // 与前端 useYinAnalysis 同口径：半宽 = radiusKm，经度按 cos(lat) 修正
    const cosLat = Math.cos((latitude * Math.PI) / 180);
    body.bbox = [longitude - RADIUS / (111 * cosLat), latitude - RADIUS / 111,
      longitude + RADIUS / (111 * cosLat), latitude + RADIUS / 111];
  }
  const r = await fetch(`${BASE}/api/fengshui/yin`, {
    method: 'POST',
    headers: { ...probeHeaders('b5169-audit_judgement_trigger_rate'), 'content-type': 'application/json', authorization: `Bearer ${token }` },
    body: JSON.stringify(body),
  });
  const ms = Date.now() - t0;
  if (!r.ok) {
    results.push({ name, ok: false, status: r.status, ms });
    continue;
  }
  const d = await r.json();
  const bp = d.results?.[0]?.details?.bestPoints ?? [];
  const reasons = {};
  for (const p of bp) for (const x of (p.veto?.reasons ?? [])) reasons[x] = (reasons[x] ?? 0) + 1;
  /**
   * **B5240 —— 软判据（只扣分不否决）此前完全没被统计。**
   *
   * 由来（B5239）：上面这段只吃 `p.veto?.reasons`，12 地块跑出两行，读者以为"引擎只有两条判据"。
   * 而 `bestPoints[].scoreBreakdowns.<dim>.factors[]` 一直投影在报告里（B4431 起的可见性成果）：
   * 每条形如 `{ label, contribution }`。这里把**每个因子的贡献**汇总到调参级粒度，
   * 才能回答"哪条软判据在 12 个地块上**一次都没贡献过**"。
   */
  const softFactors = [];
  for (const p of bp) {
    const bds = p.scoreBreakdowns;
    if (!bds || typeof bds !== 'object') continue;
    for (const [dim, bd] of Object.entries(bds)) {
      for (const f of (bd && Array.isArray(bd.factors) ? bd.factors : [])) {
        const label = String(f?.label ?? f?.name ?? '');
        if (!label) continue;
        // B5240：`scoring === false` = 设计上不计分（参考/提示）；缺省 = 应当计分
        softFactors.push({ dim, label, contribution: Number(f?.contribution ?? 0), scoring: f?.scoring !== false });
      }
    }
  }
  const det = d.results?.[0]?.details ?? {};
  results.push({
    name, ok: true, ms,
    // B4047：收集 details 顶层键的"指纹"，用于发现"跨地块输出恒定"的判据
    detailsFingerprints: Object.fromEntries(
      Object.entries(det).map(([k, v]) => {
        let fp;
        try { fp = JSON.stringify(v) ?? 'undefined'; } catch { fp = 'unserializable'; }
        return [k, fp.length > 400 ? fp.slice(0, 400) : fp];
      }),
    ),
    demSource: det.osmTimings?.demSource,
    demSynthetic: det.osmTimings?.demSynthetic,
    /**
     * B4433 —— **取数条件必须随结果留档**（B4108 纪律）。
     *
     * 由来：缓存版本刚 bump、全部重算，12 地块**一条否决都没有**、`reasonRows` 为 0，
     * 而证据里**没有 OSM 状态** ⇒ 无法区分"判据真的没命中"与"OSM 降级导致判据没输入"。
     */
    osmDegraded: det.osmDegraded ?? null,
    osmDegradedDetail: det.osmDegradedDetail ?? null,
    osmRoads: Array.isArray(det.osmRoads) ? det.osmRoads.length : null,
    osmWaterBodies: Array.isArray(det.osmWaterBodies) ? det.osmWaterBodies.length : null,
    demResolution: det.dem?.metadata?.actualResolution ?? det.dem?.resolution ?? null,
    shaDetected: bp.reduce((a, p) => a + (Array.isArray(p.shaDetected) ? p.shaDetected.length : 0), 0),
    centerStdDev: det.terrainRelief?.centerStdDev,
    overall: d.overallScore,
    scores: bp.map((p) => p.score),
    vetoed: bp.filter((p) => p.veto?.vetoed).length,
    candidates: bp.length,
    reasons,
    softFactors,
    terrain: d.terrainType,
  });
  await new Promise((res) => setTimeout(res, 5500)); // 限流余量
}

const ok = results.filter((x) => x.ok);
const reasonStats = {};
for (const r of ok) {
  for (const [k, n] of Object.entries(r.reasons ?? {})) {
    reasonStats[k] ??= { sites: 0, candidates: 0 };
    reasonStats[k].sites += 1;
    reasonStats[k].candidates += n;
  }
}
const totalCands = ok.reduce((a, r) => a + (r.candidates ?? 0), 0);
const rows = Object.entries(reasonStats).map(([k, v]) => ({
  reason: k,
  siteRate: ok.length > 0 ? v.sites / ok.length : 0,
  candidateRate: totalCands > 0 ? v.candidates / totalCands : 0,
  sites: v.sites,
  candidates: v.candidates,
})).sort((a, b) => b.siteRate - a.siteRate);
const suspects = rows.filter((r) => r.siteRate > 0.8);

/**
 * B4047 — **跨地块恒定字段**：12 个完全不同地块上，某个 `details` 键的指纹**完全相同**
 * ⇒ 它可能"永远输出同一个结论"（判据没在起作用 / 被兜底值占满 / 依赖的数据恒缺失）。
 *
 * 排除：与"位置"天然相关的字段（dem / bestPoints / dragonVeins / coordinates / bbox / timings …）
 * —— 它们在不同地块本来就该不同；这里要抓的是**判据类**字段。
 */
const POSITIONAL = /^(dem|bestPoints|dragonVeins|terrainRelief|osmTimings|waterConfluenceXue|twoWatersEmbrace|flatlandMound|flatlandPitfalls|xueHeatmap|extendedAnnotations|xingjiaElements|xingjiaTokens|displayFeatures|waterFeatures|waterFeaturesList|searchRange|curvatureStats|satellite|buildingCoverageCross|waterBodies|osmRoads|osmBridges|osmTowers|osmStructures|ancientReferences|recommendations|passageEvidence|moduleSkips|demRangeShortfall)/;
const fpBuckets = {};
for (const r of ok) {
  for (const [k, fp] of Object.entries(r.detailsFingerprints ?? {})) {
    if (POSITIONAL.test(k)) continue;
    (fpBuckets[k] ??= []).push(fp);
  }
}
const constantFields = Object.entries(fpBuckets)
  .filter(([, arr]) => arr.length >= 6 && new Set(arr).size === 1)
  .map(([k, arr]) => ({ key: k, sites: arr.length, value: arr[0].slice(0, 160) }))
  .sort((a, b) => b.sites - a.sites);

/**
 * B4433 —— 基线必须**带上引擎缓存版本**。
 *
 * 由来（B4432 实锤）：`FS_ENGINE_CACHE_VERSION` 曾连续 **7 批**没 bump，于是同一份「12 地块触发率」
 * 可能一半来自旧判据的缓存条目 —— 基线数字看着变了，其实分不清是"改了判据"还是"命中了旧报告"。
 * 现在把版本号写进证据与终端输出：以后比较基线**先比版本**，版本不同就不是同一件事（B4164/B4166/B4169 同族）。
 */
const engineCacheVersion = (() => {
  try {
    const src = fs.readFileSync(path.join(process.cwd(), 'server/fengshui_cache.ts'), 'utf8');
    const m = /FS_ENGINE_CACHE_VERSION = '([^']+)'/.exec(src);
    return m ? m[1] : null;
  } catch { return null; }
})();
const out = { at: new Date().toISOString(), base: BASE, engineCacheVersion, inputsUsed: { radiusKm: RADIUS, useBbox: USE_BBOX, facing: FACING ?? null, sitting: SITTING ?? null, gridSize: GRID ?? null, evaluatePoint: EVAL_POINT }, sites: results.map(({ detailsFingerprints, ...rest }) => rest), totalSites: ok.length, totalCandidates: totalCands, reasonRows: rows, suspects, constantFields };
// B4667：取数条件三件套（供打印 + --gate 判"这次读数能不能用来判定"）
const degradedPlots = ok.filter((r) => r.osmDegraded === true).length;
const roadsMissingPlots = ok.filter((r) => r.osmRoads === 0).length;
const waterMissingPlots = ok.filter((r) => r.osmWaterBodies === 0).length;
if (AS_JSON) console.log(JSON.stringify(out, null, 2));
else {
  console.log(`地块 ${ok.length}/${SITES.length} 成功 ｜ 候选合计 ${totalCands} ｜ 引擎缓存版本 ${engineCacheVersion ?? '未知'}`);
  console.log(`输入口径：半径 ${RADIUS}km ｜ bbox ${USE_BBOX ? "有（前端同款）" : "无"} ｜ facing ${FACING ?? "自动"} ｜ sitting ${SITTING ?? "自动"} ｜ grid ${GRID ?? "默认"} ｜ evaluatePoint ${EVAL_POINT ? "有" : "无"}  —— **换口径就不是同一组基线**`);
  console.log('地块概览：');
  for (const r of results) {
    if (!r.ok) { console.log(`  ✗ ${r.name} HTTP ${r.status}`); continue; }
    console.log(`  ${r.name.padEnd(16)} overall=${String(r.overall).padStart(3)} terrain=${String(r.terrain ?? '?').padEnd(8)} std=${String(r.centerStdDev ?? '-').padStart(7)} dem=${r.demSynthetic ? '合成' : (r.demSource ?? '?')} veto=${r.vetoed}/${r.candidates} ${JSON.stringify(r.reasons)}`);
  }
  // B4433：先报取数条件 —— 没有它，"0% 触发"无法解读
  {
    const degraded = degradedPlots;
    const roadsMissing = roadsMissingPlots;
    const waterMissing = waterMissingPlots;
    const shaTotal = ok.reduce((a, r) => a + (r.shaDetected ?? 0), 0);
    console.log(`
取数条件：OSM 降级 ${degraded}/${ok.length} ｜ 无道路 ${roadsMissing}/${ok.length} ｜ 无水系 ${waterMissing}/${ok.length} ｜ 形煞条目合计 ${shaTotal}`);
    if (degraded > 0 || roadsMissing > ok.length / 2) {
      console.log(`  ⚠ 有 ${degraded} 个地块 OSM 降级 / ${roadsMissing} 个无道路 —— 外煞类判据（路反弓/水反弓）**没有输入**，其 0% 不代表"判据没接上"`);
      /**
       * B4540 —— **降级可能是"这一分钟"的事**：12 地块连续跑会压上游（公共 Overpass ≈2 req/s/IP），
       * 实测同一 ql 冷却后复跑：`3,320ms / 1 条` → `8ms（缓存）`，而判定率脚本当时报 9/12 降级。
       * 所以这里给一条**可执行的自检建议**，而不是让读数被当成"引擎不产出"。
       */
      console.log('     ▸ 自检建议：降级 > 1/3 时**冷却 60s 后复跑一次**再判断（本机实测同一 ql 3.3s→8ms 正常；'
        + 'B4540）；连续两次都降级才按"通道不可用"处理（B4173 令牌桶 2rps 已生效，脚本已串行）');
    }
  }
  /**
   * **B5239 —— 标题与内容不一致：这里量的是 `veto.reasons`，不是「所有判据」。**
   *
   * 现场：`reasonStats` 只从 `p.veto?.reasons` 累加，所以**软判据（只扣分不否决）一条都不会出现**
   * —— 12 地块跑出来只有「路反弓 / 明堂不纳气」两行，看着像「引擎只有两条判据」。
   * 现：标题写明「硬否决（veto）」，并把互补检查指向 B4047 的「跨地块恒定字段」。
   */
  /**
   * **B5240 —— 软判据贡献汇总**（与上面的硬否决互补，回答 B5239 指出的盲区）。
   *
   * 口径：按 (维度, 因子名) 聚合 12 个地块的 `contribution` 之和。
   * `sum === 0` 的因子 = **12 个地块上一次都没影响过分** ⇒ 要么触发条件从未满足，
   * 要么字段没接上（B4693 族）。**只报数，不下结论**：需要人工看它依赖哪个字段。
   */
  const softAgg = {};
  for (const r of ok) {
    for (const f of (r.softFactors ?? [])) {
      const key = `${f.dim}/${f.label}`;
      softAgg[key] ??= { dim: f.dim, label: f.label, sum: 0, nonzero: 0, scoring: f.scoring, plots: new Set() };
      softAgg[key].sum += f.contribution;
      if (f.contribution !== 0) softAgg[key].nonzero += 1;
      softAgg[key].plots.add(r.name);
    }
  }
  const softRows = Object.values(softAgg).sort((a, b) => Math.abs(a.sum) - Math.abs(b.sum));
  if (softRows.length > 0) {
    const zero = softRows.filter((x) => x.sum === 0);
    const zeroSuspect = zero.filter((x) => x.scoring);            // 该计分却恒 0 ⇒ 可疑
    const zeroByDesign = zero.filter((x) => !x.scoring);          // 显式不计分 ⇒ 设计如此
    console.log(String.fromCharCode(10) + `软判据因子 ${softRows.length} 个（按 |Σ贡献| 升序）——`
      + `12 个地块上 Σ=0 共 ${zero.length} 个：**该计分却恒 0 ${zeroSuspect.length} 个**`
      + `（可疑）｜显式不计分 ${zeroByDesign.length} 个（设计如此）`);
    for (const x of softRows.slice(0, 40)) {
      const tag = x.sum !== 0 ? ''
        : x.scoring ? ' ⚠ 该计分却从未影响过分数（查它依赖的字段是否接上）'
        : ' · 显式 scoring:false（参考/提示，不计分）';
      console.log(`  ${x.dim.padEnd(7)} ${x.label.slice(0, 40).padEnd(42)} Σ=${String(x.sum).padStart(6)}  非零 ${x.nonzero} 次${tag}`);
    }
  }

  console.log(String.fromCharCode(10) + '硬否决（veto）触发率（按地块占比降序）—— 本节只覆盖 veto，不含软判据扣分：');
  for (const r of rows) {
    const flag = r.siteRate > 0.8 ? '⚠ 高度可疑' : (r.siteRate === 0 ? '（0%：检查是否接上）' : '');
    console.log(`  ${r.reason.padEnd(10)} 地块 ${(r.siteRate * 100).toFixed(0)}% (${r.sites}/${ok.length})  候选 ${(r.candidateRate * 100).toFixed(0)}%  ${flag}`);
  }
  if (suspects.length > 0) console.log(`\n❌ ${suspects.length} 条判据在 >80% 地块上触发（B4041 同型风险）`);
  else console.log('\n✅ 没有判据在 >80% 地块上触发');
}
/**
 * B4803 —— **先判定，再决定写哪个文件**。
 *
 * 现场：原来"写证据"在 gate 之前 ⇒ 一次 10/12 降级的运行（exit 3「不判定」）会把
 * `_tmp_b4042_trigger_rate.json` **覆盖成一片 0%**，而它正是上一次"有输入"的基线（B3838/B3899 同族）。
 * 现在：不判定 ⇒ 写 `…_degraded.json`（留档但不当基线）；有判定 ⇒ 才写 canonical。
 */
const verdict = GATE
  ? triggerRateGate({ okCount: ok.length, degradedPlots, rows })
  : null;

out.degradedPlots = degradedPlots;
out.verdict = !verdict ? 'ad-hoc' : verdict.code === 3 ? 'no-verdict' : verdict.code === 1 ? 'fail' : 'ok';
out.noVerdictReason = verdict && verdict.code === 3 ? verdict.message : null;
fs.mkdirSync(path.join(process.cwd(), 'docs/evidence'), { recursive: true });
{
  const canonical = process.env.TRIGGER_RATE_OUT || 'docs/evidence/_tmp_b4042_trigger_rate.json';
  const { path: outFile, isBaseline } = chooseTriggerRateEvidencePath({
    verdict: out.verdict,
    canonical,
    degraded: process.env.TRIGGER_RATE_OUT_DEGRADED,
  });
  fs.writeFileSync(path.join(process.cwd(), outFile), JSON.stringify(out, null, 2), 'utf8');
  if (!isBaseline) {
    console.log(`（本次不判定 ⇒ 证据写到 ${outFile}，**不覆盖**可判定基线）`);
  }
}

if (GATE) {
  if (verdict.code === 3) {
    console.log('[gate] ⚠ ' + verdict.message + '（exit 3）');
    console.log('        处置：等 OSM 通道恢复（/api/health.overpassProxy.channel.resumeInSec 归零）后复跑一次');
    process.exit(3);
  }
  if (verdict.code === 1) {
    console.log('[gate] ✗ ' + verdict.message);
    for (const r of verdict.suspects ?? []) console.log('        - ' + r.reason + ' ' + (r.siteRate * 100).toFixed(0) + '%');
    console.log('        恒真判据通常意味着它没在测量它声称测量的东西（B4041 同型）');
    process.exit(1);
  }
  console.log('[gate] ✓ ' + verdict.message);
}
