/**
 * B3535 — 历史库「超大 resultFull」瘦身工具（默认 dry-run，不动数据）
 *
 * 背景（巡检实测，2026-10-23）：`server/data/history_data.json` 179MB，其中 **22 行里 6 行占 124MB**
 * （每行 13–27MB 的整盘报告，产生于单行 25MB 上限之前）。而这些历史行真正被用到的是「列表 + 最近恢复」，
 * 老记录保着 20MB 的 resultFull 只会拖慢每次 load（服务端要解析整份文件）并吃磁盘。
 *
 * 规则（可调）：每个用户**保留最新 N 条**（默认 3）的 resultFull，其余降级为仅元数据（`resultFull: null`
 * + `hasFull:false` 由列表接口按 resultFull 是否存在推导），**行本身不删除**（列表/标题/日期都还在）。
 *
 * 用法：
 *   node scripts/trim_history_full.mjs                 # dry-run：只报告能省多少
 *   node scripts/trim_history_full.mjs --keep 3 --apply # 真改（会先写 .bak.gz 备份）
 *   HISTORY_DATA_FILE=... 可指定文件（测试隔离）
 */
import { copyFileSync, existsSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const args = process.argv.slice(2);
const APPLY = args.includes('--apply');
const keepIdx = args.indexOf('--keep');
// 注意：`Number(x) || 3` 会把 0 变成 3（0 是 falsy）——keep=0 本应"全部降级"，实测踩过这个坑
const parsedKeep = keepIdx >= 0 ? Number(args[keepIdx + 1]) : NaN;
const KEEP = keepIdx >= 0 && Number.isFinite(parsedKeep) ? Math.max(0, parsedKeep) : 3;

const FILE = process.env.HISTORY_DATA_FILE
  ?? path.resolve(process.cwd(), 'server', 'data', 'history_data.json');
// B3587：B3586 起 `resultFull` 可能**外置**在 `history_full/<id>.json`（索引行只有 `resultFullRef`）。
// 本工具原本只认内联 → 面对外置库会打印 "rowsWithFullBefore: 0"（看着像"没有全文"），
// 且 `--apply` 什么也不做。现在两种形态都算"有全文"，降级时一并删 blob。
const FULL_DIR = process.env.HISTORY_FULL_DIR ?? path.join(path.dirname(FILE), 'history_full');
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const refOf = (r) => (typeof r?.resultFullRef === 'string' && SAFE_ID.test(r.resultFullRef) ? r.resultFullRef : null);
const blobPath = (ref) => path.join(FULL_DIR, `${ref}.json`);
const blobBytes = (ref) => { try { return statSync(blobPath(ref)).size; } catch { return 0; } };

if (!existsSync(FILE)) {
  console.error(`❌ 未找到 ${FILE}`);
  process.exit(1);
}

const raw = readFileSync(FILE, 'utf8');
const data = JSON.parse(raw);
const rows = Array.isArray(data.history) ? data.history : [];

const bytesOf = (v) => { try { return JSON.stringify(v)?.length ?? 0; } catch { return 0; } };
const beforeBytes = raw.length;
const beforeTotal = rows.reduce((a, r) => a + bytesOf(r), 0);

// 按用户分组，各自保留最新 KEEP 条 full
const byUser = new Map();
for (const r of rows) {
  const u = r?.userId ?? '(anonymous)';
  if (!byUser.has(u)) byUser.set(u, []);
  byUser.get(u).push(r);
}
let trimmedRows = 0, freed = 0;
for (const [, list] of byUser) {
  const sorted = [...list].sort((a, b) => (b.updatedAt ?? b.createdAt ?? 0) - (a.updatedAt ?? a.createdAt ?? 0));
  let kept = 0;
  for (const r of sorted) {
    if (!r) continue;
    const ref = refOf(r);
    const hasInline = r.resultFull != null;
    if (!hasInline && !ref) continue;
    kept += 1;
    if (kept <= KEEP) continue;
    if (hasInline) {
      freed += bytesOf(r.resultFull);
      trimmedRows += 1;
      if (APPLY) r.resultFull = null;
    } else {
      // 外置：先删 blob（删文件成功才清引用——顺序反过来会留下孤儿文件）
      const bytes = blobBytes(ref);
      trimmedRows += 1;
      if (APPLY) {
        try {
          unlinkSync(blobPath(ref));
          delete r.resultFullRef;
          delete r.resultFullBytes;
          freed += bytes;
        } catch {
          // 删不掉就保留引用（宁可多占磁盘，也不让行指向空文件）
        }
      } else {
        freed += bytes;
      }
    }
  }
}

const out = {
  file: FILE,
  mode: APPLY ? 'apply' : 'dry-run',
  keepPerUser: KEEP,
  rows: rows.length,
  fileBytesBefore: beforeBytes,
  fileBytesAfterEstimate: APPLY ? 0 : beforeBytes - freed,
  rowsWithFullBefore: rows.filter((r) => r?.resultFull != null || refOf(r)).length,
  rowsInline: rows.filter((r) => r?.resultFull != null).length,
  rowsExternal: rows.filter((r) => r?.resultFull == null && refOf(r)).length,
  rowsTrimmed: trimmedRows,
  freedMb: +(freed / 1e6).toFixed(1),
};

if (APPLY && trimmedRows > 0) {
  const bak = `${FILE}.pre-trim.bak.gz`;
  copyFileSync(FILE, `${FILE}.pre-trim.tmp`);
  writeFileSync(bak, gzipSync(readFileSync(`${FILE}.pre-trim.tmp`)));
  // 清理临时拷贝
  try { (await import('node:fs')).unlinkSync(`${FILE}.pre-trim.tmp`); } catch { /* ignore */ }
  data.history = rows;
  writeFileSync(FILE, JSON.stringify(data), 'utf8');
  out.fileBytesAfter = statSync(FILE).size;
  out.backup = bak;
}

console.log(JSON.stringify(out, null, 2));
