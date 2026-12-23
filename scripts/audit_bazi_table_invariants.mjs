#!/usr/bin/env node
/**
 * B5611 —— **八字基础表外部锚闸门**（十干长生 / 60 甲子纳音）
 *
 * 为什么需要：这两张表是"一错全错"的映射，但错了**单盘仍然自洽**（结论整体偏移，不报错），
 * 与 B5610（紫微两系跨表）同一类。本闸门只拿**经典锚点 + 结构恒等式**判，不拿本仓输出当答案：
 *  - 十干长生：10 干齐全、阳顺阴逆、起点（甲亥/丙寅/戊寅/庚巳/壬申/乙午/丁酉/己酉/辛子/癸卯）；
 *  - 纳音：60 个甲子键齐全、30 个名各 2 次、8 个外部锚点（甲子海中金…癸亥大海水）。
 *
 * 用法：`node_modules/tsx/dist/cli.mjs scripts/audit_bazi_table_invariants.mjs [--json] [--gate] [--selftest]`
 * 退出码：0 通过；1 `--gate` 有违例；`--selftest` 用坏表反证判据（必须抓到）。
 */
import fs from 'node:fs';
import path from 'node:path';
import { evidencePath, resolveOutPath } from './lib/out_path.mjs';
import { checkBaziTables } from './lib/bazi_table_contract.mjs';

const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const GATE = args.includes('--gate');

const { CHANGSHENG_START, TIANGAN, BRANCHES } = await import('../src/engine/constants.ts');
const { NAYIN_MAP } = await import('../src/engine/bazi/ganzhi.ts');

/** 反证：坏表必须被抓（起点错 / 方向错 / 纳音改名 / 缺键） */
if (args.includes('--selftest')) {
  const badChang = { ...CHANGSHENG_START, 甲: { startZhi: '子', direction: 1 }, 乙: { startZhi: '午', direction: 1 } };
  const badNayin = { ...NAYIN_MAP, 甲子: '海中火', 癸亥: '大海水' };
  const bad = checkBaziTables({ changSheng: badChang, nayin: badNayin });
  const rules = new Set(bad.violations.map((v) => v.rule));
  const okSelf = rules.has('changSheng_start') && rules.has('changSheng_direction') && rules.has('nayin_anchor') && rules.has('nayin_each_name_twice');
  console.log(`self-test：抓到 ${bad.violations.length} 条（${[...rules].join(', ')}）`);
  process.exit(okSelf ? 0 : 1);
}

const { violations, stats } = checkBaziTables({ changSheng: CHANGSHENG_START, nayin: NAYIN_MAP });
const ok = violations.length === 0;
const out = {
  at: new Date().toISOString(),
  stems: TIANGAN.length,
  branches: BRANCHES.length,
  ...stats,
  violations: violations.slice(0, 20),
  violationCount: violations.length,
  ok,
  note: '外部锚：十干长生起点/方向（子平通行本）+ 模态 8 组纳音（纳音歌）；结构：60 甲子、30 名各 2 次',
};
const outPath = resolveOutPath(process.env.BAZI_TABLE_EVIDENCE || evidencePath('_tmp_b5611_bazi_tables.json'));
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 1), 'utf8');

if (AS_JSON) console.log(JSON.stringify(out, null, 1));
else {
  console.log(`八字基础表：长生 ${stats.changShengKeys} 干｜纳音 ${stats.nayinKeys} 键 / ${stats.nayinNames} 名｜违例 ${violations.length}${ok ? ' ✅' : ' ✗'}`);
  for (const v of violations) console.log(`  ✗ ${v.rule} ${JSON.stringify(v.detail ?? '')}`);
}
if (GATE && !ok) process.exit(1);
process.exit(0);
