#!/usr/bin/env node
/**
 * B4432 —— 「**改了判据就必须 bump 引擎缓存版本**」的闸门（此前只有注释里的一句话）
 *
 * 由来（本轮实锤）：`FS_ENGINE_CACHE_VERSION` 停在 `2026-11-08-39`，而其后有 **7 批**改了阴宅判据/分数
 * （B4409 种子点 / B4410 三盘归一化 / B4412 地形限制 / B4419 坡度换算 / B4423 砂峰显著性 /
 *  B4424 白虎开口 / B4428 明细口径）。后果：
 *   ① 用户 TTL（10 分钟）内同坐标同 DEM 直接命中**旧判据**的报告 ⇒ 表现为"改了没效果"（B3387 同款）；
 *   ② **连我自己的测量都可能落在旧条目上**（B4427 的分数采集就可能是混合样本）。
 * 仓库里对这条规矩只有一行注释（AGENTS §8），没有任何机制。
 *
 * 判据（纯 git，不改仓库）：
 *   · 取**最后一次**修改 `FS_ENGINE_CACHE_VERSION` 的提交为 baseline；
 *   · 列出 baseline..HEAD 之间修改过**判据文件**的提交；
 *   · 其中**没有同时**修改 `server/fengshui_cache.ts` 的，就是"漏 bump"的漂移提交；
 *   · 漂移数 > `CACHE_BUMP_BASELINE`（默认 0）⇒ exit 1 并点名（可 `--allow <sha>` 给出理由豁免）。
 *
 * 用法：
 *   node scripts/audit_cache_version_bump.mjs [--json] [--gate] [--allow <sha>]
 *   node scripts/audit_cache_version_bump.mjs --selftest-drift   # 反证：假装有一个漏 bump 的提交
 */
import { execFileSync } from 'node:child_process';
import { assertKnownFlags } from './lib/cli_flags.mjs';

const argv = process.argv;
assertKnownFlags(argv, ['--json', '--gate', '--allow', '--selftest-drift', '--baseline', '--since'],
  'node scripts/audit_cache_version_bump.mjs [--json] [--gate] [--allow <sha>] [--selftest-drift]');

const has = (f) => argv.includes(f);
const val = (f, d) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : d; };
const allows = argv.reduce((acc, a, i) => (a === '--allow' ? [...acc, argv[i + 1]] : acc), []);

/** 判据文件：改动会直接改变**结果**（不含纯投影/注释密集的 index.ts） */
const JUDGEMENT_FILES = [
  'src/engine/fengshui/yin/point_selection.ts',
  'src/engine/fengshui/yin/four_symbols.ts',
  'src/engine/fengshui/yin/water_method.ts',
  'src/engine/fengshui/yin/xue_evaluation.ts',
  'src/engine/fengshui/yin/xue_qing.ts',
  'src/engine/fengshui/yin/mingtang.ts',
  'src/engine/fengshui/yin/dragon_vein_trace.ts',
  'src/engine/fengshui/yin/dragon_classify.ts',
  'src/engine/fengshui/yin/sand_orientation.ts',
  'src/engine/fengshui/yin/modern_sha.ts',
  'src/engine/fengshui/yin/osm_water_features.ts',
  /**
   * B4582 —— **"报告形状"文件**（不改分、但会新增/改字段）也必须 bump：
   * B4579/B4580 给 `familyFit` 加 `unresolved`，判据一条没动，可旧缓存里没有这个字段，
   * 用户 TTL 内看到的仍是"那位家人不存在"的旧报告。
   * 不含 `yin/index.ts`（注释/结构改动过于频繁，会变成狼来了）；它的**字段变化**由本清单里的
   * `family_members.ts` / `yang/scoring.ts` 等"字段定义点"代表。
   */
  'src/engine/family_members.ts',
  'src/engine/fengshui/yang/scoring.ts',
  'src/engine/date_selection/index.ts',
];
const CACHE_FILE = 'server/fengshui_cache.ts';

const git = (args) => execFileSync('git', args, { encoding: 'utf8' }).trim();

function lastBumpCommit() {
  /**
   * ⚠️ 必须用 `-G`（按 **diff 行** 匹配），不能用 `-S`（按"该子串出现次数变化"匹配）——
   * 升版本只是**改值**、出现次数不变，`-S` 会一路回退到很久以前（首版实测抓到 1a0a2f5a，
   * 于是报出 63 个"漂移提交"，全是历史噪声）。
   */
  const sha = git(['log', '-1', '--format=%h', '-G', 'FS_ENGINE_CACHE_VERSION[[:space:]]*=[[:space:]]*.', '--', CACHE_FILE]);
  return sha.split(String.fromCharCode(10))[0];
}

