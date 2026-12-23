/**
 * B3891 — 清理**无人引用且未被 git 跟踪**的 `_tmp_*` 临时产物
 *
 * 背景：根目录长期积累了 264 个 `_tmp_*`（其中 70 个是**被锁引用的证据**、已跟踪，
 * 另有 194 个 29.7MB 未被跟踪）。后者的风险不是磁盘，而是**误删**：
 * 有的锁会 `readFileSync('_tmp_b1802_out.txt')`，删了就红。
 *
 * 判据（两条同时满足才删）：
 *   ① **未被 git 跟踪**（跟踪文件是证据，永远不碰）；
 *   ② **没有任何测试/脚本/文档引用它的文件名**（在 `tests/`、`scripts/`、`docs/` 里全文搜索）。
 *
 * 用法：
 *   node scripts/prune_tmp_artifacts.mjs            # 干跑（列清单）
 *   node scripts/prune_tmp_artifacts.mjs --apply    # 真删
 */
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, unlinkSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { evidenceDir } from './lib/out_path.mjs';   // B5576：证据目录可覆盖

const APPLY = process.argv.includes('--apply');
const ROOT = process.cwd();

/** 递归收集引用源文本（tests/scripts/docs 的文本文件） */
function walk(dir, out = []) {
  let names = [];
  try { names = readdirSync(dir); } catch { return out; }
  for (const n of names) {
    const p = path.join(dir, n);
    let st;
    try { st = statSync(p); } catch { continue; }
    if (st.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|mjs|cjs|js|json|md|txt)$/.test(n)) out.push(p);
  }
  return out;
}

/**
 * B3891b：**自己的证据文件不算"引用"。**
 * 第一次运行把候选名单写进 `docs/evidence/_tmp_b3891_prune.json`，
 * 第二次运行就把它当成"引用源"⇒ 候选从 192 掉到 152（自指陷阱）。
 */
const SELF_EVIDENCE = path.join(ROOT, 'docs/evidence/_tmp_b3891_prune.json');
const sources = [];
for (const d of ['tests', 'scripts', 'docs']) {
  for (const f of walk(path.join(ROOT, d))) {
    if (path.resolve(f) === path.resolve(SELF_EVIDENCE)) continue;
    let text = '';
    try { text = readFileSync(f, 'utf8'); } catch { continue; }
    sources.push({ file: path.relative(ROOT, f), text });
  }
}

const tracked = new Set(
  execFileSync('git', ['ls-files', '_tmp_*'], { encoding: 'utf8', cwd: ROOT }).split(String.fromCharCode(10)).filter(Boolean),
);

const candidates = readdirSync(ROOT).filter((f) => {
  if (!f.startsWith('_tmp_')) return false;
  try { return statSync(path.join(ROOT, f)).isFile(); } catch { return false; }
});

const rows = [];
for (const name of candidates) {
  const isTracked = tracked.has(name);
  const refs = isTracked ? [] : sources.filter((s) => s.text.includes(name)).map((s) => s.file);
  rows.push({
    name,
    mb: +(statSync(path.join(ROOT, name)).size / 1048576).toFixed(2),
    tracked: isTracked,
    refs: refs.slice(0, 3),
    deletable: !isTracked && refs.length === 0,
  });
}

const deletable = rows.filter((r) => r.deletable);
const referenced = rows.filter((r) => !r.tracked && r.refs.length > 0);
const freedMb = +deletable.reduce((s, r) => s + r.mb, 0).toFixed(1);

let deleted = 0;
if (APPLY) {
  for (const r of deletable) {
    try { unlinkSync(path.join(ROOT, r.name)); deleted += 1; } catch { /* 占用跳过 */ }
  }
}

const out = {
  at: new Date().toISOString(),
  apply: APPLY,
  total: rows.length,
  tracked: rows.filter((r) => r.tracked).length,
  referencedUntracked: referenced.length,
  deletable: deletable.length,
  deletableMb: freedMb,
  deleted,
  deletableNames: deletable.slice(0, 40).map((r) => r.name),
  referencedSample: referenced.slice(0, 20).map((r) => ({ name: r.name, refs: r.refs })),
};
// B5576：证据目录可覆盖（相对路径按仓库根解析）
const EVID = evidenceDir('B3891_EVIDENCE_DIR');
const EVID_ABS = path.isAbsolute(EVID) ? EVID : path.join(ROOT, EVID);
mkdirSync(EVID_ABS, { recursive: true });
writeFileSync(path.join(EVID_ABS, '_tmp_b3891_prune.json'), JSON.stringify(out, null, 1));

console.log(
  `_tmp_* 共 ${out.total}（跟踪 ${out.tracked} / 未跟踪但被引用 ${out.referencedUntracked} / **可删 ${out.deletable} = ${out.deletableMb}MB**）` +
    (APPLY ? `；已删 ${deleted}` : '（干跑）'),
);
for (const r of referenced.slice(0, 8)) console.log(`  · 保留 ${r.name}（被 ${r.refs[0]} 引用）`);
