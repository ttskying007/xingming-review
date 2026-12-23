#!/usr/bin/env node
/**
 * B5490 —— 紫微公版古籍「缺口差分」审计（只读，不自动入库）
 *
 * 用途：把外部公版古籍（如 Renhuai123/ziwei-doushu 的 lib/classics/data/*.ts，PD）
 * 与本仓 `src/engine/classics/ziwei_passages.ts` 逐句比对，列出「外部有、本仓无」的句子。
 *
 * 只输出候选，**不写库、不改分**；入库必须人工校勘 + 走 verified_original 流程。
 *
 * 用法：
 *   node scripts/audit_ziwei_classic_gap.mjs --dir <外部 classics/data 目录>
 *   ORACLE_ZIWEI_DIR=<目录> node scripts/audit_ziwei_classic_gap.mjs --json
 */

import fs from 'node:fs';
import path from 'node:path';

const USAGE = 'node scripts/audit_ziwei_classic_gap.mjs --dir <外部 classics/data 目录> [--json] [--max N]';
const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? String(args[i + 1] ?? def) : def;
};
const DIR = opt('--dir', process.env.ORACLE_ZIWEI_DIR || '');
const JSON_OUT = args.includes('--json');
const MAX_PER_BOOK = Math.max(1, Number(opt('--max', '40')) || 40);

if (!DIR) {
  console.error(USAGE);
  process.exit(2);
}
if (!fs.existsSync(DIR)) {
  console.error(`目录不存在: ${DIR}`);
  process.exit(2);
}

const unescapeTs = (s) => s.replace(/\\'/g, "'").replace(/\\n/g, '\n').replace(/\\\\/g, '\\');
const norm = (s) => String(s)
  .replace(/[「」『』“”"'’‘《》〈〉（）()〔〕\[\]【】]/g, '')
  .replace(/[，,。.；;：:！!？?、\s·—…]/g, '');

/** 本仓：提取 zw('id', 'chapter', 'text', ...) 的 text */
function loadLocal() {
  const file = path.resolve('src/engine/classics/ziwei_passages.ts');
  const src = fs.readFileSync(file, 'utf8');
  const out = [];
  const re = /zw\(\s*'([^']+)'\s*,\s*'([^']*)'\s*,\s*'((?:[^'\\]|\\.)*)'/g;
  let m;
  while ((m = re.exec(src))) {
    out.push({ id: m[1], chapter: m[2], text: unescapeTs(m[3]), norm: norm(m[3]) });
  }
  return out;
}

/** 外部：提取 text: '...'（保留书名/章节名，尽量从注释里取） */
function loadExternal(dir) {
  const books = [];
  for (const name of ['gusuifu.ts', 'quanji.ts', 'quanshu.ts']) {
    const p = path.join(dir, name);
    if (!fs.existsSync(p)) continue;
    const src = fs.readFileSync(p, 'utf8');
    const title = (src.match(/title:\s*'([^']+)'/) || [])[1] || name.replace(/\.ts$/, '');
    const chapterRe = /title:\s*'([^']+)'[\s\S]*?paragraphs:\s*\[([\s\S]*?)\n\s*\]/g;
    let cm;
    const paras = [];
    while ((cm = chapterRe.exec(src))) {
      const chapter = cm[1];
      const body = cm[2];
      const tre = /text:\s*'((?:[^'\\]|\\.)*)'/g;
      let tm;
      while ((tm = tre.exec(body))) {
        const text = unescapeTs(tm[1]);
        /** 长句按句读切；短句（<8 字）不单独比对，避免噪声 */
        for (const clause of text.split(/[。；]/)) {
          const t = clause.trim();
          if (norm(t).length < 8) continue;
          paras.push({ chapter, text: t, norm: norm(t) });
        }
      }
    }
    books.push({ book: title, file: name, clauses: paras });
  }
  return books;
}

const local = loadLocal();
const external = loadExternal(DIR);

const result = {
  localPassages: local.length,
  source: path.resolve(DIR),
  licenseNote: '外部文本为公版（Public Domain）；本脚本只输出候选，不写库',
  books: [],
};

for (const b of external) {
  const missing = [];
  for (const c of b.clauses) {
    // 命中：本仓任一条文包含该句（归一化后），或该句包含本仓某条（覆盖整段引用）
    const hit = local.some((l) => l.norm.includes(c.norm) || (c.norm.length > 12 && c.norm.includes(l.norm) && l.norm.length >= 8));
    if (!hit) missing.push({ chapter: c.chapter, text: c.text });
  }
  const uniq = [];
  const seen = new Set();
  for (const m of missing) {
    if (seen.has(m.text)) continue;
    seen.add(m.text);
    uniq.push(m);
  }
  result.books.push({
    book: b.book,
    clauses: b.clauses.length,
    covered: b.clauses.length - uniq.length,
    missing: uniq.length,
    samples: uniq.slice(0, MAX_PER_BOOK),
  });
}

if (JSON_OUT) {
  console.log(JSON.stringify(result, null, 2));
} else {
  console.log(`本仓条文 ${local.length} 条；外部 ${result.books.length} 本`);
  for (const b of result.books) {
    console.log(`- ${b.book}: 外部句 ${b.clauses}，已见 ${b.covered}，本仓未见 ${b.missing}`);
    for (const s of b.samples.slice(0, 5)) console.log(`    · [${s.chapter}] ${s.text.slice(0, 60)}`);
  }
  console.log('（只列候选，不自动入库；入库需人工校勘 + verified_original）');
}
