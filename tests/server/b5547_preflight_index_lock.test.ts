/** B5547 —— 新增 preflight 子项必须在审计覆盖面文档有索引（工具在跑、文档没写 = 找不到） */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const doc = fs.readFileSync('docs/审计覆盖面_20261126.md', 'utf8');
const hygiene = fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8');

const ITEMS = [
  ['显示层 NaN 风险', 'scripts/audit_display_nan_risks.mjs'],
  ['阳宅导出覆盖', 'scripts/audit_yang_export_coverage.mjs'],
  ['阴宅导出字段覆盖', 'scripts/audit_yin_export_key_coverage.mjs'],
  ['紫微几何恒等式', 'scripts/oracle/check_ziwei_geometry.mjs'],
] as const;

describe('B5547 preflight 子项索引', () => {
  for (const [name, script] of ITEMS) {
    it(`${name}：文档与 preflight 都引用 ${script}`, () => {
      expect(doc).toContain(script);
      expect(hygiene).toContain(script);
    });
  }
  it('oracle 说明文档被索引', () => {
    expect(doc).toContain('docs/oracle对拍说明_20261205.md');
    expect(fs.existsSync('docs/oracle对拍说明_20261205.md')).toBe(true);
  });
});
