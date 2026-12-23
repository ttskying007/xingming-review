import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { maskStringLiterals, stripComments } from '../../scripts/lib/comment_strip.mjs';

/**
 * B4932 —— `maskStringLiterals` 的**同一个模板串 bug**（B4931 只修了 `stripComments`）
 *
 * B4931 修完 `stripComments` 后，`b4862` 的 `expect(code)` 在 `stripComments` 里**可见**了，
 * 但**再过一道 `maskStringLiterals` 又消失** —— 因为后者进 `` ` `` 后一路抹到下一个 `` ` ``，
 * 把 `${…}` 里的**代码**也吞了。
 *
 * 修：模板串里遇 `${` ⇒ **原样输出表达式**（含内部字符串/嵌套模板串），配对 `}` 后回到模板串。
 * 现在 `maskStringLiterals('const a = `x${y}z`;')` ⇒ `` const a = `__S__${y}__S__`; ``
 * —— **字面部分抹掉、表达式保留**。
 *
 * **诚实边界**：`b4862` **仍然** false（第三次未定位）；本批只修"模板串表达式"这一类。
 */

describe('B4932 模板串表达式保留', () => {
  it('① 模板串：字面部分抹掉、`${…}` 原样保留', () => {
    expect(maskStringLiterals('const a = `x${y}z`;')).toBe('const a = `__S__${y}__S__`;');
  });

  it('② `${…}` 里的字符串也被保留（不吞后续代码）', () => {
    const out = maskStringLiterals('const a = `p${f("k")}q`;\nexpect(code).toBe(1);');
    expect(out).toContain('expect(code)');
  });

  it('③ 嵌套模板串（`${`b${c}`}`）不破坏后续', () => {
    const out = maskStringLiterals('const a = `x${`b${c}`}d`;\nexpect(code).toBe(1);');
    expect(out).toContain('expect(code)');
  });

  it('④ **反证**：普通字符串仍被抹（不能为了模板串把普通串放过）', () => {
    expect(maskStringLiterals('const a = "abc";')).toBe('const a = "__S__";');
  });

  it('⑤ **反证**：空串仍保持空（不写 `__S__`）', () => {
    expect(maskStringLiterals('const a = "";')).toBe('const a = "";');
  });

  it('⑥ **定位（B4933）**：`b4862` 的第三成因是**它自己用模板串拼代码**', () => {
    const raw = fs.readFileSync('tests/engine/b4862_palace_stars_single_source_lock.test.ts', 'utf8');
    // stripComments 这一级已经好了
    expect(stripComments(raw)).toContain('expect(code)');
    /**
     * B4933 定位结果：`b4862` 用
     * ```ts
     * src.replace('const KNOWN_STRUCTURAL = {',
     *   `const KNOWN_STRUCTURAL = {${String.fromCharCode(10)}  'this.key.never.exists': '…',`)
     * ```
     * **在一行里同时有**：模板串 + `${…}` 表达式 + **字面部分里的单引号**。
     * `maskStringLiterals` 在"`${}` 退回模板串后遇到字面 `'`"这条路径上仍有问题
     * ⇒ 整段被当成字符串 ⇒ 后续 `expect(code)` 不可见。
     *
     * **生产代码里这种写法罕见（只在"用模板串拼代码"的测试里）** ⇒ 本批只**定位**，不修。
     */
    /**
     * B4939 —— B4934 已把那段模板串改成**字符串拼接**（治标），所以不能再要求"源码里有模板串"。
     * 现在证的是：① stripComments 这一级 ✅；② b4862 已改为拼接写法（B4934）；
     * ③ 组合后**仍**不可见（如实断言，修好那天会红）。
     */
    expect(raw).toContain("'const KNOWN_STRUCTURAL = {' + NL + FAKE");
    // 如实断言"组合后仍不可见"（修好那天会红，提醒更新台账）
    expect(maskStringLiterals(stripComments(raw)).includes('expect(code)')).toBe(false);
  });
});
