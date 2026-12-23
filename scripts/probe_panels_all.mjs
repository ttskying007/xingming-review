/**
 * B4363 —— **面板实机复检一条命令**（把"每次发布后手工跑几个探针"固化）
 *
 * 由来（AGENTS §〇.7）：每次发布后要复检 阴宅 3D / 阳宅布局+五视图 / 门店布局 / 迁坟。
 * 以前是手工逐个跑、逐个看 `PROBE_ASSERT`，**结论只活在当次终端里**；改成一条命令：
 *   `npm run probe:panels`            —— 串行跑全部探针（约 4–6 分钟）
 *   `npm run probe:panels -- --only=store`  —— 只跑一个
 *   `npm run probe:panels -- --json`  —— 机器可读汇总（落盘用）
 *
 * B5073 —— **命名跟着内容走**：起批时是 4 个（B4363），现已有 **7 个**
 * （门店 / 住宅户型 / 阳宅布局 / 五视图 / 迁坟 / 阴宅 3D / 阴宅 2D）。
 * 旧汇总行把「四」写死在文案里（而实际已有 7 个）——读者会以为少跑了 3 个（B5060「命名与内容不符」同族）。
 * ⇒ 汇总行改成「面板复检」，数量以实际为准。
 *
 * 判据：**每个探针自己带 `PROBE_ASSERT`**（内容级），本脚本只负责"有没有跑、退出码、耗时、最后一行断言"。
 * 任何一个非 0 ⇒ 整体 exit 1（3 = 不适用，如实透传但不算失败）。
 */
