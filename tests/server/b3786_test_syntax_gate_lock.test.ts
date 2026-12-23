/**
 * B3786 — 测试文件语法闸门
 *
 * 由来：B3785 迁移断言时把 `key === 'inferred'` 塞进单引号字符串里，两个测试文件语法错误；
 * `npx vitest run` 只显示 `Test Files 2 failed | Tests 4 passed` —— 一片绿里藏了两个整文件没跑。
 * `tsc --noEmit` 不管（tsconfig 排除 tests）。所以需要一条几秒钟、能自己失败的命令。
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const ROOT = process.cwd();

describe('B3786 测试文件语法闸门', () => {
  it('锁1：脚本存在且接进了 preflight（在 tsc 之前跑）', () => {
    expect(fs.existsSync(path.join(ROOT, 'scripts', 'check_test_syntax.mjs'))).toBe(true);
    const pre = fs.readFileSync(path.join(ROOT, 'scripts', 'preflight.mjs'), 'utf8');
    const iSyntax = pre.indexOf("check_test_syntax.mjs'");
    const iTsc = pre.indexOf("run('tsc --noEmit'");
    expect(iSyntax).toBeGreaterThan(0);
    expect(iTsc).toBeGreaterThan(iSyntax); // 语法快检必须排在 tsc 之前
  });

  it('锁2：真能失败——故意写坏一个文件，闸门必须 exit 1 并指出行号', () => {
    /**
     * B5135 —— 反证的坏文件**不再写进仓库树**（原来写 `tests/_tmp_b3786_probe_broken.test.ts`）。
     *
     * 实测代价：整片并行跑时 `b4923` 报
     *   `ENOENT: open 'tests\_tmp_b3786_probe_broken.test.ts'`
     * （它枚举到该文件、打开前被这里删掉）；同理它会污染 `audit:test-dirs` 的文件数统计。
     * 现：在系统临时目录里搭 `<tmp>/tests/`，用 `TEST_SYNTAX_ROOT` 指过去 —— 判据不变（扫 tests/**、坏必被抓）。
     */
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'b3786-syntax-'));
    const bad = path.join(tmpRoot, 'tests', '_tmp_b3786_probe_broken.test.ts');
    fs.mkdirSync(path.dirname(bad), { recursive: true });
    fs.writeFileSync(bad, "const bad = 'key === 'inferred'';\n", 'utf8');
    let exitCode = 0;
    let out = '';
    try {
      out = execFileSync(process.execPath, ['scripts/check_test_syntax.mjs', '--quiet'], {
        cwd: ROOT,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 300_000,
        env: { ...process.env, TEST_SYNTAX_ROOT: tmpRoot },
      });
    } catch (e) {
      exitCode = e.status ?? -1;
      out = `${e.stdout ?? ''}${e.stderr ?? ''}`;
    } finally {
      fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
    expect(exitCode).toBe(1);
    expect(out).toContain('_tmp_b3786_probe_broken.test.ts');
    expect(out).toContain('无法解析');
  }, 400_000);

  it('锁3：全仓测试文件当前全部可解析', () => {
    const out = execFileSync(process.execPath, ['scripts/check_test_syntax.mjs', '--quiet'], {
      cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 300_000,
    });
    expect(out).toMatch(/✓ test-syntax \d+ files/);
  }, 400_000);
});
