/**
 * B3710 锁：**构建输入没提交就不许 build**（默认阻断，可显式放行）
 *
 * 由来：这一晚踩了**五次**同一个坑（B3698b / B3708 / B3709 …）：
 * 改完代码先 build、后提交 → buildId 记的是旧 HEAD → `verify:prod` 判"跑的不是当前代码"（5/6），
 * 而产物内容其实是对的。`build_all.mjs` 每次都准确打印了警告——**人连续忽略同一行警告**，
 * 所以提醒不够，必须让它自己失败。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';   // B5143 续：剥注释后再反向断言

const SCRIPT = path.join(process.cwd(), 'scripts', 'build_all.mjs');
const src = () => fs.readFileSync(SCRIPT, 'utf8');

describe('B3710 脏构建阻断', () => {
  it('锁1：默认阻断（未设 ALLOW_DIRTY_BUILD 时 process.exit(1)）', () => {
    const s = src();
    expect(s).toContain("process.env.ALLOW_DIRTY_BUILD !== '1'");
    expect(s).toContain('process.exit(1)');
    expect(s).toContain('已阻断');
  });

  it('锁2：显式放行时继续，并打上 -dirty 标记（自证不会认它是当前代码）', () => {
    const s = src();
    expect(s).toContain('ALLOW_DIRTY_BUILD=1 → 继续构建');
    expect(s).toContain('-dirty');
  });

  it('锁3：**行为锁**——真让一处构建输入变脏，build 必须失败（不是只打印）', () => {
    const target = path.join(process.cwd(), 'server', 'health_extra.ts');
    const before = fs.readFileSync(target, 'utf8');
    try {
      fs.writeFileSync(target, before + '\n', 'utf8');
      let code = 0;
      try {
        execFileSync(process.execPath, [SCRIPT], { stdio: 'pipe', timeout: 60_000 });
      } catch (e) {
        code = (e as { status?: number }).status ?? 1;
      }
      expect(code).not.toBe(0);
    } finally {
      fs.writeFileSync(target, before, 'utf8');
    }
  });

  it('锁4：判定只认构建输入（docs/AGENTS 之类的脏不该阻断）', () => {
    const lines = src().split(String.fromCharCode(10));
    /**
     * **B5143 续**：B5138 把"构建输入"正则抽到 `scripts/lib/build_inputs.mjs`，
     * `build_all.mjs` 现在只写 `const codeDirty = codeDirtyLines(...)` ——
     * 所以"只认构建输入、不认 docs"这条判据要**到真源里看**（并钉住 build_all 确实引用它）。
     */
    const line = lines.find((l) => l.includes('codeDirty =')) ?? '';
    expect(line).toContain('codeDirtyLines(');
    const lib = fs.readFileSync(path.join(process.cwd(), 'scripts', 'lib', 'build_inputs.mjs'), 'utf8');
    const libCode = String(stripComments(lib));
    expect(libCode).toContain('server');
    expect(libCode).toContain('package');
    expect(libCode).not.toContain('docs');
    expect(libCode).not.toContain('tests');
  });
});
