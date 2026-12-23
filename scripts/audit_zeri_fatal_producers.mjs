#!/usr/bin/env node
/**
 * B4548 —— **"白名单里有它，生产者没有"** 闸门（B4546 的通用化）
 *
 * 现场：`date_selection/zeri_classic_link.ts` 的 `FATAL_STARS` 列了『月破』，
 * 但全仓**没有任何地方 push 它** ⇒ 该判据自始未生效、条文永不匹配，**且不报错**。
 *
 * 判据：对 `FATAL_STARS` 每个条目，在 `src/engine/date_selection/**` 里找生产者：
 *   ①字面量 `push('<名>'…)`；②模板 `push(`${x}日`)` 且该名以「日」结尾（如四离/四绝）。
 * 缺生产者 ⇒ 报告并列名；`--gate` 时 exit 1。
 *
 * 用法：node scripts/audit_zeri_fatal_producers.mjs [--json] [--gate]
 */
import fs from 'node:fs';
import path from 'node:path';
import { assertKnownFlags } from './lib/cli_flags.mjs';

assertKnownFlags(process.argv.slice(2), ['--json', '--gate'], 'node scripts/audit_zeri_fatal_producers.mjs [--json] [--gate]');
const AS_JSON = process.argv.includes('--json');
const GATE = process.argv.includes('--gate');

const LINK = 'src/engine/date_selection/zeri_classic_link.ts';
const DIR = 'src/engine/date_selection';

const linkSrc = fs.readFileSync(LINK, 'utf8');
const m = linkSrc.match(/const FATAL_STARS = \[([\s\S]*?)\];/);
if (!m) { console.error(`❌ 在 ${LINK} 找不到 FATAL_STARS 定义`); process.exit(2); }
const names = [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]);

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.ts')).map((f) => path.join(DIR, f));
const producers = files.map((f) => ({ f, src: fs.readFileSync(f, 'utf8') }));

/**
 * 生产者判据（**不用正则**：本机 heredoc 会吃掉反斜杠，B4548 首版就是因此崩的）：
 * 找出所有 `push(` 出现处，看其后 60 字符里是否含该星名；
 * 若星名以「日」结尾（四离/四绝），再允许 `push(`${x}日`)` 这类模板写法（同样按"含星名"命中）。
 */
const hasProducer = (name) => {
  const hits = [];
  for (const { f, src } of producers) {
    let idx = src.indexOf('push(');
    while (idx >= 0) {
      const window = src.slice(idx, idx + 60);
      if (window.includes(name)) { hits.push(f); break; }
      idx = src.indexOf('push(', idx + 1);
    }
  }
  return hits;
};

const rows = names.map((n) => ({ name: n, producers: hasProducer(n) }));
const missing = rows.filter((r) => r.producers.length === 0);

if (AS_JSON) {
  console.log(JSON.stringify({ total: rows.length, missing: missing.map((r) => r.name), rows }, null, 1));
} else {
  console.log(`择日致命星白名单：${rows.length} 条 ｜ 有生产者 ${rows.length - missing.length} ｜ **缺生产者 ${missing.length}**`);
  for (const r of rows) console.log(`  ${r.producers.length ? '✓' : '✗'} ${r.name}${r.producers.length ? `  ← ${r.producers.map((f) => path.basename(f)).join(', ')}` : ''}`);
  if (missing.length) console.log(`缺生产者（判据永不生效）：${missing.map((r) => r.name).join('、')}`);
}

/**
 * B4549 —— 同一把尺子扩到 **`EVENT_ALIASES`**（B4177）：
 * 事由别名用于"宜/忌"词表匹配；若某别名**从未出现在任何宜忌词表里**，
 * 该事由的匹配会**静默少一半**（不报错）。
 */
const JIANCHU = 'src/engine/date_selection/jianchu.ts';
const aliasSrc = fs.readFileSync(JIANCHU, 'utf8');
const NL = String.fromCharCode(10);
// **不用正则**（heredoc 会吃反斜杠，B4548/B4549 两次同坑）：
// 从 export const EVENT_ALIASES 起，取到下一个 换行+"};" 结尾
const aliasStart = aliasSrc.indexOf('export const EVENT_ALIASES');
const aliasEnd = aliasStart >= 0 ? aliasSrc.indexOf(NL + '};', aliasStart) : -1;
const aliasBlockText = aliasStart >= 0 && aliasEnd > aliasStart ? aliasSrc.slice(aliasStart, aliasEnd) : '';
const aliasRows = [];
if (aliasBlockText) {
  // 覆盖判据：**全部**同类文件里的宜忌词表（不只是 congchen/条文链；
  // B4549 首版只扫 3 个文件，把"散布在其它方法里的宜忌"误判成未覆盖）
  const aliasText = files.map((f) => fs.readFileSync(f, 'utf8')).join(NL);
  for (const line of aliasBlockText.split(NL)) {
    const colon = line.indexOf(':');
    const lb = line.indexOf('[');
    const rb = line.indexOf(']');
    if (colon < 0 || lb < 0 || rb < lb) continue;
    const event = line.slice(0, colon).trim();
    const words = [...line.slice(lb + 1, rb).matchAll(/'([^']+)'/g)].map((x) => x[1]);
    for (const w of words) {
      // 词表来源：宜/忌数组（favorable/unfavorable/suitable/avoid），字面量含该词即视为有覆盖
      aliasRows.push({ event, word: w, covered: aliasText.includes(`'${w}'`) });
    }
  }
}
const aliasMissing = aliasRows.filter((r) => !r.covered);

if (!AS_JSON) {
  console.log(`
事由别名（EVENT_ALIASES）：${aliasRows.length} 条 ｜ 覆盖 ${aliasRows.length - aliasMissing.length} ｜ **未覆盖 ${aliasMissing.length}**`);
  for (const r of aliasRows) console.log(`  ${r.covered ? '✓' : '✗'} ${r.event} → ${r.word}`);
  if (aliasMissing.length) console.log(`未覆盖别名（该事由匹配会静默缺项）：${aliasMissing.map((r) => `${r.event}→${r.word}`).join('、')}`);
}

if (GATE && missing.length > 0) {
  console.error(`\n❌ 白名单里有 ${missing.length} 条没有生产者（要么补判据，要么从白名单移除）`);
  process.exit(1);
}