import { spawn } from 'node:child_process';
import { evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖

const PROBES = [
  { key: 'store', name: '门店布局', script: 'scripts/probe_store_layout_recheck.mjs' },
  // B4901：**「住宅布局」（fengshuiHomeLayout）**此前从未被覆盖 ——
  // 原有 `home` 打的是「住宅风水设计」（fengshuiYang），两者是不同面板（B4901 实测）
  { key: 'home-layout', name: '住宅布局（户型）', script: 'scripts/probe_b4901_home_layout_panel.mjs' },
  { key: 'home', name: '阳宅布局', script: 'scripts/probe_home_layout_recheck.mjs' },
  { key: 'home-views', name: '阳宅五视图', script: 'scripts/probe_home_layout_views.mjs' },
  { key: 'grave', name: '迁坟', script: 'scripts/probe_grave_relocation_recheck.mjs' },
  { key: 'yin3d', name: '阴宅 3D', script: 'scripts/probe_yin3d_layer_stats.mjs' },
  // B4669：2D 侧（今日 B4641–B4668 的改动都在这里，必须进常规复检，否则将来静默回归没人发现）
  { key: 'yin2d', name: '阴宅 2D', script: 'scripts/probe_b4642_yin2d_elements.mjs' },
  /**
   * **B5250 —— 把 B5244/B5247/B5248/B5249 新写的四支探针挂进注册表。**
   *
   * 由来：它们此前都是"跑过一次留证据"，**没有任何入口能再跑** —— 正是 B5173（probe 无索引）
   * 与 B5238（probe_* 归 manual-ok）说过的坑：探针写出来不挂入口 = 下次没人会跑。
   * `optional: true` ⇒ 默认不跑（它们各自 1–3 分钟且要起浏览器），用 `--include-optional` / `--only=<key>` 触发。
   */
  { key: 'text-clip', name: '字号裁切（全站 15 面板）', script: 'scripts/probe_b5244_text_clip.mjs', optional: true },
  { key: 'panel-content', name: '面板内容级（11 块）', script: 'scripts/probe_b5247_panel_content.mjs', optional: true },
  { key: 'xingming', name: '姓名学（端到端）', script: 'scripts/probe_b5248_xingming_input.mjs', optional: true },
  { key: 'zeri', name: '开业择日（端到端）', script: 'scripts/probe_b5249_zeri_input.mjs', optional: true },
  { key: 'lowest-reason', name: '最低项为什么（含不计分过滤）', script: 'scripts/probe_b5254_lowest_reason_ui.mjs', optional: true },
  { key: 'page-batch-ids', name: '页面批次号（7 面板 0 处）', script: 'scripts/probe_b5266_page_batch_ids.mjs', optional: true },
  { key: 'summary-report', name: '综合报告（新增 6 块 + 目录 + 打印样式）', script: 'scripts/probe_b5276_summary_report.mjs', optional: true },
  /**
   * B5651 —— K 线「有效系统 N/7（回填 M）+ 缺项清单」的**真机悬停**。
   * 源码锁只能证明写了；本探针证明确实渲染出来（默认盘实测 5/7，缺铁板/邵子）。
   */
  { key: 'lifekline-coverage', name: '人生K线有效系统数', script: 'scripts/probe_b5651_lifekline_coverage.mjs', optional: true },
  /**
   * B5674 —— 3D「同点数换坐标」浏览器红例（复审 MAP-02）：
   * 冻结 DEM/相机，注入同点数平移后的水线/穴点，断言图层几何/对象位置确实变化。
   */
  { key: 'yin3d-revision', name: '阴宅3D同点数换坐标', script: 'scripts/probe_b5674_yin3d_revision.mjs', optional: true },
  /**
   * B5685 —— 五视图运行时矩阵（2D/卫星/3D地形/3D寻龙/Cesium 各自非零图元）。
   * 与 `audit_yin_fourview_coverage`（静态消费面）互补：这是"切过去真的画了"。
   */
  { key: 'fiveview', name: '五视图运行时计数', script: 'scripts/probe_b5685_fiveview_matrix.mjs', optional: true },
  /**
   * B5693 —— 重复 N 轮出 P50/P95（冷存储新 context；n 小时 P95≈max，注明非验收）。
   */
  { key: 'perf-percentiles', name: '性能分位（N 轮）', script: 'scripts/probe_b5693_surface_perf_percentiles.mjs', optional: true },
  /**
   * B5697 —— 2D 地图控制点投影误差（独立 Web Mercator 实现 vs Leaflet，z12–z16，9 点/档）。
   */
  { key: 'map-control', name: '2D 控制点投影误差', script: 'scripts/probe_b5697_map_control_points.mjs', optional: true },
  { key: 'pdf-pages', name: '导出 PDF 实际页数（vs 预估）', script: 'scripts/probe_b5293_pdf_pages.mjs', optional: true },
];

const argv = process.argv.slice(2);
const KNOWN = new Set(['--json', '--only', '--include-optional']);
const unknown = argv.filter((a) => a.startsWith('--') && !KNOWN.has(a) && !a.startsWith('--only='));
if (unknown.length) {
  console.error(`✗ 未知参数：${unknown.join(' ')}`);
  console.error('用法：npm run probe:panels [-- --json] [-- --include-optional] [-- --only=' + PROBES.map((p) => p.key).join('|') + ']');
  process.exit(2);
}
const AS_JSON = argv.includes('--json');
const onlyArg = argv.find((a) => a.startsWith('--only='));
const only = onlyArg ? onlyArg.split('=')[1] : '';
if (only && !PROBES.some((p) => p.key === only)) {
  console.error(`✗ --only=${only} 不认识；可选：${PROBES.map((p) => p.key).join(' / ')}`);
  process.exit(2);
}
/**
 * 演练用：`PROBE_PANELS_SCRIPT_OVERRIDE='{"store":"tests/fixtures/x.mjs"}'`
 * 把某个探针换成"注定失败"的脚本，用来证明本命令**真的会红**（B3862 同款手法）。
 */
const override = (() => {
  try { return JSON.parse(process.env.PROBE_PANELS_SCRIPT_OVERRIDE || '{}'); } catch { return {}; }
})();
const includeOptional = argv.includes('--include-optional');
const list = (only ? PROBES.filter((p) => p.key === only)
  : PROBES.filter((p) => includeOptional || !p.optional))
  .map((p) => (typeof override[p.key] === 'string' && override[p.key] ? { ...p, script: override[p.key] } : p));

/** 跑一个探针：拿到退出码 + 末尾 PROBE_ASSERT 行 */
const runOne = (script) => new Promise((resolve) => {
  const t0 = Date.now();
  const child = spawn(process.execPath, [script], { stdio: ['ignore', 'pipe', 'pipe'] });
  let out = '';
  child.stdout.on('data', (d) => { out += String(d); });
  child.stderr.on('data', (d) => { out += String(d); });
  child.on('error', () => resolve({ code: 1, ms: Date.now() - t0, assertLine: 'spawn error' }));
  child.on('close', (code) => {
    const lines = out.split(String.fromCharCode(10)).map((l) => l.trim()).filter(Boolean);
    let line = lines.filter((l) => l.includes('PROBE_ASSERT') || l.includes('失败面板')).pop() ?? '';
    if (!line) {
      /**
       * B4363b：**有的探针不打 PROBE_ASSERT**（如 `probe_yin3d_layer_stats.mjs` 主要输出 JSON）。
       * 退一步从最后一行的 JSON 里摘出"该看的三个数"，否则汇总行是空的（读者以为没跑）。
       */
      for (let i = lines.length - 1; i >= 0 && i >= lines.length - 5; i -= 1) {
        if (!lines[i].startsWith('{')) continue;
        try {
          const j = JSON.parse(lines[i]);
          const parts = [];
          if (j.pageErrors !== undefined) parts.push(`pageErrors=${j.pageErrors}`);
          if (Array.isArray(j.subEmpty)) parts.push(`subEmpty=${JSON.stringify(j.subEmpty)}`);
          if (Array.isArray(j.empty)) parts.push(`empty=${JSON.stringify(j.empty)}`);
          if (j.layers !== undefined) parts.push(`layers=${j.layers}`);
          line = parts.join(' ');
        } catch { /* 不是 JSON，继续往前找 */ }
        break;
      }
    }
    resolve({ code: code ?? 1, ms: Date.now() - t0, assertLine: line.slice(0, 220) });
  });
});

const results = [];
for (const p of list) {
  if (!AS_JSON) process.stderr.write(`… ${p.name}（${p.script}）\n`);
  const r = await runOne(p.script);
  results.push({ key: p.key, name: p.name, script: p.script, ...r });
  if (!AS_JSON) {
    const mark = r.code === 0 ? '✓' : (r.code === 3 ? '・不适用' : '✗');
    console.log(`${mark} ${p.name}  ${Math.round(r.ms / 1000)}s  ${r.assertLine}`);
  }
}

const failed = results.filter((r) => r.code !== 0 && r.code !== 3);
/**
 * B4467 —— **复检结论要落盘**（否则只活在当次终端里，锁无从消费）。
 * `PROBE_PANELS_OUT=docs/evidence/_tmp_xxx.json` 指定路径；不给就不写（保持零副作用）。
 */
if (process.env.PROBE_PANELS_OUT) {
  try {
    const { writeFileSync, mkdirSync } = await import('node:fs');
    const { dirname } = await import('node:path');
    const payload = {
      at: new Date().toISOString(),
      passed: results.length - failed.length,
      total: results.length,
      failed: failed.map((f) => f.key),
      results,
    };
    const out = process.env.PROBE_PANELS_OUT;
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(payload, null, 1), 'utf8');
  } catch { /* 落盘失败不影响退出码 */ }
}
/**
 * B4904 —— **最后运行时间要落盘**（B4315 `selfcheck3d_never` 的同族）。
 *
 * 现场：`probe:panels` 7 项是**手动**入口（B4903），而"多久没跑"没有任何记录
 * ⇒ `patrol:health` 无法提醒"面板复检已经 N 天没做"（有观测但没提醒 = 半个观测）。
 *
 * 落 `docs/evidence/_panels_last_run.json`（**不带 `_tmp_`**：这是长期台账，不是临时产物），
 * 含 `at / passed / total / na / failed / durationMs`。
 */
