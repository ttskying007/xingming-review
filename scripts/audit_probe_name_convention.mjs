/**
 * B4388 —— **"自报了，但格式不对"= 没自报**；而且两处判据曾经不一致
 *
 * ① 实测（`user_activity-20261113`）：`smoke_prod` 给入参扫描传的是 `PROBE_NAME: 'smoke-prod-sweep'`，
 *    **不含 `probe-` 前缀** ⇒ 被 B4379 的约定拒绝 ⇒ 当天 **1,585 条 400**（20 点后仍有 490 条）没有 `probe:true`
 *    ⇒ 冒烟脚本自己的 4xx 顶成"真实用户错误"。
 * ② 更严重的：`server/request_context.ts` 的 `PROBE_NAME_RE` 是 `/^[A-Za-z0-9._-]{2,40}$/`
 *    （**任意名字都算探针**），而 `server_errors` 的 `req.probe` 由它决定、`verify:prod` 第⑥条会**忽略**探针行
 *    ⇒ 任何人发一个 `x-probe-name: whatever` 就能让真错误被跳过（B3694「归因不到一律从严」被绕开）。
 *
 * 本闸门：
 *  ① 扫 `scripts/**`（**剥注释 + 跳过自身**）：所有自报名必须符合约定 `probe-*` / `probe_*` / `b####`；
 *  ② 服务端两处判定**必须都出现同一个约定片段**（`(?:probe[-_]|b\d{3,4})`）—— 判据复制两份必然漂移（B4348）；
 *  ③ `--gate` 时任一不满足 ⇒ exit 1；`PROBE_NAME_EXTRA_DIR` 供反证注入。
 */
import fs from 'node:fs';
import path from 'node:path';

/** 约定片段的**唯一文本**：两处服务端源码里必须出现，脚本里的名字必须匹配 */
export const CONVENTION_SNIPPET = String.raw`(?:probe[-_]|b\d{3,4})`;
export const CONVENTION_RE = /^(?:probe[-_]|b\d{3,4})/i;

const argv = process.argv.slice(2);
const asJson = argv.includes('--json');
const gate = argv.includes('--gate');

const SCAN_DIR = process.env.PROBE_NAME_SCAN_DIR || 'scripts';
const EXTRA_DIR = process.env.PROBE_NAME_EXTRA_DIR || '';
// B5576：默认落点走 evidencePath（`XMSY_EVIDENCE_DIR` 可整体改道，预检不再写仓库）
export const EVIDENCE_FILE = process.env.PROBE_NAME_EVIDENCE || evidencePath('_tmp_b4388_probe_names.json');
const SELF = path.basename(new URL(import.meta.url).pathname).replace(/\\/g, '/');

/**
 * 去注释（B4880 收敛到 `scripts/lib/comment_strip.mjs` 的状态机版，re-export 保持 API）。
 */
import { stripComments } from './lib/comment_strip.mjs';
import { evidencePath } from './lib/out_path.mjs';   // B5576：证据目录可覆盖
export { stripComments };   // 转发 + 本地绑定（export { x } from ... 不产生本地绑定，B4880 踩过）

export function collectFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
      collectFiles(p, out);
    } else if (/\.(mjs|js|cjs|ts)$/.test(e.name)) out.push(p);
  }
  return out;
}

/** 抽取自报的探针名（两种写法都覆盖；调用前应先剥注释） */
export function extractProbeNames(src) {
  const names = [];
  const push = (v) => { if (v && !names.includes(v)) names.push(v); };
  for (const m of src.matchAll(/PROBE_NAME\s*[?:=]\s*['"`]([^'"`]+)['"`]/g)) push(m[1]);
  for (const m of src.matchAll(/['"]x-probe-name['"]\s*:\s*['"`]([^'"`]+)['"`]/g)) push(m[1]);
  return names;
}

/** B5192b：扫描期间树会变（b5013 会在 scripts/lib 写临时坏文件再删）⇒ 消失即跳过 */
function readOrNull(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (e) {
    if (e && e.code === 'ENOENT') return null;
    throw e;
  }
}

function main() {
  const files = [...collectFiles(SCAN_DIR), ...(EXTRA_DIR ? collectFiles(EXTRA_DIR) : [])]
    .filter((f) => path.basename(f) !== SELF);
  const offenders = [];
  const found = [];
  for (const f of files) {
    const src = stripComments(readOrNull(f) ?? '');
    for (const n of extractProbeNames(src)) {
      const rel = f.replace(/\\/g, '/');
      found.push({ file: rel, name: n });
      if (!CONVENTION_RE.test(n)) offenders.push({ file: rel, name: n });
    }
  }
  const targets = ['server/middleware/activityLog.ts', 'server/request_context.ts'];
  const missing = targets.filter((f) => !fs.readFileSync(f, 'utf8').includes(CONVENTION_SNIPPET));

  const result = {
    at: new Date().toISOString(),
    scanDir: SCAN_DIR,
    extraDir: EXTRA_DIR || null,
    files: files.length,
    names: found,
    offenders,
    conventionMissingIn: missing,
    ok: offenders.length === 0 && missing.length === 0,
  };
  fs.mkdirSync(path.dirname(EVIDENCE_FILE), { recursive: true });
  fs.writeFileSync(EVIDENCE_FILE, JSON.stringify(result, null, 1), 'utf8');

  if (asJson) console.log(JSON.stringify(result));
  else {
    console.log(`探针自报名：扫描 ${files.length} 文件 ｜ 自报名 ${found.length} 处 ｜ 不符 ${offenders.length}`);
    for (const o of offenders.slice(0, 12)) console.log(`   ✗ ${o.name}  ← ${o.file}`);
    if (missing.length) console.log(`   ✗ 服务端缺少约定片段：${missing.join('、')}`);
    if (result.ok) console.log('   ✓ 全部符合约定，且两处服务端判定一致');
  }
  if (gate && !result.ok) process.exit(1);
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) main();
