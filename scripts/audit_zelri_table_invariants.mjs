#!/usr/bin/env node
/**
 * B5612 —— **风水/择日基础表的外部锚闸门**（二十四山 / 山→卦 / 山五行 / 黄道 / 建除）
 *
 * 用法：`node_modules/tsx/dist/cli.mjs scripts/audit_zelri_table_invariants.mjs [--json] [--gate] [--selftest]`
 * 退出码：0 通过；1 `--gate` 有违例；`--selftest` 用坏表反证（必须抓到 ≥3 类）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { evidencePath, resolveOutPath } from './lib/out_path.mjs';
import { checkZeriTables } from './lib/zelri_table_contract.mjs';

const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const GATE = args.includes('--gate');

const { MOUNTAINS_24 } = await import('../src/engine/date_selection/types.ts');
const { JIAN_CHU_12 } = await import('../src/engine/date_selection/jianchu.ts');
const { HUANGDAO_12 } = await import('../src/engine/date_selection/huangdao.ts');
const { MOUNTAIN_TO_GUA, MOUNTAIN_WUXING } = await import('../src/engine/fengshui/constants.ts');

if (args.includes('--selftest')) {
  const bad = {
    mountains24: [...MOUNTAINS_24].reverse(),
    mountainToGua: { ...MOUNTAIN_TO_GUA, 子: '离' },
    mountainWuxing: { ...MOUNTAIN_WUXING, 寅: '水' },
    huangdao: HUANGDAO_12.map((h, i) => (i === 0 ? { ...h, name: '祸害' } : h)),
    jianchu: [...JIAN_CHU_12].reverse(),
  };
  const r = checkZeriTables(bad);
  const rules = new Set(r.violations.map((v) => v.rule));
  const need = ['mountain24_order', 'mountainToGua_triad', 'mountainWuxing_anchor', 'huangdao_order', 'jianchu_order'];
  const okSelf = need.every((n) => rules.has(n));
  console.log(`self-test：抓到 ${r.violations.length} 条（${[...rules].join(', ')}）`);
  process.exit(okSelf ? 0 : 1);
}

const { violations, stats } = checkZeriTables({
  mountains24: MOUNTAINS_24,
  mountainToGua: MOUNTAIN_TO_GUA,
  mountainWuxing: MOUNTAIN_WUXING,
  huangdao: HUANGDAO_12,
  jianchu: JIAN_CHU_12,
});
const ok = violations.length === 0;
const out = {
  at: new Date().toISOString(),
  ...stats,
  violations: violations.slice(0, 20),
  violationCount: violations.length,
  ok,
  note: '外部锚：二十四山三山成卦、山→卦三元组、5 个山五行锚、黄道十二神顺序+6 黄道、建除十二神顺序；'
    + '建除「平」档属既有三档设计，不判黄黑。',
};
const outPath = resolveOutPath(process.env.ZERI_TABLE_EVIDENCE || evidencePath('_tmp_b5612_zelri_tables.json'));
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 1), 'utf8');

if (AS_JSON) console.log(JSON.stringify(out, null, 1));
else {
  console.log(`风水/择日基础表：山 ${stats.mountains}｜山→卦 ${stats.mountainToGuaKeys}｜五行 ${stats.wuxingKeys}`
    + `｜黄道 ${stats.huangdao}｜建除 ${stats.jianchu}｜违例 ${violations.length}${ok ? ' ✅' : ' ✗'}`);
  for (const v of violations) console.log(`  ✗ ${v.rule} ${JSON.stringify(v.detail ?? '')}`);
}
if (GATE && !ok) process.exit(1);
process.exit(0);
