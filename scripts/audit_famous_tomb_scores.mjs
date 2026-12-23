#!/usr/bin/env node
/**
 * B4064 — **历史名墓评分审计**：判据对"公认吉地"是否给出合理分数
 *
 * 由来（B4063）：抽 10 个秦汉名墓，`overall 74–99`、`veto 0/5` —— 这是"判据不误伤"的正面证据。
 * 本脚本把 **47 个预设名墓**全跑一遍，回答三个问题：
 *   ① 有没有名墓被压到「不宜立穴」（<60）；
 *   ② 有没有名墓被硬否决（veto>0）；
 *   ③ overall 分布是否集中在高档（名墓本就选址优良）。
 *
 * 用法：node scripts/audit_famous_tomb_scores.mjs [--limit N] [--radius 2] [--json] [--md <path>]
 * 说明：每点约 3–10s（真实 DEM+OSM），47 点约 5–8 分钟；点间 1.8s 间隔避免限流。
 * **半径默认 2km**（B4065）：1km 会切掉大格局帝陵的来龙/明堂，导致系统性低分。
 */
import fs from 'node:fs';
import { createCooldownTracker } from './lib/osm_cooldown.mjs';
import { execSync } from 'node:child_process';
import path from 'node:path';
import { installOfflineProbeAuth } from './lib/probe_auth.mjs';
import { probeHeaders } from './lib/probe_headers.mjs';   // B5169：探针自报身份
installOfflineProbeAuth();

const args = process.argv.slice(2);
const LIMIT = Number((() => { const i = args.indexOf('--limit'); return i >= 0 ? args[i + 1] : '999'; })());
const AS_JSON = args.includes('--json');
const mdIdx = args.indexOf('--md');
const mdPath = mdIdx >= 0 ? args[mdIdx + 1] : null;
const BASE = process.env.PROBE_BASE || 'http://127.0.0.1:3000';
/**
 * B4065 — **半径可调**（默认 2km）。
 *
 * 实测（2026-11-08）：同一批名墓 1km vs 2km —— 唐乾陵 75→**81**、黄帝陵 76→**89**、桥陵 59→**81**，
 * 候选加权分从 19–44 跃到 57–67。⇒ 「山地帝陵系统性低分」的真因是**采样窗口太小**
 * （1km 切掉了大格局的来龙/明堂），不是"判据偏向小局"。
 * 而 2km 在 B4044 之后**能拿到真实 DEM**（133×133@30m，非合成）。
 */
const RADIUS_KM = Number((() => { const i = args.indexOf('--radius'); return i >= 0 ? args[i + 1] : '2'; })());
/**
 * B4116 — `--compare-radii 1,2,3`：**一键复现"哪个半径判别力最好"**。
 *
 * 由来（B4084）：1/2/3km 的对比是手工跑三次再人眼比对得出的
 * （1km: median 84 / <60 4 例 / 否决 5；2km: 85 / 0 / 0；3km: 87 / 3 / —）。
 * 结论"2km 判别力最好"写在台账里，但**没有可复跑的命令** ⇒ 情况一变就得再手跑一遍。
 */
const COMPARE_RADII = (() => {
  const i = args.indexOf('--compare-radii');
  if (i < 0) return null;
  return String(args[i + 1] || '1,2,3').split(',').map(Number).filter((x) => Number.isFinite(x) && x > 0);
})();
const INTERVAL_MS = Number((() => { const i = args.indexOf('--interval'); return i >= 0 ? args[i + 1] : '4000'; })());
const healthUrl = process.env.AUDIT_HEALTH_URL || 'http://127.0.0.1:3000/api/health';
const cooldownTracker = createCooldownTracker({ checkEvery: 5 });
/**
 * B4220 — 基线写盘判据（全量 + 成功率达标 + 非 compare）。
 * 见 `scripts/lib/tomb_baseline_rules.mjs` 顶部注释：`--limit` 子集原先也会写 history，
 * 让下一次全量跑拿"子集中位数"当基准比 ⇒ 假漂移。
 */
const { shouldAppendBaseline } = await import('./lib/tomb_baseline_rules.mjs');
let done = 0;


