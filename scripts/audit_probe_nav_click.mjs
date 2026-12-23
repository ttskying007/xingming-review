/**
 * B4813 —— 闸门：**探针的导航/页签点击不许 `{force:true}` + `.catch` 一起吞掉**。
 *
 * 由来（B4811/B4812）：`click()` 超时被 `.catch` 吞掉后，脚本读到的是**上一个界面**，
 * 于是"没点到"被当成"通过"（假绿）。B4812 修了 9 处，本脚本把它变成**会自动跑**的闸门
 * （只靠锁跑得晚：`preflight --skip-build` 不跑测试）。
 *
 * 判据（`scripts/lib/probe_nav_rules.mjs`）：变量名像导航（nav、tab、menu、sidebar 前缀）的 `.click(`
 * 同一条语句里不许同时出现 `{ force: true }` 与 `.catch(`。
 *
 * 用法：`node scripts/audit_probe_nav_click.mjs [--gate] [--json]`
 * 退出码：`--gate` 且有违规 ⇒ 1；否则 0。
 */
import fs from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';
import { findSwallowedNavClicks } from './lib/probe_nav_rules.mjs';

const USAGE = 'node scripts/audit_probe_nav_click.mjs [--gate] [--json]';
assertKnownFlags(process.argv.slice(2), ['--gate', '--json', '--selftest-violation'], USAGE);
const args = process.argv.slice(2);
const GATE = args.includes('--gate');
const AS_JSON = args.includes('--json');

const dir = path.resolve(process.cwd(), 'scripts');
const files = fs.readdirSync(dir)
  .filter((f) => /^probe_.*\.mjs$/.test(f))
  .map((f) => ({ file: f, src: fs.readFileSync(path.join(dir, f), 'utf8') }));

// B4877c —— 自证开关：造一个"导航 + force + catch"的假探针，断言被抓 ⇒ exit 1
if (args.includes('--selftest-violation')) {
  const fake = [{ file: 'probe___selftest__.mjs', src: "navPanel.click({ force: true }).catch(() => {});" + String.fromCharCode(10) }];
  const hits = findSwallowedNavClicks(fake);
  console.log(`self-test: 假探针（导航 force+catch）被抓 ${hits.length} 条（期望 ≥1）`);
  process.exit(hits.length > 0 ? 1 : 0);
}

const bad = findSwallowedNavClicks(files);
if (AS_JSON) {
  console.log(JSON.stringify({ scanned: files.length, violations: bad }, null, 1));
} else {
  console.log(`探针点击自检：扫 ${files.length} 个 probe_*.mjs ｜ **导航点击被吞 ${bad.length} 处**`);
  for (const b of bad) console.log(`  ✗ ${b.file}:${b.line}  ${b.text}`);
  if (bad.length === 0) console.log('✅ 没有"点不到却当点过了"的导航点击（导航请走 lib/probe_nav.mjs 的 gotoTab）');
}

if (GATE && bad.length > 0) {
  console.error(`\n❌ ${bad.length} 处导航点击被吞（把 {force:true}+.catch 换成 gotoTab()，或改成两条都不吞）`);
  process.exit(1);
}
