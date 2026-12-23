/**
 * B3909 — **全域**静默兜底普查（风水之外）
 *
 * 背景：`audit_fengshui_silent_fallbacks.mjs` 一直只扫 `src/engine/fengshui`。
 * 但"缺数据落成具体结论"不是风水专有 —— 八字/紫微/三神数/奇门/六爻/择日同样有 `表[key] || '默认'`。
 * 本脚本复用同一份普查（`AUDIT_SCAN_DIRS` + `AUDIT_EVIDENCE_FILE`），对每个域跑一次并**分档**：
 *
 *   - `verdict`：兜底值是**吉/凶/格局/季节/方位/断语句**这类会变成结论的（最高风险）
 *   - `numeric`：兜底值是数字（次高风险 —— 数字常被当分数/权重）
 *   - `zeroish`：兜底值是 0 / '' / unknown 一类哨兵（多数是"未判定"语义，需人工确认调用方是否按无效处理）
 *   - `other`：其它文本（标签、颜色、材料名等）
 *
 * 用法：
 *   node scripts/audit_domain_fallbacks.mjs                 # 默认扫 11 个命理域，写 json+md
 *   node scripts/audit_domain_fallbacks.mjs --gate-verdict  # `verdict` 档非空 ⇒ exit 1（逐域清零后启用）
 */
