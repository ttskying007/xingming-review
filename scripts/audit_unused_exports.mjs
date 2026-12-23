/**
 * B4016 — **导出函数零调用审计**（"写了没人用"的第三种形态）+ 棘轮。
 *
 * 前两种：阴宅/阳宅 `details` 字段没人读（B3813/B3843）、报告顶层键没人读（B4012）。
 * 这一种更上游：**函数导出了，但全仓没有任何调用点**（不算定义行 / barrel re-export / 测试引用）。
 *
 * 实测（B4016 建时）：`src/engine` **2381** 个导出函数 / 1976 有调用 / 225 仅测试 / 73 仅 barrel / **107 零引用**。
 * 零引用不等于垃圾（可能有预留 API），但**必须被跟踪**：棘轮基线 107，只许降。
 *
 * 判据（经一次反例校准）：
 *   首版用 `(^|[^\w$.])name\s*\(` 跳过 `obj.name(`，**结果漏掉了展开调用** `...name(`（`bazi_hehua` 里就有），
 *   116 个“零引用”混进误判。现用 `(?<![\w$])(?:\.{3}\s*)?(name)\s*\(`：
 *   三点展开算调用、`obj.name(` 不算（前面是 `\w`）。
 *
 * 性能：单遍索引（首版对每个导出遍历全仓 ⇒ 单跑 200s；现 3–4s）。
 *
 * 用法：
 *   node scripts/audit_unused_exports.mjs [--json] [--md <path>] [--gate]
 *   UNUSED_EXPORT_BASELINE=100 node scripts/audit_unused_exports.mjs --gate
 */
