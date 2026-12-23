/**
 * B3862 — **"兜底值参与比较"** 闸门（B3861 那一类的通用检测）
 *
 * 事故形态（B3861 / `luopan_engine.ts`）：
 * ```ts
 * const a = TBL[x] ?? '地元龙';   const b = TBL[y] ?? '地元龙';
 * const same = a === b;            // 两侧都缺失 ⇒ 天然 true ⇒ 报「一致，气场纯正」
 * ```
 * 缺数据被读成合格结论。这类问题**不限于三元龙**：凡是"查表兜底 + 之后拿它做相等/不等判定"都有风险。
 *
 * 判据（保守，只抓同一作用域内的近距离形态，减少噪声）：
 *   ①某行 `const v = <任意表达式含 [..] 索引> ??/|| <常量默认>`
 *   ②随后 25 行内出现 `v === …` / `v !== …` / `… === v`
 * 命中即需要人工裁定：**两侧是否都判过有效性**？三态（一致/不一致/无法判定）是否齐？
 *
 * 用法：node scripts/audit_fallback_comparisons.mjs [--json|--gate]
 */
import fs from 'node:fs';
import path from 'node:path';
import { stripCommentLines } from './lib/comment_strip.mjs';   // B4880：剥注释单一真源
import { resolveOutPath, evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖   // B4877b：绝对路径落点
import { assertKnownFlags } from './lib/cli_flags.mjs';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const asGate = args.includes('--gate');
const ROOT = process.cwd();
// B3948：未知参数直接失败（否则打错开关会静默退化成"只报告不判定"）
assertKnownFlags(process.argv, ['--gate', '--json'], 'node scripts/audit_fallback_comparisons.mjs [--gate] [--json]');
const DIR = path.join(ROOT, 'src/engine');
/**
 * B3869：**判据演练目录不进 src/**。原先 drills 在 `src/engine/_tmp_*` 里建临时文件，
 * 并行跑整片时会被仓库级扫描锁（b970）读到「文件刚被删」⇒ ENOENT 假红。
 * 现在 drills 写到 `tests/fixtures/...`，用 AUDIT_EXTRA_DIR 显式加进来。
 */
const EXTRA_DIRS = (process.env.AUDIT_EXTRA_DIR || '')
  .split(',')
  .map((x) => x.trim())
  .filter(Boolean)
  .map((x) => path.resolve(ROOT, x));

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

const FALLBACK = /(?:const|let)\s+([A-Za-z_$][\w$]*)\s*=\s*[^;\n]*?\[[^\]]+\]\s*(\?\?|\|\|)\s*(?:'[^']*'|"[^"]*"|-?\d+)/;
const WINDOW = 25;
/**
 * B3862f：**棘轮基线**（ratchet）。
 * 收紧判据后仍有 28 处（B3863 清 point_selection 4 处 → 24；B3864 清 nianshantou/yanggong 各 1 处 → 22；B3865 清 huangji×3 + lifecycle×2 → 18；B3866 清 luming×4 + qizheng×2、并让检测器认识 Resolved/Valid 守卫 → 13；B3867 清 lifecycle/processor_natal/star_conjunction → 10；B3868 清余下 10 处（含 tieban/luopan/择日三处）→ **0**）"两侧兜底到同一字面量后互比"的候选（bazi/date_selection 的五行判定居多）。
 * 逐个裁定需要领域判断（每处都要确认"两侧都能解析"或补"无法判定"分支），本轮不做完 ——
 * 但不能因此把闸门关掉：**只要数量不超过基线就放行，超过就红**，强制新增的这类写法要么改、要么显式提高基线并说明原因。
 */
const BASELINE = Number(process.env.FALLBACK_CMP_BASELINE || 0);

/**
 * B3862b：**不要在这里拼正则**。上一版用 `new RegExp('\b' + v + ...)`，而本文件是用 heredoc 写的，
 * `\b` 被写成了 **退格符**（`''`）⇒ 正则永远匹配不到，闸门"0 处"是假的（同 B3831d 事故）。
 * 改成纯字符串操作：词边界判断 + `==`/`!=` 包含判断，不涉及任何转义。
 */
function isWordChar(ch) {
  return ch !== undefined && /[A-Za-z0-9_$]/.test(ch);
}
function mentionsWord(text, word) {
  let i = text.indexOf(word);
  while (i >= 0) {
    if (!isWordChar(text[i - 1]) && !isWordChar(text[i + word.length])) return true;
    i = text.indexOf(word, i + 1);
  }
  return false;
}
/**
 * B3862c：**判据收紧到"两侧都是兜底变量"**。
 * 第一版（"出现了 == 且提到该变量"）在 bazi 域命中 290 处，全是 `i % 10 === ganIdx` 这类
 * "拿循环变量和它比"的无害写法 —— 噪声太大等于没有闸门。
 * B3861 的真实形态是：`const a = TBL[x] ?? '默认'`、`const b = TBL[y] ?? '默认'` 然后 **a === b**。
 * 所以只认"比较两侧都是本文件里由 `TBL[..] ?? 常量` 得到的变量"。
 */
function comparisonPairs(line) {
  const out = [];
  const re = /([A-Za-z_$][\w$]*)\s*(===|!==|==|!=)\s*([A-Za-z_$][\w$]*)/g;
  let m;
  while ((m = re.exec(line)) !== null) out.push([m[1], m[3], m[0]]);
  return out;
}

