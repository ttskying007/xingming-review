import { stripCommentLines } from './comment_strip.mjs';   // B4879：剥注释单一真源
/**
 * **闸门：落点开关一律走 `resolveOutPath`**（B4878）
 *
 * 由来：B4877b 发现 8 个审计脚本的落点写成 "path.join(ROOT, 落点开关 || 默认相对路径)"
 * ⇒ **path.join 不会因为第二段是绝对路径就返回它**，Windows 下拼成 "盘符:\\repo\\盘符:\\…" ⇒ ENOENT，
 * 于是"测试把证据指到 tmp"（B3897 证据隔离）**只能传相对路径**。
 * B4877 修了 6 个、B4878 补了最后 2 个（check_*）—— **同类要一次清完**（B4271 口径）。
 *
 * 判据（纯函数，可单测）：
 * - 违规 = 落点开关**被拼进** path.join(ROOT, …)；
 * - 安全 = 落点开关在前、join 只做默认值（`env || path.join(ROOT, '…')`）；
 * - 安全 = path.join(ROOT, 'src/...') 这种**静态目录字面量**（扫描目标，不是落点）。
 *
 * B4878b：首版判据写成"整行里出现 env 落点字样" ⇒ 把上面第二种（安全形态）也抓了。
 * B4878c：**扫源码前必须剥注释**（B4098/B3905 同族）—— 首版把自己 JSDoc 里的示例当违规，**闸门抓到了自己**。
 *
 * @param {{file:string, src:string}[]} files
 * @returns {{file:string, line:number, text:string}[]}
 */
const RAW_JOIN_OUT = /path\.join\(\s*ROOT\s*,\s*(process\.env|outFile|outPath)/;

/**
 * @param {{file:string, src:string}[]} files
 * @param {string[]} [exclude] **排除自身**：本闸门里的「自证样例」是**故意**写成违规形态的字符串，
 *   扫描时必须跳过 —— 否则"演练样板被自己抓到"（B3897 同族，本仓已踩过多次）。
 *   注意：排除的是**扫描**，不是**判据**（自证仍要求判据能抓到同样的串，见脚本里的 `--selftest-violation`）。
 */
export function findRawJoinOutPaths(files = [], exclude = []) {
  const out = [];
  const skip = new Set(exclude);
  for (const { file, src } of files) {
    if (skip.has(file)) continue;
    const lines = stripCommentLines(src).split(String.fromCharCode(10));
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!RAW_JOIN_OUT.test(l)) continue;
      out.push({ file, line: i + 1, text: l.trim().slice(0, 140) });
    }
  }
  return out;
}
