/**
 * B3618 锁：门禁脚本里 `.cmd` 必须经 shell 执行 —— 否则 **status=null 且没有任何输出**
 *
 * 实测：`npm run preflight` 在"vite build + server bundle"这一步 **0.0s 失败、日志只有空行**。
 * 根因：`execFileSync('npm.cmd', ['run','build'], { stdio: pipe })` —— Node 18.20+/20.12+ 的
 * 安全修复（CVE-2024-27980）要求 `.cmd`/`.bat` 必须 shell:true；否则进程根本没起来，
 * `e.status === null`、`e.stdout/e.stderr` 都是空串 → 门禁"失败但没有原因"。
 *
 * 锁四件事：①`.cmd`/`.bat` 在 win32 判需要 shell；②保留调用方其它选项；
 * ③spawn 层失败要换成可读原因；④`preflight.mjs` 真的用了它们（且构建步骤走的是 `npm run build`）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { needsShell, spawnOptionsFor, describeSpawnFailure } from '../../scripts/lib/spawn_rules.mjs';

const read = (p: string) => readFileSync(path.resolve(process.cwd(), p), 'utf8');

describe('B3618 门禁 spawn 规则', () => {
  it('锁1：.cmd/.bat 在 Windows 需要 shell，普通可执行文件不需要', () => {
    expect(needsShell('npm.cmd', 'win32')).toBe(true);
    expect(needsShell('build.bat', 'win32')).toBe(true);
    expect(needsShell('NPM.CMD', 'win32')).toBe(true);
    expect(needsShell('node.exe', 'win32')).toBe(false);
    expect(needsShell('npm', 'linux')).toBe(false);
    expect(needsShell('npm.cmd', 'linux')).toBe(false); // 非 Windows 上 .cmd 不存在，交给 ENOENT
  });

  it('锁2：spawnOptionsFor 保留调用方选项（encoding/stdio/timeout 不能被吞）', () => {
    const opts = spawnOptionsFor('npm.cmd', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 1000 }, 'win32');
    expect(opts.shell).toBe(true);
    expect(opts.encoding).toBe('utf8');
    expect(opts.timeout).toBe(1000);
    expect(opts.stdio).toEqual(['ignore', 'pipe', 'pipe']);
    expect(spawnOptionsFor('node.exe', { encoding: 'utf8' }, 'win32').shell).toBe(false);
  });

  it('锁3：spawn 层失败（status=null + 空输出）必须给出可读原因，而不是空字符串', () => {
    const msg = describeSpawnFailure({ status: null, signal: null, stdout: '', stderr: '' }, 'npm.cmd');
    expect(msg).toContain('进程根本没起来');
    expect(msg).toContain('shell');
    // 普通失败仍按退出码+输出
    const normal = describeSpawnFailure({ status: 1, stdout: 'out', stderr: 'boom' }, 'node');
    expect(normal).toContain('退出码 1');
    expect(normal).toContain('boom');
  });

  it('锁4：preflight 真的用了规则，且构建步骤是 `npm run build`', () => {
    const s = read('scripts/preflight.mjs');
    expect(s).toContain("import { spawnOptionsFor, describeSpawnFailure } from './lib/spawn_rules.mjs'");
    expect(s).toContain('spawnOptionsFor(cmd,');
    expect(s).toContain('describeSpawnFailure(e, cmd)');
    expect(s).toContain("run('vite build + server bundle', npmCmd, ['run', 'build']");
  });

  it('锁5（反证）：在本平台直接 execFileSync(.cmd) 确实失败——证明这条规则不是空谈', () => {
    if (process.platform !== 'win32') return; // 仅 Windows 有意义
    let failed = false;
    let status: number | null | undefined = 0;
    try {
      execFileSync('npm.cmd', ['--version'], { stdio: ['ignore', 'pipe', 'pipe'], timeout: 20000 });
    } catch (e) {
      failed = true;
      status = (e as { status?: number | null }).status;
    }
    expect(failed, 'Windows 上无 shell 的 .cmd 应失败（Node >= 18.20）').toBe(true);
    expect(status === null || status === undefined).toBe(true);
    // 加上 shell 就能跑通
    const out = execFileSync('npm.cmd', ['--version'], { encoding: 'utf8', shell: true, timeout: 20000 });
    expect(out.trim().length).toBeGreaterThan(0);
  });
});