const hits = [];
for (const file of [...walk(DIR), ...EXTRA_DIRS.flatMap((d) => walk(d))]) {
  const rel = path.relative(ROOT, file).split(path.sep).join('/');
  // B4880：预剥注释（**行号不变**：注释行变空串，索引 i 仍指向原行）
  const lines = stripCommentLines(fs.readFileSync(file, 'utf8')).split(String.fromCharCode(10));
  // 本文件内"由查表兜底得到"的变量 → 定义行
  const fallbackVars = new Map();
  lines.forEach((line, i) => {
    const m = FALLBACK.exec(line);
    // B3862e：同时记下**兜底字面量**——真正危险的是"两侧兜底到同一个值"，不是"两个兜底变量被比较"
    if (m) fallbackVars.set(m[1], { line: i + 1, literal: m[0].replace(/^[^?|]*/, '').trim() });
  });
  if (fallbackVars.size < 2) continue; // 至少要两个兜底变量才可能"拿两个兜底值互比"
  lines.forEach((line, i) => {
    for (const [left, right, code] of comparisonPairs(line)) {
      if (!fallbackVars.has(left) || !fallbackVars.has(right)) continue;
      /**
       * B3862d：**变量表是文件级的，必须再加"邻近"约束**（否则会把不同函数里的同名/异名兜底变量配成一对：
       * 实测 42 处里绝大多数是这种误配，如 `dayElement`(154 行) vs `monthElement`(28 行)）。
       * B3861 的真实形态是"两行兜底紧挨着、随后立刻互比"，所以要求两侧兜底都落在比较行之前 40 行内。
       */
      const cv = i + 1;
      const L = fallbackVars.get(left);
      const R = fallbackVars.get(right);
      if (cv - L.line > 40 || cv - R.line > 40) continue;
      /**
       * B3862e：**只报"两侧兜底到同一个字面量"**（这正是 B3861 的毒点：`?? '地元龙'` 各来一次 ⇒ 恒等）。
       * 不同兜底值互比（如 `dayWuxing` 与 `monthQi`）是正常业务判定，不该被闸门打。
       */
      if (L.literal !== R.literal) continue;
      /**
       * B3866：**已显式设防的写法不再计入**（否则修完仍被计数，棘轮降不下去）。
       * 约定：比较行里出现 `xxxResolved` / `xxxValid` 这类守卫名字，即视为"先判过两侧有效性"。
       * 这条规则本身也要求"设防必须可被机器看见" —— 只用注释说明不算。
       */
      if (/(Resolved|Valid)/.test(line)) continue;
      // B3868：显式豁免标记（理由必须就地写在注释里，便于审阅时逐条核对）
      if (line.includes('fallback-cmp-ok')) continue;
      /**
       * B3868：**真值守卫也算设防**。`if (cs && jieZhi === cs …)` 这类写法已经排除了"兜底值为空"
       * （空串/0 不满足真值），但检测器此前不认，导致 bazi_jiesha_ge / bazi_structural 被误计数。
       * 判据：比较行里出现 `<任一侧变量> &&`（真值守卫）。
       */
      // B3868: x && / x === '' / x !== '' 都算对空兜底的显式设防
      const truthyGuard = line.includes(left + ' &&') || line.includes(right + ' &&')
        || line.includes(left + " === ''") || line.includes(right + " === ''")
        || line.includes(left + " !== ''") || line.includes(right + " !== ''");
      if (truthyGuard) continue;
      /**
       */
      // 跳过"自己和自己"（`a === a` 显然不是本类问题，且不会出现）
      hits.push({
        file: rel,
        compareLine: i + 1,
        left, right,
        leftFallbackLine: L.line,
        rightFallbackLine: R.line,
        sameFallbackLiteral: L.literal,
        compareCode: code,
      });
    }
  });
}

const out = { at: new Date().toISOString(), scanned: 'src/engine', window: WINDOW, hits: hits.length, sites: hits };

if (asJson) {
  process.stdout.write(JSON.stringify(out, null, 1) + String.fromCharCode(10));
} else {
  console.log(`"兜底值参与比较"候选：${hits.length} 处（判据：查表兜底后 ${WINDOW} 行内出现相等/不等判定）`);
  for (const h of hits.slice(0, 30)) {
    console.log(`  · ${h.file}:${h.compareLine}  ${h.left}(来自 ${h.leftFallbackLine} 行兜底) vs ${h.right}(来自 ${h.rightFallbackLine} 行兜底)`);
  }
}

fs.mkdirSync(path.join(ROOT, 'docs/evidence'), { recursive: true });
// B3894：证据路径可覆盖（drill/测试写自己的文件，避免并行互相覆盖 & 弄脏工作区）
fs.writeFileSync(
  resolveOutPath(process.env.COMPARE_EVIDENCE_FILE || evidencePath('_tmp_b3862_fallback_comparisons.json'), ROOT),
  JSON.stringify(out, null, 1),
);

if (asGate && hits.length > BASELINE) {
  console.error(`✗ "兜底值参与比较"从基线 ${BASELINE} 涨到 ${hits.length} 处（新增需先判两侧有效性，或显式调基线并说明原因）：`);
  for (const h of hits.slice(0, 10)) console.error(`  · ${h.file}:${h.compareLine} ${h.left} vs ${h.right}`);
  process.exit(1);
}
if (asGate && hits.length <= BASELINE) {
  const tail = BASELINE === 0 ? '（已清零：任何新增都会立刻红）' : `（棘轮：只许降不许升；基线 ${BASELINE}）`;
  console.log(`✓ ${hits.length} 处 ${tail}`);
}
