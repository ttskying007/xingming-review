/**
 * B5066 —— **文档里的命令必须能跑**（`npm` 用 `tsx` 的脚本，header 不许写成 `node scripts/x.mjs`）
 *
 * 现场（2026-11-25，跑完全部 audit_* 时）：
 * ```
 * $ node scripts/audit_layout_degenerate.mjs --gate
 * Error [ERR_MODULE_NOT_FOUND]: Cannot find module '.../src/engine/fengshui/constants'
 *     imported from .../scripts/audit_layout_degenerate.mjs
 * ```
 * 而它的 header 写着 `用法：node scripts/audit_layout_degenerate.mjs [--json] [--gate]` ——
 * 该脚本 `import '../src/engine/fengshui/constants'`（**`.ts`**）⇒ 只能用 `tsx` 跑，
 * `package.json` 里也确实是 `"audit:layout-degenerate": "tsx scripts/audit_layout_degenerate.mjs --gate"`。
 *
 * 危害：报错长这样 **`Cannot find module .../constants`** —— 第一反应是"导入写错了/文件删了"，
 * 而不是"调用方式不对"（B5064 同族：**失败点 ≠ 责任点**；B4418：文档里的命令必须真实可执行）。
 *
 * 判据（纯函数，可单测）：
 *   `npm` 入口以 `tsx scripts/<X>.mjs` 开头 ⇒ 该文件的 header **不得**出现 `node scripts/<X>.mjs`
 *   （`npx tsx …` / `npm run <script>` 都行）。
 *
 * @param {{scripts: Record<string,string>, readHeader: (file: string) => string|null}} input
 * @returns {{script: string, file: string, line: string}[]} 违规项（空数组 = 通过）
 */
export function docCommandProblems(input) {
  const scripts = input?.scripts ?? {};
  const readHeader = input?.readHeader ?? (() => null);
  const out = [];
  for (const [name, cmd] of Object.entries(scripts)) {
    const m = /^tsx\s+(scripts\/[A-Za-z0-9_.-]+\.mjs)/.exec(String(cmd ?? '').trim());
    if (!m) continue;
    const file = m[1];
    const header = readHeader(file);
    if (typeof header !== 'string' || !header) continue;
    // 只认"完整路径"的 node 调用 —— 避免把 `node scripts/other.mjs` 也算进来
    const needle = `node ${file}`;
    const at = header.indexOf(needle);
    if (at < 0) continue;
    const lineStart = header.lastIndexOf('\n', at) + 1;
    const lineEnd = header.indexOf('\n', at);
    const line = header.slice(lineStart, lineEnd < 0 ? header.length : lineEnd).trim();
    out.push({ script: name, file, line });
  }
  return out;
}
