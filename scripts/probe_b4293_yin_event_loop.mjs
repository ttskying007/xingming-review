/**
 * B4293 探针：阴宅分析是否**阻塞事件循环**（阴宅未进 worker，CPU 段落会卡住全站）
 *
 * 背景：阴宅慢请求台账里 `analysisMs` p90 4,380ms / **max 40,444ms**，`terrainMs` max 14,466ms。
 * 而 `/api/fengshui/yin` 是**进程内**执行（不像 `/api/analyze` 走 engine worker）——
 * 若这些 CPU 段确实阻塞事件循环，一个复杂地块就能让 /api/health、静态资源全部排队。
 *
 * 做法：在**同一进程**里跑分析，同时用 setInterval(50ms) 采样"实际间隔"，
 *   记录最大停顿（maxGapMs）≥ 阈值即判定"存在可感知阻塞"，并把分段计时一并落盘。
 * 注意：这里用**合成 DEM**（不传 demData）避免外部网络，测的是纯 CPU 部分的下界。
 *
 * exit 0 = 无显著阻塞（maxGap < 250ms）；exit 1 = 有显著阻塞；exit 3 = 不适用。
 */
import fs from 'fs';

const THRESHOLD_MS = 250;
const INTERVAL_MS = 50;

// 关键：先完成模块加载（tsx 下动态 import 会编译大量模块，实测 5.5s）——
// 若把它算进计时，测到的是"探针启动成本"，而不是"引擎阻塞事件循环"。
const argOf = (k, d) => {
  const i = process.argv.indexOf('--' + k);
  return i > 0 && process.argv[i + 1] !== undefined ? process.argv[i + 1] : d;
};
const LAT = Number(argOf('lat', 34.38));
const LNG = Number(argOf('lng', 109.27));
const RADIUS = Number(argOf('radius', 5));
const { analyzeYinHouse } = await import('../src/engine/fengshui/yin/index.ts');

const probes = [];
let t0 = Date.now();
const timer = setInterval(() => probes.push(Date.now()), INTERVAL_MS);
t0 = Date.now();
probes.length = 0;
const progress = [];
let report;
try {
  report = await analyzeYinHouse(
    { latitude: LAT, longitude: LNG, radiusKm: RADIUS, schools: ['xingshi'] },
    undefined,
    (percent, message) => progress.push({ at: Date.now() - t0, percent, message: String(message).slice(0, 40) }),
  );
} catch (e) {
  clearInterval(timer);
  console.error('探针执行失败：', e?.message || e);
  process.exit(1);
}
const totalMs = Date.now() - t0;
clearInterval(timer);

// 计算最大间隔（含首尾）
const gaps = [];
let prev = t0;
for (const t of probes) { gaps.push(t - prev); prev = t; }
gaps.push(Date.now() - prev);
const maxGap = Math.max(...gaps);
const sorted = [...gaps].sort((a, b) => a - b);
const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? 0;

const det = (report?.results?.[0]?.details ?? {});
const timings = det.osmTimings || {};

const out = {
  input: { LAT, LNG, RADIUS },
  ok: maxGap < THRESHOLD_MS,
  thresholdMs: THRESHOLD_MS,
  intervalMs: INTERVAL_MS,
  totalMs,
  samples: probes.length,
  maxGapMs: maxGap,
  p95GapMs: p95,
  overThreshold: gaps.filter((g) => g >= THRESHOLD_MS).length,
  phases: {
    demMs: timings.demMs, terrainMs: timings.terrainMs, osmMs: timings.osmMs,
    analysisMs: timings.analysisMs, earlyWaterMs: timings.earlyWaterMs, totalMs: timings.totalMs,
    // B4294：工作量规模（判断 40s 是"点多"还是"单点慢"）
    candidates: timings.candidates, evaluatedPoints: timings.evaluatedPoints,
    veins: timings.veins, analysisPerPointMs: timings.analysisPerPointMs,
  },
  demSource: timings.demSource,
  progress,
  // 阻塞落点：maxGap 的"结束时刻"最接近哪条 progress（用于定位同步段）
  maxGapEndAt: (() => {
    let prev = t0; let best = { gap: 0, endAt: 0 };
    for (const t of probes) { const g = t - prev; if (g > best.gap) best = { gap: g, endAt: t - t0 }; prev = t; }
    const gEnd = Date.now() - prev; if (gEnd > best.gap) best = { gap: gEnd, endAt: Date.now() - t0 };
    return best;
  })(),
};

fs.mkdirSync('docs/evidence', { recursive: true });
fs.writeFileSync('docs/evidence/_tmp_b4293_yin_event_loop.json', JSON.stringify(out, null, 2), 'utf8');
console.log(JSON.stringify(out));

if (!out.ok) {
  console.error(`❌ 阴宅分析阻塞事件循环：最大停顿 ${maxGap}ms ≥ ${THRESHOLD_MS}ms（analysisMs=${timings.analysisMs} terrainMs=${timings.terrainMs}）`);
  process.exit(1);
}
console.log(`✅ 未发现显著阻塞：maxGap ${maxGap}ms < ${THRESHOLD_MS}ms（total ${totalMs}ms）`);
process.exit(0);
