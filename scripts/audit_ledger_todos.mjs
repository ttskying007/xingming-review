#!/usr/bin/env node
/**
 * B4921 台账待办分诊（**报告型，不做门禁**）
 * 用法：node scripts/audit_ledger_todos.mjs [--json] [--tier actionable|verify|context]
 */
import { readFileSync } from 'node:fs';
import { classifyLedgerTodos, ownerHeading } from './lib/ledger_todo_rules.mjs';
import { assertKnownFlags } from './lib/cli_flags.mjs';

const argv = process.argv.slice(2);
assertKnownFlags(argv, ['--json', '--tier'], 'node scripts/audit_ledger_todos.mjs [--json] [--tier actionable|verify|context]');
const AS_JSON = argv.includes('--json');
const tierArg = argv.find((a) => a.startsWith('--tier='))?.split('=')[1] ?? '';

const LEDGER = 'docs/问题发现台账.md';
const text = readFileSync(LEDGER, 'utf8');
const lines = text.split(String.fromCharCode(10));
const r = classifyLedgerTodos(text);
/**
 * B4921b —— **"已被后续批次更正"的条目要标出来**（否则"actionable 1"读起来像"还有一个真缺口"）。
 * 判据很朴素：该行**之后 14 行内**出现 `B49xx 更正` ⇒ 标 `rectifiedBy`。
 */
const withOwner = (arr) => arr.map((x) => {
  const tail = lines.slice(x.line, x.line + 14).join(' ');
  const m = tail.match(/B49\d{2} 更正/);
  return { ...x, owner: ownerHeading(lines, x.line), ...(m ? { rectifiedBy: m[0] } : {}) };
});

if (AS_JSON) {
  console.log(JSON.stringify({
    actionable: withOwner(r.actionable),
    verify: withOwner(r.verify),
    context: withOwner(r.context),
    counts: { actionable: r.actionable.length, verify: r.verify.length, context: r.context.length },
  }, null, 1));
} else {
  const tiers = tierArg ? [tierArg] : ['actionable', 'verify', 'context'];
  console.log(`台账待办分诊：actionable ${r.actionable.length} ｜ verify ${r.verify.length} ｜ context ${r.context.length}`);
  for (const tier of tiers) {
    if (!r[tier]) { console.error(`未知 tier: ${tier}`); process.exit(2); }
    if (!r[tier].length) continue;
    console.log(`\n[${tier}]`);
    for (const x of withOwner(r[tier])) {
      console.log(`  L${x.line}  ${x.owner}`);
      console.log(`       ${x.text}`);
    }
  }
  if (r.actionable.length === 0) console.log('\n✓ 没有"登记未修"类**真待办候选**');
}
process.exit(0);
