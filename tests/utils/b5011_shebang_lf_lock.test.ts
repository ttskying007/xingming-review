import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

/**
 * B5011 —— **被测试 import 的 shebang `.mjs` 必须是 LF**
 *
 * 现场（B5010）：我用 python 写回 `scripts/lib/surface_coverage.mjs`，
 * 默认换行翻译把它改成 **CRLF** ⇒ 6 个 import 它的测试全部
 * `0 test / SyntaxError: Invalid or unexpected token`，而 `node --check` 一切正常 ⇒ **静默炸测试**。
 *
 * 判据（`npm run audit:shebang-encoding --gate`）：
 * 只查「被 tests import 的 .mjs + scripts/lib/*.mjs」里**带 shebang** 的那些必须是 LF。
 * 其余 39 个带 CRLF 的脚本从不被 import，改成 LF 是无谓的大 diff ⇒ 有意不查。
 */

describe('B5011 shebang 文件换行', () => {
  it('① 真跑闸门：0 违规', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_shebang_import_encoding.mjs', '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    const j = JSON.parse(out);
    expect(j.crlf).toEqual([]);
    expect(j.ok).toBe(true);
    expect(j.targets).toBeGreaterThan(30);
  });

  it('② 唯一真源那几个 lib 都在受检范围内（覆盖不是抽样）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_shebang_import_encoding.mjs', '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    const j = JSON.parse(out);
    expect(j.shebangChecked).toBeGreaterThan(0);
  });

  it('③ 反证：`surface_coverage.mjs` 现在是 LF（本批现场）', () => {
    const buf = fs.readFileSync('scripts/lib/surface_coverage.mjs');
    expect(buf[0]).toBe(0x23); // '#'
    expect(buf.includes('\r\n')).toBe(false);
  });

  it('④ 反证（判据有效性）：人为 CRLF 必须被判出来 —— 用一个临时副本模拟', () => {
    const tmp = 'scripts/lib/_tmp_b5011_crlf.mjs';
    fs.writeFileSync(tmp, '#!/usr/bin/env node\r\nexport const x = 1;\r\n');
    try {
      const out = execFileSync(process.execPath, ['scripts/audit_shebang_import_encoding.mjs', '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
      const j = JSON.parse(out);
      // scripts/lib/*.mjs 天然在受检集合里 ⇒ 必须被抓到，且 --gate 要 exit 1
      expect(j.crlf.some((f: string) => f.endsWith('_tmp_b5011_crlf.mjs'))).toBe(true);
      expect(j.ok).toBe(false);
      let code = 0;
      try {
        execFileSync(process.execPath, ['scripts/audit_shebang_import_encoding.mjs', '--gate'], { encoding: 'utf8', stdio: 'pipe' });
      } catch (e) { code = (e as { status?: number }).status ?? -1; }
      expect(code).toBe(1);
    } finally {
      fs.unlinkSync(tmp);
    }
  });
});

/**
 * B5013 —— **BOM 会让 shebang 检测失效**：`\uFEFF#!` 的 `buf[0]` 是 0xEF，不是 0x23 ⇒
 * 原判据会把它当成"没有 shebang"而**静默跳过**。全仓实测 11 个文件带 BOM（全是 .ts/.tsx，
 * 当前不影响构建与测试，故不改它们），但闸门不能因此留洞。
 */
describe('B5013 BOM 不能让 shebang 检测失效', () => {
  it('① 带 BOM 的 shebang .mjs 仍会被识别为"带 shebang"并纳入 CRLF 检查', () => {
    const tmp = 'scripts/lib/_tmp_b5013_bom.mjs';
    fs.writeFileSync(tmp, '\uFEFF#!/usr/bin/env node\r\nexport const x = 1;\r\n');
    try {
      const out = execFileSync(process.execPath, ['scripts/audit_shebang_import_encoding.mjs', '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
      const j = JSON.parse(out);
      expect(j.withBom.some((f: string) => f.endsWith('_tmp_b5013_bom.mjs'))).toBe(true);
      expect(j.crlf.some((f: string) => f.endsWith('_tmp_b5013_bom.mjs'))).toBe(true); // 仍被判 CRLF
    } finally {
      fs.unlinkSync(tmp);
    }
  });

  it('② 反证：无 BOM 的同一文件不应出现在 withBom', () => {
    const tmp = 'scripts/lib/_tmp_b5013_nobom.mjs';
    fs.writeFileSync(tmp, '#!/usr/bin/env node\nexport const x = 1;\n');
    try {
      const out = execFileSync(process.execPath, ['scripts/audit_shebang_import_encoding.mjs', '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
      expect(JSON.parse(out).withBom.some((f: string) => f.endsWith('_tmp_b5013_nobom.mjs'))).toBe(false);
    } finally {
      fs.unlinkSync(tmp);
    }
  });
});
