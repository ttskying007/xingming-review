/**
 * B4574 —— 「截断必须可见」的静态判据（纯函数，可单测）
 *
 * 背景：B4571/B4572/B4573 清了三片无声 `slice(0, N)`（神煞/小限/大限/条文/事件/流年…）。
 * 但**下一批再写一个 `.slice(0, 30)` 就会重新失去提示** —— 所以把它做成闸门。
 *
 * 判据（只认"列表截断"，不认"文本截断"）：
 *   1. 行内出现 `.slice(0, <数字>)`；
 *   2. 该行**不是**对字符串/已转义文本做截断（`String(`、`escapeHtml(`、`pickStr(`、`?? ''`、`.join(` 等）；
 *   3. 同一行或上下 6 行内必须出现 `takeWithNote` / `truncNote` / `trunc-ok`（带理由的显式豁免）。
 * 失败项返回 `{ file, line, text }`。
 */

/**
 * B4791 —— **"截断"必须是列表截断，不能把字符串裁剪算进来**。
 *
 * 现场（`audit:panel-truncation` = 155）：`s.time.slice(0, 10)`（ISO 日期截断）、
 * `s.title.slice(0, 40)`（文本裁剪）都被算成"未标注的列表截断" ⇒
 * **真问题被假阳性淹没**，棘轮永远降不到 0（B4099 同族：判据要结构精确）。
 *
 * 结构判据：`slice(0, N)` 的结果**必须是数组消费者**（`.map/.join/.forEach/…`）才算列表截断；
 * 直接渲染/赋值（`{x.slice(0,10)}`、`title: x.slice(0,40)`）属文本裁剪，不在此列。
 * 局限（已知）：`const a = x.slice(0,8); a.map(...)`（跨行变量）会漏 —— 用 `trunc-ok` 兜底。
 */
/** 已知字符串字段（ISO 时间/标题/标签/文本）—— 对这些做 `.slice(0,N)` 是文本裁剪 */
const STRING_FIELD_RE = new RegExp('\.(time|date|iso|timestamp|title|label|name|message|description|reason|note|str|txt|text|ua|summary|detail)(?![A-Za-z0-9_])[^.]*$', 'i');

const LIST_CONSUMERS = [
  '.map(', '.join(', '.forEach(', '.filter(', '.reduce(', '.flatMap(',
  '.some(', '.every(', '.find(', '.findIndex(', '.sort(', '.slice(', '[0]',
];
/**
 * B4802 —— 展开运算符也是"数组消费者"，但**不能用裸 `'...'` 判断**：
 * 文本裁剪后面常跟字面量省略号 `{p.text.slice(0, 80)}...</span>` ⇒ 会被误判成列表截断。
 * 只认"紧跟标识符"的展开（`[...geo.roads]` / `{...obj}` / `f(...args)`）。
 */
const SPREAD_RE = new RegExp('(\\[|,|\\()\\s*\\.\\.\\.\\s*[A-Za-z_$]');

const LIST_LIKE_SKIP = [
  'String(',
  'escapeHtml(',
  'escapeHtmlAttr(',
  'pickStr(',
  "?? ''",
  '?? ""',
  "|| ''",
  '|| ""',
  '.split(',
  'notes',
  'Notes',
  '.join(',
  '.toFixed(',
  'padStart(',
];

/**
 * 默认豁免标记。**必须与 `audit_panel_truncation.mjs` 的 `MARKERS` 保持同口径** ——
 * B4795 只改了脚本那一份，库默认值漏了「…」/「共 」/「列前」，
 * 于是"直接调用库"的地方（锁、单元测试）会把已标注的判成未标注（B4800 复测时当场撞到）。
 */
export const EXEMPT_MARKERS = [
  'takeWithNote', 'truncNote', 'trunc-ok', 'visibleReadings', '共 ', '列前', '…',
  /**
   * B4801 —— 源码里常写成**转义形式** `"\u2026"`（JSX 里避免编码问题），
   * 只认 U+2026 字面量会把它们全判成未标注（`LifecyclePanel` 三处交叉校验行就是这样）。
   */
  '\\u2026',
  /**
   * B4815 —— **仓里已有的其它提示写法**（正则，取窄形状避免误伤）：
   * `等 5 项`（`xingjiaElements` 那行就是）、`另有 3 条`、`共 12 宫 / 5 对 / 8 个`。
   * 不写成立的裸 `等`：会命中"等到""等于"。
   */
  /**
   * B4815b —— **计数常常是表达式**（`等 ${a.length} 项`），只认 `\d+` 会漏掉这一类（本批实测 1/3 漏）。
   * 统一允许 `\d+` 或 `${…}`：
   *
   * B4816 —— **JSX 里的计数是 `{expr}`（没有 `$`）**：`等 {c.clauses.length} 条` 属于同一类
   * 「已给出总数」，但只认 `${…}` 会把它判成未标注（实测 1 处假阳性）。
   * 裸 `{…}` 要求**以标识符开头**（`{c.x}` / `{a.length}`），避免把 `{ }`、`{1+1}` 这类噪声算进来。
   */
  /等\s*(?:\d+|\$\{[^}]+\}|\{\s*[A-Za-z_$][^}]*\})\s*[项条个宫对人的]/,
  /另有\s*(?:\d+|\$\{[^}]+\}|\{\s*[A-Za-z_$][^}]*\})/,
  /共\s*(?:\d+|\$\{[^}]+\}|\{\s*[A-Za-z_$][^}]*\})\s*[条项个宫对人的对]/,
  /**
   * B4822 —— **`+N` 徽标**（`+{list.length - 3}`）也是"已给总数"的标准写法
   * （B4577 紫微宫内神煞、B4578 居家命卦都用它），但只认「共 N」会把它判成未标注。
   * 要求 `+` **紧跟**数字/表达式（**无空格**）—— 否则 `const n = len + 1` 这类算术式会被当成徽标
   * （锁 ② 反证当场抓到）。
   */
  /\+(?:\d+|\$\{[^}]+\}|\{\s*[A-Za-z_$])/,
];
/**
 * B4794 —— **窗口 6 太窄**：常见写法是
 * ```tsx
 * {list.slice(0, 8).map((x) => (
 *   <div>…</div>
 * ))}
 * {list.length > 8 && <div>…共 {list.length} 条断语</div>}
 * ```
 * 标注落在 slice 之后 **7–9 行** ⇒ 窗口 6 会把它判成"未标注"（实测 5 处假阳性）。
 * 实测 6→10 少 5 处、10→14 少 3 处、14→18 再少 2 处 ⇒ 取 **14**
 * （B4800 复测：典型写法是「列表 → 8–12 行后的 …另有 N 条」；18 已开始靠运气）。
 */
