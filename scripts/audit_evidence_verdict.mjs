/**
 * B4804 —— 闸门：**能 `exit(3)` 的审计脚本，写进证据的必须自我标注"这次算不算数"**。
 *
 * 由来：B4803 修了 `audit_judgement_trigger_rate.mjs`「不判定的运行覆盖可判定基线」，
 * 复查同类时发现 `audit_water_vs_imagery.mjs` 早就做对了 —— 它在 JSON 里写
 * `discriminative:false + noPowerReason` 再 `exit 3`。差别不是"有没有写证据"，
 * 而是**证据本身有没有标注这次读数能不能用**。
 *
 * 用法：`node scripts/audit_evidence_verdict.mjs [--gate] [--json]`
 * 退出码：`--gate` 且有未标注脚本 ⇒ 1；否则 0。
 */
import fs from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { findUnannotatedEvidenceScripts, SELF_ANNOTATION_KEYS } from './lib/evidence_verdict_rules.mjs';

const USAGE = 'node scripts/audit_evidence_verdict.mjs [--gate] [--json]';
assertKnownFlags(process.argv.slice(2), ['--gate', '--json', '--selftest-violation'], USAGE);
const args = process.argv.slice(2);
const GATE = args.includes('--gate');
const AS_JSON = args.includes('--json');

const dir = path.resolve(process.cwd(), 'scripts');
const files = fs.readdirSync(dir)
  .filter((f) => /^audit_.*\.mjs$/.test(f))
  .map((f) => ({ file: f, src: fs.readFileSync(path.join(dir, f), 'utf8') }));

/**
 * B4877c —— **自证开关**：`--selftest-violation` 在内存里造一个"写证据 + exit(3) + 无标注"的假脚本，
 * 断言判据能抓到它 ⇒ **exit 1**。给 `audit_gate_evidence` 提供"注入坏样例 ⇒ 期望 exit 1"的真反证
 * （它不认"静态断言源码里含 exit(1)"那种写法，B4037b 的口径）。
 */
if (args.includes('--selftest-violation')) {
  const fake = [{
    file: 'audit___selftest__.mjs',
    src: ["fs.writeFileSync('docs/evidence/_tmp_x.json', '{}');", 'process.exit(3);'].join(String.fromCharCode(10)),
  }];
  const hits = findUnannotatedEvidenceScripts(fake);
  console.log(`self-test: 假脚本（写证据+exit3+无标注）被抓 ${hits.length} 条（期望 ≥1）`);
  process.exit(hits.length > 0 ? 1 : 0);
}

const bad = findUnannotatedEvidenceScripts(files);
const scanned = files.length;

/**
 * B4876 —— **清单外自动暴露**（B4099 的同一思路）：
 * 本闸门按**文件名** `^audit_.*\.mjs$` 收集，而"会写证据"的脚本里也有 `check_*.mjs` 等前缀。
 * 当前它们**都不 exit 3**（B4803 的判据只要求"能 exit 3 的"标注），所以不算漏；
 * 但只要将来有非 audit 前缀的脚本开始 `exit(3)` + 写证据，**它就会静默出现在本闸门的盲区里**。
 * ⇒ 每次运行都把这批"非 audit 前缀但写证据"的脚本**列出来**（信息行，不判红），
 * 让下一个人一眼看到"清单外有什么"。
 */
/** 被任一 npm script 引用的脚本文件名（= 有归属，归 `audit_gate_coverage` 等管） */
const referencedScripts = new Set();
try {
  const pkg = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), 'package.json'), 'utf8'));
  for (const cmd of Object.values(pkg.scripts ?? {})) {
    for (const m of String(cmd).matchAll(/scripts[\/]([\w.-]+\.mjs)/g)) referencedScripts.add(m[1]);
  }
} catch { /* 没有 package.json 时退化为"全都不算被引用" */ }

