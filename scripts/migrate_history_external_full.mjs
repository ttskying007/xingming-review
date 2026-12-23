#!/usr/bin/env node
/**
 * B3586：把历史库里**内联**的 `resultFull` 外置成 `history_full/<id>.json`（默认 dry-run）。
 *
 * 为什么要做：`server/data/history_data.json` 22 行就有 187MB，而每次保存都要整份
 * `JSON.stringify`（≈2.4s，同步阻塞事件循环）+ 整份重写（≈1.5s）——一个用户点保存，
 * 整个站点在这几秒里不响应任何请求（`/api/health` 也一起卡住，实测 PUT 期间 health 最慢 2.4s）。
 * 把"一行 11–48MB 的全文"移出索引后：索引库降到个位数 MB，保存时序列化从"整库"变"整行"。
 *
 * 安全：
 *   1. **默认 dry-run**，只打印计划；`--apply` 才写；
 *   2. 先写 blob → **读回校验**（能 parse 且字节数一致）→ 才从索引里删除内联（先写后删，不丢数据）；
 *   3. `--apply` 前先把索引库复制成 `history_data.json.pre-external-<时间戳>`；
 *   4. id 不在白名单（`[A-Za-z0-9_-]{1,64}`）的行**原样保留内联**，绝不拼进文件名；
 *   5. 幂等：已有 `resultFullRef` 且 blob 存在的行跳过。
 *
 * 用法：
 *   node scripts/migrate_history_external_full.mjs                 # 计划
 *   node scripts/migrate_history_external_full.mjs --apply         # 执行
 *   HISTORY_DATA_FILE=/tmp/h.json node scripts/... --apply         # 对副本执行（推荐先这样验证）
 */
import fs from 'node:fs';
import path from 'node:path';

const APPLY = process.argv.includes('--apply');
const STORE = process.env.HISTORY_DATA_FILE
  ?? path.resolve(process.cwd(), 'server', 'data', 'history_data.json');
const DIR = process.env.HISTORY_FULL_DIR ?? path.join(path.dirname(STORE), 'history_full');
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

function mb(n) { return `${(n / 1048576).toFixed(1)}MB`; }

if (!fs.existsSync(STORE)) {
  console.error(JSON.stringify({ ok: false, reason: `找不到索引库 ${STORE}` }, null, 2));
  process.exit(2);
}

const beforeBytes = fs.statSync(STORE).size;
const data = JSON.parse(fs.readFileSync(STORE, 'utf8'));
const rows = Array.isArray(data.history) ? data.history : [];

const plan = { storeBytes: beforeBytes, rows: rows.length, inline: 0, willExtract: 0, skipUnsafe: 0, alreadyExternal: 0, extractBytes: 0, rows_: [] };

for (const row of rows) {
  const inline = row.resultFull;
  if (inline == null) {
    if (typeof row.resultFullRef === 'string' && fs.existsSync(path.join(DIR, `${row.resultFullRef}.json`))) plan.alreadyExternal++;
    continue;
  }
  plan.inline++;
  const bytes = (() => { try { return Buffer.byteLength(JSON.stringify(inline)); } catch { return 0; } })();
  if (!SAFE_ID.test(String(row.id ?? '')) || bytes === 0) { plan.skipUnsafe++; continue; }
  plan.willExtract++;
  plan.extractBytes += bytes;
  plan.rows_.push({ id: row.id, bytes });
}

const afterEstimate = beforeBytes - plan.extractBytes;
const report = {
  ok: true,
  mode: APPLY ? 'apply' : 'dry-run',
  store: STORE,
  dir: DIR,
  beforeBytes,
  rows: plan.rows,
  inlineRows: plan.inline,
  willExtract: plan.willExtract,
  alreadyExternal: plan.alreadyExternal,
  skipUnsafe: plan.skipUnsafe,
  extractBytes: plan.extractBytes,
  afterEstimateBytes: afterEstimate,
  savedPct: beforeBytes ? +(100 * plan.extractBytes / beforeBytes).toFixed(1) : 0,
};

if (!APPLY) {
  report.biggest = plan.rows_.sort((a, b) => b.bytes - a.bytes).slice(0, 5);
  console.log(JSON.stringify(report, null, 2));
  console.log(`\n预览：索引库将从 ${mb(beforeBytes)} 降到约 ${mb(afterEstimate)}（−${report.savedPct}%）。加 --apply 执行。`);
  process.exit(0);
}

// ===== 执行 =====
fs.mkdirSync(DIR, { recursive: true });
const backup = `${STORE}.pre-external-${Date.now()}`;
fs.copyFileSync(STORE, backup);
report.backup = backup;

let extracted = 0, extractedBytes = 0, failed = 0;
for (const row of rows) {
  if (row.resultFull == null) continue;
  if (!SAFE_ID.test(String(row.id ?? ''))) continue;
  const target = path.join(DIR, `${row.id}.json`);
  try {
    const json = JSON.stringify(row.resultFull);
    const tmp = `${target}.tmp`;
    fs.writeFileSync(tmp, json, 'utf8');
    // 读回校验：能解析、且字节数一致，才允许把内联数据摘掉
    const back = fs.readFileSync(tmp, 'utf8');
    const parsed = JSON.parse(back);
    if (Buffer.byteLength(back) !== Buffer.byteLength(json) || parsed == null) throw new Error('读回校验失败');
    fs.renameSync(tmp, target);
    row.resultFullRef = row.id;
    row.resultFullBytes = Buffer.byteLength(json);
    delete row.resultFull;
    extracted++;
    extractedBytes += Buffer.byteLength(json);
  } catch (e) {
    failed++;
    console.warn(`[migrate] ${row.id} 外置失败（该行保留内联）: ${e?.message ?? e}`);
  }
}

data.updatedAt = Math.max(Number(data.updatedAt) || 0, Date.now());
const tmpStore = `${STORE}.tmp`;
fs.writeFileSync(tmpStore, JSON.stringify(data), 'utf8');
fs.renameSync(tmpStore, STORE);
const afterBytes = fs.statSync(STORE).size;

report.extracted = extracted;
report.extractedBytes = extractedBytes;
report.failed = failed;
report.afterBytes = afterBytes;
console.log(JSON.stringify(report, null, 2));
console.log(`\n完成：${extracted} 行外置成功（${mb(extractedBytes)}），索引库 ${mb(beforeBytes)} → ${mb(afterBytes)}，备份 ${path.basename(backup)}`);
