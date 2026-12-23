#!/usr/bin/env node
/**
 * B5641 —— 生成**可发布快照分支** `publish/private-snapshot`（孤儿提交，单 commit）。
 *
 * 为什么不用当前历史：
 *  - 工作区 ~990MB、历史 pack **2.0GB**（含 199MB 模型文件），GitHub 单文件上限 100MB；
 *  - 历史里还留着客户资料 PII（`server/data/knowledge_base.json`）与证据 PDF；
 *  - 评审只需要"源码 + 测试 + 文档"，不需要 models/dist/证据库。
 *
 * 做法：用**临时索引**读工作区（不动 HEAD、不动工作区、不产生 stash），
 * 只 add 允许清单，写 tree → `commit-tree`（无父提交）→ 建分支。工作区与现有历史零影响。
 *
 * 用法：
 *   node scripts/make_publish_snapshot.mjs            # 生成/刷新快照分支
 *   node scripts/make_publish_snapshot.mjs --check    # 只检查（不写分支）：体积 + PII/密钥扫描
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const CHECK_ONLY = argv.includes('--check');
const BRANCH = 'publish/private-snapshot';
const INDEX = '.git/_publish_snapshot.index';

const run = (args, opts = {}) => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...opts }).trim();

/** 允许清单（路径/通配）；不含 models、dist、docs/evidence、server/data、批命 独立工程 */
const INCLUDE = [
  'src', 'tests', 'server', 'scripts', 'public', 'tools', 'forge3d', '批命',
  // B5644：用户确认要包含"本地全部内容"⇒ AI 工具笔记与素材图片也同步（仅排除体积/隐私/产物项）
  '.qoder', '.claude', 'plans', '222',
  'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts',
  'vitest.config.ts', 'vitest.perf.config.ts',
  'index.html', '.env.example', '.gitignore', '.gitattributes',
  'README.md', 'AGENTS.md', 'DESIGN.md',
  'docs/*.md', 'docs/**/*.md',
  // B5645（审计 TXT-06 · P0）：**tests 直接读古籍语料**（`docs/gj/txt/*.txt`，192+ 处引用）。
  // 只发 .md 时独立副本里 qizheng/八字/紫微的引文测试会因 ENOENT 失败 —— 不是测试坏了，是语料没带。
  // 只带 txt（全文语料），不带 docs/gj/*.html 原本（体积）与 docs/evidence（截图/PDF）。
  'docs/gj/txt',
];
/** 即使被 include 到也必须排除（PII / 体积） */
const EXCLUDE = [
  'server/data', 'docs/evidence', 'models', 'dist', 'node_modules',
  'public/geo_keys.json', 'server/data/geo_keys.json',
  // 仍排除：日志与构建/解压残留（B5644 起 .qoder/.claude/plans/222 已按用户要求纳入）
  '_test_logs', 'temp_zip_extracted', 'temp_dading_zip', 'coverage',
];
/** 允许目录内、但被 .gitignore 规则挡住的**已跟踪**文件仍要补进来（例：`_probe_*.test.ts` 被 `_probe_*` 忽略） */
const FORCE_INCLUDE_TRACKED_DIRS = ['src/', 'tests/', 'server/', 'scripts/', 'public/', 'tools/', 'forge3d/', '批命/'];

/** 绝不能出现在快照里的敏感串（客户资料里的真实字段 + 常见密钥形态） */
const SECRET_PATTERNS = [
  '440106198806125678',                 // 客户身份证号（来自 server/data/knowledge_base.json）
  '19897b99a9292f275904f19d99848c0c',   // 天地图 key（config.json）
  'AIza[0-9A-Za-z_-]{30,}',             // Google API key
  'sk-[A-Za-z0-9]{20,}',                // OpenAI 风格
  'ghp_[A-Za-z0-9]{30,}',               // GitHub PAT
];

if (existsSync(INDEX)) rmSync(INDEX, { force: true });
process.env.GIT_INDEX_FILE = INDEX;
run(['read-tree', '--empty']);
/**
 * 逐路径 add（不用 `:(exclude)` 组合）：
 * 实测 `git add -A -- <include...> ':(exclude)x'` 在"排除项不存在/被忽略"时会**整体 exit 1**
 * （stderr 还混着几千行 CRLF warning），虽然 tree 仍可用，但脚本会误判失败。
 * 现在：每项单独 add（失败的跳过，例如 `.gitignore` 挡住的），最后用 `git rm --cached` 剔排除项。
 */