import fs from 'node:fs';
import { evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(process.argv, ['--json', '--md', '--gate'], 'node scripts/audit_unused_exports.mjs [--json] [--md <path>] [--gate]');

const ROOT = process.cwd();
const SCAN = process.env.AUDIT_SCAN_DIRS || 'src/engine';
const DIRS = SCAN.split(',').map((s) => s.trim()).filter(Boolean);

function walk(p, out = []) {
  const st = (() => { try { return fs.statSync(p); } catch { return null; } })();
  if (!st) return out;
  if (st.isDirectory()) for (const n of fs.readdirSync(p)) walk(path.join(p, n), out);
  else if (/\.(ts|tsx)$/.test(p)) out.push(p);
  return out;
}

const srcFiles = DIRS.flatMap((d) => walk(path.join(ROOT, d)));
const otherSrcFiles = walk(path.join(ROOT, 'src')).filter((f) => !srcFiles.includes(f));
/**
 * B4828 —— **服务端也是宿主**：此前 `srcTexts` 只含 `src/**` ⇒
 * 凡「只被 `server.ts` / `server/**` 调用」的引擎导出全被误判为「真零引用」。
 *
 * 现场：`recognizeFloorplanImage`（户型 AI 识别）被判零引用，而 `server.ts:2236`
 * 的 `/api/fengshui/floorplan/ai-recognize` **正在调它** —— 差点按"未接线"去重复实现（B4827 同族）。
 */
const serverFiles = walk(path.join(ROOT, 'server'));
const serverEntry = path.join(ROOT, 'server.ts');
if (fs.existsSync(serverEntry)) serverFiles.push(serverEntry);
const testFiles = walk(path.join(ROOT, 'tests'));

/**
 * B5135 —— **扫描期间树会变**：读不到就跳过，不要崩。
 *
 * 实测：`b4025` 锁3（反证）会临时写 `server/_tmp_b4025_probe.ts` 再删；同时 `b4829`
 * 在跑本脚本 ⇒ `ENOENT: open 'server\_tmp_b4025_probe.ts'` 直接把**无关的锁**判红。
 * 扫描器面对"遍历完→读之前文件消失"必须宽容（`check_test_syntax.mjs` 一直是这么做的）。
 */
const readOrNull = (f) => {
  try {
    return fs.readFileSync(f, 'utf8');
  } catch (e) {
    if (e && e.code === 'ENOENT') return null;   // 扫描途中消失：不是本脚本的判据
    throw e;
  }
};

/** ① 导出函数定义（只认 `export function` / `export async function`） */
const defs = new Map();
for (const f of srcFiles) {
  const s = readOrNull(f);
  if (s === null) continue;
  for (const m of s.matchAll(/^[ \t]*export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm)) {
    defs.set(m[1], { file: path.relative(ROOT, f), line: s.slice(0, m.index).split('\n').length });
  }
}

/**
 * ② 单遍索引：非方法调用名（三点展开算调用；`obj.fn(` 不算）
 * 注意：`export function name(` 的定义行本身也会命中 —— 因此 `used` 判定**再看该名字是否出现在
 * “定义行以外”**（用 `definitionOnly` 集合剔除）。
 */
const CALL_RE = /(?<![\w$])(?:\.{3}\s*)?([A-Za-z_$][\w$]*)\s*\(/g;

const srcTexts = [...srcFiles, ...otherSrcFiles, ...serverFiles].map(readOrNull).filter((t) => t !== null);
const testTexts = testFiles.map(readOrNull).filter((t) => t !== null);

/** 名字 → 在“非定义行”里出现的次数（粗粒度，足够判 used） */
function indexCalls(texts) {
  const counts = new Map();
  for (const s of texts) {
    /**
     * B4859 —— **必须剥注释再数调用**（B4098 同族，本脚本一直没剥）。
     *
     * 实测：`pdf_export.ts` 里一句说明「同名的 `generateLimitReport()` 是 ASCII 文本版」
     * 就把零引用的 `generateLimitReport` 判成 `used` ⇒ **真零引用 1 → 0 是假的**。
     * 判据的假绿比"还有 1 个零引用"危险得多（B4097：反证要验机制，别验数值组合）。
     *
     * 只剥①块注释 ②**整行**行注释 —— 行尾注释里可能有 URL（`https://`），不碰。
     */
    const noBlock = s.replace(/\/\*[\s\S]*?\*\//g, '');
    const noComments = noBlock.replace(/^[ \t]*\/\/.*$/gm, '');
    // 再把 `export function xxx(` 定义头的名字抹掉，避免“只有定义”也算调用
    const cleaned = noComments.replace(/^[ \t]*export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/gm, 'export function __DEF__(');
    for (const m of cleaned.matchAll(CALL_RE)) {
      counts.set(m[1], (counts.get(m[1]) ?? 0) + 1);
    }
  }
  return counts;
}

const srcCalls = indexCalls(srcTexts);
const testCalls = indexCalls(testTexts);

/** ③ barrel re-export 名 */
const barrelNames = new Set();
for (const s of srcTexts) {
  for (const m of s.matchAll(/export\s*\{([^}]*)\}\s*from/g)) {
    for (const part of m[1].split(',')) {
      const nm = part.trim().split(/\s+as\s+/).pop()?.trim();
      if (nm) barrelNames.add(nm);
    }
  }
}

/**
 * B4018：**「已知未接线」标记**（`@unwired`）。
 *
 * 有些导出函数是“已实现、但主链未接”的检测器（例如阴宅寻龙的《撼龙经》口诀检测器），
 * 它们零引用是**事实且被接受**，不该和“没人管”混在一起。做法：在这类函数的 JSDoc 里写
 * `@unwired 已知未接线（批次号）：原因`，本审计把它们单列 `unwired-known`。
 */
const unwiredMarked = new Set();
for (const f of srcFiles) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/\/\*\*([\s\S]{0,800}?)\*\/\s*export\s+(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/g)) {
    if (m[1].includes('@unwired')) unwiredMarked.add(m[2]);
  }
}

const rows = [];
for (const [name, def] of defs) {
  const calls = srcCalls.get(name) ?? 0;
  const testRefs = testCalls.get(name) ?? 0;
  const barrels = barrelNames.has(name) ? 1 : 0;
  const verdict = calls > 0 ? 'used'
    : barrels > 0 ? 'barrel-only'
      : testRefs > 0 ? 'test-only'
        : unwiredMarked.has(name) ? 'unwired-known'
          : 'unused';
  rows.push({ name, ...def, calls, barrels, testRefs, verdict });
}

