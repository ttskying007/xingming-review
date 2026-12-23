/**
 * B4927 —— 证据隔离闸门的**调用边界**判定（替代"exec 行 + 20 行窗口"）
 *
 * 近因（B4926）：一个测试文件里常先 `readFileSync('scripts/audit_gate_coverage.mjs')` 读源码断言，
 * 再 `execFileSync(..., ['scripts/audit_json_outlet_coverage.mjs', '--json'])` 跑另一个脚本 ——
 * **两个不同脚本落进同一个 20 行窗口** ⇒ 报"spawn 了写手却没设落点"（跨配）。
 *
 * 新判据：**把 `execFileSync(` / `execSync(` / `spawnSync(` / `spawn(` 的**参数区间**括出来**
 * （按括号深度，从该行起直到深度归零），只在**这一个调用表达式内**找脚本名。
 * - 多行写法（`execFileSync(\n  process.execPath,\n  ['scripts/x']`）仍能命中；
 * - 相邻的另一个调用**不会**被算进来。
 *
 * **B4930 已修**：行尾注释里的括号也安全了（`stripComments` 单行版：懂字符串、只删 `//` 之后）。
 * 原先 B4929 登记"不修"的理由是"`stripComments` 会删行" —— 但**单行调用它不会删行号**，
 * 那是个**误判的成本估计**（低估了自己的工具）。
 */

import { maskStringLiterals, stripComments } from './comment_strip.mjs';   // B4927b/B4930：字符串与注释两种假命中源

const CALL_RE = /(?:^|[^.\w])(execFileSync|execSync|spawnSync|spawn)\s*\(/;

/**
 * 该行是不是一个"子进程调用"的起点。
 *
 * **B4927b**：必须先抹掉字符串字面量 —— 否则
 * `expect(SMOKE).toContain("spawn(process.execPath, ['scripts/probe_x.mjs']")`
 * 这种"字符串里提到 spawn"会被算成真调用（B4913/B4914 同族，实测 `b4244` 命中了这条）。
 */
export function isSpawnLine(line) {
  const code = maskStringLiterals(line);
  return CALL_RE.test(code) && !/^\s*import\b/.test(code);
}

/**
 * 从第 `start` 行开始，按括号深度找该调用表达式的**结束行号**（0-based，含）。
 * 找不到闭合（文件被截断/写法怪异）⇒ 返回 `start + 19`（退回旧的 20 行窗口）。
 *
 * @param {string[]} lines
 * @param {number} start
 * @returns {number}
 */
export function spawnCallEnd(lines, start) {
  let depth = 0;
  let seenOpen = false;
  for (let i = start; i < lines.length && i < start + 60; i += 1) {
    /**
     * B4928/B4930 —— **逐字符数括号前要先剥注释、再抹字符串**（顺序不能反）：
     * - `execFileSync(..., ['scripts/a).mjs'])` 的 `)` 会被当成闭括号 ⇒ 调用在第 0 行就"结束"（B4928）；
     * - `execFileSync(...)  // 说明(a` 的 `(` 会**多算一层** ⇒ 调用永远不闭合（B4930，B4929 曾登记"不修"）。
     *
     * `stripComments` 是**状态机**（懂字符串边界，所以 `"http://x/y"` 里的 `//` 不会被剥），
     * 且它对**单行**就是"删 `//` 之后" —— 正合适。
     */
    const line = maskStringLiterals(stripComments(lines[i]));
    for (const ch of line) {
      if (ch === '(') { depth += 1; seenOpen = true; }
      else if (ch === ')') { depth -= 1; }
    }
    if (seenOpen && depth <= 0) return i;
  }
  return Math.min(lines.length - 1, start + 19);
}

/**
 * 判断"该测试文件是否在**某一个** spawn 调用里提到了 `script`"。
 * @param {string[]} lines
 * @param {string} script 脚本文件名（如 `audit_gate_coverage.mjs`）
 * @returns {boolean}
 */
export function spawnsScript(lines, script) {
  for (let i = 0; i < lines.length; i += 1) {
    if (!isSpawnLine(lines[i])) continue;
    const end = spawnCallEnd(lines, i);
    const call = lines.slice(i, end + 1).join(String.fromCharCode(10));
    // 文件内可能先出现脚本名（读源码），但**必须在同一个调用表达式里**才算
    if (call.includes(script)) return true;
  }
  return false;
}

/**
 * B5592 —— **整树扫描要跳过"临时/探针"命名的测试文件**。
 *
 * 现场：整片并行时 `b3897` 偶发红（单跑绿）——别处正在创建 `tests/.../_tmp_*.test.ts`、
 * `_audit_*` 夹具，整树扫描会读到它们（甚至半截内容）。这些文件：
 *  - 以 `_` 开头（`_tmp_*` / `_audit_*` / `_probe_*`），要么是运行期临时产物，要么是探针（本身豁免）；
 *  - 真正的测试文件从不以 `_` 开头（本仓唯一例外是 `_probe_*.test.ts`，同样豁免）。
 * 判据做成纯函数：闸门的 walk 与锁都调用它（不另写一份）。
 *
 * @param {string} name 文件名或目录名
 * @returns {boolean} true = 值得扫描
 */
export function shouldScanTestFile(name) {
  if (!name) return false;
  if (name.startsWith('_')) return false;   // 临时产物 / 探针
  return true;
}
