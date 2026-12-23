/**
 * B4335 —— **构建输入的内容指纹清单**（`dist/build-inputs.json`）。
 *
 * 现场（2026-11-11）：`restart:prod` 报
 * `dist 早于构建输入：server/health_extra.ts（源文件较新 1216s）` —— 而那一行代码我一字未改：
 * `git checkout` / 提交 / CRLF 归一化都会刷新 mtime。现行兜底是"工作区干净 + buildId 对应 HEAD"，
 * 但**工作区一时有别的改动**（docs/测试/临时注释）它就不成立 ⇒ 又变成假红。
 *
 * mtime 不是内容。这里在构建时记录**每个输入文件的 sha1**，新鲜度检查直接比内容：
 *  - 清单在 ⇒ **完全忽略 mtime**，逐项比 hash（缺文件/多文件/内容变 ⇒ 陈旧）；
 *  - 清单不在（旧产物）⇒ 退回原 mtime 逻辑并留 note（不静默改变口径）。
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const MANIFEST_NAME = 'build-inputs.json';

const sha1 = (buf) => createHash('sha1').update(buf).digest('hex');

/** 递归收集输入文件（跳过排除前缀），返回相对仓库根的正斜杠路径列表 */
function collectFiles(root, inputRoots, excludePrefixes) {
  const out = [];
  const walk = (abs) => {
    let st;
    try { st = statSync(abs); } catch { return; }
    const rel = relative(root, abs).split(String.fromCharCode(92)).join('/');
    if (excludePrefixes.some((p) => rel === p || rel.startsWith(`${p}/`))) return;
    if (st.isDirectory()) {
      for (const name of readdirSync(abs)) walk(join(abs, name));
      return;
    }
    if (st.isFile()) out.push(rel);
  };
  for (const r of inputRoots) {
    const abs = join(root, r);
    if (existsSync(abs)) walk(abs);
  }
  return out.sort();
}

/** 计算输入内容指纹：{ path: sha1 }（数量与内容都纳入判据） */
export function computeInputHashes(root, inputRoots, excludePrefixes) {
  const hashes = {};
  for (const rel of collectFiles(root, inputRoots, excludePrefixes)) {
    try { hashes[rel] = sha1(readFileSync(join(root, rel))); } catch { /* 读不到就不记 */ }
  }
  return hashes;
}

/** 构建结束写清单（写进产物目录，随产物一起上线） */
export function writeBuildManifest(distDir, { gitHead, hashes }) {
  const payload = { at: new Date().toISOString(), gitHead: gitHead || null, count: Object.keys(hashes).length, hashes };
  writeFileSync(join(distDir, MANIFEST_NAME), JSON.stringify(payload));
  return payload;
}

export function readBuildManifest(distDir) {
  const p = join(distDir, MANIFEST_NAME);
  if (!existsSync(p)) return null;
  try {
    const j = JSON.parse(readFileSync(p, 'utf8'));
    return j && typeof j === 'object' && j.hashes ? j : null;
  } catch { return null; }
}

/** 比对新旧指纹：返回 { ok, changed: [..], added: [..], removed: [..] } */
export function diffInputHashes(prev, next) {
  const changed = [], added = [], removed = [];
  for (const [k, v] of Object.entries(next || {})) {
    if (!(k in (prev || {}))) added.push(k);
    else if (prev[k] !== v) changed.push(k);
  }
  for (const k of Object.keys(prev || {})) if (!(k in (next || {}))) removed.push(k);
  return { ok: changed.length === 0 && added.length === 0 && removed.length === 0, changed, added, removed };
}

export const BUILD_MANIFEST_NAME = MANIFEST_NAME;
