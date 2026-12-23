#!/usr/bin/env node
/**
 * B5614 —— **六爻基础表外部锚闸门**（八卦爻码 / 八宫 64 卦 / 纳甲 / 六神 / 五行生克）
 * 用法：`node_modules/tsx/dist/cli.mjs scripts/audit_liuyao_table_invariants.mjs [--json] [--gate] [--selftest]`
 */
import fs from 'node:fs';
import path from 'node:path';
import { evidencePath, resolveOutPath } from './lib/out_path.mjs';
import { checkLiuyaoTables, CLASSIC_HEXAGRAM_TRIGRAMS } from './lib/liuyao_table_contract.mjs';

const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const GATE = args.includes('--gate');

const {
  TRIGRAMS, EIGHT_PALACES, NAYIN_GAN, NAYIN_ZHI, NAYIN_ZHI_UPPER,
  LIU_SHEN_ORDER, DAY_GAN_LIUSHEN, codeTableGaps,
} = await import('../src/engine/liuyao/hexagram_data.ts');
const { SHENG_MAP, KE_MAP } = await import('../src/engine/bazi/bazi_wuxing_utils.ts');

const live = {
  trigrams: TRIGRAMS,
  palaces: EIGHT_PALACES,
  nayinGan: NAYIN_GAN,
  nayinZhiLower: NAYIN_ZHI,
  nayinZhiUpper: NAYIN_ZHI_UPPER,
  liuShen: LIU_SHEN_ORDER,
  dayGanLiuShen: DAY_GAN_LIUSHEN,
  sheng: SHENG_MAP,
  ke: KE_MAP,
  codeGaps: codeTableGaps,
};

if (args.includes('--selftest')) {
  const bad = {
    ...live,
    trigrams: { ...TRIGRAMS, 乾: { ...TRIGRAMS.乾, code: 0b110, element: '木' } },
    palaces: {
      ...EIGHT_PALACES,
      乾宫: { ...EIGHT_PALACES.乾宫, hexagrams: EIGHT_PALACES.乾宫.hexagrams.map((h, i) => (i === 4 ? ['风地观', '乾', '坤'] : h)) },
    },
    nayinGan: { ...NAYIN_GAN, 震: ['庚', '辛'] },
    nayinZhiLower: { ...NAYIN_ZHI, 坤: ['未', '午', '卯'] },
    liuShen: ['青龙', '朱雀', '腾蛇', '勾陈', '白虎', '玄武'],
    sheng: { ...SHENG_MAP, 金: '火' },
  };
  const r = checkLiuyaoTables(bad);
  const rules = new Set(r.violations.map((v) => v.rule));
  const need = ['trigram_code', 'trigram_element', 'hexagram_anchor', 'nayin_gan', 'nayinZhiLower', 'liushen_order', 'sheng_map'];
  const okSelf = need.every((n) => rules.has(n));
  console.log(`self-test：抓到 ${r.violations.length} 条（${[...rules].sort().join(', ')}）`);
  process.exit(okSelf ? 0 : 1);
}

const { violations, stats } = checkLiuyaoTables(live);
const ok = violations.length === 0;
const out = {
  at: new Date().toISOString(),
  ...stats,
  anchors: Object.keys(CLASSIC_HEXAGRAM_TRIGRAMS).length,
  violations: violations.slice(0, 20),
  violationCount: violations.length,
  ok,
  note: '外部锚：八卦爻码/五行/卦符 + 8×8 全表 + 64 经典卦名↔上下卦 + 纳甲天干/内外卦纳支 + 六神顺序/日干起神 + 五行生克环（克=生∘生）',
};
const outPath = resolveOutPath(process.env.LIUYAO_TABLE_EVIDENCE || evidencePath('_tmp_b5614_liuyao_tables.json'));
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 1), 'utf8');

if (AS_JSON) console.log(JSON.stringify(out, null, 1));
else {
  console.log(`六爻基础表：八卦 ${stats.trigrams}｜八宫 ${stats.palaces}｜卦 ${stats.uniqueNames}/64 名`
    + `｜锚 ${out.anchors}｜违例 ${violations.length}${ok ? ' ✅' : ' ✗'}`);
  for (const v of violations) console.log(`  ✗ ${v.rule} ${JSON.stringify(v.detail ?? '')}`);
}
if (GATE && !ok) process.exit(1);
process.exit(0);
