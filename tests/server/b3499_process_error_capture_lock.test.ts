import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3499 — 进程级异常留痕（补 B3498 差距①）
 *
 * B3498 只捕获 `console.error`：路由里 `void asyncFn()` 抛错 / 定时器抛错走的是
 * `unhandledRejection` / `uncaughtException`，默认只打 stderr —— 而本项目的
 * `prod_server_err.log` 已停在 2026-08-22，等于没记。
 *
 * 实跑证据（子进程 + `ERROR_LOG_FILE` 指临时文件，命令见台账 875）：
 *   rejection 模式 → exit 0，日志 1 行 `[unhandledRejection] Error: boom-rejection-from-child`
 *   exception 模式 → exit 1，日志 1 行 `[uncaughtException] Error: boom-exception-from-child`
 * 即：只补证据，不改崩溃语义（uncaughtException 仍然退出，守护进程拉起）。
 */
const root = resolve(__dirname, '../..');
const EVIDENCE = resolve(root, 'docs/evidence/_tmp_b3499_process_errors.jsonl');

describe('B3499 进程级异常留痕', () => {
  it('锁1：模块导出 attachProcessErrorHandlers，且幂等', async () => {
    const mod = await import('../../server/error_log.ts');
    expect(typeof mod.attachProcessErrorHandlers).toBe('function');
    const first = mod.attachProcessErrorHandlers();
    const second = mod.attachProcessErrorHandlers();
    expect(second).toBe(false);       // 第二次不再重复挂
    expect(mod.__areProcessHandlersAttached()).toBe(true);
    expect(typeof first).toBe('boolean');
  });

  it('锁2：server.ts 启动时挂接（与 console.error 捕获并列）', () => {
    const src = readFileSync(resolve(root, 'server.ts'), 'utf8');
    expect(src).toContain('attachProcessErrorHandlers();');
    // 两者都要在 assertProductionConfig 之前（启动期错误也要能留痕）
    const idxConsole = src.indexOf('installConsoleErrorCapture();');
    const idxProc = src.indexOf('attachProcessErrorHandlers();');
    const idxAssert = src.indexOf('assertProductionConfig();');
    expect(idxConsole).toBeGreaterThan(0);
    expect(idxProc).toBeGreaterThan(idxConsole);
    expect(idxAssert).toBeGreaterThan(idxProc);
  });

  it('锁3：实跑证据在案——两类异常各留 1 行，且语义不同（rejection 不退出 / exception 退出）', () => {
    expect(existsSync(EVIDENCE)).toBe(true);
    const rows = readFileSync(EVIDENCE, 'utf8').trim().split('\n').filter(Boolean).map((l) => JSON.parse(l));
    expect(rows).toHaveLength(2);
    expect(rows[0].text).toBe('[unhandledRejection]');
    expect(rows[0].extra).toContain('boom-rejection-from-child');
    expect(rows[1].text).toBe('[uncaughtException]');
    expect(rows[1].extra).toContain('boom-exception-from-child');
  });

  it('锁4：uncaughtException 处理里保留退出语义（不得悄悄吞掉崩溃）', () => {
    const src = readFileSync(resolve(root, 'server/error_log.ts'), 'utf8');
    const start = src.indexOf("process.on('uncaughtException'");
    const end = src.indexOf("for (const [name, stream]", start);   // B3835 之后这里多了 stdout/stderr 挂接
    const seg = src.slice(start, end > start ? end : start + 900);
    // B3835：EPIPE 走"只留痕不退出"（日志管道故障不是业务崩溃），**其它异常仍必须退出**
    expect(seg).toContain("if (code === 'EPIPE') {");
    expect(seg).toContain('process.exitCode = 1;');
    expect(seg).toContain('process.exit(1)');
  });
});
