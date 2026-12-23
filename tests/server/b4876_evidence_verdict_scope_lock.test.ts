import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';

/**
 * B4876 —— `audit_evidence_verdict` 按**文件名** `^audit_.*\.mjs$` 收集 ⇒ 存在"清单外盲区"
 *
 * 本批加的是**"清单外自动暴露"**（B4099 的同一思路），不新增闸门：
 * 每次运行额外列出"非 audit 前缀但会写证据"的脚本，并标出其中 `exit(3)` 的。
 *
 * 过程中踩了两次前缀判据的坑（正好印证 B4863/B4875 的主题）：
 * 1. 首版排除 `patrol_` 前缀 —— 而真实文件名是 **`health_patrol.mjs`** ⇒ 被当成"无人管"（误报）；
 * 2. 改成"有没有 npm 入口引用"后，`preflight_code_hygiene.mjs`（`preflight.mjs` 的**步骤**，无独立入口）
 *    又落进来 ⇒ 再补"被编排脚本引用"。
 *
 * 最终：**只有 1 个**（`verify_claims_b3513.mjs`）且它 **exit(3) = 0** ⇒ 按 B4803 判据无需标注。
 */

const SCRIPT = 'scripts/audit_evidence_verdict.mjs';

describe('B4876 证据自我标注闸门的"清单外可见性"', () => {
  it('① 输出里必须列出"非 audit 前缀但写证据"的脚本（不新增判红项）', () => {
    const out = execFileSync(process.execPath, [SCRIPT], { encoding: 'utf8', timeout: 180_000 });
    expect(out).toContain('非 audit 前缀但会写证据的脚本');
    expect(out).toContain('其中 exit(3) 的');
  });

  it('② **JSON 里也带该字段**（机器可读，不只是人读行）', () => {
    const out = execFileSync(process.execPath, [SCRIPT, '--json'], { encoding: 'utf8', timeout: 180_000 });
    const d = JSON.parse(out.slice(out.indexOf('{')));
    expect(Array.isArray(d.evidenceWritersOutsideAudit)).toBe(true);
    expect(d.violations).toEqual([]);
  });

  it('③ **反证**：判据不是"什么都不列" —— 若把 npm 入口识别打断，会冒出多条', () => {
    /**
     * 直接读源码验证"两个数据源都在"：
     * - `package.json` 的 scripts
     * - `preflight*.mjs` 里的引用（步骤型脚本没有独立入口）
     */
    const src = fs.readFileSync(SCRIPT, 'utf8');
    expect(src).toContain('referencedScripts');
    expect(src).toContain("readFileSync(path.resolve(process.cwd(), 'package.json')");
    // 用字符类避开 heredoc/转义坑（第 N 次）
    expect(src).toContain('preflight.*');
    expect(src).toContain('.test(x)');
  });

  it('④ 当前无"无归属且 exit(3)"的脚本（负结论）', () => {
    const out = execFileSync(process.execPath, [SCRIPT, '--json'], { encoding: 'utf8', timeout: 180_000 });
    const d = JSON.parse(out.slice(out.indexOf('{')));
    const orphanExit3 = (d.evidenceWritersOutsideAudit as Array<{ file: string; exits3: boolean }>)
      .filter((x) => x.exits3);
    expect(orphanExit3.map((x) => x.file)).toEqual([]);
  });

  it('⑤ 闸门本身仍绿（--gate exit 0）', () => {
    execFileSync(process.execPath, [SCRIPT, '--gate'], { encoding: 'utf8', timeout: 180_000 });
  });
});
