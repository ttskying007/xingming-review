/**
 * B5117 —— **审计覆盖面文档**：防止「重复劳动」与「以为没查过」
 *
 * 52 批之后最容易犯的两种错：
 * 1. 又去跑一遍 `audit_panel_truncation` / `audit_unused_exports`（那些已经是 0）；
 * 2. 以为某一类没查过，于是从零重建一套判据。
 *
 * `docs/审计覆盖面_20261126.md` 就是那张表。本锁保证三件事：
 * 1. 表里列的**命令都真实存在**（不然表就是编的）；
 * 2. 表里「已 0」的类，对应的脚本仍在（脚本被删了而表还说 0 = 假绿）；
 * 3. 表里「明确不做」的项都写了理由（不许出现空理由的“不做”）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const DOC = fs.readFileSync('docs/审计覆盖面_20261126.md', 'utf8');

/** 文档里出现的 `node scripts/xxx.mjs` 或 `npm run xxx` 命令 */
const scriptCmds = [...DOC.matchAll(/node (scripts\/[\w./-]+\.mjs)/g)].map((m) => m[1]);
const npmCmds = [...DOC.matchAll(/npm run ([\w:-]+)/g)].map((m) => m[1]);

describe('B5117 审计覆盖面文档', () => {
  it('① 文档里提到的脚本都真实存在（表不能编）', () => {
    const uniq = [...new Set(scriptCmds)];
    expect(uniq.length).toBeGreaterThanOrEqual(8);
    const missing = uniq.filter((p) => !fs.existsSync(p));
    expect(missing, `文档提到但不存在：${missing.join(', ')}`).toEqual([]);
  });

  it('② 文档提到的 npm script 都真实存在', () => {
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts?: Record<string, string> };
    const uniq = [...new Set(npmCmds)];
    expect(uniq.length).toBeGreaterThanOrEqual(2);
    const missing = uniq.filter((s) => !pkg.scripts?.[s]);
    expect(missing, `文档提到但 package.json 没有：${missing.join(', ')}`).toEqual([]);
  });

  it('③ 「已 0」的那几类，判据脚本仍在（脚本没了 ≠ 还是 0）', () => {
    for (const p of [
      'scripts/audit_panel_truncation.mjs',
      'scripts/audit_unused_exports.mjs',
      'scripts/audit_domain_fallbacks.mjs',
      'scripts/audit_lint_errors.mjs',
      'scripts/audit_ledger_todos.mjs',
      'scripts/check_evidence_isolation.mjs',
      'scripts/audit_test_dir_coverage.mjs',
    ]) {
      expect(fs.existsSync(p), `判据脚本缺失：${p}`).toBe(true);
      expect(DOC, `文档没列 ${p}`).toContain(p);
    }
  });

  it('④ 「明确不做」的每一项都必须带理由（不许空理由）', () => {
    const section = DOC.slice(DOC.indexOf('## 三、明确'), DOC.indexOf('## 四、'));
    const rows = section.split(String.fromCharCode(10)).filter((l) => l.startsWith('| ') && !l.startsWith('| 项') && !l.startsWith('|---'));
    expect(rows.length).toBeGreaterThanOrEqual(4);
    for (const r of rows) {
      const cells = r.split('|').map((c) => c.trim()).filter(Boolean);
      expect(cells.length, `行不完整：${r}`).toBeGreaterThanOrEqual(2);
      expect(cells[1].length, `“不做”却没写理由：${r}`).toBeGreaterThan(6);
    }
  });

  it('⑤ 文档不许把「外部阻塞」写成「代码问题」（521 必须点明需管理员）', () => {
    expect(DOC).toContain('521');
    expect(DOC).toContain('管理员');
    // 且要给出对照实验那条证据（否掉“出网坏了”的猜测）
    expect(DOC).toContain('cdn-cgi/trace');
  });

  /**
   * **B5150 起**：这张表的价值是"别重复劳动"，所以必须包含**本会话新增的接口扫描结论**，
   * 并且"`npm run audit:api-degenerate` 已 0"这种结论要能对上真实脚本。
   * 只锁**结论存在 + 命令存在**，不锁"每条都要更新"（那会变成每批必改文档的负担）。
   */
  it('④ 接口对抗面结论在表里（B5149/B5150）且命令可跑', () => {
    expect(DOC).toContain('退化输入');
    expect(DOC).toContain('正路');
    expect(DOC).toContain('audit:api-degenerate');
    const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8')) as { scripts?: Record<string, string> };
    expect(pkg.scripts?.['audit:api-degenerate']).toBeTruthy();
  });

  it('⑤ 「仍需外部输入」必须包含 AI 通道 0/8（这是当前最影响用户的一项）', () => {
    expect(DOC).toContain('AI 通道');
    expect(DOC).toContain('0/8');
    expect(DOC).toContain('check:llm-endpoints');
  });
});