/**
 * B4876d —— **还要算上"被编排脚本引用"**：`preflight_code_hygiene.mjs` 没有独立 npm 入口，
 * 它是 `preflight.mjs` 里 `spawn` 的一个**步骤**（转发器）⇒ 有归属。
 * 只扫 `scripts/preflight*.mjs` 就够了（编排脚本的集合很小且稳定）。
 */
for (const f of fs.readdirSync(dir).filter((x) => /^preflight.*\.mjs$/.test(x))) {
  const src = fs.readFileSync(path.join(dir, f), 'utf8');
  for (const m of src.matchAll(/scripts[\/]([\w.-]+\.mjs)/g)) referencedScripts.add(m[1]);
}

const evidenceWriters = fs.readdirSync(dir)
  .filter((f) => f.endsWith('.mjs') && !/^audit_.*\.mjs$/.test(f))
  /**
   * B4876b —— **排除已被其它闸门覆盖的前缀**（多闸门协同，不是每个闸门管全部）：
   * `probe_*` 归 `audit_probe_verdict`；`check_*`/`smoke_*`/`verify_*`/`prune_*`/`patrol_*` 归 `audit_gate_coverage`。
   * 首版没排除 ⇒ 报"38 个 exit(3) 落在盲区"，其中 36 个是 `probe_*`（**误报**）。
   */
  /**
   * B4876c —— **判据改成"有没有 npm 入口"**，而不是猜前缀。
   * 前缀判据已经腐化过一次：首版写 `patrol_`，而真实文件名是 `health_patrol.mjs`（`patrol:health` 入口）
   * ⇒ 它被当成"无人管"。**有没有归属，看 npm scripts 里有没有引用它**，这比猜前缀可靠。
   * （`probe_*` 仍单独排除：它们归 `audit_probe_verdict`，多数没有 npm 入口。）
   */
  .filter((f) => !/^probe_/.test(f))
  .filter((f) => !referencedScripts.has(f))
  .map((f) => ({ file: f, src: fs.readFileSync(path.join(dir, f), 'utf8') }))
  .filter((x) => /docs\/evidence|_tmp_/.test(x.src))
  .map((x) => ({ file: x.file, exits3: /exit\(\s*3\s*\)/.test(x.src) }));

if (AS_JSON) {
  console.log(JSON.stringify({ scanned, keys: SELF_ANNOTATION_KEYS, violations: bad, evidenceWritersOutsideAudit: evidenceWriters }, null, 1));
} else {
  console.log(`证据自我标注审计：扫描 ${scanned} 个 audit_*.mjs ｜ 需要标注且已标注 ${scanned > 0 ? '(见下)' : ''} ｜ **未标注 ${bad.length}**`);
  for (const f of bad) console.log(`  ✗ ${f} —— 会写 docs/evidence 且能 exit(3)，但没有任何自我标注键`);
  if (bad.length === 0) console.log('✅ 没有"不判定却把证据写成基线"的脚本');
  // B4876：清单外自动暴露
  if (evidenceWriters.length > 0) {
    const withExit3 = evidenceWriters.filter((x) => x.exits3);
    console.log(`
ℹ 非 audit 前缀但会写证据的脚本 ${evidenceWriters.length} 个（${evidenceWriters.map((x) => x.file).join('、')}）`);
    console.log(withExit3.length === 0
      ? '   · 其中 exit(3) 的：0 个 ⇒ 按 B4803 判据无需标注（本条只是"清单外有什么"的可见性）'
      : `   · ⚠ 其中 exit(3) 的 ${withExit3.length} 个：${withExit3.map((x) => x.file).join('、')} —— 既非 audit_ 前缀、又不归其它闸门（probe/check/smoke/verify/prune/patrol）管，需人工确认是否该纳入（既非 audit_ 前缀、也**没有任何 npm 入口引用它**）`);
  }
}

if (GATE && bad.length > 0) {
  console.error(`\n❌ ${bad.length} 个脚本在"不判定"时会把证据写成基线（补 ${SELF_ANNOTATION_KEYS.join(' / ')} 之一）`);
  process.exit(1);
}