const src = fs.readFileSync(path.join(process.cwd(), 'src/data/tomb_presets.ts'), 'utf8');
const allPresets = [...src.matchAll(/name: '([^']+)'[\s\S]{0,400}?coord: \[([\d.]+), ([\d.]+)\]/g)]
  .map((m) => ({ name: m[1], lat: Number(m[2]), lng: Number(m[3]) }));
const presets = allPresets.slice(0, LIMIT);

const { token } = await (await fetch(`${BASE}/api/auth/login`, {
  method: 'POST', headers: { ...probeHeaders('b5169-audit_famous_tomb_scores'), 'content-type': 'application/json' },
  body: JSON.stringify({ identifier: process.env.PROBE_USER || '13800002700', password: process.env.PROBE_PASS || 'Probe2757#ok', deviceId: 'probe-tombs' }),
})).json();

const rows = [];
const RADII = COMPARE_RADII ?? [RADIUS_KM];
for (const t of presets) {
 for (const rk of RADII) {
  const cosLat = Math.cos((t.lat * Math.PI) / 180);
  const bbox = [t.lng - rk / (111 * cosLat), t.lat - rk / 111, t.lng + rk / (111 * cosLat), t.lat + rk / 111];
  try {
    const r = await fetch(`${BASE}/api/fengshui/yin`, {
      method: 'POST', headers: { ...probeHeaders('b5169-audit_famous_tomb_scores'), 'content-type': 'application/json', authorization: `Bearer ${token }` },
      body: JSON.stringify({ latitude: t.lat, longitude: t.lng, radiusKm: rk, bbox }),
    });
    if (!r.ok) { rows.push({ ...t, ok: false, status: r.status }); continue; }
    const d = await r.json();
    const det = d.results?.[0]?.details ?? {};
    const bp = det.bestPoints ?? [];
    rows.push({
      ...t, radiusKm: rk, ok: true,
      overall: d.overallScore,
      terrain: d.terrainType,
      vetoed: bp.filter((p) => p.veto?.vetoed).length,
      /**
       * **B5253 —— 候选数必须一起记**。
       * 现场：某次输出 `明康陵(80, 明堂不纳气/路反弓)` —— 读起来像"80 分也被硬否决"，
       * 而事实是 **5 个候选里只有部分被否**，80 是报告总分（最佳点，未被否）。
       * 不带分母的"被否决"会被读成"整盘不宜立穴"。
       */
      bpCount: bp.length,
      vetoReasons: [...new Set(bp.flatMap((p) => p.veto?.reasons ?? []))],
      demSynthetic: !!det.osmTimings?.demSynthetic,
      /**
       * B4085b — **取数降级必须进基线**（否则两次运行的差异会被误当成"判据变了"）。
       * 实测：服务端刚重启（缓存冷）那次 min 60 / median 85，缓存暖后两次都是 min 65 / median 86 ——
       * 差 5 分的根因是 OSM/DEM 取数完整性，不是算法。
       */
      osmDegraded: !!det.osmDegraded,
      demSource: det.osmTimings?.demSource ?? null,
      scores: bp.map((p) => p.score),
      /**
       * B5018 —— **每座墓的五维明细与网格必须留档**（否则"这个地块为什么掉分"只能重跑 47 座）。
       *
       * 现场（B5015）：清昭陵 10km 49 分、2km 83 分，我之所以能指出"sand 81→36 是最大降幅"，
       * 是因为临时写了个探针单独打了这两次 —— 而**逐点明细只存在 `_tmp_b4064_tomb_scores.json`，
       * 下次运行就覆盖**（B3839b 同族）。逐点明细应当落在**不带 `_tmp_` 的旁路文件**里。
       */
      demResolutionM: det.dem?.resolution ?? null,
      topScores: bp[0]?.scores ?? null,
      topCoord: bp[0]?.coord ?? null,
    });
  } catch (e) {
    rows.push({ ...t, radiusKm: rk, ok: false, error: String(e?.message ?? e).slice(0, 80) });
  }
 }
  /**
   * B4086 — **自适应节流**（B4085 实测：47 墓连跑有 28 个取数降级）。
   *
   * 根因是服务端的 **OSM 通道级冷却**（`OSM_FAIL_COOLDOWN_MS` 120s，B3766/B3768）：
   * 上游一抖，整个通道被封 2 分钟，冷却窗口内的地块直接 `osmDegraded`。
   * 脚本原先每 1.8s 一个，等于**主动踩进冷却**。
   *
   * 现：①间隔可配（`--interval`，默认 4000ms）；
   *     ②每 5 个地块查一次 `/api/health.osmChannel.failedUntil`，若仍在冷却就**等到解除**（上限 130s）；
   *     ③等待次数进 summary（`cooldownWaits`），让"这次基准是不是等过冷却"可追溯。
   */
  done += 1;
  if (cooldownTracker.shouldCheck()) await cooldownTracker.checkAndWait();
  await new Promise((x) => setTimeout(x, INTERVAL_MS));
}

