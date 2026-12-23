/**
 * **闸门：剥注释必须走 `comment_strip.mjs`**（B4880）
 *
 * 由来：B4880 盘点发现仓里"剥注释"有 **7 处、3 种写法**：
 * - 逐行 `t.startsWith('*') || t.startsWith('//')`（**漏行尾注释**）
 * - 正则 `/^\s*(\*|\/\/|\/\*)/.test(line)`
 * - **状态机**（`export function stripComments`，最完整 —— 不碰字符串内）
 * 其中两处导出的是状态机版，其余逐行版都漏了 `code(); // 说明` 这种尾巴。
 *
 * 判据（纯函数）：源码里出现"逐行跳过注释"的写法 ⇒ 违规（应改用 `stripCommentLines` / `stripComments`）。
 * **豁免**：`comment_strip.mjs` 自己（它就是实现）。
 *
 * @param {{file:string, src:string}[]} files
 * @returns {{file:string, line:number, text:string}[]}
 */
const INLINE_SKIP = /startsWith\(\s*(?:'\/\/'|'\*'|"\*"|"\/\/")\s*\)|\/\^\s\*\(\*/;

/**
 * **豁免**：实现文件 + 判据文件本身。
 * B4880b —— 首版只豁免 `comment_strip.mjs`，而**判据文件自己**的 `INLINE_SKIP` 正则里
 * 就写着 `startsWith('//')` ⇒ **闸门抓到自己**（B4878c 同款，本仓第 3 次）。
 */
export const COMMENT_STRIP_EXEMPT = ['comment_strip.mjs', 'comment_strip_usage_rules.mjs'];

export function findInlineCommentStrips(files = [], exempt = COMMENT_STRIP_EXEMPT) {
  const out = [];
  const skip = new Set(exempt);
  for (const { file, src } of files) {
    if (skip.has(file)) continue;
    const lines = String(src ?? '').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      const t = l.trimStart();
      // 跳过注释行（否则本文件的说明会被自己抓 —— B4878c 同款）
      if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || t.startsWith('*/')) continue;
      if (!INLINE_SKIP.test(l)) continue;
      out.push({ file, line: i + 1, text: l.trim().slice(0, 140) });
    }
  }
  return out;
}