function driftSince(since) {
  const range = since ? `${since}..HEAD` : 'HEAD';
  const log = git(['log', range, '--format=%h|%s', '--', ...JUDGEMENT_FILES]);
  if (!log) return [];
  const commits = log.split('\n').filter(Boolean).map((l) => {
    const [sha, ...rest] = l.split('|');
    return { sha, subject: rest.join('|') };
  });
  return commits
    .filter((c) => !allows.includes(c.sha))
    .filter((c) => {
      // 该提交是否同时改了缓存版本文件
      const files = git(['show', '--name-only', '--format=', c.sha]);
      return !files.split('\n').includes(CACHE_FILE);
    });
}

/**
 * B4762 —— **"报告形状"文件 `yin/index.ts` 的漏网**：
 * 上面那张清单**刻意不含** `yin/index.ts`（注释/结构改动频繁），代价是
 * **在 index.ts 里 inline 新增一个 details 字段**（如 B4730 的 `mountainLayersBasis`）不会被任何判据盯到
 * —— 旧缓存里没有这个字段，TTL 内用户仍看旧报告。
 *
 * 规则：自上次 bump 以来，若某提交在 `yin/index.ts` 的 diff 里**新增了"字段式"行**
 * （`+` 开头、缩进 6–12 空格、形如 `name:` 或 `name,`），且该提交没改缓存版本文件 ⇒ 记一处 drift。
 * 只认"新增"，改注释/改字符串不会命中。
 */
const SHAPE_FILE = 'src/engine/fengshui/yin/index.ts';
function isFieldLine(l) {
  if (!l.startsWith('+')) return false;
  const body = l.slice(1);
  const indent = body.length - body.replace(/^ +/, '').length;
  if (indent < 6 || indent > 12) return false;
  const t = body.trim();
  const m = t.match(/^[A-Za-z_][A-Za-z0-9_]*/);
  if (!m) return false;
  const rest = t.slice(m[0].length);
  const delim = rest.trimStart()[0];
  if (delim !== ':' && delim !== ',') return false;
  const NOISE = ['className', 'type', 'color', 'weight', 'opacity', 'position', 'style', 'key', 'id', 'label', 'value', 'data'];
  return !NOISE.includes(m[0]);
}

function shapeDriftSince(since) {
  const NL = String.fromCharCode(10);
  const range = since ? `${since}..HEAD` : 'HEAD';
  const log = git(['log', range, '--format=%h|%s', '--', SHAPE_FILE]);
  if (!log) return [];
  const out = [];
  for (const line of log.split(NL).filter(Boolean)) {
    const [sha, ...rest] = line.split('|');
    if (allows.includes(sha)) continue;
    const files = git(['show', '--name-only', '--format=', sha]);
    if (files.split(NL).includes(CACHE_FILE)) continue;
    const diff = execFileSync('git', ['show', '--unified=0', '--format=', sha, '--', SHAPE_FILE], { encoding: 'utf8' });
    const real = diff.split(NL).filter(isFieldLine);
    if (real.length > 0) {
      out.push({ sha, subject: rest.join('|'), addedFields: real.map((l) => l.trim().slice(0, 40)).slice(0, 6) });
    }
  }
  return out;
}

const currentVersion = (execFileSync('node', ['-e',
  "const s=require('fs').readFileSync('server/fengshui_cache.ts','utf8');const m=/FS_ENGINE_CACHE_VERSION = '([^']+)'/.exec(s);process.stdout.write(m?m[1]:'')",
], { encoding: 'utf8' })).trim();

const baseline = val('--since') || lastBumpCommit();   // B4762b：--since 用于反证"回到上一次 bump 之前会报什么"
let drift = driftSince(baseline);
const shapeDrift = shapeDriftSince(baseline);
if (has('--selftest-drift')) {
  // 反证：假装 baseline 之后有一个"只改判据、不改版本"的提交
  drift = [...drift, { sha: 'deadbeef', subject: 'selftest: 改判据但不 bump 版本' }];
}

const limit = Number(val('--baseline', process.env.CACHE_BUMP_BASELINE ?? 0));
const out = { version: currentVersion, baselineCommit: baseline, driftCount: drift.length + shapeDrift.length, limit, drift, shapeDrift };

if (has('--json')) {
  console.log(JSON.stringify(out, null, 2));
} else {
  console.log(`引擎缓存版本：**${currentVersion}**（最近一次 bump 提交 ${baseline || '未知'}）`);
  console.log(`判据文件清单：${JUDGEMENT_FILES.length} 个`);
  if (drift.length === 0) {
    console.log('✓ 自上次 bump 以来，没有"改了判据却没 bump 版本"的提交');
  } else {
    console.log(`✗ 发现 ${drift.length} 个漏 bump 的提交（上限 ${limit}）：`);
    for (const c of drift) console.log(`  · ${c.sha} ${c.subject}`);
    console.log('  处置：把 FS_ENGINE_CACHE_VERSION 升一版并写清"这次改了什么"，或在确认不影响结果时用 --allow <sha> 豁免');
  }
}

if (has('--gate') && drift.length > limit) process.exit(1);
if (!has('--gate') && has('--selftest-drift') && drift.length > 0) process.exit(1); // 反证模式自带失败语义
process.exit(0);
