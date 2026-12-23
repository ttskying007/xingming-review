/**
 * B3981 — zeroish（`?? 0` / `?? ''` / `?? '未知'`）分诊器
 *
 * 背景：`audit_domain_fallbacks.mjs` 把「兜底值是 0/空串/未知」归为 zeroish，实测 395 处。
 * 但这一档里混着**两件完全不同的事**：
 *
 *   - **安全**：计数/累加/分数项 ⇒ 0 天然就是“没有”，例如 `count += X[id] ?? 0`；
 *   - **危险**：**索引/位置/序** ⇒ 0 是「第一个宫/第一颗星/子位」，与 B3902「位置也是结论」、
 *     B3972「安星表缺项不得摆到子位」完全同族；
 *   - 另有 `'未知'` 类**诚实的哨兵**（正是我们想要的三态）。
 *
 * 本脚本不改代码，只**分诊**并给出可复跑的清单（先分诊、再按域动手，B3874 口径）。
 *
 * 用法：
 *   node scripts/audit_zeroish_fallbacks.mjs              # 汇总（读 tests/fixtures/_tmp_b3909_*.json）
 *   node scripts/audit_zeroish_fallbacks.mjs --md <path>  # 同时写 Markdown 清单
 *   node scripts/audit_zeroish_fallbacks.mjs --json       # 机读
 *   node scripts/audit_zeroish_fallbacks.mjs --gate       # index-like 超出基线 ⇒ exit 1
 *
 * 基线：`ZEROISH_INDEX_BASELINE`（默认取当日实测，见 MD 报告）。
 */
import fs from 'node:fs';
import { evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(
  process.argv,
  ['--md', '--json', '--gate'],
  'node scripts/audit_zeroish_fallbacks.mjs [--md <path>] [--json] [--gate]',
);

const DOMAINS = ['bazi', 'ziwei', 'qizheng', 'dading', 'tieban', 'shaozi', 'huangji', 'qimen', 'liuyao', 'name', 'date_selection'];
const ZEROISH = new Set(['0', '', '未知', 'unknown', 'null', 'undefined', '其他', '未定']);

/** 索引/位置/序 → 危险（0 会落到“第一宫/第一星/子位”） */
const INDEX_TOKENS = [
  'idx', 'index', 'pos', 'position', 'order', 'palace', 'gong', 'star', 'zhi', 'gan',
  'branch', 'stem', 'horse', 'ma', 'num', 'no', 'id', 'seq', 'offset', 'start', 'slot',
];

const rows = [];
for (const d of DOMAINS) {
  const f = path.join('tests', 'fixtures', `_tmp_b3909_${d}.json`);
  if (!fs.existsSync(f)) continue;
  const j = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const s of j.riskySites ?? []) {
    const fb = String(s.fallback ?? '').trim();
    if (!ZEROISH.has(fb)) continue;
    rows.push({ domain: d, table: s.table, fallback: s.fallback, file: s.file, line: s.line });
  }
}

/**
 * 分类：
 * - text-sentinel：兜底值是「未知/其他/未定」这类文本哨兵（安全，三态）
 * - index-like：表名/变量名像索引或位置（危险）
 * - count-like：其余（计数/累加，0 是自然零点）
 */
/**
 * B3983：先看**表名语义**再看索引词 —— 否则 `AUX_STAR_SCORES`（分值表，0 是“不加减分”）
 * 会被 `star` 这个词误判成“索引类”，让闸门指向错的地方（B3878/B3897：判据必须能区分正例与反例）。
 */
// B3984：`taixuan`（太玄数=权重）/`stats`（统计）/`bits`（位模式）/`number`（序数）都是「量」而不是「位置」
const SCORE_TOKENS = [
  'score', 'weight', 'bonus', 'penalty', 'count', 'sum', 'factor', 'prob',
  'taixuan', 'stats', 'bits', 'number',
];

function classify(r) {
  const fb = String(r.fallback ?? '').trim();
  if (fb !== '' && fb !== '0' && !/^(unknown|null|undefined)$/i.test(fb)) return 'text-sentinel';
  const table = String(r.table ?? '').toLowerCase();
  // B3986：**局部变量**（全小写/无下划线，如 `tg` `wxc` `ts` `strength`）是累加器，不是落宫表 ——
  // 旧分类器把变量名当表名，把一批“计数 0”误判成“索引 0”，让闸门指向错的地方。
  if (/^[a-z][a-z0-9]*$/.test(table) && !table.endsWith('idx') && !table.endsWith('index')) return 'count-like';
  // 分值/权重/计数类表：0 是自然零点（不加不减 / 没有）
  if (SCORE_TOKENS.some((t) => table.includes(t))) return 'count-like';
  const hay = `${r.table} ${r.file}`.toLowerCase();
  if (INDEX_TOKENS.some((t) => hay.includes(t))) return 'index-like';
  return 'count-like';
}

