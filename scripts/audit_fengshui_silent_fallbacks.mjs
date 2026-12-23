/**
 * B3858 — 风水引擎「静默兜底」普查（找"输入不认识就悄悄当默认值"的地方）
 *
 * 由来：B3857 在 `bagua.ts` 找到一处 —— `MOUNTAIN_TO_GUA[sitting] || '坎'`：传入非 24 山时
 * **悄悄按坎宅算**，报告照出、分照打、无痕迹（与 B3753「降级必须可见」同类）。
 * 这类问题在风水引擎里不该只有一处，于是做一次全量普查：
 *
 * 判据（只看"从查表取值 + 字符串默认"这一形态，避免噪声）：
 *   `X[key] || '默认'` / `X[key] ?? '默认'` / `X[key] || 数字`
 * 分类：
 *   · `table-default`：表查不到就落默认值 —— **需要"是否留痕"的判定**（高风险：影响评分/结论）
 *   · 忽略：`return ... || ''`（纯展示）、`Array.isArray(x) ? x : []`（结构防御）
 *
 * 用法：
 *   node scripts/audit_fengshui_silent_fallbacks.mjs            # 人类可读清单
 *   node scripts/audit_fengshui_silent_fallbacks.mjs --json     # 机读（锁用）
 *   node scripts/audit_fengshui_silent_fallbacks.mjs --md <path>
 */
import fs from 'node:fs';
import { resolveOutPath, evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖 + 绝对落点解析
import path from 'node:path';
import { stripCommentLines } from './lib/comment_strip.mjs';   // B4880
import { SAFE_FALLBACK_TABLES } from './lib/silent_fallback_whitelist.mjs';
import { assertKnownFlags } from './lib/cli_flags.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
/** `--gate`：出现**未在白名单**的"查表兜底"表名 ⇒ exit 1（新写的兜底必须解释为什么安全） */
const asGate = args.includes('--gate');
const mdIdx = args.indexOf('--md');
const mdOut = mdIdx >= 0 ? args[mdIdx + 1] : null;
const ROOT = process.cwd();
// B3948：未知参数直接失败（否则打错开关会静默退化成"只报告不判定"）
assertKnownFlags(process.argv, ['--gate', '--json', '--md'], 'node scripts/audit_fengshui_silent_fallbacks.mjs [--gate] [--json] [--md]');
// B3909：扫描根可覆盖 —— 同一类"缺数据落成具体结论"的兜底**不只风水域有**，
// 需要能对任意目录做同口径普查（默认仍只扫风水，不影响既有闸门基线）。
// 用法：`AUDIT_SCAN_DIRS=src/engine/bazi,src/engine/ziwei node scripts/audit_fengshui_silent_fallbacks.mjs`
const DIRS = process.env.AUDIT_SCAN_DIRS
  ? process.env.AUDIT_SCAN_DIRS.split(',').map((d) => d.trim()).filter(Boolean)
  : ['src/engine/fengshui'];
/** B3869：演练目录走 `AUDIT_EXTRA_DIR`（不进 src/，避免与仓库级扫描锁并行冲突） */
const EXTRA_DIRS = (process.env.AUDIT_EXTRA_DIR || '')
  .split(',')
  .map((x) => x.trim())
  .filter(Boolean);

function walk(dir, out = []) {
  let names = [];
  try { names = fs.readdirSync(dir); } catch { return out; }
  for (const n of names) {
    const p = path.join(dir, n);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (/\.ts$/.test(n)) out.push(p);
  }
  return out;
}

/** 形如 `TBL[expr] || '默认'`（含 ??；含数字默认） */
const RE = /([A-Za-z_][A-Za-z0-9_]*)\s*\[[^\]]{1,60}\]\s*(\|\||\?\?)\s*('([^']{1,12})'|"([^"]{1,12})"|(-?\d+(?:\.\d+)?))/g;
/**
 * B5087 —— **\"守卫分支直接返回具体值\"**（与 `表[键] || 默认` 同一条弧线的另一个入口）
 *
 * 现场（2026-11-25）：
 * - B5085 `if (!Number.isInteger(num) || num <= 0) return MATH_81[0]` —— 越界拿到「1·太极之数·**大吉**」；
 * - B5086 `if (jianIdx === -1 || dayIdx === -1) return JIAN_CHU_12[0]` —— 查不到判「**建**日·黑道凶日」。
 * 两者都**不是** `||` / `??` 形态 ⇒ 原判据（下方 `RE`）一条也扫不到。
 *
 * 判据（宁窄勿宽，否则闸门会变成噪声源）：
 * - 条件命中 `< 0` / `<= 0` / `=== -1` / `== -1` / `!x` / `== null` / `=== undefined`；
 * - 返回/赋的值是**具体值**：非空字符串字面量、非 0 数字字面量、或 `表[0]` 形态；
 * - **排除诚实哨兵**：`''` / `[]` / `null` / `undefined` / `0`、`throw`、含「未判定/待考/不明」的对象。
 */
