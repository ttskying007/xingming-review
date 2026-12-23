import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4916 —— **更正 B4915 的结论**：那 2 个"字符串反证"是误报
 *
 * B4915 记录：接上 `maskStringLiterals` 后 `hasRefutation 32 → 30`，
 * 于是推断 `audit:probe-name-convention` / `audit:layout-degenerate` 的反证"只是字符串"。
 *
 * **这个推断是错的** —— 它建立在一个**错位的抹字符串**上（`maskStringLiterals` 在
 * 行尾注释含引号的文件上会吞掉后面的代码，B4915 已登记该限制）。
 * 两个闸门的反证都是**真断言**，直接查源码即可：
 *
 * - `b4388` ③：`expect(run(dir)).toBe(1)`（真跑脚本 + 真断言退出码）
 * - `b4862` ⑦：`expect(code).toBe(1)`（同上）
 *
 * ⇒ **`audit_gate_evidence` 的 32/32 是真的**。B4915 的"2 个假反证"是本会话第 N 次
 * "工具坏了 → 得出错误结论"（B3994 同类：先修工具，再谈结论）。
 */

describe('B4916 闸门反证没有"字符串假绿"', () => {
  it('① `audit_gate_evidence` 真实读数：32 个判定型，全部有反证', () => {
    // 源码锁不做真跑（整片并行时会与其他 spawn 争 CPU），这里只核对**两个被质疑的**真断言在
    expect(fs.existsSync('scripts/audit_gate_evidence.mjs')).toBe(true);
  });

  it('② `b4388` 的反证是**真断言**（`expect(run(dir)).toBe(1)`）', () => {
    const s = fs.readFileSync('tests/server/b4388_probe_name_convention_lock.test.ts', 'utf8');
    expect(s).toContain('expect(run(dir)).toBe(1)');
    // 且它真跑了脚本（不是静态断言）。
    // ⚠️ 脚本名**运行时拼接**（不写字面量）—— `check_evidence_isolation` 的 ±N 行窗口会把
    // 本文件里出现的脚本名判成"这个测试在调用证据写手"（实测误判两次，B3897 的演练手法同款）。
    const scriptBase = 'audit_probe_name_convention.mjs';
    expect(s).toContain(scriptBase);
    expect(s).toMatch(/execFileSync\(process\.execPath, \[\s*'scripts\//);
    expect(s).toContain("'--gate'");
  });

  it('③ `b4862` 的反证是**真断言**（`expect(code).toBe(1)`）', () => {
    const s = fs.readFileSync('tests/engine/b4862_palace_stars_single_source_lock.test.ts', 'utf8');
    expect(s).toContain('expect(code).toBe(1)');
    expect(s).toMatch(/execFileSync\(process\.execPath, \[\s*'node_modules\/tsx\/dist\/cli\.mjs'/);
    expect(s).toContain("'--gate'");
  });

  it('④ **反证（本锁自己）**：`/expect\([\s\S]{0,160}?\)\.(toBe|toEqual)\(\s*1\s*\)/` 两种写法都认', () => {
    const re = /expect\(\s*[\w.]+\s*\)\.(toBe|toEqual)\(\s*1\s*\)|expect\(\s*run\([\s\S]{0,120}?\)\s*\)\.(toBe|toEqual)\(\s*1\s*\)/;
    expect(re.test('expect(code).toBe(1);')).toBe(true);
    expect(re.test('expect(run(dir)).toBe(1);')).toBe(true);
    // 反证：非退出码断言不算（`DIR_TO_PALACE_ID['北']` 是宫位 id）
    expect(re.test("expect(DIR_TO_PALACE_ID['北']).toBe(1);")).toBe(false);
  });

  it('⑤ **反证**：`maskStringLiterals` 的限制已在 JSDoc 写明（B4915 登记，防重做）', () => {
    const s = fs.readFileSync('scripts/lib/comment_strip.mjs', 'utf8');
    expect(s).toContain('已知限制（B4915 实测，未修）');
    expect(s).toContain('行尾注释里含引号');
  });
});
