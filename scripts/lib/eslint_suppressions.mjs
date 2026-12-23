/**
 * B5093/B5094 —— `eslint-disable-next-line` **位置**判据（纯模块，import 无副作用）
 *
 * 由来（B4307 纪律）：判据写在会"import 就跑 eslint"的脚本里时，测试一 import 就要等 40 秒；
 * 抽成无副作用模块后，脚本与测试共用同一份实现，也不会意外触发副作用。
 *
 * 规则：`disable-next-line` 的语义是「**下一行**」。写在行尾时它管的是下一行，
 * 不是自己这一行 ⇒ ①该行照报；②**下一行的同名警告被静默压住**。
 * 而 ESLint 不会把它报成 unused ⇒ 代码看起来"已豁免"（B5083 同族）。
 */

import { readFileSync } from 'node:fs';
import { stripCommentLines } from './comment_strip.mjs';

/**
 * @param {Array<string | { filePath?: string }>} files 文件路径或 eslint 结果项
 * @returns {Array<{file:string, line:number, code:string}>}
 */
export function findMisplacedSuppressions(files) {
  const hits = [];
  for (const f of files ?? []) {
    const file = typeof f === 'string' ? f : f?.filePath;
    if (!file) continue;
    let src = '';
    try {
      src = readFileSync(file, 'utf8');
    } catch {
      continue; // 读不到就跳过（不阻断）
    }
    src.split(String.fromCharCode(10)).forEach((line, i) => {
      // ① 整行都是注释（`//` / `*` / `/*`）是合法写法 —— 用仓库的剥注释**单一真源**判断
      if (stripCommentLines(line).trim() === '') return;
      // ② 反引号里的只是**文字引用**（本仓注释大量引用指令名）—— 掩掉再找
      const masked = line.replace(/`[^`]{0,80}`/g, (m) => ' '.repeat(m.length));
      const at = masked.indexOf('eslint-disable');
      if (at < 0) return;
      // ③ 往前找注释起始位置：`//` 或 `/*`
      let opener = -1;
      for (let k = at; k >= 1; k -= 1) {
        if (masked[k - 1] === '/' && (masked[k] === '/' || masked[k] === '*')) {
          opener = k - 1;
          break;
        }
      }
      const before = opener >= 0 ? masked.slice(0, opener) : masked.slice(0, at);
      if (before.replace(/[ \t]/g, '') !== '') {
        hits.push({ file: String(file).split('\\').join('/'), line: i + 1, code: line.trim().slice(0, 120) });
      }
    });
  }
  return hits;
}