for (const r of rows) r.bucket = classify(r);

// B3987：三档始终存在（清零后也输出 0）——否则消费方会读到 undefined，锁会误判“分类器失效”
const byBucket = { 'index-like': 0, 'count-like': 0, 'text-sentinel': 0 };
for (const r of rows) byBucket[r.bucket] = (byBucket[r.bucket] ?? 0) + 1;

const byDomain = {};
for (const r of rows) {
  byDomain[r.domain] ??= { total: 0, 'index-like': 0, 'count-like': 0, 'text-sentinel': 0 };
  byDomain[r.domain].total += 1;
  byDomain[r.domain][r.bucket] += 1;
}

const summary = {
  at: new Date().toISOString(),
  total: rows.length,
  byBucket,
  byDomain,
  indexLike: rows.filter((r) => r.bucket === 'index-like'),
};

fs.mkdirSync(path.join('docs', 'evidence'), { recursive: true });
const evidence = process.env.ZEROISH_EVIDENCE_FILE || evidencePath('_tmp_b3981_zeroish_triage.json');
fs.writeFileSync(evidence, JSON.stringify(summary, null, 1));

console.log(`zeroish 分诊：${rows.length} 处 → index-like ${byBucket['index-like'] ?? 0} / count-like ${byBucket['count-like'] ?? 0} / text-sentinel ${byBucket['text-sentinel'] ?? 0}`);
for (const [d, v] of Object.entries(byDomain)) {
  console.log(`  · ${d}: ${v.total}（index-like ${v['index-like']}）`);
}

const mdIdx = process.argv.indexOf('--md');
if (mdIdx > 0) {
  const target = process.argv[mdIdx + 1];
  const md = [];
  md.push('# zeroish 兜底分诊（B3981）', '');
  md.push(`> 数据源：\`tests/fixtures/_tmp_b3909_*.json\`（\`audit_domain_fallbacks.mjs\` 产物）`);
  // B5311：**不要把墙钟写进 tracked 文档** —— 每次跑测试都会改脏工作区（B5310 已登记噪声）。
  // 需要真实时间请看证据 JSON 的 `at` 字段。
  md.push('> 生成时间：见本次运行证据（`_audit_b3981/zeroish.json` 的 `at`）；本报告刻意不写墙钟（B5311）。', '');
  md.push(`**合计 ${rows.length} 处**：index-like **${byBucket['index-like'] ?? 0}** ｜ count-like ${byBucket['count-like'] ?? 0} ｜ text-sentinel ${byBucket['text-sentinel'] ?? 0}`, '');
  md.push('## 按域', '', '| 域 | 合计 | index-like | count-like | text-sentinel |', '|---|---|---|---|---|');
  for (const [d, v] of Object.entries(byDomain)) {
    md.push(`| ${d} | ${v.total} | **${v['index-like']}** | ${v['count-like']} | ${v['text-sentinel']} |`);
  }
  md.push('', '## index-like 清单（0 会落在“第一宫/第一星/子位”，与 B3902/B3972 同族）', '');
  const seen = new Set();
  for (const r of summary.indexLike) {
    const key = `${r.table}|${r.file}|${r.line}`;
    if (seen.has(key)) continue;
    seen.add(key);
    md.push(`- \`${r.table}\` → \`${String(r.fallback)}\`  @ ${r.file}:${r.line}`);
  }
  md.push('');
  fs.writeFileSync(target, md.join('\n') + '\n');
  console.log(`md → ${target}`);
}

if (process.argv.includes('--json')) {
  console.log(JSON.stringify(summary, null, 1));
}

const GATE = process.argv.includes('--gate');
// 基线：B3981 建时 **196**；B3982 收敛 109 处 `DIZHI_INDEX[流年支] ?? 0` ⇒ 89；
// B3983 校准分类器（分值表优先判 count-like）+ 修天马/华盖/将星落宫兜底 ⇒ 64；
// B3984 修铁板宫索引/邵子卦位模式 + 分类器补 taixuan|stats|bits|number ⇒ 45；
// B3985 紫微宫名/五虎遁/对宫/太极点改显式 + 缩写归一化 ⇒ 38；
// B3986 修剩余 15 处（紫微 6 / 邵子 7 / 七政 1 / 六爻 1）+ 分类器区分局部变量 ⇒ 6；
// B3987 清最后 6 处（附表20 四数表/五子遁/混天五行数）⇒ **0（已清零，任何新增立刻红）**。
// 新增任何 index-like ⇒ 立刻红；每清一批同步下调（B3931/B3980 口径）。
const BASELINE = Number(process.env.ZEROISH_INDEX_BASELINE || 0);
if (GATE && (byBucket['index-like'] ?? 0) > BASELINE) {
  console.error(`✗ zeroish 索引类兜底 ${byBucket['index-like']} 处 > 基线 ${BASELINE}`);
  process.exit(1);
}
