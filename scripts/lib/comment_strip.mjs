/**
 * **剥掉"整行注释"**（保持行号）—— 单一真源（B4879）
 *
 * 为什么需要：一堆闸门都是"扫源码找某种写法"（`require(`、`path.join(ROOT, …)`、
 * `expect(x).toBe(1)`、`slice(0, N)`…），而**注释里的同款写法会被误命中**。
 * 本仓已因此栽过至少 4 次：
 * - B4098：`not.toContain("DUP_BASELINE: '0'")` 被**注释里记录旧写法**命中；
 * - B4861：查 `FALLBACK_CMP_BASELINE || <数字>` 时命中模板串；
 * - B4878：**闸门抓到自己**（JSDoc 里的示例）；
 * - B4879：反证判据只要注释里写一句 `// 反证: expect(code).toBe(1)` 就能骗过。
 *
 *
 * ## B5029 普查结论（2026-11-24，先量再说该不该改）
 * 全仓**读 `src/`|`server/`|`scripts/` 源码做文本断言**的测试文件 **1,409 个**，其中**只有 10 个**用了本模块；
 * **否定式断言（`not.toContain` / `not.toMatch`）共 874 条 / 446 个文件，0 个剥注释**。
 * ⇒ **不做批量重构**：446 个文件、874 条断言，收益仅限"注释恰好含禁串"的少数情形，风险远大于收益。
 * ⇒ 规则改为**定向**：**新写的"抽取式"（正则抽 import/字段）或"否定式"（不许出现某串）断言必须剥**；
 *   老锁遇到假红再就地修（`b3472` / `b4202` / `b4098` 都是这样修的）。
 * 口径：
 * - **剥**：`//` 整行、块注释内部的 `*` 行、`/*` 与 `*` + `/` 行；
 * - **不剥**：行尾注释（`code(); // 说明`）—— 可能会有 URL（`https://`），剥了会截断代码；
 * - **保持行号**（逐行置空而不是删除），否则报错定位会全错。
 *
 * @param {string} text
 * @returns {string} 行数不变、注释行变空串的文本
 */
export function stripCommentLines(text) {
  const NL = String.fromCharCode(10);
  return String(text ?? '')
    .split(NL)
    .map((l) => {
      const t = l.trimStart();
      if (t.startsWith('//') || t.startsWith('*') || t.startsWith('/*') || t.startsWith('*/')) return '';
      return l;
    })
    .join(NL);
}

/**
 * **剥掉所有注释（状态机版）**—— 不碰字符串内容，**会改变长度/行号**。
 *
 * 与 `stripCommentLines` 的分工：
 * | 场景 | 用哪个 | 为什么 |
 * |---|---|---|
 * | 扫全文"有没有某种写法"（路径、`require(`、`expect(x)`） | **`stripComments`**（本函数） | 状态机最准：行尾注释、块注释、字符串里的 `//` 都处理对了 |
 * | 报错要**行号**（违规在第几行） | `stripCommentLines` | 逐行置空、行数不变 |
 *
 * 由来：B4880 盘点发现仓里**至少 7 处**"剥注释"实现、3 种写法
 * （逐行 `startsWith('*')` / 正则 `/^\s*(\*|\/\/|\/\*)/` / 状态机），
 * 其中两个 `export function stripComments` 是**最完整的（状态机）**，
 * 其余逐行版**漏掉行尾注释**（`code(); // 说明`）。按 B3923 收敛到这里。
 *
 * 注意：本文件**不能用 `String.fromCharCode(92)` 写反斜杠判断以外的转义** —— 见下方实现里的注释。
 *
 * @param {string} src
 * @returns {string}
 */
/**
 * B4931 —— **模板串里的 `${…}` 必须当"回到代码"处理**。
 *
 * 现场：`b4862` 有 `expect(src, \`${name} 未 import 真源\`).toContain(...)` ——
 * 旧状态机进了 `` ` `` 之后**只认下一个 `` ` `` 才退出**，而模板串里的 `${…}` 内部
 * 可能含**嵌套模板串/引号**；更糟的是 —— **`${…}` 后面的代码被整段当成字符串**，
 * 于是**该文件后续所有 `expect(...)` 都看不见**（实测 `expect(code)` 消失）。
 *
 * 修：模板串里遇到 `\${` 就**压栈进入表达式模式**（正常扫描代码/嵌套字符串），
 * 表达式里的 `}` 让栈回到模板串。栈支持任意嵌套（`` `a${`b${c}`}d` ``）。
 */
