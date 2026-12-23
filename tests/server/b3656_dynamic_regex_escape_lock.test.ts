/**
 * B3656 锁：**动态正则不许靠"普通字符串里写 \s"**（B3655 的同类排查）
 *
 * 背景：B3655 查出阳宅复检探针的八方位恒 `null`，真因是一行
 *   `new RegExp(n + '\s*([+\-−]?\d+)')` —— `'\s'` 在普通字符串里就是字母 `s`，
 *   正则退化成 `生气s*([+-]?\d+)`，永远匹配不到。
 * 排查同类：`scripts/probe_yin_plain_dragon.mjs` 里还有 3 处，其中
 *   `new RegExp('平洋龙法[：:]([\s\S]{0,24})')` → 字符类退化成 `[sS]`，**几乎永远匹配不到**
 *   （这会让"平洋龙法"探针静默报"未找到"，属于同一类假阴性）。
 *
 * 本锁：扫描 `scripts/` `server/` `src/` 的 .mjs/.ts/.tsx，找出
 * **`new RegExp(...)` 参数里出现的单反斜杠转义类**（`\s \S \d \D \w \W \b`，反斜杠个数为奇数），
 * 要求零命中。正确写法是**正则字面量**或把反斜杠写两次（`'\\s'`）。
 * 自带正/负例（正例：坏的必须被抓；负例：`'\\s'` 与字面量不许被抓），否则这条锁没分辨力。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const SCAN_DIRS = ['scripts', 'server', 'src'];
const EXTS = new Set(['.mjs', '.ts', '.tsx']);
/** 明确允许的例外（附理由）；增补必须写清楚为什么不是坑 */
const ALLOW = new Set<string>([
  // 该文件本身就在"讲这个坑"，注释里出现坏写法是文档
  'scripts/lib/bazhai_parse.mjs',
  'tests/server/b3656_dynamic_regex_escape_lock.test.ts',
]);

const stripComments = (src: string): string => src
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/(^|[^:])\/\/[^\n]*/g, '$1 ');

/** 反斜杠个数是奇数 → 该转义在字符串里已被 JS 吃掉，字符类会退化 */
/**
 * B3831c：`String.raw` 模板里的 `\s` 是**原样字符串**（不会被 JS 吃掉反斜杠），
 * 所以它不可能是"字符类退化"。扫描器原先认不出这一点，把正确写法也报成坑
 * （`scripts/audit_yin_details_consumption.mjs` 就是这么被误报的）。
 */
const isRawTemplate = (argSrc: string): boolean => /^\s*String\.raw\s*`/.test(argSrc);

const hasSingleBackslashEscape = (argSrc: string): boolean => {
  const re = /(\\+)([sSdDwWb])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(argSrc)) !== null) {
    if (m[1].length % 2 === 1) return true;
  }
  return false;
};

/** 取 `new RegExp(` 之后的参数文本（按括号配对，够用即可） */
const regExpArgs = (src: string): string[] => {
  const out: string[] = [];
  let idx = 0;
  for (;;) {
    const at = src.indexOf('new RegExp(', idx);
    if (at < 0) break;
    let i = at + 'new RegExp('.length;
    let depth = 1;
    const start = i;
    let inStr: string | null = null;
    while (i < src.length && depth > 0) {
      const ch = src[i];
      if (inStr) {
        if (ch === '\\') { i += 2; continue; }
        if (ch === inStr) inStr = null;
      } else if (ch === '"' || ch === "'" || ch === '`') {
        inStr = ch;
      } else if (ch === '(') depth += 1;
      else if (ch === ')') depth -= 1;
      i += 1;
    }
    out.push(src.slice(start, i - 1));
    idx = i;
  }
  return out;
};

const walk = (dir: string): string[] => {
  const abs = path.join(ROOT, dir);
  const out: string[] = [];
  if (!fs.existsSync(abs)) return out;
  for (const ent of fs.readdirSync(abs, { withFileTypes: true })) {
    const full = path.join(abs, ent.name);
    if (ent.isDirectory()) {
      if (ent.name === 'node_modules' || ent.name === 'data') continue;
      out.push(...walk(path.join(dir, ent.name)));
    } else if (EXTS.has(path.extname(ent.name))) {
      out.push(full);
    }
  }
  return out;
};

describe('B3656 动态正则转义', () => {
  it('锁1（正例，自检）：坏写法必须被抓到，正确写法不许被抓', () => {
    expect(hasSingleBackslashEscape("n + '\\s*([+\\-]?\\d+)'")).toBe(true);       // 源文本里是单反斜杠
    expect(hasSingleBackslashEscape("'[sS]{0,24}'")).toBe(false);                // 已退化（无转义）不算坑
    expect(hasSingleBackslashEscape("'\\\\s*'")).toBe(false);                    // 双反斜杠 = 正确
    // 正则字面量根本不会被扫描器当作 `new RegExp(...)` 的参数（这才是「字面量安全」的正确驗证）
    const args = regExpArgs("const a = /x\\s+/; const b = new RegExp('\\\\s');");
    expect(args).toHaveLength(1);
    expect(hasSingleBackslashEscape(args[0])).toBe(false);
  });

  it('锁2：全仓脚本/服务端/前端零命中（同类坑已清）', () => {
    const offenders: string[] = [];
    for (const dir of SCAN_DIRS) {
      for (const file of walk(dir)) {
        const rel = path.relative(ROOT, file).replace(/\\/g, '/');
        if (ALLOW.has(rel)) continue;
        const src = stripComments(fs.readFileSync(file, 'utf8'));
        for (const arg of regExpArgs(src)) {
          if (isRawTemplate(arg)) continue;   // B3831c：raw 模板里的反斜杠不会被吃掉
          if (hasSingleBackslashEscape(arg)) {
            offenders.push(`${rel}: new RegExp(${arg.trim().slice(0, 80)}…)`);
            break;
          }
        }
      }
    }
    expect(offenders, `这些地方的正则字符类会退化：\n${offenders.join('\n')}`).toEqual([]);
  });

  it('锁3：B3655 的教训在共享解析器里以"正则字面量"固化（不许改回动态拼）', () => {
    const src = fs.readFileSync(path.join(ROOT, 'scripts', 'lib', 'bazhai_parse.mjs'), 'utf8');
    expect(src).toMatch(/生气:\s*\/生气\\s\*\(\[\+\\-−\]\?\\d\+\)\//);
    expect(src).not.toMatch(/new RegExp\('\\\\s/);
  });
});
