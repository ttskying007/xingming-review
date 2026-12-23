import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

/**
 * B5012 —— **SCM 层钉死 `*.mjs` 为 LF**（B5011 的根因防复发）
 *
 * B5011 的现场：我把 `scripts/lib/surface_coverage.mjs` 写成 CRLF ⇒ 6 个测试 "0 test / SyntaxError"。
 * 但更麻烦的是**它会复发**：本仓 `core.autocrlf=true`，任何 `git checkout` 都会把 LF 转回 CRLF。
 * ⇒ 光有闸门（`audit:shebang-encoding`）不够，必须在 `.gitattributes` 里写 `*.mjs text eol=lf`。
 *
 * 本锁验证的是**机制**（不是文件内容）：
 * ① `.gitattributes` 里有这条规则；
 * ② `git check-attr` 对真实 .mjs 文件回报 `text: set` / `eol: lf`；
 * ③ **真做一次 checkout** 之后该文件仍是 LF（否则这条规则等于没写）。
 */

const F = 'scripts/lib/surface_coverage.mjs';

describe('B5012 .gitattributes 钉死 mjs 为 LF', () => {
  it('① 规则存在', () => {
    const s = fs.readFileSync('.gitattributes', 'utf8');
    expect(s).toMatch(/^\*\.mjs\s+text\s+eol=lf$/m);
  });

  it('② `git check-attr` 对真实文件回报 eol=lf（规则真的命中）', () => {
    const out = execFileSync('git', ['check-attr', 'eol', 'text', '--', F], { encoding: 'utf8' });
    expect(out).toContain('eol: lf');
    expect(out).toContain('text: set');
  });

  it('③ 反证（机制）：`git checkout -- <该文件>` 之后仍然是 LF', () => {
    execFileSync('git', ['checkout', '--', F], { encoding: 'utf8' });
    const buf = fs.readFileSync(F);
    expect(buf[0]).toBe(0x23);          // shebang 还在
    expect(buf.includes('\r\n')).toBe(false); // 且仍是 LF —— 这就是 .gitattributes 的作用
  });

  it('④ 闸门侧仍为 0 违规（两处口径一致）', () => {
    const out = execFileSync(process.execPath, ['scripts/audit_shebang_import_encoding.mjs', '--json'], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
    expect(JSON.parse(out).ok).toBe(true);
  });
});