const ok = rows.filter((r) => r.ok).map((r) => r.overall).sort((a, b) => a - b);
const median = ok.length ? ok[Math.floor(ok.length / 2)] : 0;
const low = rows.filter((r) => r.ok && r.overall < 60);
const vetoed = rows.filter((r) => r.ok && r.vetoed > 0);
const synthetic = rows.filter((r) => r.ok && r.demSynthetic);
const out = {
  at: new Date().toISOString(), radiusKm: RADIUS_KM, total: rows.length, okCount: ok.length,
  min: ok[0] ?? null, median, max: ok[ok.length - 1] ?? null,
  band: { lt60: low.length, b60to79: ok.filter((v) => v >= 60 && v < 80).length, ge80: ok.filter((v) => v >= 80).length },
  lowNames: low.map((r) => `${r.name}(${r.overall})`),
  /**
   * B5253：写成「总分 X ｜ 被否 k/n 候选 ｜ 原因…」——
   * 分母（候选数）与总分（最佳点）分开写，避免「80 分却被硬否决」这种自相矛盾的读法。
   */
  vetoedNames: vetoed.map((r) => `${r.name}(总分 ${r.overall} ｜ 被否 ${r.vetoed}/${r.bpCount ?? '?'} 候选 ｜ ${(r.vetoReasons ?? []).join('/')})`),
  syntheticNames: synthetic.map((r) => r.name),
  rows,
};
/**
 * B4085 — **基准必须可追溯**（B4084 是人工比对出来的两次结果差异，不该靠记性）。
 *
 * 每次运行把摘要追加到 `docs/evidence/famous_tomb_baseline_history.jsonl`（含日期/半径/缓存版本），
 * 并与**同半径的上一次记录**对比 ⇒ 漂移自动提示（差值 ≥3 分或 <60 例数变化）。
 */