// B5576：默认落点走 evidencePath（`XMSY_EVIDENCE_DIR` 让测试/预检不写仓库长期台账）。
// 长期台账语义不变：默认仍是 `docs/evidence/_panels_last_run.json`（不带 `_tmp_`）。
const LAST_RUN = process.env.PANELS_LAST_RUN || evidencePath('_panels_last_run.json');
try {
  const { writeFileSync, mkdirSync } = await import('node:fs');
  const { dirname } = await import('node:path');
  const naKeys = results.filter((r) => r.code === 3).map((r) => r.key);
  mkdirSync(dirname(decodeURIComponent(LAST_RUN)), { recursive: true });
  writeFileSync(decodeURIComponent(LAST_RUN), JSON.stringify({
    at: new Date().toISOString(),
    passed: results.length - failed.length - naKeys.length,
    total: results.length,
    na: naKeys,
    failed: failed.map((f) => f.key),
    durationMs: results.reduce((a, r) => a + (r.ms || 0), 0),
  }, null, 1), 'utf8');
} catch { /* 落盘失败不影响退出码 */ }
if (AS_JSON) {
  console.log(JSON.stringify({ at: new Date().toISOString(), failed: failed.map((f) => f.key), results }, null, 1));
} else {
  const na = results.filter((r) => r.code === 3).map((r) => r.key);
  console.log(`\n面板复检：${results.length - failed.length - na.length}/${results.length} 通过`
    + (na.length ? `（不适用：${na.join(',')}）` : '')
    + (failed.length ? ` ｜ **失败：${failed.map((f) => f.key).join(',')}**` : ''));
}
process.exit(failed.length ? 1 : 0);
