/**
 * B3897 — 兜底闸门：**写证据的脚本，测试调用它时必须把落点指向别处**
 *
 * 背景（B3894 / B3896）：`docs/evidence/_tmp_*.json` 是**被 git 跟踪的证据**。
 * 测试只要把脚本的输出写回那里，就会出现两个后果：
 *   ① 每跑一次测试，工作区就有若干 M（真改动被淹没）；
 *   ② 并行测试互相覆盖同一份文件 ⇒ 假红 / 假绿同时发生（B3894 实证）。
 *
 * 判据（全部静态文本分析，不跑任何业务代码）：
 *   1. 找出"证据写手"：脚本里含 `process.env.<VAR> || 'docs/evidence/` 形态（= 提供了落点开关）；
 *   2. 扫描 `tests/**` 里对该脚本的 `execFileSync/execSync` 调用；
 *   3. 若调用点 ±20 行内 **没有** 传该脚本的开关变量（`env:` 里出现 `<VAR>`），记为违规；
 *   4. 另记一类直写：测试里出现 `'docs','evidence'` 或 `docs/evidence/_tmp_` 作为**写入值**
 *      （`PROBE_OUT:` / `PROBE_EVIDENCE` 等），也违反"测试不许改仓库"。
 *
 * 用法：
 *   node scripts/check_evidence_isolation.mjs           # 打印清单
 *   node scripts/check_evidence_isolation.mjs --gate    # 有违规 ⇒ exit 1
 */