const HISTORY = process.env.TOMB_BASELINE_HISTORY || path.join(process.cwd(), 'docs/evidence/famous_tomb_baseline_history.jsonl');
const loadPrev = () => {
  if (!fs.existsSync(HISTORY)) return null;
  const nl = String.fromCharCode(10);
  const lines = fs.readFileSync(HISTORY, 'utf8').trim().split(nl).filter(Boolean);
  for (let i = lines.length - 1; i >= 0; i--) {
    try {
      const rec = JSON.parse(lines[i]);
      if (rec.radiusKm === RADIUS_KM) return rec;
    } catch { /* 坏行跳过 */ }
  }
  return null;
};
const cacheVer = (() => {
  try {
    const src = fs.readFileSync('server/fengshui_cache.ts', 'utf8');
    const m = src.match(/FS_ENGINE_CACHE_VERSION = '[^']+'/);
    return m ? m[0].split("'")[1] : null;
  } catch { return null; }
})();
const prev = loadPrev();
const degraded = rows.filter((r) => r.ok && (r.osmDegraded || r.demSynthetic));
/** B4993：取数完整的子集（跨运行比基准用这个，别用全体 —— 见 summary 注释） */
const cleanRows = rows.filter((r) => r.ok && !r.osmDegraded && !r.demSynthetic);
const medianOf = (rs) => {
  if (!rs.length) return null;
  const a = rs.map((r) => r.overall).sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
};
const summary = {
  at: out.at, radiusKm: RADIUS_KM, okCount: out.okCount, min: out.min, median: out.median, max: out.max,
  band: out.band, lowCount: out.lowNames.length, vetoCount: out.vetoedNames.length,
  /** B4221：**点名**（只记数量无法跨运行追查"这一次是谁被否决了"） */
  /**
   * B5253：history 只存**墓名**（数字随取数条件漂，名字稳定）。
   * 显示格式已改为 `名(总分 X ｜ 被否 k/n 候选 ｜ 原因)`，`split('(')[0]` 仍成立。
   */
  vetoedNames: out.vetoedNames.map((s) => String(s).split('(')[0]),
  lowNames: out.lowNames.map((s) => String(s).split('(')[0]),
  // B4117b：记下"墓数"与"半径数"—— 若 okCount ≠ tombCount×1，说明是 compare 产出（不该入 history）
  tombCount: presets.length,
  degradedCount: degraded.length,
  /**
   * B4992 —— **降级要点名**（B4221 已对"否决"做了这件事，降级漏了）。
   *
   * 现场（B4984）：同一晚连跑两次，第一次 `8/47 降级`、第二次 `0/47`，
   * 想"同点位前后对比"时必须知道**是哪 8 座** —— 而逐点数据只在 `docs/evidence/_tmp_b4064_tomb_scores.json`，
   * **后一次运行会覆盖它**（B3839b）。history 是 append-only ⇒ 名字必须写进 history。
   */
  degradedNames: degraded.map((r) => `${r.name}${r.demSynthetic ? '[合成DEM]' : ''}${r.osmDegraded ? '[OSM]' : ''}`),
  /**
   * B4993 —— **"只在取数完整的子集上算中位数"**（跨运行比基准的唯一公平做法）
   *
   * 现场（B4992）：同一天同代码三次运行，降级 **8 → 0 → 12**，median 跟着 **86 → 84 → 83**。
   * 那不是判据在变，是**分母从"哪些墓完整"一直在换**（B4221 已提示，但当年没有名字，做不了）。
   * 现在 `degradedNames` 有了 ⇒ 顺手把 clean 子集的统计也落下来：
   * 下次比较应优先比 `medianClean`（它剔掉了"这次恰好有几座缺 OSM"的噪声）。
   */
  cleanCount: cleanRows.length,
  medianClean: medianOf(cleanRows),
  minClean: cleanRows.length ? Math.min(...cleanRows.map((r) => r.overall)) : null,
  cooldownWaits: cooldownTracker.report().waits,
  intervalMs: INTERVAL_MS,
  cacheVersion: cacheVer, gitHead: (() => { try { return execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim(); } catch { return null; } })(),
};
if (COMPARE_RADII) {
  /**
   * B4116 — **按半径分组汇总**（这才是"哪个半径判别力最好"的直接答案）。
   * 判别力不看 median 高低，看 **<60 例数**与**被硬否决数**：
   * 分数虚高会掩盖真实问题（B4084 的结论）。
   */
  const byRadius = {};
  for (const r of rows) {
    const k = r.radiusKm ?? RADIUS_KM;
    (byRadius[k] ??= []).push(r);
  }
  console.log(String.fromCharCode(10) + '=== 半径对比（按 <60 例数与否决数看判别力，不看 median 高低）===');
  for (const rk of Object.keys(byRadius).map(Number).sort((a, b) => a - b)) {
    const rs = byRadius[rk];
    const okScores = rs.filter((r) => r.ok).map((r) => r.overall).sort((a, b) => a - b);
    const mid = okScores.length ? okScores[Math.floor(okScores.length / 2)] : null;
    const lt60 = rs.filter((r) => r.ok && r.overall < 60).map((r) => `${r.name}(${r.overall})`);
    const vetoed = rs.filter((r) => r.ok && (r.vetoed ?? 0) > 0).map((r) => r.name);
    const degradedN = rs.filter((r) => r.ok && (r.osmDegraded || r.demSynthetic)).length;
    console.log(`  @${rk}km  n=${rs.length}  median=${mid}  <60=${lt60.length}${lt60.length ? ` [${lt60.join(', ')}]` : ''}`
      + `  否决=${vetoed.length}  降级=${degradedN}`);
  }
  console.log('');
}

