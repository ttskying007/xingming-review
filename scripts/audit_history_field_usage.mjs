#!/usr/bin/env node
// B4995 / B4997 —— 可观测台账字段：要么被机器读，要么写明"只给人看"。
// 用法：node scripts/audit_history_field_usage.mjs [--json] [--gate]
import fs from 'node:fs';
import path from 'node:path';
import { LEDGERS, isHumanOnly, humanReasonOk, HUMAN_ONLY } from './lib/history_field_rules.mjs';

const argv = process.argv.slice(2);
const KNOWN = new Set(['--json', '--gate']);
for (const a of argv) {
  if (!KNOWN.has(a)) {
    console.error(`未知参数：${a}\n用法：node scripts/audit_history_field_usage.mjs [--json] [--gate]`);
    process.exit(2);
  }
}
const asJson = argv.includes('--json');
const gate = argv.includes('--gate');

const SCAN = ['scripts', 'tests', 'server'];

/**
 * 按「非标识符字符切词」判断某文件是否读了该字段。
 *
 * **不要用正则词边界**：heredoc 会把 `\\b` 吃成 `\b`，模板串里就成退格符，
 * 于是判据在"全都匹配"与"全都不匹配"之间静默翻转（AGENTS 记了 3 次，B4995 第 4 次）。
 */
/**
 * **一次遍历建索引**（B4997b）。
 *
 * 首版为每个字段各走一遍全树（51 字段 × 3,800 文件）⇒ 闸门跑 **>100s**，
 * 接进 preflight 后直接把测试拖超时。改成：全树**只读一遍**，建 `token → 文件列表`，
 * 之后所有字段查询都是 O(1)。
 */
const TOKEN_INDEX = (() => {
  const idx = new Map();
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) {
        if (!/node_modules|\.git/.test(p)) walk(p);
        continue;
      }
      if (!/\.(mjs|ts|tsx|js)$/.test(e.name)) continue;
      const rel = p.split(path.sep).join('/');
      const s = fs.readFileSync(p, 'utf8');
      for (const tk of new Set(s.split(/[^A-Za-z0-9_$]+/))) {
        let arr = idx.get(tk);
        if (!arr) { arr = []; idx.set(tk, arr); }
        arr.push(rel);
      }
    }
  };
  for (const d of SCAN) if (fs.existsSync(d)) walk(d);
  return idx;
})();

/** 读该字段的代码位置（排除写它的那方） */
function readersOf(field, excludeRe) {
  const files = TOKEN_INDEX.get(field) ?? [];
  return excludeRe ? files.filter((f) => !excludeRe.test(f)) : files;
}

/** 收集某台账所有出现过的顶层字段 */
function fieldsOf(ledger) {
  if (!fs.existsSync(ledger.dir)) return [];
  const files = fs.readdirSync(ledger.dir).filter((f) => f.startsWith(ledger.prefix));
  const set = new Set();
  for (const f of files) {
    const full = path.join(ledger.dir, f);
    const raw = /\.gz$/.test(f) ? null : fs.readFileSync(full, 'utf8');
    if (raw === null) continue; // gz 台账本工具不解析（避免为一条闸门引入解压依赖）
    for (const line of raw.split('\n')) {
      if (!line.trim()) continue;
      let row;
      try { row = JSON.parse(line); } catch { continue; }
      if (row && typeof row === 'object' && !Array.isArray(row)) for (const k of Object.keys(row)) set.add(k);
    }
  }
  return [...set];
}

const ledgers = [];
const unreadUndeclared = [];
const humanShallow = [];
for (const L of LEDGERS) {
  const fields = fieldsOf(L);
  const humanOnly = fields.filter((f) => isHumanOnly(L.key, f));
  const machine = fields.filter((f) => !isHumanOnly(L.key, f));
  const noReader = [];
  for (const f of machine) if (readersOf(f, L.exclude).length === 0) noReader.push(f);
  for (const f of humanOnly) if (!humanReasonOk(L.key, f)) humanShallow.push(`${L.key}.${f}`);
  for (const f of noReader) unreadUndeclared.push(`${L.key}.${f}`);
  ledgers.push({ key: L.key, fields: fields.length, humanOnly: humanOnly.length, noReader });
}

/**
 * 「声明是否过期」要问**写它的那方是否还产出该字段**，不能只看"现有数据里有没有"。
 * 现场（B4997 首跑）：`history.minClean` 被判过期 —— 其实是 B4993 刚加的字段，
 * 而最近几次运行都是 `--limit`（按 B4220 不写 history），**数据里还没出现而已**。
 * 只按数据判 ⇒ 新字段会被误报为"白名单腐化"，人就会去删声明（把闸门关掉）。
 */
function writerEmits(L, field) {
  const walkDirs = [L.dir, 'scripts'];
  const hit = [];
  const walk = (dir) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!/node_modules|\.git/.test(p)) walk(p); continue; }
      if (!/\.(mjs|ts|js)$/.test(e.name)) continue;
      if (!L.exclude.test(p)) continue;
      hit.push(p);
    }
  };
  for (const d of walkDirs) if (fs.existsSync(d)) walk(d);
  return hit.some((f) => new Set(fs.readFileSync(f, 'utf8').split(/[^A-Za-z0-9_$]+/)).has(field));
}

const staleDeclarations = Object.keys(HUMAN_ONLY).filter((k) => {
  const [lk, f] = k.split('.');
  const L = LEDGERS.find((x) => x.key === lk);
  if (!L) return true;
  if (fieldsOf(L).includes(f)) return false; // 数据里有 ⇒ 有效
  return !writerEmits(L, f); // 数据里没有，写它的脚本也不再产出 ⇒ 才是过期
});

const out = {
  at: new Date().toISOString(),
  ledgers,
  totalFields: ledgers.reduce((n, l) => n + l.fields, 0),
  unreadUndeclared,
  humanShallow,
  staleDeclarations,
  ok: unreadUndeclared.length === 0 && humanShallow.length === 0 && staleDeclarations.length === 0,
};

if (asJson) {
  process.stdout.write(JSON.stringify(out) + '\n');
} else {
  console.log(`可观测台账 ${ledgers.length} 个 ｜ 字段合计 ${out.totalFields}`);
  for (const l of ledgers) {
    const tail = l.noReader.length ? ` ❌ 无读者未声明：${l.noReader.join(', ')}` : ' ✅';
    console.log(`  ${l.key.padEnd(13)} 字段 ${String(l.fields).padStart(2)} ｜ 只给人看 ${l.humanOnly}${tail}`);
  }
  if (unreadUndeclared.length) console.log(`  ❌ 无读者且未声明：${unreadUndeclared.join(', ')}`);
  if (humanShallow.length) console.log(`  ❌ human 理由太短：${humanShallow.join(', ')}`);
  // 声明了但字段已不存在（改名的残留）——白名单腐化会从这里开始（B3860）
  if (staleDeclarations.length) console.log(`  ❌ 声明已过期（字段不存在）：${staleDeclarations.join(', ')}`);
  if (out.ok) console.log('✅ 每个字段要么被机器读，要么写明了只给人看（且声明未过期）');
}
process.exit(gate && !out.ok ? 1 : 0);