import { readdirSync, readFileSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';   // B5592：默认树用 git ls-files 取名单
import { resolveOutPath, evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖   // B4878：落点支持绝对路径
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { isSpawnLine, spawnCallEnd, shouldScanTestFile } from './lib/evidence_isolation_rules.mjs';   // B4927 / B5592

const ROOT = process.cwd();
// B3948：未知参数直接失败（否则打错开关会静默退化成"只报告不判定"）
assertKnownFlags(process.argv, ['--gate'], 'node scripts/check_evidence_isolation.mjs [--gate]');
const GATE = process.argv.includes('--gate');
const TEST_DIR = process.env.TEST_SCAN_DIR || path.join(ROOT, 'tests');
const WRITER_DIR = process.env.WRITER_SCAN_DIR || path.join(ROOT, 'scripts');

function walk(dir, out = []) {
  let names = [];
  try {
    names = readdirSync(dir);
  } catch {
    return out;
  }
  for (const n of names) {
    const p = path.join(dir, n);
    let st;
    try {
      st = statSync(p);
    } catch {
      continue;
    }
    if (st.isDirectory()) {
      if (n === 'node_modules' || !shouldScanTestFile(n)) continue;   // B5592：`_audit_*`/`_tmp_*` 临时目录不扫
      walk(p, out);
    } else if (/\.(mjs|cjs|ts|tsx)$/.test(n) && shouldScanTestFile(n)) out.push(p);
  }
  return out;
}

/** 从脚本源码里抽出"证据落点开关"的变量名 */
function writerSwitches(src) {
  const out = [];
  const marker = 'process.env.';
  let i = src.indexOf(marker);
  while (i >= 0) {
    const rest = src.slice(i + marker.length);
    let j = 0;
    while (j < rest.length && /[A-Za-z0-9_]/.test(rest[j])) j += 1;
    const name = rest.slice(0, j);
    const tail = rest.slice(j, j + 40);
    /**
     * B5576 —— 落点开关的写法不止一种：`process.env.X || 'docs/evidence/…'`
     * 与 B5576 起的 `process.env.X || evidencePath('…')`（默认目录由 `XMSY_EVIDENCE_DIR` 决定）。
     * 只认第一种会让"已改成解析器"的写手**从名单里消失** ⇒ 闸门悄悄少看一批脚本（本次 b3897 反证抓到的）。
     */
    if (name && (tail.includes("|| 'docs/evidence/") || tail.includes('|| "docs/evidence/')
      || tail.includes('|| evidencePath(') || tail.includes('|| evidenceDir('))) out.push(name);
    i = src.indexOf(marker, i + marker.length);
  }
  /**
   * B5576 —— `evidenceDir('B5292_EVIDENCE_DIR')` / `evidencePath('x.json','X_EVIDENCE_DIR')`
   * 形式的**专属开关**也要认（否则改走解析器的脚本"没有开关可传"，闸门会要求一个不存在的变量）。
   */
  for (const m of src.matchAll(/evidence(?:Dir|Path)\(([^)]*)\)/g)) {
    for (const q of m[1].matchAll(/'([A-Z][A-Z0-9_]{3,})'/g)) out.push(q[1]);
  }
  return [...new Set(out)];
}

const writers = new Map(); // basename -> switches
for (const f of walk(WRITER_DIR)) {
  const src = readFileSync(f, 'utf8');
  // B5576：写证据的判据是"写文件 +（docs/evidence 字面量 | evidencePath/evidenceDir 解析器）"，
  // 否则改成解析器的写手会静默退出名单。
  const writesEvidence = src.includes('writeFileSync')
    && (src.includes('docs/evidence/') || /evidencePath\(|evidenceDir\(/.test(src));
  if (!writesEvidence) continue;
  const sw = writerSwitches(src);
  // 支持解析器的脚本都受 `XMSY_EVIDENCE_DIR` 控制 ⇒ 测试用这个变量隔离也算合规
  if (/evidencePath\(|evidenceDir\(|XMSY_EVIDENCE_DIR/.test(src) && !sw.includes('XMSY_EVIDENCE_DIR')) {
    sw.push('XMSY_EVIDENCE_DIR');
  }
  if (sw.length) writers.set(path.basename(f), sw);
}

const violations = [];
const testFiles = walk(TEST_DIR).filter((f) => f.includes('.test.'));
let spawnCalls = 0;

/**
 * 两级判据（首版两次假红后定稿）：
 *   ①**是不是 spawn**：行里有 `execFileSync/execSync`，且其后 20 行窗口里出现该脚本名
 *     （只按"文件里提到脚本名"会被 `readFileSync`/`toContain` 误判 —— 那些是读源码断言）；
 *   ②**有没有隔离能力**：该测试文件里出现过这个写手的落点开关（隔离通常写成常量/助手，
 *     如 `const ENV = {...}`、`const CENSUS = () => execFileSync(..., {env: ENV})`，
 *     所以判"文件级是否设置过开关"，而不是"调用点 20 行内是否有字面量"）。
 */
for (const f of testFiles) {
  const text = readFileSync(f, 'utf8');
  const lines = text.split(String.fromCharCode(10));
  for (const [script, switches] of writers) {
    const isolated = switches.some((v) => text.includes(v));
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      // B4348：只认**调用**，不认 `import { execFileSync } from …`。
      if (!isSpawnLine(line)) continue;
      /**
       * B4927 —— **用"调用表达式的括号区间"代替"20 行窗口"**。
       *
       * 现场（B4926）：同一测试里先 `readFileSync('scripts/audit_gate_coverage.mjs')` 读源码，
       * 再 `execFileSync(..., ['scripts/audit_json_outlet_coverage.mjs'])` → **两个脚本落进同一窗口** ⇒ 跨配误报。
       * 现在只在**该调用自身的参数区间**里找脚本名（多行写法仍命中）。
       */
      const end = spawnCallEnd(lines, i);
      const call = lines.slice(i, end + 1).join(String.fromCharCode(10));
      if (!call.includes(script)) continue;
      spawnCalls += 1;
      if (!isolated) {
        violations.push({
          kind: 'spawn_without_isolation',
          file: path.relative(ROOT, f),
          line: i + 1,
          script,
          expectedEnv: switches,
        });
      }
      break;
    }
  }
  // ④ 直接写盘：测试里 `writeFileSync(... 'docs/evidence/...')`
  //    —— `_probe_*.test.ts` 豁免：它们**就是探针**（默认 skip，`PROBE_SCAN=1` 才跑，产物即证据本人）。
  const isProbe = /_probe_.*\.test\.ts$/.test(f);
  if (!isProbe) {
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i];
      if (!line.includes('writeFileSync')) continue;
      // 只认**真调用**：`writeFileSync(...docs...evidence...)`；排除"断言脚本源码里有这句"的
      // `expect(src).toContain('fs.writeFileSync(`docs/evidence/...`)')`（第二版假红，1 处）。
      if (line.includes('toContain(')) continue;
      const CALL = /writeFileSync[ ]*\([^)]*docs[^)]*evidence/;
      if (CALL.test(line)) {
        violations.push({ kind: 'test_writefile_tracked_evidence', file: path.relative(ROOT, f), line: i + 1, snippet: line.trim().slice(0, 120) });
      }
    }
  }
  // 直写检查：测试里把 evidence 路径当**写入值**（而非读取）
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const writing = /(PROBE_OUT|PROBE_EVIDENCE|EVIDENCE_OUT|outPath|OUT_FILE)\s*:/.test(line);
    if (!writing) continue;
    if (line.includes('docs') && line.includes('evidence')) {
      violations.push({ kind: 'test_writes_tracked_evidence', file: path.relative(ROOT, f), line: i + 1, snippet: line.trim().slice(0, 120) });
    }
  }
}

const out = { at: new Date().toISOString(), writers: [...writers.keys()], spawnCalls, violations };
mkdirSync(path.join(ROOT, 'docs/evidence'), { recursive: true });
writeFileSync(resolveOutPath(process.env.EVIDENCE_ISOLATION_OUT || evidencePath('_tmp_b3897_isolation.json'), ROOT), JSON.stringify(out, null, 1));

console.log(
  `证据写手 ${writers.size} 个（${[...writers.keys()].slice(0, 6).join(', ')}${writers.size > 6 ? ' …' : ''}）；` +
    `测试里的受检调用 ${spawnCalls} 处；违规 ${violations.length} 处`,
);
for (const v of violations.slice(0, 12)) {
  if (v.kind === 'spawn_without_isolation') {
    console.log(`  · ${v.file}:${v.line} 调 ${v.script} 未传 ${v.expectedEnv.join('/')}`);
  } else {
    console.log(`  · ${v.file}:${v.line} 直接写 tracking 证据：${v.snippet ?? ''}`);
  }
}
if (GATE && violations.length > 0) {
  console.error(`✗ 测试会改写 tracking 证据（${violations.length} 处）：证据落点必须指向 fixtures`);
  process.exit(1);
}
