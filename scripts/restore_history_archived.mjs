/**
 * B3556 — 从 `history_archive.jsonl`（B3554 的裁剪归档）**找回**历史记录
 *
 * 背景：B3554 把「裁剪」改成「先归档再删除」，但归档文件此前**没有配套的恢复手段**——
 * B3553 那次找回是我手写 python 干的。这个脚本把"能找到"变成"能一键找回"。
 *
 * 用法：
 *   node scripts/restore_history_archived.mjs                      # 列出归档（dry-run 摘要）
 *   node scripts/restore_history_archived.mjs --ids=a,b            # 只恢复指定 id
 *   node scripts/restore_history_archived.mjs --user=u_xxx         # 只恢复某用户
 *   node scripts/restore_history_archived.mjs --ids=a --apply      # 真正写回
 * 默认 **dry-run**；`--apply` 才写盘。
 *
 * 安全：只碰 `HISTORY_DATA_FILE` 指向的文件（默认 server/data/history_data.json）；
 * 已存在的 id **跳过不覆盖**（幂等）；恢复后不自动裁剪（交由下一次业务写入按新口径处理）。
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const arg = (name) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : undefined;
};
const apply = args.includes('--apply');
const ids = arg('ids')?.split(',').map((s) => s.trim()).filter(Boolean);
const user = arg('user');

const storePath = process.env.HISTORY_DATA_FILE
  ?? path.resolve(process.cwd(), 'server', 'data', 'history_data.json');
// 与服务端一致（B3556）：归档默认与 store 同目录同名 + `.archive.jsonl`
const archivePath = process.env.HISTORY_ARCHIVE_FILE
  ?? `${storePath}.archive.jsonl`;

if (!existsSync(archivePath)) {
  console.log(JSON.stringify({ ok: false, reason: '归档文件不存在（说明从未发生过裁剪）', archivePath }, null, 2));
  process.exit(0);
}

const entries = readFileSync(archivePath, 'utf8').split('\n').filter(Boolean).map((line) => {
  try { return JSON.parse(line); } catch { return null; }
}).filter(Boolean);

const store = existsSync(storePath)
  ? JSON.parse(readFileSync(storePath, 'utf8'))
  : { history: [], updatedAt: 0 };
store.history = Array.isArray(store.history) ? store.history : [];
const existing = new Set(store.history.map((r) => r.id));

const wanted = entries.filter((e) => {
  const row = e?.row;
  if (!row?.id) return false;
  if (ids?.length && !ids.includes(row.id)) return false;
  if (user && row.userId !== user) return false;
  return true;
});

// 同一 id 可能被归档多次（多次裁剪/多次恢复）→ 取最新一条
const byId = new Map();
for (const e of wanted) {
  const prev = byId.get(e.row.id);
  if (!prev || (e.archivedAt ?? 0) >= (prev.archivedAt ?? 0)) byId.set(e.row.id, e);
}

const toRestore = [...byId.values()].filter((e) => !existing.has(e.row.id));
const skippedExisting = [...byId.values()].filter((e) => existing.has(e.row.id));

// B3587：B3586 起完整报告可能外置在 `history_full/<id>.json`。恢复只搬索引行，
// 但如果 blob 已经不在，恢复出来的记录就"没有全文"——必须**先告诉操作者**，不要让他以为恢复完整了。
const FULL_DIR = process.env.HISTORY_FULL_DIR ?? path.join(path.dirname(storePath), 'history_full');
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;
const missingBlobs = toRestore
  .map((e) => e.row)
  .filter((r) => typeof r?.resultFullRef === 'string' && !r.resultFull)
  .filter((r) => !SAFE_ID.test(r.resultFullRef) || !existsSync(path.join(FULL_DIR, `${r.resultFullRef}.json`)))
  .map((r) => r.id);

if (apply && toRestore.length) {
  const { atomicWriteJson } = await import('../server/atomic_file.ts');
  store.history.push(...toRestore.map((e) => e.row));
  store.updatedAt = Math.max(store.updatedAt ?? 0, Date.now());
  atomicWriteJson(storePath, store, false);
}

console.log(JSON.stringify({
  ok: true,
  mode: apply ? 'apply' : 'dry-run',
  storePath,
  archivePath,
  archivedEntries: entries.length,
  matched: byId.size,
  restorable: toRestore.length,
  skippedAlreadyInStore: skippedExisting.map((e) => e.row.id),
  ids: toRestore.map((e) => ({ id: e.row.id, userId: e.row.userId, title: e.row.title, archivedAt: e.archivedAt, reason: e.reason })),
  // 这些行恢复后**没有完整报告**（外置 blob 已被删/从未落盘）→ 操作者自行决定是否仍要恢复
  restoreWithoutFull: missingBlobs,
  warning: missingBlobs.length ? `${missingBlobs.length} 条记录的完整报告 blob 缺失，恢复后只有摘要` : undefined,
}, null, 2));