export function stripComments(src) {
  const BS = String.fromCharCode(92);
  const NL = String.fromCharCode(10);
  const DQ = String.fromCharCode(34);
  const SQ = String.fromCharCode(39);
  const BT = String.fromCharCode(96);
  const DOLLAR = String.fromCharCode(36);
  const OPEN = String.fromCharCode(123);   // {
  const CLOSE = String.fromCharCode(125);  // }
  let out = '';
  let i = 0;
  /** 栈顶是"当前的字符串/模板串定界符"；空 = 在代码里 */
  const stack = [];
  const s = String(src ?? '');
  const inTemplate = () => stack.length > 0 && stack[stack.length - 1] === BT;
  while (i < s.length) {
    const c = s[i];
    const n = s[i + 1];
    const top = stack[stack.length - 1];
    // ⚠️ `'{'` 是"模板串表达式层"的哨兵，**不是字符串定界符** —— 它要走代码分支（B4931b 实测）
    if (top && top !== OPEN) {
      // 在字符串/模板串里
      out += c;
      if (c === BS) { out += n ?? ''; i += 2; continue; }
      if (top === BT && c === DOLLAR && n === OPEN) { stack.push(OPEN); out += n; i += 2; continue; }
      if (c === top) { stack.pop(); }
      i += 1;
      continue;
    }
    // 在代码里（含模板串 ${…} 表达式内部）
    if (c === DQ || c === SQ || c === BT) { stack.push(c); out += c; i += 1; continue; }
    if (c === CLOSE && inTemplateStack(stack)) { stack.pop(); out += c; i += 1; continue; }
    if (c === '/' && n === '/') { while (i < s.length && s[i] !== NL) i += 1; continue; }
    if (c === '/' && n === '*') {
      i += 2;
      while (i < s.length && !(s[i] === '*' && s[i + 1] === '/')) i += 1;
      i += 2;
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

/** 栈里是否有"模板串表达式层的 `{`"（即当前代码处于 `${…}` 内） */
function inTemplateStack(stack) {
  return stack.length > 0 && stack[stack.length - 1] === String.fromCharCode(123);
}

/**
 * **抹掉字符串字面量的内容**（保留引号与行号）—— 单一真源（B4914）
 *
 * 为什么需要：`stripComments` 只剥注释，**字符串里出现的同形代码仍会被误命中**。
 * 本仓已栽过：
 * - B4913：`expect(SMOKE).toContain("spawn(process.execPath, …")` 被扫成"真 spawn"（两次修判据才干净）；
 * - B4878：反证样板写在模板串里被抓；
 * - B4861：查 `FALLBACK_CMP_BASELINE || <数字>` 时命中模板串。
 *
 * 口径：
 * - `'…'` / `"…"` / `` `…` `` 的内容替换为 **`__S__`**（保留首尾引号、保留换行）；
 * - 转义序列（`\'`、`\`、`\n`）整体消费，不提前闭合；
 * - **模板串里的 `${…}` 也一律抹掉**（保守：宁可少看见，也不要假命中）；
 * - 注释不处理（先用 `stripComments`，或按需组合）。
 *
 * **已知限制（B4915 实测，未修）**：在**行尾注释里含引号**的复杂文件上（例如
 * `b4862_palace_stars_single_source_lock.test.ts` 的 ``// 它认的是 `expect(<变量>).toBe(1)` ``），
 * 直接喂**原始源码**会因注释里的引号而错位 —— 所以调用方应**先 `stripComments`**（状态机版，
 * 它自己懂字符串边界）；但 `stripComments` **不保留行号**，所以"要行号"的判据只能用
 * `stripCommentLines`（只剥整行注释）—— 两者各有代价，**选哪个要看判据是否需要行号**。
 *
 * @param {string} src
 * @returns {string} 与输入等长之外的语义文本（行数不变）
 */
export function maskStringLiterals(src) {
  const BS = String.fromCharCode(92);
  const NL = String.fromCharCode(10);
  const DQ = String.fromCharCode(34);
  const SQ = String.fromCharCode(39);
  const BT = String.fromCharCode(96);
  const DOLLAR = String.fromCharCode(36);
  const OPEN = String.fromCharCode(123);
  const CLOSE = String.fromCharCode(125);
  const s = String(src ?? '');
  let out = '';
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (c === DQ || c === SQ || c === BT) {
      const q = c;
      out += q;
      i += 1;
      /**
       * B4932 —— **模板串里的 `${…}` 要原样保留**。
       *
       * B4931 修了 `stripComments`，但 `maskStringLiterals` **同一个 bug 还在**：
       * 进 `` ` `` 后一路抹到下一个 `` ` ``，把 `${…}` 里的**代码**（可能含引号）也抹掉，
       * 于是 `` `${a}` `` 后面的整段代码被吞（实测 `b4862` 的 `expect(code)` 消失）。
       *
       * 处置：模板串里遇到 `${` ⇒ **原样输出表达式**（含嵌套字符串/模板串），配对 `}` 后回到模板串。
       */
      let hasBody = false;
      let newlines = '';
      while (i < s.length) {
        const ch = s[i];
        if (ch === BS) { hasBody = true; i += 2; continue; }
        if (q === BT && ch === DOLLAR && s[i + 1] === OPEN) {
          // 进入 ${…} 表达式：原样透传（含内部字符串/嵌套模板串），按花括号深度找配对的 }
          out += (hasBody ? '__S__' : '') + newlines; hasBody = false; newlines = '';
          out += DOLLAR + OPEN;
          i += 2;
          let depth = 1;
          let inner = '';
          while (i < s.length && depth > 0) {
            const c2 = s[i];
            if (c2 === BS) { inner += c2 + (s[i + 1] ?? ''); i += 2; continue; }
            if (c2 === DQ || c2 === SQ || c2 === BT) {
              // 表达式内部也可能有字符串/模板串（粗略透传到同种引号）
              const q2 = c2; inner += q2; i += 1;
              while (i < s.length) {
                if (s[i] === BS) { inner += s[i] + (s[i + 1] ?? ''); i += 2; continue; }
                inner += s[i];
                if (s[i] === q2) { i += 1; break; }
                i += 1;
              }
              continue;
            }
            if (c2 === OPEN) depth += 1;
            else if (c2 === CLOSE) { depth -= 1; if (depth === 0) { i += 1; break; } }
            inner += c2;
            i += 1;
          }
          out += inner + CLOSE;
          continue;
        }
        if (ch === q) break;
        if (ch === NL) newlines += NL;   // 保留换行（行号/行数不漂移）
        else hasBody = true;
        i += 1;
      }
      out += (hasBody ? '__S__' : '') + newlines;
      if (i < s.length) { out += q; i += 1; }
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}