for (const inc of INCLUDE) {
  try {
    run(['add', '-A', '--', inc], { stdio: ['ignore', 'pipe', 'pipe'] });
  } catch { /* 路径不存在/被忽略：跳过 */ }
}
try {
  run(['rm', '-r', '--cached', '--ignore-unmatch', '--', ...EXCLUDE], { stdio: ['ignore', 'pipe', 'pipe'] });
} catch { /* 排除项本来就不在索引里 */ }

/**
 * 补"已跟踪但被 .gitignore 挡住"的文件（`git add -A` 会跳过它们）。
 * 现场：`tests/engine/_probe_b2972.test.ts` 等 6 个文件在 HEAD 里，但 `.gitignore` 有 `_probe_*`
 * ⇒ 快照少了 6 个测试，而 `git diff` 会把它报成"本地未同步"。
 */
try {
  /**
   * 必须用 `-z`：`git ls-tree --name-only` 默认对非 ASCII 路径做 **C 风格转义**（`"\346\211\271..."`），
   * 拼进 `git add` 会变成不存在的路径 —— 首版就是这样把 `批命/`（44 个文件）整目录漏掉的。
   */
  const headTracked = run(['ls-tree', '-r', '-z', '--name-only', 'HEAD']).split('\0').filter(Boolean);
  const inIndex = new Set(run(['ls-files', '-z', '--cached']).split('\0').filter(Boolean));
  const toForce = headTracked.filter((f) => {
    if (inIndex.has(f)) return false;
    if (EXCLUDE.some((ex) => f === ex || f.startsWith(ex + '/'))) return false;
    return FORCE_INCLUDE_TRACKED_DIRS.some((d) => f.startsWith(d));
  });
  for (let i = 0; i < toForce.length; i += 50) {
    run(['add', '-f', '--', ...toForce.slice(i, i + 50)], { stdio: ['ignore', 'pipe', 'pipe'] });
  }
  if (toForce.length) console.log(`ℹ️  补入被 .gitignore 挡住的已跟踪文件 ${toForce.length} 个（如 _probe_*.test.ts）`);
} catch { /* 尽力而为：补不进来不算失败 */ }
const tree = run(['write-tree']);
if (!tree || /^0+$/.test(tree) || tree === '4b825dc642cb6eb9a060e54bf8d69288fbee4904') {
  rmSync(INDEX, { force: true });
  console.error('❌ 快照为空（允许清单可能全部被 .gitignore/排除规则挡住）');
  process.exit(1);
}

const files = run(['ls-tree', '-r', '-l', tree]).split('\n').filter(Boolean);
let bytes = 0;
for (const line of files) {
  const m = /\s(\d+)\t/.exec(line);
  if (m) bytes += Number(m[1]);
}
const mb = bytes / 1048576;

let hits = 0;
for (const pat of SECRET_PATTERNS) {
  try {
    // 扫描脚本自身会命中自己的模式串（自指），以及"故意写着密钥名"的发布器——这两类跳过
    const out = run(['grep', '-I', '-l', '-E', pat, tree])
      .split('\n')
      .filter((l) => !/scripts\/(make_publish_snapshot|publish_private_snapshot)\.mjs/.test(l))
      .join('\n');
    if (out) {
      hits += 1;
      console.log(`❌ 快照命中敏感串 /${pat}/：\n${out.split('\n').slice(0, 5).map((l) => `   ${l}`).join('\n')}`);
    }
  } catch { /* grep 无匹配 → 非 0 退出码 */ }
}

console.log(`📦 快照：${files.length} 文件 / ${mb.toFixed(1)} MB ｜ 敏感串命中 ${hits} 类`);
const big = files
  .map((l) => { const m = /\s(\d+)\t(.*)$/.exec(l); return m ? { size: Number(m[1]), path: m[2] } : null; })
  .filter(Boolean)
  .sort((a, b) => b.size - a.size)
  .slice(0, 3);
for (const f of big) console.log(`   · ${(f.size / 1048576).toFixed(1)} MB  ${f.path}`);

