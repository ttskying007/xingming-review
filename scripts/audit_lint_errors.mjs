#!/usr/bin/env node
/**
 * B5080 —— **`npm run lint` 从不进 preflight**（0 errors 的闸门不存在，3,578 warnings 里藏着未来的 error）
 *
 * 现场（2026-11-25 实跑 `npm run lint`）：
 * ```
 * ✖ 3578 problems (0 errors, 3578 warnings)
 *    1337 no-restricted-syntax ｜ 1129 @typescript-eslint/no-explicit-any
 *     973 @typescript-eslint/no-unused-vars ｜ 84 no-console ｜ 49 react-hooks/exhaustive-deps
 * ```
 * 而 `preflight` 的 17 步里**没有 lint** —— 它靠 `tsc` 兜类型，但 lint 规则（`no-undef` / `no-unreachable` /
 * `no-constant-condition` 等）与类型无关，**今天 0 errors 是运气，不是机制**。
 *
 * 口径（三档，缺一不可）：
 * - **errors > 0 ⇒ exit 1**（这是硬闸门，与 `tsc` 互补）；
 * - **warnings 基线 4,000**（当前 3,578，留 12% 余量）—— 只拦"失控增长"，不逼着改历史遗留；
 *   为什么不做成 0：`any`(1,129) / `unused-vars`(973) 是历史存量，一刀切会让**所有新代码都被挡**，
 *   而闸门一旦天天红就会被关掉（B3860 白名单腐化同族）。
 * - **不自动 `--fix`**：`--fix` 会改动 6 处语义相邻的代码，那是另一批的事。
 *
 * 用法：
 *   node scripts/audit_lint_errors.mjs            # 人类可读
 *   node scripts/audit_lint_errors.mjs --json     # 机器可读（供上游聚合）
 *   node scripts/audit_lint_errors.mjs --gate     # errors>0 或 warnings>基线 ⇒ exit 1
 *
 * 环境变量：`LINT_WARN_BASELINE`（默认 4000）、`LINT_EVIDENCE`（落点，默认 docs/evidence/_tmp_b5080_lint.json）
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { evidencePath, resolveOutPath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖
// B5094c：判据抽到无副作用模块（原实现放在本文件 ⇒ 测试一 import 就跑一遍 eslint，40s）
import { findMisplacedSuppressions } from './lib/eslint_suppressions.mjs';

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--json', '--gate'], 'node scripts/audit_lint_errors.mjs [--json] [--gate]');
const AS_JSON = argv.includes('--json');
const GATE = argv.includes('--gate');
const WARN_BASELINE = Number(process.env.LINT_WARN_BASELINE ?? 2600);
/**
 * B5096 —— **「仅阻断新代码引入」必须真的阻断**。
 *
 * `eslint.config.mjs` 里那条 `no-restricted-syntax`（禁止 `text-[8px]/[9px]`）注释写着
 * 「此规则仅阻断新代码引入」，但它只是 warning，而总数基线是 4000 ⇒
 * 存量 1,337 条时**再新增多少都不会红**（"规矩写在注释里等于没有规矩"，B4432 同族）。
 *
 * 本批把那 1,337 处统一写成 `text-[11px]`（`index.css` 字号地板本来就把 8/9px 覆盖成 11px，
 * 渲染完全不变 —— 证据见 `probe_b5096_font_histogram.mjs` 的前后直方图），
 * 于是这条规则从此是个**棘轮**：基线 0，出现一条新小字号即红。
 */
const SMALLFONT_BASELINE = Number(process.env.LINT_SMALLFONT_BASELINE ?? 0);
/** B5165：server 侧 `no-unused-vars` 棘轮基线（17 → 清 7 个死 import = 10 → 再清 2 常量 + 2 个 `_` 别名 = **6**；只许降） */
/** B5217：src 侧 `no-console` 棘轮基线 = **0**（13 处业务代码输出已统一走 logger.debug；sink 文件仍排除） */
/**
 * **B5216 —— "console sink" 清单：这些文件的 console 输出**就是它们的用途**，不该算"调试噪声"。**
 *
 * 本会话已分三轮把它们陆续剔除（B5213 benchmark 57 → B5215 logger 2 → 本轮 perf_trace/perf_logger）。
 * 与其一轮剔一个，不如一次列清：以后新增"输出型"脚本，加到这里即可。
 */
const CONSOLE_SINK_RE = new RegExp('(performance_benchmark\.ts|src\/utils\/logger\.ts|src\/utils\/perf_trace\.ts|src\/engine\/utils\/perf_logger\.ts)$');
const CONSOLE_CALLS_BASELINE = Number(process.env.LINT_CONSOLE_BASELINE ?? 0);
const SERVER_UNUSED_BASELINE = Number(process.env.LINT_SERVER_UNUSED_BASELINE ?? 6);

