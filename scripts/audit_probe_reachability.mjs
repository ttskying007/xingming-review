#!/usr/bin/env node
/**
 * **B5256 —— 探针"存在"不等于"有人能跑"：每个 `probe_*.mjs` 必须有入口或被显式标为历史。**
 *
 * 现场（B5254 普查）：119 个 probe 里 **7 个**除了自动生成的 `docs/probes_索引.md` 之外，
 * **没有被任何 npm script / `probe:panels` 注册表 / AGENTS / docs 引用** ⇒ 只有写它的人知道怎么跑。
 * 其中 `probe_b4431_lowest_reason_ui.mjs` 用登录 token（不带模块授权）⇒ 阴宅只到「需要激活」门，
 * 早就跑不出结论了（B5245 同坑），却一直"存在"。
 *
 * 判据：每个 probe 至少满足一条
 *  ① 出现在 `package.json` 的 scripts 里；
 *  ② 出现在 `scripts/probe_panels_all.mjs` 的注册表里；
 *  ③ 被 `AGENTS.md` 或 `docs/**.md`（索引以外）提到；
 *  ④ 在 `HISTORICAL` 白名单里（**必须写明为什么可以不跑**）。
 *
 * 用法：`node scripts/audit_probe_reachability.mjs [--gate] [--json]`
 * 退出码：0 通过；1 有孤儿（`--gate` 时）
 */
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

/**
 * **B5270 —— 反证入口**：`PROBE_REACH_ROOT=<dir>` 时以该目录为根（用于"造一个孤儿探针必须红"）。
 * 正常运行时不需要设置。
 */
const ROOT = process.env.PROBE_REACH_ROOT || '.';

const GATE = process.argv.includes('--gate');
const AS_JSON = process.argv.includes('--json');

/**
 * 允许"无入口"的探针（每条都要写清原因）。
 * 加进来意味着：**以后没人会跑它，别指望它替你看守任何东西**。
 */
const HISTORICAL = {
  'probe_b4074_yang_sanyao_ui.mjs': 'B4074 一次性取证（八宅门主灶三要采集 UI），结论已进台账',
  'probe_b4384_trail_contrast.mjs': 'B4384 一次性取证（风粒子材质对比度），需人工看图',
  'probe_b4431_lowest_reason_ui.mjs': 'B4431 已失效（登录 token 无模块授权 + 下拉流程过期）；由 probe_b5254 取代',
  'probe_b4438_theme_default.mjs': 'B4438 一次性取证（默认主题深色），现由 probe_b5247 主题无关量测覆盖',
  'probe_b4451_yin2d_overlay_alignment.mjs': 'B4451 受阻登记（坐标级对齐无法自动判），见台账',
  'probe_b4505_yang_family_ui.mjs': 'B4505 一次性取证（阳宅成员冲煞），现由 probe_home_layout_* 覆盖',
  'probe_b5075_batch_ming_lazy_chunk.mjs': 'B5075 一次性取证（批命惰性 chunk 可达性），构建闸门已覆盖',
};

const probes = fs.readdirSync(path.join(ROOT, 'scripts')).filter((f) => /^probe_.*\.mjs$/.test(f)).sort();
const read = (rel) => {
  try { return fs.readFileSync(path.join(ROOT, rel), 'utf8'); } catch { return ''; }
};
const PKG = read('package.json');
const REGISTRY = read('scripts/probe_panels_all.mjs');
const AGENTS = read('AGENTS.md');
const docs = fs.readdirSync(path.join(ROOT, 'docs')).filter((f) => f.endsWith('.md') && !f.includes('probes_索引'))
  .map((f) => fs.readFileSync(path.join('docs', f), 'utf8')).join('\n');

const rows = probes.map((p) => {
  const viaPkg = PKG.includes(p);
  const viaRegistry = REGISTRY.includes(p);
  const viaDocs = AGENTS.includes(p) || docs.includes(p);
  const historical = Object.prototype.hasOwnProperty.call(HISTORICAL, p);
  return { probe: p, viaPkg, viaRegistry, viaDocs, historical, reachable: viaPkg || viaRegistry || viaDocs || historical };
});

const orphans = rows.filter((r) => !r.reachable);
const reachable = rows.length - orphans.length;

if (AS_JSON) {
  console.log(JSON.stringify({ total: rows.length, reachable, orphans: orphans.map((o) => o.probe), rows }, null, 1));
} else {
  console.log(`probe 总数 ${rows.length} ｜ 有入口/已登记历史 ${reachable} ｜ **孤儿 ${orphans.length}**`);
  for (const o of orphans) {
    console.log(`  ✗ ${o.probe} —— 不在 package.json / probe:panels 注册表 / AGENTS / docs，且未登记为历史`);
  }
  const hist = rows.filter((r) => r.historical);
  if (hist.length) console.log(`  · 已登记为历史（不再跑）：${hist.length} 个`);
}
if (orphans.length && GATE) process.exit(1);