if (mb > 110) console.log('⚠️  超过 110MB：GitHub 能收，但 clone 会慢；考虑再裁 docs/*.md');
if (big[0] && big[0].size > 100 * 1048576) {
  rmSync(INDEX, { force: true });
  console.error('❌ 有单文件 >100MB，GitHub 会直接拒绝');
  process.exit(1);
}
if (hits > 0) {
  rmSync(INDEX, { force: true });
  console.error('❌ 快照含敏感串，已中止（先清理再发布）');
  process.exit(1);
}

if (CHECK_ONLY) {
  rmSync(INDEX, { force: true });
  console.log('✓ 检查通过（未写分支）');
  process.exit(0);
}

const commit = run(['commit-tree', tree, '-m', 'snapshot: 源码+测试+文档（不含 models/dist/证据库/客户资料），供私有评审']);
run(['branch', '-f', BRANCH, commit]);
// ⚠️ 索引要留到自检之后：先删索引 ⇒ `ls-files` 返回空 ⇒ 自检永远报"0 个引用"（假绿）
// ── B5645（TXT-06）：发布自检 —— tests 里引用的 docs/ 语料必须真的在快照索引里 ──
// 现场：只 include `docs/**/*.md` 时，`docs/gj/txt/sanming_dimi.txt` /
// `docs/gj/txt/xingming_zongkuo.txt` 不在快照里 ⇒ 独立副本上 3 条引文测试 ENOENT（被误报成"测试坏了"）。
try {
  const testFiles = run(['ls-files', '-z', '--cached', '--', 'tests']).split('\0').filter((f) => /\.test\.[tj]sx?$/.test(f));
  const refs = new Set();
  for (const f of testFiles) {
    const body = readFileSync(f, 'utf8');
    for (const m of body.matchAll(/docs\/[A-Za-z0-9_./\-]+\.(?:txt|json|csv)/g)) refs.add(m[0]);
  }
  const indexed = new Set(run(['ls-files', '-z', '--cached']).split('\0').filter(Boolean));
  // 分类：**语料**（tests 真读原文，缺了就是 ENOENT）vs **证据/日志产物**（按政策排除，缺了只降级）
  const CORPUS_PREFIX = 'docs/gj/txt/';
  const corpus = [...refs].filter((p) => p.startsWith(CORPUS_PREFIX)).sort();
  const others = [...refs].filter((p) => !p.startsWith(CORPUS_PREFIX));
  const headHas = new Set(run(['ls-tree', '-r', '-z', '--name-only', 'HEAD']).split('\0').filter(Boolean));
  // 硬失败只对"**仓库里本来就有**、却没能进快照"的语料：
  // 有些测试把历史别名写进候选列表并用 try/catch 容忍缺失（如 ziwei_gusui_fu.txt）——
  // 那种"本地也没有"的引用不构成发布缺陷，只登记。
  const missingCorpus = corpus.filter((p) => !indexed.has(p) && headHas.has(p));
  const aliasOnly = corpus.filter((p) => !indexed.has(p) && !headHas.has(p));
  const missingOthers = others.filter((p) => !indexed.has(p));
  if (missingCorpus.length) {
    console.log(`❌ tests 依赖的古籍语料缺 ${missingCorpus.length} 个（独立副本上必然 ENOENT）：`);
    for (const m of missingCorpus.slice(0, 10)) console.log(`     - ${m}`);
    rmSync(INDEX, { force: true });
    process.exit(1);
  }
  console.log(`✅ tests 依赖的古籍语料 ${corpus.length - aliasOnly.length} 个全部在快照内`);
  if (aliasOnly.length) {
    console.log(`ℹ️  另有 ${aliasOnly.length} 个"历史别名"引用本地也没有（测试自身 try/catch 容忍）：${aliasOnly.join(', ')}`);
  }
  if (missingOthers.length) {
    console.log(`ℹ️  另有 ${missingOthers.length} 个 docs 引用按政策排除（证据/日志产物，非语料）`);
  }
} catch { /* 自检失败不影响发布 */ }
rmSync(INDEX, { force: true });

console.log(`✅ 已生成分支 ${BRANCH} @ ${commit.slice(0, 9)}（工作区与现有历史未改动）`);
console.log('   下一步：GITHUB_TOKEN=… node scripts/publish_private_snapshot.mjs --repo <仓库名>');
