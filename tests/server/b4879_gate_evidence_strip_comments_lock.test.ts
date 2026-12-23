import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { stripCommentLines } from '../../scripts/lib/comment_strip.mjs';

/**
 * B4879 —— 反证判据**不剥注释** ⇒ 注释里写一句"反证 + expect"就能骗过闸门
 *
 * `audit_gate_evidence` 的反证判据是两级正则：
 * - 语境：`/反证|演练|drill|坏样例|压到/`
 * - 断言：`expect(x).toBe(1)` / `_BASELINE: '0'` / `PROBE_ASSERT fail`
 * 而它读的是**整份测试文件**（含注释）⇒ `// 反证: expect(code).toBe(1)` 就能过。
 *
 * 本批：
 * 1. **剥注释**（`stripCommentLines`，行号不变）；
 * 2. **抽成单一真源** —— 这是本仓第 4 个"剥注释"实现
 *    （B4098 `audit_duplicate_engine_functions` / B4861 `log_window_summary` /
 *     B4878 `check_out_path_usage` / B4879 本处），按 B3923 口径收敛到 `scripts/lib/comment_strip.mjs`。
 *
 * **负结论**：剥注释后仍是 **31/31 有反证** ⇒ 之前的反证**都在代码里**，没有靠注释蒙混的。
 */

const LIB = 'scripts/lib/comment_strip.mjs';
const NL = String.fromCharCode(10);

describe('B4879 剥注释单一真源', () => {
  it('① `stripCommentLines`：行注释 / 块注释内部 / 代码行（行号不变）', () => {
    const src = ['// 反证: expect(code).toBe(1)', ' * 同上（JSDoc 内部）', '   expect(code).toBe(1);', 'const a = 1; // 行尾注释保留'].join(NL);
    const out = stripCommentLines(src);
    expect(out.split(NL)).toHaveLength(src.split(NL).length);   // 行数不变
    expect(out.split(NL)[0]).toBe('');
    expect(out.split(NL)[1]).toBe('');
    expect(out).toContain('expect(code).toBe(1);');
    // 行尾注释**不剥**（里面可能有 URL）
    expect(out).toContain('// 行尾注释保留');
  });

  it('② **反证**：旧判据会被"只有注释"的文件骗过（剥后不再含断言）', () => {
    const onlyComments = ['// 反证: expect(code).toBe(1)', ' * 坏样例: expect(x).toBe(1)'].join(NL);
    expect(/expect\(/.test(onlyComments)).toBe(true);          // 旧读法：命中
    expect(/expect\(/.test(stripCommentLines(onlyComments))).toBe(false);  // 新读法：不命中
  });

  it('③ 4 处"剥注释"实现都收敛到 lib（不许各写一份）', () => {
    const users = [
      'scripts/audit_gate_evidence.mjs',
      'scripts/lib/check_out_path_usage.mjs',
    ];
    for (const f of users) {
      const src = fs.readFileSync(f, 'utf8');
      expect(src, `${f} 未 import 真源`).toContain('comment_strip.mjs');
      // 反证：不许再内联 `startsWith('//')` 那种复制
      expect(src, `${f} 仍有内联剥注释`).not.toContain("startsWith('//')");
    }
    // lib 自己当然有
    expect(fs.readFileSync(LIB, 'utf8')).toContain('export function stripCommentLines');
  });

  it('④ 负结论：`audit:gate-evidence --gate` 仍 31/31（反证都在代码里）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_gate_evidence.mjs', '--json'], {
      encoding: 'utf8', timeout: 300_000,
      env: { ...process.env, GATE_EVIDENCE_OUT: path.join(process.env.TEMP || '/tmp', `b4879_${process.pid}.json`) },
    });
    const d = JSON.parse(out.slice(out.indexOf('{')));
    expect(d.summary.gates).toBeGreaterThanOrEqual(31);
    expect(d.summary.noRefutation).toBe(0);
    expect(d.summary.noTest).toBe(0);
  });

  it('⑤ 落点闸门仍绿（它也改用了真源）', () => {
    execFileSync(process.execPath, ['scripts/audit_out_path_usage.mjs', '--gate'], { encoding: 'utf8', timeout: 240_000 });
  });
});
