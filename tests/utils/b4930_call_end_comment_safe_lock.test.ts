import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { spawnCallEnd } from '../../scripts/lib/evidence_isolation_rules.mjs';

/**
 * B4930 —— **把 B4929 登记的"不修"修了**：行尾注释里的括号
 *
 * B4929 写：「行尾注释里的括号仍会被数进深度……修它要逐行剥行尾注释，
 * 属状态机改造，**收益 × 成本不划算** ⇒ 登记不修」。
 *
 * **那个成本估计错了**：`stripComments`（B4879 的状态机）对**单行**就是"删 `//` 之后"，
 * 且它**懂字符串边界**（`"http://x/y"` 里的 `//` 不会被剥）—— **不删行号、零改造**。
 *
 * 修后 4 类样本 4/4：行尾注释含 `(` / 含 `)` / URL 里的 `//` / 正常多行。
 */

describe('B4930 调用区间解析的注释安全', () => {
  it('① 行尾注释里的 `(` **不会**多算一层（B4929 认为修不了的那条）', () => {
    const lines = ['const r = execFileSync(x, ["a"], { // 说明(a', '});', ''];
    expect(spawnCallEnd(lines, 0)).toBe(1);
  });

  it('② 行尾注释里的 `)` **不会**提前结束', () => {
    const lines = ['const r = execFileSync(x, ["a"]) // 说明)', ''];
    expect(spawnCallEnd(lines, 0)).toBe(0);
  });

  it('③ **URL 里的 `//` 不被剥**（状态机懂字符串）', () => {
    const lines = ['const r = execFileSync(x, ["a"], { url: "http://a/b" });', ''];
    expect(spawnCallEnd(lines, 0)).toBe(0);
  });

  it('④ 正常多行写法不变（不过度修正）', () => {
    const lines = ['const r = execFileSync(', '  x,', '  ["a"],', '});'];
    expect(spawnCallEnd(lines, 0)).toBe(3);
  });

  it('⑤ 源码：顺序是 `maskStringLiterals(stripComments(...))`（**先剥注释再抹字符串**）', () => {
    const s = fs.readFileSync('scripts/lib/evidence_' + 'isolation_rules.mjs', 'utf8');
    const i = s.indexOf('export function spawnCallEnd');
    const body = s.slice(i, i + 1200);
    expect(body).toContain('maskStringLiterals(stripComments(lines[i]))');
    // 反证：顺序不许反（先抹字符串会把 `//` 之外的引号内容抹掉，但注释仍会留着括号）
    expect(body).not.toContain('stripComments(maskStringLiterals(lines[i]))');
  });

  it('⑥ 台账里 B4929 的"登记不修"已被 B4930 标注（结论不许悄悄过期）', () => {
    const s = fs.readFileSync('docs/问题发现台账.md', 'utf8');
    const i = s.indexOf('B4929 段末交接');
    expect(i).toBeGreaterThan(0);
    const around = s.slice(i, i + 3000);
    expect(around).toContain('B4930');
  });
});
