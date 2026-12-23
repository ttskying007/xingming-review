/**
 * B4812 —— 探针里**导航点击被吞掉**的静态判据。
 *
 * 由来：B4811 在 `smoke_prod` 里发现 `click().catch(() => {})` 会把"没点到"变成"点过了"，
 * 后续断言读的其实是**上一个界面**（假绿）。同样的写法在 5 个探针里也存在：
 * ```
 * const nav = page.locator('button, a').filter({ hasText: /^紫微$/ }).first();
 * await nav.click({ force: true }).catch(() => {});
 * ```
 * `{force:true}` 绕过可操作性检查、打在遮挡层上（onClick 不执行），再被 `.catch` 吞 ⇒ 点击等于没发生。
 *
 * 判据：**变量名像导航**（`nav*` / `tab*` / `menu*` / `sidebar*`）的 `.click(` 不许同时出现
 * `{ force: true }` 与 `.catch(`；导航空点击必须走 `lib/probe_nav.mjs` 的 `gotoTab()`（点 + 断言切换）。
 */
const NAV_NAME_RE = /\b(nav[A-Za-z0-9_]*|tab[A-Za-z0-9_]*|menu[A-Za-z0-9_]*|sidebar[A-Za-z0-9_]*)\s*\.\s*click\s*\(/;

/** @returns {{file:string, line:number, text:string}[]} */
export function findSwallowedNavClicks(files = []) {
  const out = [];
  for (const { file, src } of files) {
    if (!/^probe_.*\.mjs$/.test(file)) continue;
    const lines = String(src ?? '').split('\n');
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!NAV_NAME_RE.test(l)) continue;
      // 同一条语句里同时有 force 与 catch（允许跨一行续写）
      const joined = l + (lines[i + 1] ?? '');
      if (/\{\s*force:\s*true\s*\}/.test(joined) && /\.catch\s*\(/.test(joined)) {
        out.push({ file, line: i + 1, text: l.trim().slice(0, 120) });
      }
    }
  }
  return out;
}

/** 用了 `gotoTab()` 的探针（用于确认"修过的那几个"没有回退） */
export function usesGotoTab(src) {
  return /from '\.\/lib\/probe_nav\.mjs'/.test(String(src ?? '')) && /gotoTab\s*\(/.test(String(src ?? ''));
}
