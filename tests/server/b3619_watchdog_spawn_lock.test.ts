/**
 * B3619 锁：**看门狗的重启通道必须真的能起来**（同一个 `.cmd` 坑）
 *
 * B3618 修了 `preflight` 的 `.cmd` 无 shell 问题；同一批代码里 `prod_watchdog.mjs` 的
 * `restartProd()` 是**一模一样**的写法：
 *   `execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['run','restart:prod'], …)`
 * → Windows 上进程根本没起来（status=null、无输出）→ 看门狗永远"重启失败"，
 *   而且失败原因被 `e.message` 抹成一句 RNAME，装到机器上等于白装。
 *
 * 锁四件事：①走统一 `runNpm()`（内部用 spawnOptionsFor）；②失败用 describeSpawnFailure；
 * ③有 `--selftest-spawn` 自检入口；④**真跑一次**自检，必须 spawnOk=true（不是只断言字符串）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';

const read = (p: string) => readFileSync(path.resolve(process.cwd(), p), 'utf8');
const SRC = read('scripts/prod_watchdog.mjs');

describe('B3619 看门狗重启通道', () => {
  it('锁1：统一走 runNpm + spawnOptionsFor，且不再有裸 .cmd 调用', () => {
    expect(SRC).toContain("import { spawnOptionsFor, describeSpawnFailure } from './lib/spawn_rules.mjs'");
    expect(SRC).toContain('function runNpm(');
    expect(SRC).toContain('spawnOptionsFor(cmd,');
    expect(SRC).toContain('return runNpm([\'run\', \'restart:prod\'])');
    // 反证：不得再出现"直接 execFileSync(npm.cmd, ...)"的旧写法
    expect(SRC).not.toMatch(/execFileSync\(process\.platform === 'win32' \? 'npm\.cmd' : 'npm', \['run', 'restart:prod'\]/);
  });

  it('锁2：失败必须给出可读原因（而不是只有 e.message）', () => {
    expect(SRC).toContain('describeSpawnFailure(e, cmd)');
    expect(SRC).not.toContain('`${e?.message ?? e}`.slice(-400)');
  });

  it('锁3：有 --selftest-spawn 自检入口', () => {
    expect(SRC).toContain("process.argv.includes('--selftest-spawn')");
    expect(SRC).toContain('spawnOk');
  });

  it('锁4：真跑自检 —— spawnOk 必须为 true（证明重启通道在本机可用）', () => {
    const out = execFileSync(process.execPath, ['scripts/prod_watchdog.mjs', '--selftest-spawn'], {
      encoding: 'utf8', timeout: 120_000, stdio: ['ignore', 'pipe', 'pipe'],
    });
    const j = JSON.parse(out.trim());
    expect(j.spawnOk).toBe(true);
    expect(String(j.out).length).toBeGreaterThan(0);
  });
});