const GUARD_RE = /if\s*\(\s*([^)]{1,90})\)\s*(?:return\s+([^;]{1,60});|([A-Za-z_$][\w$]*)\s*=\s*([^;]{1,60});)/g;
/**
 * B5087b —— 条件的收窄（首版用裸 `!flag` 直接命中 2 处**正常领域判断**：
 * `if (keXie && !beforeSun) return '凶'` 是「犯克且在日后」的规则，不是"查不到"）。
 * 现只认两类信号：①数值哨兵比较（`< 0` / `=== -1` / `== null` / `=== undefined`）；
 * ②`!x` 且 **x 的名字像"解析结果"**（…Idx/Index/Info/Entry/Elem/El/Raw/Resolved/Found/Table/Lookup）。
 */
/**
 * B5087c —— 数值哨兵比较也要**词边界**：首版 `<\s*0` 命中了 `< 0.1`（龙脉平坦度阈值）
 * 与 `< 0.8`（坡度区间），`== null` 命中了 `!== null`（判空后取值）。收紧后只剩真正的
 * 「索引/编号取不到」四类：`< 0`、`<= 0`、`=== -1`、`== null`（不含 `!==`）、`=== undefined`。
 */
const GUARD_COND = /(<\s*0(?![.\d])|<\s*=\s*0(?![.\d])|===\s*-1(?![.\d])|==\s*-1(?![.\d])|(?<![!<>=])==\s*null|===\s*undefined)/;
const GUARD_COND_NAME = /!\s*[A-Za-z_$][\w$]*?(Idx|Index|Info|Entry|Elem|El|Raw|Resolved|Found|Table|Lookup)/;
const GUARD_STOP = /^(''|""|\[\]|null|undefined|0|0\.0|NaN|false)$/;
function guardConcrete(v) {
  const s = String(v ?? '').trim();
  if (!s || GUARD_STOP.test(s)) return null;
  if (/^(throw|new)\b/.test(s)) return null;
  if (/未判定|待考|未在表|不明|无法判定/.test(s)) return null;
  if (/^'([^']{1,14})'$/.test(s) || /^"([^"]{1,14})"$/.test(s)) return 'string';
  if (/^-?\d+(\.\d+)?$/.test(s)) return 'number';
  if (/^[A-Z][A-Z0-9_]*\s*\[\s*0\s*\]$/.test(s)) return 'table0';
  return null;
}

/** 表名黑名单：结构防御/纯展示（不是"查表兜底"） */
const TABLE_STOP = /^(arr|list|obj|map|set|data|out|result|results|acc|buf|rows|vals|values|line|lines|pts|points)$/i;

const hits = [];
for (const dir of [...DIRS, ...EXTRA_DIRS]) {
  for (const file of walk(path.join(ROOT, dir))) {
    const rel = path.relative(ROOT, file).split(path.sep).join('/');
    // B4880：预剥注释（行号不变）
    const lines = stripCommentLines(fs.readFileSync(file, 'utf8')).split(String.fromCharCode(10));
    let inBlockComment = false;
    lines.forEach((line, i) => {
      const t = line.trim();
      if (t.startsWith('/*')) inBlockComment = true;
      if (inBlockComment) { if (t.includes('*/')) inBlockComment = false; return; }
      let m;
      let gm;
      RE.lastIndex = 0;
      while ((m = RE.exec(line)) !== null) {
        const table = m[1];
        const fallback = m[4] ?? m[5] ?? m[6];
        if (TABLE_STOP.test(table)) continue;
        // 同行有"留痕"标记则视为已处理
        const traced = /B3858|B3859|B3860|留痕|fallback:|兜底留痕|unresolved/i.test(line);
        hits.push({ file: rel, line: i + 1, table, fallback, traced, code: t.slice(0, 140) });
      }
      /**
       * B5087：**守卫分支直接返回具体值**（另一个入口 —— 原 RE 只认 `||`/`??`）。
       * 单行内 `if (cond) return X;` 与 `if (cond) v = X;` 两种写法都收。
       */
      GUARD_RE.lastIndex = 0;
      while ((gm = GUARD_RE.exec(line)) !== null) {
        const cond = gm[1] ?? '';
        const val = (gm[2] ?? gm[4] ?? '').trim();
        if (!GUARD_COND.test(cond) && !GUARD_COND_NAME.test(cond)) continue;
        if (!guardConcrete(val)) continue;
        const tracedG = /B3858|B3859|B3860|B5085|B5086|留痕|兜底留痕|unresolved|未判定/i.test(line);
        hits.push({ file: rel, line: i + 1, table: 'guard-return', fallback: val, traced: tracedG, code: t.slice(0, 140), guard: true });
      }
    });
  }
}

const risky = hits.filter((h) => !h.traced);
/** 按表名分组：白名单外的**表名**才是"需要裁定的新增风险" */
const byTable = {};
for (const h of hits) (byTable[h.table] ??= []).push(h);
/**
 * `--gate` 只对**决策级表**生效（名字含卦/五行/星/宫/运/吉凶/龙/克生），
 * 否则 300+ 处展示/结构兜底会把闸门变成噪声源。判据写死在这里，避免"按需改判据"。
 */
