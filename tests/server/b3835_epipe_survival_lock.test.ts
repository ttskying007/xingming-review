/**
 * B3835 — **日志管道断了，服务不许跟着死**（EPIPE 不是业务崩溃）
 *
 * 事故证据：`server_errors-2026-10-27.jsonl` 里有一条 `[uncaughtException] EPIPE: broken pipe, write`
 * （pid 23228，经核对是我自己的探针进程被 kill 后继续写 stdout → 它当场退出）。
 * 但同一机制在生产上同样成立：本部署是 `nohup node dist/server.cjs > prod.log`，
 * 一旦该管道断开（轮转/磁盘满/父进程退出），**任何 console.log 都会抛 EPIPE** → exit(1) → **站点静默下线**（无守护进程）。
 *
 * 处置：①`uncaughtException` 里 EPIPE 只留痕不退出；②`process.stdout/stderr` 上就地接住 'error' 事件。
 * 本锁用**真实子进程 + 提前关闭读取端**验证：修复后子进程必须活到我让它主动退出。
 */
import { describe, it, expect } from 'vitest';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.cwd();

describe('B3835 日志管道断开不许拖死进程', () => {
  it('锁1（行为）：父进程提前关闭 stdout 读取端后，子进程仍跑完并自己退出 0', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3835-'));
    const alive = path.join(dir, 'alive.txt');
    const child = spawn(process.execPath, ['tests/fixtures/b3835/epipe_child.mjs'], {
      cwd: ROOT,
      env: { ...process.env, B3835_LOG_DIR: dir, B3835_ALIVE_FILE: alive },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let exited = false;
    const code = await new Promise<number | null>((resolve) => {
      child.on('exit', (c) => { exited = true; resolve(c); });
      // 读到第一块输出后**立刻销毁读取端** —— 子进程继续写就会 EPIPE
      child.stdout.once('data', () => {
        child.stdout.destroy();
        child.stderr.destroy();
      });
      setTimeout(() => { if (!exited) child.kill('SIGKILL'); }, 20_000);
    });
    expect(code).toBe(0);                       // 修复前：EPIPE → 非 0（或被杀）
    expect(fs.existsSync(alive)).toBe(true);    // 子进程确实活到了第 60 轮
    fs.rmSync(dir, { recursive: true, force: true });
  }, 40_000);

  it('锁1b（反证）：**不挂** EPIPE 处理时，同样场景必死（证明锁1 不是空转）', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'b3835neg-'));
    const alive = path.join(dir, 'alive.txt');
    const child = spawn(process.execPath, ['tests/fixtures/b3835/epipe_child_no_hook.mjs'], {
      cwd: ROOT,
      env: { ...process.env, B3835_ALIVE_FILE: alive },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let exited = false;
    const code = await new Promise<number | null>((resolve) => {
      child.on('exit', (c) => { exited = true; resolve(c); });
      child.stdout.once('data', () => { child.stdout.destroy(); child.stderr.destroy(); });
      setTimeout(() => { if (!exited) child.kill('SIGKILL'); }, 20_000);
    });
    expect(code).not.toBe(0);                  // 未捕获 EPIPE → 非 0
    expect(fs.existsSync(alive)).toBe(false);   // 没跑完
    fs.rmSync(dir, { recursive: true, force: true });
  }, 40_000);

  it("锁2（源码）：EPIPE 在 uncaughtException 与流 error 两处都被接住", () => {
    const src = fs.readFileSync('server/error_log.ts', 'utf8');
    expect(src).toContain("if (code === 'EPIPE') {");
    expect(src).toContain("appendServerError('[uncaughtException][EPIPE 已忽略]', err);");
    expect(src).toContain("stream.on('error',");
    expect(src).toContain('[EPIPE 已忽略]');
  });
});
