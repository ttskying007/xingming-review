/**
 * B3841 — 对**已有** `dist/assets` 执行保留策略（构建期的同一套策略也在 merge_retained_assets.mjs 里跑）
 *
 * 用法：
 *   node scripts/prune_retained_assets.mjs            # 干跑（默认，只报告）
 *   node scripts/prune_retained_assets.mjs --apply    # 真删
 *   node scripts/prune_retained_assets.mjs --check    # 有可淘汰项则 exit 1（给巡检用）
 *   ASSET_RETAIN_MAX_MB=250 ASSET_RETAIN_MAX_PER_BASE=3 ASSET_RETAIN_DAYS=7
 *
 * 安全边界：**同名的"最新一份"永远不删**（那就是当前构建产物，删了线上立刻 404）。
 */
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { mkdirSync } from 'node:fs';
import { evidenceDir } from './lib/out_path.mjs';   // B5576：证据目录可覆盖
import { planRetention, assetBaseName, collectAssetRefs, classifyRetentionCheck } from './lib/asset_retention.mjs';

const DIST = process.env.DIST_DIR || 'dist';
const CUR = `${DIST}/assets`;
const APPLY = process.argv.includes('--apply');
const CHECK = process.argv.includes('--check');
const RETAIN_DAYS = Number(process.env.ASSET_RETAIN_DAYS || 7);
const MAX_PER_BASE = Number(process.env.ASSET_RETAIN_MAX_PER_BASE || 3);
const MAX_MB = Number(process.env.ASSET_RETAIN_MAX_MB || 250);

if (!existsSync(CUR)) {
  console.log(`[assets-prune] 没有 ${CUR}（跳过）`);
  process.exit(0);
}

/**
 * 引用闭包（= 当前页面真正要用的文件）。**必须先从 index.html/sw.js 算出来**，否则会删掉被引用的 chunk：
 * 实测第一版只按 mtime 保护"最新一份"，结果删掉了 `index-zY5sVTKf.js`（`check_dist_assets` 立刻报缺失）。
 */
function referencedAssets(distDir) {
  const seen = new Set();
  const queue = [];
  for (const root of ['index.html', 'sw.js', 'manifest.webmanifest', 'manifest.json']) {
    const p = join(distDir, root);
    if (existsSync(p)) queue.push(p);
  }
  const assetsDir = join(distDir, 'assets');
  const known = new Set(existsSync(assetsDir) ? readdirSync(assetsDir) : []);
  while (queue.length > 0) {
    const file = queue.shift();
    let text;
    try {
      text = readFileSync(file, 'utf8');
    } catch {
      continue;
    }
    for (const name of collectAssetRefs(text, known)) {
      if (seen.has(name)) continue;
      seen.add(name);
      queue.push(join(assetsDir, name));
    }
  }
  return seen;
}

const protectedSet = referencedAssets(DIST);
const entries = [];
for (const f of readdirSync(CUR)) {
  try {
    const st = statSync(join(CUR, f));
    if (st.isFile()) entries.push({ name: f, mtimeMs: st.mtimeMs, size: st.size });
  } catch { /* 读不到就跳过 */ }
}
const totalBytes = entries.reduce((s, e) => s + e.size, 0);
const plan = planRetention(entries, {
  retainDays: RETAIN_DAYS,
  maxBytes: MAX_MB * 1048576,
  maxPerBase: MAX_PER_BASE,
  protected: protectedSet,
});
const dropSet = new Set(plan.drop.map((d) => d.name));
/**
 * 运行时不变式（不是"相信纯函数"）：**淘汰集合与受保护集合不许有交集**。
 * 一旦有，宁可整体不动 —— 删掉被引用的 chunk 等于线上白屏，代价远大于省几十 MB。
 */
const violated = [...dropSet].filter((n) => protectedSet.has(n));
if (violated.length > 0) {
  console.error(`[assets-prune] ✗ 淘汰集合包含受保护资源 ${violated.length} 个（例：${violated[0]}）—— 拒绝执行`);
  process.exit(2);
}
const dropBytes = entries.filter((e) => dropSet.has(e.name)).reduce((s, e) => s + e.size, 0);

// 按 base 汇总，便于看出"是哪类 chunk 在堆"
const byBase = new Map();
for (const e of entries) {
  const b = assetBaseName(e.name);
  const cur = byBase.get(b) ?? { base: b, count: 0, bytes: 0, dropCount: 0 };
  cur.count += 1;
  cur.bytes += e.size;
  if (dropSet.has(e.name)) cur.dropCount += 1;
  byBase.set(b, cur);
}
const topBases = [...byBase.values()].filter((b) => b.count > 1).sort((a, b) => b.bytes - a.bytes).slice(0, 10);

const out = {
  at: new Date().toISOString(),
  dir: CUR,
  apply: APPLY,
  policy: { retainDays: RETAIN_DAYS, maxPerBase: MAX_PER_BASE, maxMb: MAX_MB },
  referencedCount: protectedSet.size,
  protectedDropped: violated.length,
  files: entries.length,
  totalMb: +(totalBytes / 1048576).toFixed(1),
  keep: plan.keep.length,
  drop: plan.drop.length,
  dropMb: +(dropBytes / 1048576).toFixed(1),
  byReason: plan.drop.reduce((m, d) => ({ ...m, [d.reason]: (m[d.reason] ?? 0) + 1 }), {}),
  topDuplicateBases: topBases,
};

/**
 * B5065 —— `--check` 判据（纯函数，见 `lib/asset_retention.mjs` 的 `classifyRetentionCheck`）：
 * 只把"策略被违反"（份数/字节/级联）当失败；**只有年龄原因**的过期残留只算警告（构建期会自动清）。
 * 现场见台账 B5065：7 天不构建 ⇒ `preflight --skip-build` 必红，而理由是错的。
 */
const checkVerdict = classifyRetentionCheck(plan, dropBytes, {
  checkMaxMb: Number(process.env.ASSET_RETAIN_CHECK_MAX_MB),
});
out.check = checkVerdict;

let freed = 0;
if (APPLY) {
  for (const d of plan.drop) {
    try {
      unlinkSync(join(CUR, d.name));
      freed += 1;
    } catch { /* 占用则留到下次 */ }
  }
  out.deleted = freed;
  out.totalMbAfter = +((totalBytes - dropBytes) / 1048576).toFixed(1);
}

const EVID = evidenceDir('B3841_EVIDENCE_DIR');
mkdirSync(EVID, { recursive: true });
writeFileSync(join(EVID, '_tmp_b3841_asset_prune.json'), JSON.stringify(out, null, 1));

console.log(
  `[assets-prune] ${APPLY ? '执行' : '干跑'}：${out.files} 个文件 ${out.totalMb}MB → ` +
    `可淘汰 ${out.drop} 个 ${out.dropMb}MB${APPLY ? `（已删 ${freed} 个，剩 ${out.totalMbAfter}MB）` : ''}`,
);
console.log(`[assets-prune] 淘汰原因：${JSON.stringify(out.byReason)}`);
for (const b of topBases.slice(0, 5)) {
  console.log(`  · ${b.base}: ${b.count} 份 ${(b.bytes / 1048576).toFixed(1)}MB（淘汰 ${b.dropCount}）`);
}

if (CHECK) {
  if (checkVerdict.level === 'fail') {
    console.error(`[assets-prune] ✗ ${checkVerdict.message}`);
    process.exit(1);
  }
  if (checkVerdict.level === 'warn') {
    console.warn(`[assets-prune] ⚠ ${checkVerdict.message}`);
  } else {
    console.log(`[assets-prune] ✓ ${checkVerdict.message}`);
  }
}
