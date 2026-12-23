/**
 * 证据落点开关的**路径解析**（B4877b）
 *
 * 由来：8 个审计脚本都支持 `*_OUT` / `*_EVIDENCE_FILE` 之类落点开关，
 * 但一律写成 `path.join(ROOT, process.env.X || 'docs/evidence/…')`。
 * **`path.join` 不会因为第二段是绝对路径就返回它** —— Windows 下会拼成
 * `D:\repo\C:\Users\…\Temp\x.json` ⇒ `ENOENT`（本批在 `audit_gate_coverage` 上真踩到）。
 *
 * 后果不只是报错：**测试想把证据指到 tmp（B3897 证据隔离）时，只能传相对路径**，
 * 而相对路径又依赖 `process.cwd()` —— 换个目录跑就写到别处。
 *
 * 用法：
 * ```js
 * import { resolveOutPath } from './lib/out_path.mjs';
 * fs.writeFileSync(resolveOutPath(process.env.X_OUT || 'docs/evidence/_tmp_xxx.json'), json);
 * ```
 *
 * @param {string} p 落点（相对仓库根，或绝对路径）
 * @param {string} [root] 仓库根（默认 `process.cwd()`）
 * @returns {string} 绝对路径
 */
import path from 'node:path';

export function resolveOutPath(p, root = process.cwd()) {
  if (!p) return path.join(root, 'docs', 'evidence', '_tmp_unnamed.json');
  // 绝对路径（含 Windows 盘符 / UNC）原样用
  if (path.isAbsolute(p)) return p;
  return path.resolve(root, p);
}

/**
 * B5576 —— 证据**目录**级解析（`out_path` 只解析单个落点）。
 *
 * 由来：四支闸门（`b5292` / `b3842` / `b3843` / `b4346`）被 `npm test` 真执行，
 * 却把墙钟时间写进 `docs/evidence/` 下**已跟踪**的文件 ⇒ 每跑一次测试 `git status` 就脏。
 * 目录级开关让"测试/预检跑闸门"与"人工更新仓库证据"彻底分开：
 *   - 优先级：脚本专属变量 > `XMSY_EVIDENCE_DIR` > 仓库默认 `docs/evidence`；
 *   - 相对路径**按仓库根**解析（不依赖 cwd），绝对路径原样用。
 *
 * ```js
 * const OUT = evidencePath('_tmp_b5292_audit.json', 'B5292_EVIDENCE_DIR');
 * ```
 */
export function evidenceDir(specificVar) {
  const specific = specificVar ? process.env[specificVar] : undefined;
  return specific || process.env.XMSY_EVIDENCE_DIR || path.join('docs', 'evidence');
}

export function evidencePath(name, specificVar) {
  return path.join(evidenceDir(specificVar), name);
}
