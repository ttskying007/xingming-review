/**
 * B3599 锁（含 b/c 两条通道）：**Windows 上 SIGTERM 不可捕获 → 必须另有协作通道**
 *
 * 收尾过程记录（都是实测，不是推理）：
 *   1. B3599 装好 SIGTERM 优雅停机后，`stop:prod` **97ms 就退出、prod.log 里一行 `[shutdown]` 都没有**
 *      → 才确认：Windows 下 `process.kill(pid,'SIGTERM')` 是 TerminateProcess 模拟，**信号不可捕获**；
 *   2. 于是加 `POST /api/admin/shutdown`（ADMIN_TOKEN 守卫）——但生产**没配 ADMIN_TOKEN**，整条 admin 路由 404；
 *   3. 最终落到**哨兵文件**：`server/data/shutdown.request.json` 写 `{pid}`，进程每 500ms 看一眼，
 *      pid 是自己就删文件并优雅停机。零配置、跨平台、不新增网络攻击面（能写这文件的人本就能杀进程）。
 *
 * 实机验证（线上同一份 dist，pid 43296）：
 *   写 `{"pid":43296,…}` → 4s 内 `server/data/prod.log` 出现
 *   `[shutdown] 收到 restart:prod：停止接收新请求，等待在途请求完成（最多 12s）` + `在途请求已结束，进程退出`，
 *   哨兵文件被消费删除、端口关闭；`restart:prod` 日志显示「旧进程已优雅退出」。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import http from 'node:http';
import { startShutdownRequestWatcher } from '../../server/shutdown_ctl.ts';

const ROOT = process.cwd();
const STOP = fs.readFileSync(path.join(ROOT, 'scripts', 'stop_prod.mjs'), 'utf8');
const RESTART = fs.readFileSync(path.join(ROOT, 'scripts', 'restart_prod.mjs'), 'utf8');
const SERVER = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

describe('B3599c 停机请求哨兵文件', () => {
  it('锁1：pid 匹配 → 触发一次并删掉哨兵；pid 不匹配 → 不触发、文件保留', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'b3599c-'));
    const file = path.join(dir, 'shutdown.request.json');
    const hits: string[] = [];
    const stop = startShutdownRequestWatcher({ file, intervalMs: 20, onRequest: (r) => hits.push(r) });
    try {
      writeFileSync(file, JSON.stringify({ pid: process.pid + 12345, reason: 'other' }));
      await sleep(120);
      expect(hits).toEqual([]);                       // 别人的请求不动
      expect(fs.existsSync(file)).toBe(true);

      writeFileSync(file, JSON.stringify({ pid: process.pid, reason: 'unit-test' }));
      await sleep(160);
      expect(hits).toEqual(['unit-test']);            // 只触发一次
      expect(fs.existsSync(file)).toBe(false);        // 消费后删除（避免二次停机）
    } finally {
      stop();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('锁2：坏文件不得让进程产生异常（半截 JSON / 空文件）', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'b3599c2-'));
    const file = path.join(dir, 'shutdown.request.json');
    const hits: string[] = [];
    const stop = startShutdownRequestWatcher({ file, intervalMs: 20, onRequest: (r) => hits.push(r) });
    try {
      writeFileSync(file, '{"pid":');
      await sleep(80);
      writeFileSync(file, '');
      await sleep(80);
      expect(hits).toEqual([]);
    } finally {
      stop();
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('锁3：脚本顺序——哨兵优先，SIGTERM 只是兜底（Windows 上它就是硬杀）', () => {
    const stopSentinel = STOP.indexOf('writeShutdownRequest()');
    const stopSigterm = STOP.indexOf("process.kill(pid, 'SIGTERM')");
    expect(stopSentinel).toBeGreaterThan(-1);
    expect(stopSigterm).toBeGreaterThan(stopSentinel);
    expect(STOP).toContain('npm run start:prod');           // 停机后必须提醒怎么恢复（我今天留过一次空站点）

    const rs = RESTART.indexOf("reason: 'restart:prod'");
    const rSigterm = RESTART.indexOf("process.kill(pid, 'SIGTERM')");
    expect(rs).toBeGreaterThan(-1);
    expect(rSigterm).toBeGreaterThan(rs);
    expect(RESTART).toContain('旧进程已优雅退出');
  });

  it('锁4：server.ts 装了哨兵轮询，且路径是 server/data/shutdown.request.json', () => {
    expect(SERVER).toContain('startShutdownRequestWatcher');
    expect(SERVER).toContain("'shutdown.request.json'");
    expect(SERVER).toContain("registerShutdownController");
  });

  it('锁5：真跑——写哨兵后进程优雅退出并留下 [shutdown] 日志', async () => {
    const dir = mkdtempSync(path.join(tmpdir(), 'b3599c3-'));
    const logFile = path.join(dir, 'server.log');
    const logFd = fs.openSync(logFile, 'a');
    const port = 3194;
    const child = spawn(process.execPath, ['dist/server.cjs'], {
      cwd: ROOT,
      env: { ...process.env, PORT: String(port), NODE_ENV: 'production', SHUTDOWN_TIMEOUT_MS: '3000', PREWARM: '0', ERROR_LOG: '0' },
      stdio: ['ignore', logFd, logFd],
    });
    const alive = () => { try { process.kill(child.pid!, 0); return true; } catch { return false; } };
    const healthy = async () => {
      try { const r = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1500) }); return r.ok; } catch { return false; }
    };
    try {
      let up = false;
      for (let i = 0; i < 60; i++) { if (await healthy()) { up = true; break; } await sleep(300); }
      expect(up, '被测进程应能起来（否则本锁无意义）').toBe(true);

      writeFileSync(path.join(ROOT, 'server', 'data', 'shutdown.request.json'),
        JSON.stringify({ pid: child.pid, reason: 'lock-e2e', at: Date.now() }));

      let exited = false;
      for (let i = 0; i < 60; i++) { if (!alive()) { exited = true; break; } await sleep(250); }
      expect(exited, '哨兵文件应触发优雅退出').toBe(true);
      const text = fs.readFileSync(logFile, 'utf8');
      expect(text).toContain('[shutdown] 收到');
      expect(text).toContain('在途请求已结束');
      expect(await healthy()).toBe(false);              // 端口已释放
    } finally {
      try { if (alive()) process.kill(child.pid!, 'SIGKILL'); } catch { /* 已退出 */ }
      try { fs.closeSync(logFd); } catch { /* 忽略 */ }
      try { rmSync(path.join(ROOT, 'server', 'data', 'shutdown.request.json'), { force: true }); } catch { /* 忽略 */ }
      rmSync(dir, { recursive: true, force: true });
    }
  }, 120_000);
});

// 保持 http 引用（lint 友好：本文件只用 fetch，但全量 tsconfig 会检查未使用 import）
void http;
