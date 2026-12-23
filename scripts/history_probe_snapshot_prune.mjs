#!/usr/bin/env node
/**
 * **B5268 —— 历史库里"探针误写"的快照：默认只判定，不删。**
 *
 * 由来（B5267）：临时探针用 `deviceId:'p'` 绕过 `HISTORY_IGNORE_DEVICE_PREFIXES=probe-`，
 * 把 5 个 19.8MB 整盘快照写进了**真实历史库**（594MB → 693MB）。
 * 根因已修（`offlineProbeToken` 强制前缀），但**已经写进去的那几个怎么办**？
 *
 * 纪律：**这是用户数据目录**（AGENTS §十一.4：`补充资料` 16.1GB 任何脚本不许动；
 * 历史库同理——误删 = 毁用户数据）。所以本工具：
 *  - **默认 `--dry-run`**：只列候选 + 合计可回收 MB + 给一条可复制的执行命令；
 *  - `--apply --ids=a,b,c`：**移走**（不是删除）到 `server/data/_history_quarantine/<时间戳>/`，
 *    并在索引里摘掉对应条目；同时打印**恢复命令**；
 *  - 判据只有一条，且必须是**可解释的**：条目 `title` 以探针默认生辰开头（`男·1996-06-22 12:00`）。
 *    这条**会误判**（真实用户也可能这天出生）⇒ 所以默认 dry-run，且要求人工过一遍 ids。
 *
 * 用法：
 *   node scripts/history_probe_snapshot_prune.mjs                 # dry-run
 *   node scripts/history_probe_snapshot_prune.mjs --apply --ids=mx155lecph4aw6vw,mx1503c08p4p6ljt
 * 环境：`HISTORY_DATA_FILE` / `HISTORY_FULL_DIR`（测试隔离用）
 */
import fs from 'node:fs';
import path from 'node:path';

const ARGS = process.argv.slice(2);
const APPLY = ARGS.includes('--apply');
const idsArg = ARGS.find((a) => a.startsWith('--ids='));
const PICK = idsArg ? idsArg.slice('--ids='.length).split(',').map((s) => s.trim()).filter(Boolean) : [];
const DATA_FILE = process.env.HISTORY_DATA_FILE || path.join('server', 'data', 'history_data.json');
const FULL_DIR = process.env.HISTORY_FULL_DIR || path.join('server', 'data', 'history_full');
const QUARANTINE_ROOT = process.env.HISTORY_QUARANTINE_DIR || path.join('server', 'data', '_history_quarantine');
/** 探针默认生辰（`scripts/probe_*` 与我的临时脚本都用它） */
const PROBE_TITLE_PREFIX = process.env.PROBE_TITLE_PREFIX || '男·1996-06-22 12:00';

const raw = fs.readFileSync(DATA_FILE, 'utf8');
const data = JSON.parse(raw);
const history = Array.isArray(data.history) ? data.history : [];

const candidates = history.filter((e) => String(e.title ?? '').startsWith(PROBE_TITLE_PREFIX));
const withSize = candidates.map((e) => {
  const id = String(e.resultId ?? e.id ?? '');
  const p = path.join(FULL_DIR, `${id}.json`);
  const mb = fs.existsSync(p) ? +(fs.statSync(p).size / 1048576).toFixed(1) : 0;
  return { id, title: e.title, createdAt: new Date(Number(e.createdAt ?? 0)).toISOString().slice(0, 19), mb };
});
const totalMb = +withSize.reduce((a, b) => a + b.mb, 0).toFixed(1);

console.log(`历史库条目 ${history.length} ｜ 标题匹配「${PROBE_TITLE_PREFIX}」的候选 ${withSize.length} 个 / 合计 ${totalMb}MB`);
for (const c of withSize) console.log(`  · ${c.id}  ${c.createdAt}  ${c.mb}MB  ${c.title}`);

if (!APPLY) {
  console.log('');
  console.log('这是**默认 dry-run**（用户数据，默认不动）。确认后执行：');
  console.log(`  node scripts/history_probe_snapshot_prune.mjs --apply --ids=${withSize.map((c) => c.id).join(',') || '<resultId,...>'}`);
  process.exit(0);
}

if (PICK.length === 0) {
  console.error('✗ --apply 必须同时给 --ids=（默认不批量清）');
  process.exit(2);
}
const unknown = PICK.filter((id) => !withSize.some((c) => c.id === id));
if (unknown.length) {
  console.error(`✗ 这些 id 不在候选里（或已处理）：${unknown.join(',')}`);
  process.exit(2);
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const qdir = path.join(QUARANTINE_ROOT, stamp);
fs.mkdirSync(qdir, { recursive: true });

const moved = [];
for (const id of PICK) {
  const src = path.join(FULL_DIR, `${id}.json`);
  if (!fs.existsSync(src)) { console.log(`  · ${id} 文件已不存在，跳过`); continue; }
  const dst = path.join(qdir, `${id}.json`);
  fs.renameSync(src, dst);
  moved.push({ id, from: src, to: dst });
}
const keep = history.filter((e) => !PICK.includes(String(e.resultId ?? e.id ?? '')));
const next = { ...data, history: keep, updatedAt: Date.now() };
fs.writeFileSync(DATA_FILE, JSON.stringify(next, null, 1), 'utf8');

const backup = path.join(qdir, 'history_data.index.bak.json');
fs.writeFileSync(backup, raw, 'utf8');

console.log(`✓ 已移走 ${moved.length} 个快照 → ${qdir}`);
console.log(`  索引：${history.length} → ${keep.length} 条（原索引备份在 ${backup}）`);
console.log('  恢复方法：把隔离目录里的 .json 移回 history_full/，并用 history_data.index.bak.json 覆盖索引。');
