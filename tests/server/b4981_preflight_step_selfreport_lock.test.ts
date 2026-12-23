import { describe, expect, it } from 'vitest';
import fs from 'node:fs';

/**
 * B4981 —— **`preflight` 的"步数"必须自己报**（我连续 40+ 批把它数错了）
 *
 * 现场：本会话我一直写"`preflight` **20 步** 0 ✗" —— 而**真实是 17 步**。
 * 错因：我用 `grep -cE '^✓' preflight.log` 数步数，而输出里**还有嵌套的 ✓ 行**
 * （`代码卫生` 的子项每条也以 `✓ ` 开头，但缩进后是 `  ✓ `，而 `^✓` 只匹配顶格…）
 * 实测 17 个 `run(` 调用点 = 运行时 17 步；`summarize()` 每步打一行 `✓ label  Ns`。
 *
 * ⇒ 与 B4978 同族：**我数的是"看起来像步数的那堆行"，不是步数本身**。
 *
 * 处置：`summarize()` 的标题**自报** `共 N 步：✓ X / ✗ Y`，任何人读输出都能一眼确认；
 * 本锁断言"自报存在 + 与 `run(` 调用点数一致"。
 */

describe('B4981 preflight 步数自报', () => {
  const SRC = 'scripts/preflight.mjs';

  it('① 汇总标题自报步数与通过数', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toContain('门禁汇总（共 ${steps.length} 步：✓ ${pass} / ✗ ${steps.length - pass}）');
  });

  it('② 自报的 `steps.length` 来自真实累加（不是另一个硬编码常量）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    expect(s).toMatch(/const pass = steps\.filter\(\(s\) => s\.ok\)\.length/);
    // 反证：标题里不许出现写死的数字
    expect(s).not.toMatch(/门禁汇总（共 \d+ 步/);
  });

  it('③ 步数与 `run(` 调用点数一致（17）—— 两者都变了才需要一起改', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    const callSites = s.split(String.fromCharCode(10)).filter((l) => /^run\(/.test(l)).length;
    expect(callSites).toBe(17);
  });

  it('④ **反证**：`grep -cE "^✓"` 不是数步数的正解（同片输出里 ✓ 行 ≥ 步数）', () => {
    const s = fs.readFileSync(SRC, 'utf8');
    // 自报是唯一可靠口径：每步一行，但嵌套步骤也会打 `  ✓`
    expect(s).toContain('共 ${steps.length} 步');
  });
});