if (COMPARE_RADII) {
  // B4117：compare 模式下 rows 混了多个半径，**跳过单半径 summary**（否则会打出"94/94 @2km"这种错话）
  console.log(`（compare 模式：共 ${rows.length} 条 = ${presets.length} 墓 × ${RADII.length} 半径；单半径汇总已跳过）`);
} else if (degraded.length > 0) {
  console.log(`⚠ 取数降级 ${degraded.length}/${rows.length}（OSM 不全或合成 DEM）—— **本次基准不可与"取数完整"的运行直接比较**`);
  console.log(`   降级名单：${degraded.map((r) => r.name).slice(0, 6).join('、')}${degraded.length > 6 ? ' …' : ''}`);

}
if (!COMPARE_RADII && summary.medianClean !== null) {
  /**
   * B4993：**无条件**打印 clean 子集（即便 0 座降级 —— 那时它等于全体，也是同一句话的一部分）。
   * 首版把它挂在「有降级」的门里 ⇒ 零降级的那次反而不打（本轮 `--limit 8` 当场发现）。
   * （注释里不要复写那行字面量 —— 锁会命中注释，这是 B4260 的第 4 次。）
   */
  console.log(`   取数完整子集：${summary.cleanCount} 座 ｜ median ${summary.medianClean} ｜ min ${summary.minClean}`
    + `（跨运行比基准优先看这一行 —— 全体 median 会随"这次几座缺 OSM"漂）`);
}
if (prev) {
  /**
   * B4221 — **只比 median 会两头都错**：
   * ①否决数 0→2、min 65→61 这类变化它一句话不说；
   * ②median 真变 3 分时它喊"基准漂移"，而那次运行可能有一半地块取数降级（分母都不一样）。
   * 现按"同一把尺子"分三类：stable / data-condition（降级数差 ≥3）/ judgement-suspect。
   */
  const { classifyBaselineDrift } = await import('./lib/tomb_baseline_rules.mjs');
  const cur = {
    min: out.min, median: out.median, vetoCount: out.vetoedNames.length,
    lowCount: out.lowNames.length, degradedCount: degraded.length,
    // B4994：把 clean 子集也传进去 —— 否则 B4993 新增的字段**没有读者**（B3813 那条纪律）
    medianClean: summary.medianClean, cleanCount: summary.cleanCount, tombCount: summary.tombCount,
  };
  const drift = classifyBaselineDrift(prev, cur);
  const head = `对比 ${String(prev.at).slice(0, 10)} @${prev.radiusKm}km，缓存 ${prev.cacheVersion ?? '?'} → ${cacheVer ?? '?'}`;
  const detail = drift.notes.length ? drift.notes.join('｜') : `median 持平 ${out.median}`;
  if (drift.level === 'judgement-suspect') {
    console.log(`⚠ 判据变化嫌疑（${head}）：${detail}`);
    /**
     * **B5252b —— 建议顺序反了。**
     * 实测同一晚 8 分钟内三次运行（同代码、同缓存版本 97）：降级 11 / 1 / 0 座，
     * min 60 / 65 / 71，被硬否决 1 / 1 / 0 ⇒ **上游 OSM 可用性每次都在变**。
     * 直接把读者推去"查判据/阈值"会白花时间；先核对两次的取数条件，才是正确第一步。
     */
    console.log('   **先核对取数条件**：对比两次 history 行的 `degradedCount` / OSM 状态（同名墓缺路/缺水会改判据输入）；'
      + '条件确实相近后再查判据/阈值。');
  } else if (drift.level === 'data-condition') {
    console.log(`（与上次相比**条件不同**，不作为判据漂移：${detail}）`);
    console.log('   两次运行的取数完整性不同 ⇒ 分数不可直接比；要看判据是否变了，请挑同降级数的两次比。');
  } else {
    console.log(`（与上次 ${String(prev.at).slice(0, 10)} 相比稳定：${detail}）`);
  }
}
/**
 * B4117b — **compare 模式不得写 history**。
 *
 * 理由：`--compare-radii` 下 `rows` 混了多个半径，`summary.median` 是**混合值**
 * （实测污染成 `median 88 / okCount 94`）⇒ 写进去会让 `@2km` 基线永久偏移，
 * 下次正常跑时对比出"假漂移"（本次已实际发生并清理 2 条记录）。
 */