const WINDOW = 14;

/** 从一段源码里找出「未标注的列表截断」 */
export function findUnmarkedSlices(src, file = '(inline)', opts = {}) {
  const markers = opts.markers && opts.markers.length ? opts.markers : EXEMPT_MARKERS;
  const out = [];
  const lines = String(src ?? '').split('\n');
  const codeOnly = stripComments(lines);
  for (let i = 0; i < codeOnly.length; i++) {
    const line = codeOnly[i];
    const m = line.match(/\.slice\(\s*0\s*,\s*(\d+)\s*\)/);
    if (!m) continue;
    /**
     * B4747 —— **`.join(` 出现在 slice 之后，说明是"数组切片再拼串"，那是列表截断**（B4746 实测丢 6 条）。
     * 旧判据只要行内有 `.join(` 就跳过 ⇒ 这一类"摘要式建议"从来没被覆盖。
     * 反之 `String(x).slice(0,N)`（join 在前 / 无 join）才算文本裁剪。
     */
    const sliceAt = m.index ?? 0;
    /**
     * B4791 —— 区分「字符串裁剪」与「列表截断」，但**默认仍然算列表**（保守）：
     *  ① 结果被数组消费者接住（`.map/.join/…`）⇒ 列表截断；
     *  ② 接收者是**已知字符串字段**（time/date/title/label/…）⇒ 文本裁剪，跳过；
     *  ③ 其它（如 `const a = list.slice(0,3)` 跨行赋值）⇒ **仍算列表截断**（假阳性代价 < 漏报，B4574 口径）。
     */
    const afterSlice = line.slice(sliceAt + String(m[0]).length);
    const hasArrayConsumer = LIST_CONSUMERS.some((k) => afterSlice.includes(k)) || SPREAD_RE.test(afterSlice);
    const beforeSlice = line.slice(0, sliceAt);
    const isStringField = STRING_FIELD_RE.test(beforeSlice);
    if (!hasArrayConsumer && isStringField) continue;
    const joinAt = line.indexOf('.join(');
    const joinAfterSlice = joinAt > sliceAt;
    if (LIST_LIKE_SKIP.some((k) => line.includes(k) && !(k === '.join(' && joinAfterSlice))) continue;  // 文本裁剪
    const from = Math.max(0, i - WINDOW);
    const to = Math.min(codeOnly.length - 1, i + WINDOW);
    // 标注可能写在**注释里**（注释已被剥掉），所以豁免检查要同时看原文窗口
    const windowText = codeOnly.slice(from, to + 1).join('\n') + '\n' + lines.slice(from, to + 1).join('\n');
    /**
     * B4815 —— 标记现在可以是 **RegExp**。
     *
     * 现场：仓里已有的截断提示写法多种多样（`等 5 项` / `另有 3 条` / `共 12 宫`），
     * 用字面量只能一条条往表里添，缓一步就漏一种（本批实测：光"等 N 项"这一类就有 4 处被误报）。
     * 允许正则后可以写成**窄形状**（`等\d+项`），既不会像裸 `等` 那样误伤"等到"，也不用枚举。
     */
    if (markers.some((k) => (k instanceof RegExp ? k.test(windowText) : windowText.includes(k)))) continue;   // 已标注/显式豁免
    out.push({ file, line: i + 1, text: String(lines[i] ?? '').trim().slice(0, 140) });
  }
  return out;
}

/** 去掉 // 与 /* *\/ 注释（保留行数），避免注释里的示例被当成真代码 */
function stripComments(lines) {
  const res = [];
  let inBlock = false;
  for (const raw of lines) {
    let line = raw;
    if (inBlock) {
      const end = line.indexOf('*/');
      if (end === -1) { res.push(''); continue; }
      line = line.slice(end + 2);
      inBlock = false;
    }
    const b = line.indexOf('/*');
    if (b !== -1) {
      const end = line.indexOf('*/', b + 2);
      if (end === -1) { inBlock = true; line = line.slice(0, b); }
      else line = line.slice(0, b) + line.slice(end + 2);
    }
    const s = line.indexOf('//');
    if (s !== -1) line = line.slice(0, s);
    res.push(line);
  }
  return res;
}

/** 汇总：返回 `{ hits, byFile }` */
export function summarize(hits) {
  const byFile = {};
  for (const h of hits ?? []) byFile[h.file] = (byFile[h.file] ?? 0) + 1;
  return { total: (hits ?? []).length, byFile };
}
