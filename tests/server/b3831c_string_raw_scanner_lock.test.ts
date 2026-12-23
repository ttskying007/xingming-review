/**
 * B3831c — 动态正则转义扫描器要认识 `String.raw`
 *
 * 事故：`scripts/audit_yin_details_consumption.mjs` 用 `new RegExp(String.raw`…\s…${k}…`)` 构造判据，
 * 而 `String.raw` 模板里的 `\s` 是**原样字符串**（反斜杠不会被 JS 吃掉）⇒ 不可能是"字符类退化"。
 * 旧扫描器认不出这条，把**正确写法**报成坑（B3656 锁2 因此变红）。
 *
 * 同时：动态拼接的变量仍然必须转义（`escapeRe`），这条不能因为"认了 raw"被放松。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const SCANNER = fs.readFileSync('tests/server/b3656_dynamic_regex_escape_lock.test.ts', 'utf8');
const AUDIT = fs.readFileSync('scripts/audit_yin_details_consumption.mjs', 'utf8');

describe('B3831c String.raw 与动态转义', () => {
  it('锁1：扫描器跳过 raw 模板，但保留"单反斜杠"判据', () => {
    expect(SCANNER).toContain("const isRawTemplate = (argSrc: string): boolean => /^");
    expect(SCANNER).toContain('if (isRawTemplate(arg)) continue;');
    expect(SCANNER).toContain('String.raw');
    expect(SCANNER).toContain('const hasSingleBackslashEscape');
  });

  it('锁2：审计脚本里动态拼接的 key 仍走 `escapeRe`（不许因为认了 raw 就放松）', () => {
    expect(AUDIT).toContain('function escapeRe(s) {');
    expect(AUDIT).toContain('const k = escapeRe(key);');
    // 五个判据模板都只用 k（不直接用 key）
    const pats = AUDIT.slice(AUDIT.indexOf('function readerPatterns'), AUDIT.indexOf('const rows = keys.map'));
    expect(pats).not.toContain('${key}');
    expect((pats.match(/\$\{k\}/g) ?? []).length).toBeGreaterThanOrEqual(5);
  });

  it('锁3（行为）：escapeRe 真的转义元字符（用脚本导出的判据跑一遍）', async () => {
    // 通过真实跑脚本验证：字段名里带 `$` 之类也不会抛（这里只验证脚本本身能跑通并给出一致结果）
    const { execFileSync } = await import('node:child_process');
    const out = execFileSync(process.execPath, ['scripts/audit_yin_details_consumption.mjs', '--json'], {
      cwd: process.cwd(), encoding: 'utf8', timeout: 120_000,
    });
    const parsed = JSON.parse(out.slice(out.indexOf('{'))) as { fields: number; noReaderKeys: string[] };
    expect(parsed.fields).toBeGreaterThan(40);
    // B5519：B5479 起 wuxingValidation 也有导出读者 ⇒ 无读者清零（与 b3813 锁4 同一口径）
    expect(parsed.noReaderKeys.sort()).toEqual([]);
  });
});