const summary = {
  at: new Date().toISOString(),
  scannedFiles: srcFiles.length,
  totalExports: rows.length,
  used: rows.filter((r) => r.verdict === 'used').length,
  testOnly: rows.filter((r) => r.verdict === 'test-only').length,
  barrelOnly: rows.filter((r) => r.verdict === 'barrel-only').length,
  unwiredKnown: rows.filter((r) => r.verdict === 'unwired-known').length,
  unused: rows.filter((r) => r.verdict === 'unused').length,
  unusedList: rows.filter((r) => r.verdict === 'unused').map((r) => `${r.name} @ ${r.file}:${r.line}`),
  rows,
};

fs.mkdirSync('docs/evidence', { recursive: true });
fs.writeFileSync(
  process.env.UNUSED_EXPORT_FILE || evidencePath('_tmp_b4016_unused_exports.json'),
  JSON.stringify(summary, null, 1),
);

console.log(
  `导出函数 ${summary.totalExports} ｜ 有调用 ${summary.used} ｜ 仅 barrel ${summary.barrelOnly} ｜ 仅测试 ${summary.testOnly} ｜ 已知未接线 ${summary.unwiredKnown} ｜ **真零引用 ${summary.unused}**`,
);
for (const x of summary.unusedList.slice(0, 12)) console.log('  ·', x);

const mdIdx = process.argv.indexOf('--md');
if (mdIdx > 0) {
  const md = [
    '# 导出函数零调用审计（B4016）',
    '',
    `> 生成：${summary.at}｜扫描 ${summary.scannedFiles} 文件 / 导出 **${summary.totalExports}** 个`,
    `> 有调用 **${summary.used}** ｜ 仅 barrel ${summary.barrelOnly} ｜ 仅测试 ${summary.testOnly} ｜ **零引用 ${summary.unused}**`,
    '',
    '> 说明：`barrel-only`／`test-only` 不算死代码（前者对外 API 面、后者被锁住的行为）；真正要处置的是 `unused`。',
    '',
    '| 函数 | 位置 | 判定 |',
    '|---|---|---|',
    ...rows
      .filter((r) => r.verdict !== 'used')
      .sort((a, b) => a.verdict.localeCompare(b.verdict) || a.name.localeCompare(b.name))
      .map((r) => `| \`${r.name}\` | ${r.file}:${r.line} | ${r.verdict} |`),
  ];
  fs.writeFileSync(process.argv[mdIdx + 1], md.join('\n') + '\n');
  console.log(`md → ${process.argv[mdIdx + 1]}`);
}

if (process.argv.includes('--json')) console.log(JSON.stringify(summary, null, 1));

const GATE = process.argv.includes('--gate');
// 基线：B4016 建时 110 → … → 101；**B4828 补扫 `server.ts`/`server/**` ⇒ 100 → 96**（4 个误判恢复）；**B4829 标 6 个 `@unwired` ⇒ 96 → 90**；**B4830 再标 11 个 ⇒ 90 → 79**；**B4831 再标 13 个 ⇒ 79 → 66**；**B4833 接线 ⇒ 66 → 65**；**B4842 标 3 个 ⇒ 65 → 63**；**B4847 标 7 个 ⇒ 63 → 56**；**B4848 标 9 个 ⇒ 56 → 47**；**B4849 标 10 个 ⇒ 47 → 37**；**B4850 标 10 个 ⇒ 37 → 27**；**B4851 标 7 个 ⇒ 27 → 20**；**B4852 标 11 个（B 档剩余 8 + B388 3 + 邵子覆盖器 1）⇒ 20 → 9**（**只剩 A 档真能力**）；只许降
/**
 * B4859 —— **棘轮真值必须跟到底**（这里曾停在 9，而实际已归 0）。
 *
 * 后果不是"数字旧了"：`--gate` 用 `unused > BASELINE` 判定 ⇒ 真值 0 永远 ≤ 9
 * ⇒ **闸门从 B4852 起就是"永远绿"**。这是 B4097「反证要验机制别验数值组合」的棘轮版：
 * 棘轮不跟着收紧，等于没有棘轮（B3931 同族）。
 */
const BASELINE = Number(process.env.UNUSED_EXPORT_BASELINE || 0);
if (GATE && summary.unused > BASELINE) {
  console.error(`✗ 零引用导出 ${summary.unused} 个 > 基线 ${BASELINE}`);
  for (const x of summary.unusedList.slice(0, 10)) console.error(`  · ${x}`);
  process.exit(1);
}
