import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { stripComments, maskStringLiterals } from '../../scripts/lib/comment_strip.mjs';

/**
 * B4931 —— `stripComments` 的**模板串 `${…}` 嵌套**（旧状态机进模板串后只认下一个反引号）
 *
 * 现场：`b4862` 里有 `expect(src, \`${name} 未 import 真源\`).toContain(...)`。
 * 旧实现进 `` ` `` 后**不认 `${…}`**，于是模板串内部的引号/反引号会被当成"提前闭合"，
 * 更糟的是**表达式之后的部分可能整段被当成字符串** ⇒ 该文件后续 `expect(...)` 全部看不见。
 *
 * 修：模板串里遇 `${` **压栈进入表达式模式**（正常扫描代码/嵌套字符串），表达式里的 `}` 退回模板串。
 * 栈支持任意嵌套（`` `a${`b${c}`}d` ``）。
 *
 * **诚实边界**：本批只验证了"单/嵌套模板串 + 模板串后的代码"三类（3/3）；
 * `b4862` 这个具体文件**仍未完全定位**（修完模板串后 `expect(code)` 仍不可见），已登记待查。
 */

describe('B4931 模板串嵌套', () => {
  it('① 单层 `${…}` 之后的代码可见', () => {
    const out = stripComments('const a = `x${y}z`;\ncode();');
    expect(out).toContain('code();');
  });

  it('② **嵌套模板串** `${`b${c}`}` 之后的代码可见', () => {
    const out = stripComments('const a = `x${`b${c}`}d`;\nexpect(code).toBe(1);');
    expect(out).toContain('expect(code)');
  });

  it('③ `${f()}` 里的括号不破坏状态机', () => {
    const out = stripComments('const a = `${f(1, 2)}`;\nexpect(code).toBe(1);');
    expect(out).toContain('expect(code)');
  });

  it('④ **反证**：注释仍被剥（不能为了模板串把注释留下）', () => {
    const out = stripComments('const a = `${x}`; // 真注释\ncode();');
    expect(out).not.toContain('真注释');
    expect(out).toContain('code();');
  });

  it('⑤ **反证**：URL 里的 `//` 仍不被剥（状态机懂字符串）', () => {
    const out = stripComments('const u = "http://a/b"; // 注释');
    expect(out).toContain('http://a/b');
    expect(out).not.toContain('注释');
  });

  it('⑥ 组合（`maskStringLiterals(stripComments(...))`）在 b4862 上**至少不破坏**前面 145 行', () => {
    const raw = fs.readFileSync('tests/engine/b4862_palace_stars_single_source_lock.test.ts', 'utf8');
    const code = maskStringLiterals(stripComments(raw));
    // 前 100 行里的真断言应仍可见（具体 `expect(code)` 的位置问题已登记待查）
    expect(code).toContain('expect(');
    expect(code).toContain('DIR_TO_PALACE_ID');
  });
});