/**
 * 闸门范围 = **"坐山/坐向 → 卦/宫"** 这一族（宅卦、游星、三元龙这类"一错全错"的映射）。
 * 其余决策表（五行/星曜/宫位共 40 张）列进台账 backlog 待裁定，不做自动白名单——
 * 没有理由的"白名单"等于把闸门关掉。
 */
// B3873：把「--suggest 机器匹配 + 人工确认语义」后入表的 4 张也纳入闸门族（STAR_NAMES/GUA_DIR/DIRECTION_MAP/FENJIN_DIZHI_TO_STAR）
const DECISION_TABLE = /(MOUNTAIN_TO_GUA|MOUNTAIN_TO_PALACE|MOUNTAIN_TO_STAR|MOUNTAIN_TO_BRANCH|SITTING_TO_GUA|guaMap|guanToGuo|NUM_GUA|NUMBER_TO_GUA|numToGua|MOUNTAIN_YINYANG|MOUNTAIN_DIR|MOUNTAIN_ELEMENT|SANYUAN|SAN_?YUAN|STAR_NAMES|GUA_DIR|DIRECTION_MAP|FENJIN_DIZHI_TO_STAR)/;
const decisionTables = Object.keys(byTable).filter((t2) => DECISION_TABLE.test(t2)).sort();
const unknownTables = decisionTables.filter((t2) => !(t2 in SAFE_FALLBACK_TABLES)).sort();
const out = {
  at: new Date().toISOString(),
  total: hits.length,
  traced: hits.length - risky.length,
  risky: risky.length,
  tables: [...new Set(hits.map((h) => h.table))].sort(),
  decisionTables,
  unknownTables,
  byTableCounts: Object.fromEntries(Object.entries(byTable).map(([k, v]) => [k, v.length])),
  riskySites: risky,
};

if (asGate && unknownTables.length > 0) {
  console.error('✗ 出现未裁定的"查表兜底"表名（请在 scripts/lib/silent_fallback_whitelist.mjs 里给出理由）：');
  for (const tn of unknownTables) console.error(`  · ${tn}（${byTable[tn].length} 处，例 ${byTable[tn][0].file}:${byTable[tn][0].line}）`);
  process.exit(1);
}

if (asJson) {
  process.stdout.write(JSON.stringify(out, null, 1) + String.fromCharCode(10));
} else {
  console.log(`风水引擎"查表兜底"：${hits.length} 处（已留痕 ${out.traced} / **未留痕 ${out.risky}**）`);
  for (const h of risky.slice(0, 40)) console.log(`  · ${h.file}:${h.line}  ${h.table}[…] → '${h.fallback}'`);
}

fs.mkdirSync(path.join(ROOT, 'docs/evidence'), { recursive: true });
// B3894：证据路径可覆盖 —— 反证演练（drill）必须写**自己的**文件，
// 否则并行跑锁时会与主证据互相覆盖（B3839b / B3869 同族：证据文件被共享 = 假红/假绿）。
const EVIDENCE_OUT = process.env.AUDIT_EVIDENCE_FILE || evidencePath('_tmp_b3858_silent_fallbacks.json');
// B5087d：落点可被覆盖时，**父目录也必须跟着建** —— 否则 `AUDIT_EVIDENCE_FILE=tests/fixtures/_audit_b5087/x.json`
// 直接 ENOENT（锁里跑它就成了"脚本坏了"，而不是"证据写到了该去的地方"）。
// B5576/B4877b：落点可能是绝对路径（XMSY_EVIDENCE_DIR 注入）⇒ 不能 `path.join(ROOT, 绝对路径)`
const EVIDENCE_ABS = resolveOutPath(EVIDENCE_OUT, ROOT);
fs.mkdirSync(path.dirname(EVIDENCE_ABS), { recursive: true });
fs.writeFileSync(EVIDENCE_ABS, JSON.stringify(out, null, 1));

if (mdOut) {
  const LF = String.fromCharCode(10);
  const lines = [
    '# 风水引擎「静默兜底」普查（B3858）',
    '',
    `> 形态：\`TBL[key] || '默认'\`（查表取不到就落默认）；命中 **${out.total}** 处，已留痕 ${out.traced} / **未留痕 ${out.risky}**。`,
    '> 判据只收"查表 + 常量默认"，不做静态数据流分析；表名黑名单过滤结构防御。',
    '',
    '## 未留痕（需逐个裁定：影响评分/结论 ⇒ 加留痕；纯展示 ⇒ 记入白名单）',
    '',
    '| 文件:行 | 表 | 默认值 | 代码 |',
    '|---|---|---|---|',
    ...risky.map((h) => `| \`${h.file}:${h.line}\` | \`${h.table}\` | \`${h.fallback}\` | ${String.fromCharCode(96)}${h.code.replace(/[|]/g, '/')}${String.fromCharCode(96)} |`),
    '',
    '## 表名清单',
    '',
    out.tables.map((t) => `- \`${t}\``).join(LF),
    '',
  ];
  fs.writeFileSync(mdOut, lines.join(LF));
  console.log(`已写 ${mdOut}`);
}