const ESLINT = path.join('node_modules', 'eslint', 'bin', 'eslint.js');
let raw = '';
let exitCode = 0;
try {
  /**
   * **B5163 —— 这里原来只 lint `src/`，与 `npm run lint` 一样把 `server/**` 漏在外面**
   * （鉴权/授权/路由/数据层约 45 个文件不在 lint 闸门里）。现在两处都覆盖 server。
   */
  raw = execFileSync(process.execPath, [ESLINT, 'src/', 'server/', 'server.ts', '-f', 'json'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
} catch (e) {
  // eslint 在有 error 时 exit 1，但**仍然输出 JSON** —— 这正是我们要的
  raw = String(e?.stdout ?? '');
  exitCode = typeof e?.status === 'number' ? e.status : 1;
  if (!raw) {
    console.error('❌ eslint 未产出 JSON：', String(e?.stderr ?? e?.message ?? e).slice(0, 500));
    process.exit(1);
  }
}

let results;
try {
  results = JSON.parse(raw);
} catch {
  console.error('❌ eslint 输出不是合法 JSON（前 300 字）：', raw.slice(0, 300));
  process.exit(1);
}

const byRule = {};
let errors = 0;
let warnings = 0;
let smallFont = 0;
/** B5164：server 侧未使用符号计数（棘轮，基线 10） */
let serverUnused = 0;
/** B5212：src 侧 `no-console` 计数（棘轮，基线 74） */
let consoleCalls = 0;
for (const f of results) {
  for (const m of f.messages ?? []) {
    /**
     * B5080b —— **字段名必须与值一致**（B5051 同族）：
     * `ruleId` 为 `null` 的**不是** parse error，而是「Unused eslint-disable directive」——
     * 首版写成 `'parse-error'`，读者会以为「6 个文件解析失败」。
     */
    const rule = m.ruleId ?? (/Unused eslint-disable/.test(m.message) ? 'unused-eslint-disable' : 'parse-error');
    if (m.severity === 2) errors += 1;
    else warnings += 1;
    // B5096：字号棘轮（口径按**消息文本**，不按 ruleId —— 同一条 no-restricted-syntax 还管别的 selector）
    if (String(m.message || '').startsWith('字号过小')) smallFont += 1;
    /**
     * **B5164 —— server 侧未使用符号的棘轮（基线 10，只许降）。**
     *
     * B5163 把 lint 扩到 `server/**` 后首扫 17 条 `no-unused-vars`；本批清掉 7 个纯死 import
     * （`compileFullReport`/`requestShutdown`/`slimReportForResponse`/`RULE_BASE`/`getAllEngines`/
     * `recordFallback`/`loadConfig`）后剩 10 条（值级/参数级，需要领域判断，见台账 B5164）。
     * 棘轮防的是"又悄悄长回来"。
     */
    const rel = String(f.filePath || '').split(String.fromCharCode(92)).join('/');
    const isServer = rel.includes('/server/') || rel.endsWith('/server.ts');
    if (isServer && rule === '@typescript-eslint/no-unused-vars') serverUnused += 1;
    /**
     * **B5212 —— src 侧 `no-console` 的棘轮（基线 74，只许降）。**
     *
     * 现状：`no-console` 在 src 里已是 warn（只允许 warn/error），但 **warnings 基线 2,600 太肥**
     * ⇒ 新增一个 `console.log` 完全看不见（B5096 字号棘轮的同一课：肥基线 = 没基线）。
     * 这里单独数 src 侧的 console 调用（15 个文件 74 处），只阻断"新增"。
     */
    /**
     * **B5213 —— 分母要剔掉"本来就是 console 输出"的文件。**
     *
     * 实测（2026-11-27）：src 侧 `no-console` 共 **74** 处，其中 **57 处**在
     * `src/engine/performance_benchmark.ts`（基准跑分脚本，console 输出就是它的用途）⇒
     * 只有 **17 处**是真·调试噪声。原来的 74 把两件事混成一个数（B4164/B4166 的"分母"教训）。
     */
    /**
     * **B5215 —— 还有一处"天生就是 console 输出"的文件：`src/utils/logger.ts` 本身。**
     *
     * 它是整个前端的 console **汇聚点**（2 处 `console.*`）—— 把它算进"调试噪声"棘轮，
     * 等于要求"日志模块不许写日志"。与 B5213 剔除 `performance_benchmark.ts` 同一口径。
     */
    if (!isServer && rule === 'no-console' && !CONSOLE_SINK_RE.test(rel)) consoleCalls += 1;
    byRule[rule] = (byRule[rule] ?? 0) + 1;
  }
}
const topRules = Object.entries(byRule).sort((a, b) => b[1] - a[1]).slice(0, 6);

/**
 * B5093 —— **"墙上的豁免"**：`eslint-disable-next-line` 必须**独占一行（只允许前置空白）**。
 *
 * 现场（2026-11-25）：`QiFieldSimView.tsx:267`
 * ```ts
 * useEffect(() => { draw(); /* eslint-disable-next-line react-hooks/exhaustive-deps *\/ }, [layers, hour, …]);
 * ```
 * 它写在同一行代码之后 ⇒ "下一行"是**别的东西**，该行 `exhaustive-deps` 照报。
 * 更糟的是 ESLint **不会**把它报成 unused ⇒ 代码看起来"已豁免"，实际一点也没豁免（B5083 同族）。
 *
 * 判据是**结构**的：行内出现 `eslint-disable` 注释时，注释之前只允许空白。
 * 全仓只有这一处（19 处其余都独占一行）—— 但机器查一次就永远不会再有第二处。
 */
const misplacedSuppressions = findMisplacedSuppressions(results);

const out = {
  at: new Date().toISOString(),
  files: results.length,
  errors,
  warnings,
  warnBaseline: WARN_BASELINE,
  smallFont,
  smallFontBaseline: SMALLFONT_BASELINE,
  serverUnused,
  serverUnusedBaseline: SERVER_UNUSED_BASELINE,
  consoleCalls,
  consoleCallsBaseline: CONSOLE_CALLS_BASELINE,
  eslintExit: exitCode,
  topRules,
  misplacedSuppressions,
  misplacedCount: misplacedSuppressions.length,
  verdict: errors > 0 ? 'error' : warnings > WARN_BASELINE ? 'warn-runaway' : 'ok',
};

try {
  const ev = resolveOutPath(process.env.LINT_EVIDENCE || evidencePath('_tmp_b5080_lint.json'));
  mkdirSync(path.dirname(ev), { recursive: true });
  writeFileSync(ev, JSON.stringify(out, null, 1));
} catch { /* 证据落盘失败不改变退出码 */ }

if (AS_JSON) {
  console.log(JSON.stringify(out, null, 1));
} else {
  console.log(`lint：${out.files} 文件 ｜ **errors ${errors}** ｜ warnings ${warnings}（基线 ${WARN_BASELINE}）`);
  for (const [r, n] of topRules) console.log(`  · ${r} ×${n}`);
  console.log(`  · 过小字号棘轮：${smallFont} / 基线 ${SMALLFONT_BASELINE}`);
  console.log(`  · server 未使用符号棘轮：${serverUnused} / 基线 ${SERVER_UNUSED_BASELINE}`);
  console.log(`  · src console 调用棘轮：${consoleCalls} / 基线 ${CONSOLE_CALLS_BASELINE}（不含 4 个 console sink：benchmark / logger / perf_trace / perf_logger）`);
  if (misplacedSuppressions.length) {
    console.log(`  ⚠ 写在代码后面的 eslint-disable（**不生效**）：${misplacedSuppressions.length} 处`);
    for (const h of misplacedSuppressions.slice(0, 5)) console.log(`     ${h.file}:${h.line}  ${h.code}`);
  }
}

if (GATE) {
  if (errors > 0) {
    console.error(`❌ lint 有 ${errors} 个 **error**（tsc 不管这类规则）—— 必须修，不许加 eslint-disable`);
    process.exit(1);
  }
  if (smallFont > SMALLFONT_BASELINE) {
    console.error(`❌ 新增了 ${smallFont - SMALLFONT_BASELINE} 处过小字号（text-[8px]/text-[9px]，当前 ${smallFont} / 基线 ${SMALLFONT_BASELINE}）`
      + ' —— 渲染时会被 index.css 地板块覆盖成 11px，写它们只会误导读者；请直接用 text-[11px] 或 text-xs');
    process.exit(1);
  }
  if (serverUnused > SERVER_UNUSED_BASELINE) {
    console.error(`❌ server 侧未使用符号 ${serverUnused} 个 > 基线 ${SERVER_UNUSED_BASELINE}（B5164 棘轮）`
      + ' —— 新增的未使用 import/变量请删除，或按 `_` 前缀显式豁免');
    process.exit(1);
  }

  if (consoleCalls > CONSOLE_CALLS_BASELINE) {
    console.error(`❌ src 侧 console 调用 ${consoleCalls} > 基线 ${CONSOLE_CALLS_BASELINE}（B5212 棘轮）`
      + ' —— 新增调试输出请用 src/utils/logger.ts（或 console.warn/error 并写明为何必须）');
    process.exit(1);
  }  if (misplacedSuppressions.length > 0) {
    console.error(`❌ 有 ${misplacedSuppressions.length} 处 eslint-disable 写在代码后面（不生效，等于没豁免）—— 挪到独占一行`);
    process.exit(1);
  }
  if (warnings > WARN_BASELINE) {
    console.error(`❌ lint warnings ${warnings} > 基线 ${WARN_BASELINE} —— 新增规则/代码把警告推高了（要么修，要么带理由抬基线）`);
    process.exit(1);
  }
}
/**
 * B5093b —— **`--json` 输出不许被人类可读行污染**（B4790/B4922 同族）。
 * 原来这行无条件打印，于是 `--json | jq` 会拿到 "…JSON…
✅ lint 通过…" ⇒ 解析必失败。
 */
if (!AS_JSON) console.log(`✅ lint 通过（errors 0 ｜ warnings ${warnings} ≤ ${WARN_BASELINE}）`);