/**
 * B4220 — **写入前置判据**（全量 + 成功率 ≥90% + 非 compare）。
 * 拒绝时也要留痕：否则下次又变成"为什么这次没记录"的猜谜。
 */
const historyGate = shouldAppendBaseline({
  compareRadii: !!COMPARE_RADII,
  ranTombs: presets.length,
  allTombs: allPresets.length,
  okCount: summary.okCount,
});
if (!historyGate.ok) {
  console.log(`· 跳过写基线（原因：${historyGate.reason}）`);
} else {
  try {
    fs.mkdirSync(path.dirname(HISTORY), { recursive: true });
    fs.appendFileSync(HISTORY, JSON.stringify(summary) + String.fromCharCode(10), 'utf8');
  } catch { /* 记录失败不影响审计 */ }
}

if (AS_JSON) console.log(JSON.stringify(out, null, 2));
else {
  if (!COMPARE_RADII) console.log(`名墓 ${out.okCount}/${out.total} 成功（半径 ${RADIUS_KM}km）｜ overall min=${out.min} median=${out.median} max=${out.max}`);
  console.log(`分布：<60 ${out.band.lt60} ｜ 60–79 ${out.band.b60to79} ｜ ≥80 ${out.band.ge80}`);
  if (out.lowNames.length) console.log(`⚠ <60（疑似误伤）：${out.lowNames.join(', ')}`);
  if (out.vetoedNames.length) console.log(`⚠ 被硬否决：${out.vetoedNames.join(', ')}`);
  if (out.syntheticNames.length) console.log(`⚠ 合成地形：${out.syntheticNames.length} 个（结果不可信）`);
  if (!out.lowNames.length && !out.vetoedNames.length && !out.syntheticNames.length) console.log('✅ 无低分/无误否/无合成');
}
fs.mkdirSync(path.join(process.cwd(), 'docs/evidence'), { recursive: true });
fs.writeFileSync(path.join(process.cwd(), process.env.TOMB_SCORE_OUT || 'docs/evidence/_tmp_b4064_tomb_scores.json'), JSON.stringify(out, null, 2), 'utf8');
/**
 * B5018 —— **按半径留一份"最新逐点快照"**（不带 `_tmp_`，因此不会被 prune 掉、也不会互相覆盖）。
 *
 * 为什么不用 `_tmp_b4064_...`：那是"最近一次运行"的文件，**下一次运行就覆盖** ——
 * 而 B5015 需要的恰恰是"**同一座墓在 2km 与 10km 各是多少分、五维各是多少**"（跨半径对照）。
 * 文件名带半径 ⇒ 两个口径可以并存，48 小时后的会话仍能直接读。
 */
{
  const snap = process.env.TOMB_SNAPSHOT_OUT
    || path.join('docs/evidence', `tomb_scores_r${RADIUS_KM}km_latest.json`);
  try {
    fs.writeFileSync(path.join(process.cwd(), snap), JSON.stringify({
      at: out.at, radiusKm: RADIUS_KM, cacheVersion: cacheVer,
      rows: rows.filter((r) => r.ok).map((r) => ({
        name: r.name, overall: r.overall, terrain: r.terrain,
        demResolutionM: r.demResolutionM, demSynthetic: !!r.demSynthetic, osmDegraded: !!r.osmDegraded,
        topScores: r.topScores, vetoReasons: r.vetoReasons,
      })),
    }, null, 1), 'utf8');
  } catch (e) {
    console.warn('[tomb] 逐点快照写入失败（不影响基线）:', e instanceof Error ? e.message : e);
  }
}
if (mdPath) {
  const lines = ['# 历史名墓评分审计（B4064）', '', `名墓 ${out.okCount}/${out.total} ｜ min ${out.min} / median ${out.median} / max ${out.max}`, '', '| 名墓 | overall | terrain | veto | DEM |', '|---|---|---|---|---|'];
  for (const r of rows) lines.push(`| ${r.name} | ${r.overall ?? '-'} | ${r.terrain ?? '-'} | ${r.vetoed ?? '-'} | ${r.demSynthetic ? '合成' : '真实'} |`);
  fs.writeFileSync(path.join(process.cwd(), mdPath), lines.join('\n'), 'utf8');
}
