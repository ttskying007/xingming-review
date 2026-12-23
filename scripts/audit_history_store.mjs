#!/usr/bin/env node
/**
 * B3603 — 历史库**一致性审计**（只读；默认打人类可读报告，`--json` 机读）
 *
 * 为什么需要：B3586 把 `resultFull` 从索引挪进 `history_full/<id>.json`，并**在生产库上跑过迁移**。
 * 迁移脚本自带"先写 blob → 读回校验 → 才摘内联"，但那只是**当时的**保证；之后还有无数次保存/删除/归档。
 * 现在需要的是一把**随时可跑的尺子**，回答四个问题：
 *   1. 每个 `resultFullRef` 是否都有 blob？字节数是否与 `resultFullBytes` 一致？
 *   2. blob 是否能被解析（不是半截文件）？
 *   3. 有没有**孤儿 blob**（索引里没有对应行）——那是磁盘泄漏；
 *   4. `history_archive.jsonl` 里的行，其 ref 是否还能解析（否则"找回"会拿回空壳）。
 *
 * 只读：不写任何文件，不删任何文件。退出码 1 表示存在不一致（便于挂到巡检）。
 *
 * 用法：
 *   node scripts/audit_history_store.mjs                 # 人类可读
 *   node scripts/audit_history_store.mjs --json          # 机读（给巡检/探针）
 *   HISTORY_DATA_FILE=/tmp/x.json node scripts/...       # 对副本审计
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const JSON_OUT = process.argv.includes('--json');
const STORE = process.env.HISTORY_DATA_FILE ?? path.resolve(process.cwd(), 'server', 'data', 'history_data.json');
const FULL_DIR = process.env.HISTORY_FULL_DIR ?? path.join(path.dirname(STORE), 'history_full');
const ARCHIVE = process.env.HISTORY_ARCHIVE_FILE ?? `${STORE}.archive.jsonl`;
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

const report = {
  ok: false,
  store: STORE,
  fullDir: FULL_DIR,
  archive: ARCHIVE,
  rows: 0,
  rowsWithRef: 0,
  rowsInline: 0,
  blobs: 0,
  blobBytes: 0,
  missingBlob: [],
  sizeMismatch: [],
  unparsableBlob: [],
  orphanBlobs: [],
  archivedBlobs: [],
  archiveEntries: 0,
  archiveRefMissing: [],
  problems: [],
};

function addProblem(msg) { report.problems.push(msg); }

if (!existsSync(STORE)) {
  addProblem(`索引库不存在：${STORE}`);
} else {
  let data;
  try {
    data = JSON.parse(readFileSync(STORE, 'utf8'));
  } catch (e) {
    addProblem(`索引库不是合法 JSON：${e?.message ?? e}`);
    data = null;
  }
  const rows = Array.isArray(data?.history) ? data.history : [];
  report.rows = rows.length;

  const blobFiles = new Set();
  if (existsSync(FULL_DIR)) {
    for (const f of readdirSync(FULL_DIR)) {
      if (f.endsWith('.tmp')) { addProblem(`发现残留临时文件：${f}`); continue; }
      if (f.endsWith('.json')) blobFiles.add(f.replace(/\.json$/, ''));
    }
  }
  report.blobs = blobFiles.size;
  report.blobBytes = [...blobFiles].reduce((a, id) => {
    try { return a + statSync(path.join(FULL_DIR, `${id}.json`)).size; } catch { return a; }
  }, 0);

  const refInUse = new Set();
  for (const r of rows) {
    if (!r || typeof r.id !== 'string') { addProblem('存在缺少 id 的行'); continue; }
    const hasInline = r.resultFull != null;
    const ref = typeof r.resultFullRef === 'string' ? r.resultFullRef : null;
    if (hasInline) report.rowsInline++;
    if (!ref) continue;
    report.rowsWithRef++;
    refInUse.add(ref);
    if (!SAFE_ID.test(ref)) { addProblem(`行 ${r.id} 的 resultFullRef 不安全：${ref}`); continue; }
    const p = path.join(FULL_DIR, `${ref}.json`);
    if (!existsSync(p)) { report.missingBlob.push({ id: r.id, ref }); continue; }
    const size = statSync(p).size;
    if (typeof r.resultFullBytes === 'number' && r.resultFullBytes !== size) {
      report.sizeMismatch.push({ id: r.id, ref, recorded: r.resultFullBytes, actual: size });
    }
    try {
      const parsed = JSON.parse(readFileSync(p, 'utf8'));
      if (parsed == null || typeof parsed !== 'object') report.unparsableBlob.push({ id: r.id, ref, reason: 'not-object' });
    } catch (e) {
      report.unparsableBlob.push({ id: r.id, ref, reason: String(e?.message ?? e).slice(0, 80) });
    }
  }

  // 归档行：ref 必须还能解析，否则"找回"回来是空壳。
  // B3661：**归档里的 ref 也算"在用"** —— B3587 明确「归档/裁剪不删 blob」，
  // 目的是让 restore 能拿回完整全文；把这类 blob 当"孤儿"会让 verify:prod 假失败（实测踩过）。
  const archivedRefs = new Set();   // B3661：归档里的 ref 也算"在用"（B3587：归档不删 blob）
  if (existsSync(ARCHIVE)) {
    const lines = readFileSync(ARCHIVE, 'utf8').split('\n').filter(Boolean);
    report.archiveEntries = lines.length;
    for (const line of lines) {
      let e;
      try { e = JSON.parse(line); } catch { addProblem('归档文件存在坏行'); continue; }
      const row = e?.row;
      const ref = typeof row?.resultFullRef === 'string' ? row.resultFullRef : null;
      if (!ref) continue;
      if (row?.resultFull != null) continue;                       // 老行内联，不需要 blob
      const p = path.join(FULL_DIR, `${ref}.json`);
      if (!existsSync(p)) report.archiveRefMissing.push({ id: row?.id, ref });
      else report.archivedBlobs.push(ref);
      archivedRefs.add(ref);
    }
  }

  // 孤儿 = 既不在索引、也不在归档里的 blob（归档保留的 blob 不算孤儿）
  for (const id of blobFiles) {
    if (refInUse.has(id) || archivedRefs.has(id)) continue;
    report.orphanBlobs.push(id);
  }
}

for (const m of report.missingBlob) addProblem(`行 ${m.id} 引用的 blob 缺失：${m.ref}.json`);
for (const m of report.sizeMismatch) addProblem(`行 ${m.id} 字节数不符：记录 ${m.recorded} vs 实际 ${m.actual}`);
for (const m of report.unparsableBlob) addProblem(`blob 不可解析：${m.ref}（${m.reason}）`);
for (const id of report.orphanBlobs) addProblem(`孤儿 blob（索引无此行）：${id}.json`);
for (const m of report.archiveRefMissing) addProblem(`归档行 ${m.id} 的 blob 已丢失（找回会拿回空壳）：${m.ref}`);

report.ok = report.problems.length === 0;

if (JSON_OUT) {
  console.log(JSON.stringify(report));
} else {
  const mb = (n) => `${(n / 1048576).toFixed(1)}MB`;
  console.log(`索引库：${report.store}（${report.rows} 行）`);
  console.log(`外置目录：${report.fullDir}（${report.blobs} 个 blob / ${mb(report.blobBytes)}）`);
  console.log(`形态：有引用 ${report.rowsWithRef} ｜ 仍内联 ${report.rowsInline} ｜ 归档 ${report.archiveEntries} 条`);
  if (report.ok) console.log('✅ 一致性检查通过：引用可解析、字节数一致、无孤儿 blob、归档可找回');
  else {
    console.log(`❌ 发现 ${report.problems.length} 个问题：`);
    for (const p of report.problems.slice(0, 20)) console.log(`   · ${p}`);
    if (report.problems.length > 20) console.log(`   … 其余 ${report.problems.length - 20} 条见 --json`);
  }
}
process.exit(report.ok ? 0 : 1);
