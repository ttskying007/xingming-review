/**
 * B4010 — preflight 的「兜底闸门·zeroish + 三元链 else」合并步骤。
 *
 * 为什么合并成一步：preflight 的步骤数被 `b3653` 锁盯着（14 → 15 是刻意 +1，不是顺手加一堆）。
 * 两条闸门都很快（各 1–3s）且**基线都是 0**，合并后一次跑完、结果一起报。
 *
 * 退出码：两闸门都 0 ⇒ 0；任一非 0 ⇒ 1（并打印是哪一条）。
 */
import { execFileSync } from 'node:child_process';

const STEPS = [
  { name: 'zeroish 索引类兜底', script: 'scripts/audit_zeroish_fallbacks.mjs', args: ['--gate'] },
  { name: '三元链 else 兜底', script: 'scripts/audit_ternary_else_fallbacks.mjs', args: ['--gate'] },
];

let failed = 0;
for (const s of STEPS) {
  try {
    const out = execFileSync(process.execPath, [s.script, ...s.args], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const line = String(out).split('\n').find((l) => l.includes('处')) ?? '';
    console.log(`  ✓ ${s.name}：${line.trim() || 'ok'}`);
  } catch (e) {
    failed += 1;
    const out = String(e?.stdout ?? '') + String(e?.stderr ?? '');
    console.error(`  ✗ ${s.name} 未通过：`);
    for (const l of out.split('\n').filter(Boolean).slice(0, 8)) console.error(`     ${l}`);
    failed += 0;
  }
}

if (failed > 0) {
  console.error(`兜底闸门·扩展：${failed}/${STEPS.length} 条未通过`);
  process.exit(1);
}
console.log(`兜底闸门·扩展：${STEPS.length}/${STEPS.length} 条通过`);