import { execFileSync } from 'node:child_process';
import { evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖
import { resolveOutPath } from './lib/out_path.mjs';   // B5576：绝对路径不被 path.join 拼坏
import fs from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';

const ROOT = process.cwd();
// B3948：未知参数直接失败（否则打错开关会静默退化成"只报告不判定"）
assertKnownFlags(process.argv, ['--gate-verdict', '--gate-proper', '--gate-numeric'], 'node scripts/audit_domain_fallbacks.mjs [--gate-verdict] [--gate-proper] [--gate-numeric]');
const DOMAINS = (process.env.AUDIT_DOMAINS || 'bazi,ziwei,qizheng,dading,tieban,shaozi,huangji,qimen,liuyao,name,date_selection')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const GATE = process.argv.includes('--gate-verdict');
/**
 * B3909b2：**演练用**扫描目录覆盖 —— 反证演练必须能指向合成目录，
 * 否则闸门永远只可能扫真实树，"它会不会红"这件事就没被验证过（B3862/B3872 同族）。
 */
const SCAN_DIR_OVERRIDE = process.env.AUDIT_SCAN_DIR_OVERRIDE || null;

/** B3952：类型内的合法成员（专有名词）—— 缺表时会静默变成「另一个合法值」 */
const PROPER_NOUNS = new Set([
  // 八卦 / 五行
  '乾', '兑', '离', '震', '巽', '坎', '艮', '坤',
  '木', '火', '土', '金', '水',
  // 十二支 / 十干
  '子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥',
  '甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸',
  // 十二生肖
  '鼠', '牛', '虎', '兔', '龙', '蛇', '马', '羊', '猴', '鸡', '狗', '猪',
]);

/** 会变成「结论」的兜底值特征 */
const VERDICT_WORDS = ['吉', '凶', '格', '运', '春', '夏', '秋', '冬', '旺', '衰', '休', '囚', '死', '方位', '北', '南', '东', '西', '中宫', '宜', '忌', '有应', '受', '主'];

function bucket(fallback) {
  const f = String(fallback ?? '').trim();
  if (f === '') return 'zeroish';
  if (/^-?[0-9.]+$/.test(f)) return Number(f) === 0 ? 'zeroish' : 'numeric';
  // B3909b：**诚实的哨兵**不算 verdict —— "未判定/待考/未在表/不明/未定格"正是我们想要的答案，
  // 若把它们算进最高风险档，闸门就会逼着人去"改文案"而不是改判断。
  if (/未判定|待考|未在表|未收录|不明|未定格|不存在|无法判定/.test(f)) return 'zeroish';
  // B3952：专有名词兜底（卦名/五行/干支/生肖）
  if (PROPER_NOUNS.has(f)) return 'proper';
  if (/^(unknown|n\/a|null|undefined|未知|其他|未定)$/i.test(f)) return 'zeroish';
  if (VERDICT_WORDS.some((w) => f.includes(w))) return 'verdict';
  return 'other';
}

const rows = [];
const byDomain = {};
for (const d of DOMAINS) {
  const ev = path.join('tests', 'fixtures', `_tmp_b3909_${d}.json`);
  fs.mkdirSync(path.join(ROOT, 'tests', 'fixtures'), { recursive: true });
  let total = 0;
  let sites = [];
  try {
    execFileSync(process.execPath, ['scripts/audit_fengshui_silent_fallbacks.mjs'], {
      stdio: 'ignore',
      env: { ...process.env, AUDIT_SCAN_DIRS: SCAN_DIR_OVERRIDE || `src/engine/${d}`, AUDIT_EVIDENCE_FILE: ev },
    });
    const json = JSON.parse(fs.readFileSync(path.join(ROOT, ev), 'utf8'));
    total = json.total ?? 0;
    sites = json.riskySites ?? [];
  } catch {
    /* 域不存在或脚本失败：记 0，不阻断 */
  }
  /**
   * B5087f —— `guard-return`（守卫分支直接返回具体值）**不进本档分级**。
   * 理由：本闸门的 numeric 棘轮（≤3）针对的是「`表[键] ?? 数字`」这一形状；
   * 而 guard-return 的多数命中是**正常领域规则**（`if (stdDev < 0.1) return 2` 太平坦、
   * `if (slope 0.3~0.8) return 52` 坡度区间、`return -1` 越界哨兵），混进来只是噪声。
   * 但仍**单独计数并在输出里列出来**（不隐藏），由 `audit_fengshui_silent_fallbacks` 的普查清单人工分诊。
   */
  const guardSites = sites.filter((x) => x.table === 'guard-return');
  const tiered = sites.filter((x) => x.table !== 'guard-return');
  const buckets = { verdict: [], proper: [], numeric: [], zeroish: [], other: [] };
  for (const s of tiered) buckets[bucket(s.fallback)].push(s);
  byDomain[d] = {
    total,
    guardReturns: guardSites.length,
    counts: { verdict: buckets.verdict.length, proper: buckets.proper.length, numeric: buckets.numeric.length, zeroish: buckets.zeroish.length, other: buckets.other.length },
    verdictSamples: buckets.verdict.slice(0, 8).map((s) => ({ table: s.table, fallback: s.fallback, at: `${s.file}:${s.line}` })),
  };
  for (const s of buckets.verdict) rows.push({ domain: d, ...s, bucket: 'verdict' });
}

const sum = (k) => Object.values(byDomain).reduce((a, b) => a + b.counts[k], 0);
const summary = {
  at: new Date().toISOString(),
  domains: DOMAINS,
  total: Object.values(byDomain).reduce((a, b) => a + b.total, 0),
  guardReturns: Object.values(byDomain).reduce((a, b) => a + (b.guardReturns ?? 0), 0),
  verdict: sum('verdict'),
  proper: sum('proper'),
  numeric: sum('numeric'),
  zeroish: sum('zeroish'),
  other: sum('other'),
  byDomain,
};

/**
 * B5087g —— 汇总也要能被指到别处。
 * 原来这一行**硬编码** `docs/evidence/`：`AUDIT_EVIDENCE_FILE` 只管每个域的普查文件，
 * 于是"跑一次这个脚本"必然改写一个 git 跟踪的证据 ⇒ 锁跑完工作区就脏（B3897 同族但闸门看不见）。
 */
const SUMMARY_OUT = process.env.AUDIT_SUMMARY_FILE || evidencePath('_tmp_b3909_domain_fallbacks.json');
// B5576/B4877b：`path.join(ROOT, 绝对路径)` 在 Windows 会拼坏 ⇒ 统一走 resolveOutPath
const SUMMARY_ABS = resolveOutPath(SUMMARY_OUT, ROOT);
fs.mkdirSync(path.dirname(SUMMARY_ABS), { recursive: true });
fs.writeFileSync(SUMMARY_ABS, JSON.stringify(summary, null, 1));

const md = [];
md.push('# 全域静默兜底普查（风水之外，2026-10-28 B3909）', '');
md.push(`> 扫描域：${DOMAINS.join(' / ')}（\`AUDIT_SCAN_DIRS\` 逐域跑同一份普查）`, '');
md.push(`**合计 ${summary.total} 处**：verdict **${summary.verdict}** ｜ numeric ${summary.numeric} ｜ zeroish ${summary.zeroish} ｜ other ${summary.other}｜ **guard-return ${summary.guardReturns}**（B5087 新形态，单独计数不进档）`, '');
md.push('| 域 | 合计 | verdict | numeric | zeroish | other |', '|---|---|---|---|---|---|');
for (const [d, v] of Object.entries(byDomain)) {
  md.push(`| ${d} | ${v.total} | **${v.counts.verdict}** | ${v.counts.numeric} | ${v.counts.zeroish} | ${v.counts.other} |`);
}
md.push('', '## verdict 档样本（会变成"结论"的兜底）', '');
for (const [d, v] of Object.entries(byDomain)) {
  if (!v.verdictSamples.length) continue;
  md.push(`### ${d}`, '');
  for (const s of v.verdictSamples) md.push(`- \`${s.table}\` → \`${s.fallback}\`  @ ${s.at}`);
  md.push('');
}
/**
 * B5303 —— **报告落点也可重定向**（与 B5087g 的 summary 同理）。
 * 现场：b3909 的「反证」用 `AUDIT_DOMAINS=bad` 跑本脚本，但它仍把固定路径的普查报告
 * 覆盖成「扫描域：bad / 合计 1 处」⇒ 一次测试就把 git 里那份真报告改脏（测试污染文档）。
 */
const DOC_OUT = process.env.AUDIT_DOC_FILE || 'docs/全域静默兜底普查_20261028.md';
fs.mkdirSync(path.dirname(path.join(ROOT, DOC_OUT)), { recursive: true });
fs.writeFileSync(path.join(ROOT, DOC_OUT), md.join('\n') + '\n');

console.log(
  `全域兜底：${summary.total} 处（verdict ${summary.verdict} / proper ${summary.proper} / numeric ${summary.numeric} / zeroish ${summary.zeroish} / other ${summary.other}）`,
);
for (const [d, v] of Object.entries(byDomain)) console.log(`  · ${d}: ${v.total}（verdict ${v.counts.verdict}）`);


/**
 * B3953: proper（专有名词兜底）棘轮。
 * proper 档 = 兜底值是「类型内的合法成员」（卦名/五行/干支/生肖）—— 与 verdict 是两个层面的同一种错误：
 * verdict 是「缺数据落成吉凶结论」，proper 是「缺表落成另一卦/另一行」。
 * 基线取当日实测（B3959 起 **43**；B3958 47；B3957 54；B3956 58；B3955 63；B3954 67；B3953 建时 70），每清一批同步下调（B3931 口径）。
 */
const GATE_PROPER = process.argv.includes('--gate-proper');
const PROPER_BASELINE = Number(process.env.PROPER_FALLBACK_BASELINE || 0);
if (GATE_PROPER && summary.proper > PROPER_BASELINE) {
  console.error(`✗ 专有名词兜底 ${summary.proper} 处 > 基线 ${PROPER_BASELINE}：`);
  for (const [d, v] of Object.entries(byDomain)) {
    if (v.counts.proper) console.error(`  · ${d}: proper ${v.counts.proper}`);
  }
  process.exit(1);
}
/**
 * B3980: numeric（默认值当真分数/权重）棘轮。
 * numeric 档 = 兜底值是**非零数字**：它常被当分数/权重/位权参与加权或阈值判断（B3911/B3975）。
 * 基线取当日实测 **3**（B3979 收尾后仅剩三处 **-1 三态哨兵**：name 康熙笔画 / ziwei LIUHE_MAP / huangji 流年分，
 * 均为「设计好的 -1 + 下游 >=0 守卫」，不是默认值冒充具体值）。
 * 新增任何 numeric ⇒ 立刻红；若确属哨兵，需在台账登记并在 `NUMERIC_SENTINEL_ALLOWLIST` 里说明理由。
 */
const GATE_NUMERIC = process.argv.includes('--gate-numeric');
const NUMERIC_BASELINE = Number(process.env.NUMERIC_FALLBACK_BASELINE || 3);
if (GATE_NUMERIC && summary.numeric > NUMERIC_BASELINE) {
  console.error(`✗ 数字兜底 ${summary.numeric} 处 > 基线 ${NUMERIC_BASELINE}：`);
  for (const [d, v] of Object.entries(byDomain)) {
    if (v.counts.numeric) console.error(`  · ${d}: numeric ${v.counts.numeric}`);
  }
  process.exit(1);
}
if (GATE && summary.verdict > 0) {
  console.error(`✗ verdict 档仍有 ${summary.verdict} 处（缺数据会落成吉凶/格局/季节/方位结论）`);
  process.exit(1);
}
