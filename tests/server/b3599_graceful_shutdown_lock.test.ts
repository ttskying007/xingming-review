/**
 * B3599 锁：**优雅停机**——SIGTERM 不能把正在算的用户直接掐断
 *
 * 改前事实：`server.ts` 只有 `app.listen(...)`，**没有任何 SIGTERM/SIGINT 处理**。
 * `restart:prod`/`stop:prod` 发的正是 SIGTERM → Node 默认立即退出：
 * 正在算的一发 `/api/calculate`（实测 4–13s）直接断连、11MB 历史保存被打断、worker 被硬杀。
 * 也就是说**每次发布都在真实伤害当时的用户**，只是没人把"发布"和"用户报网络错误"联系起来。
 *
 * 锁的能力：
 *   1. 首次信号 → 停止接受新连接，**等在途请求跑完**才退出；
 *   2. 超过 timeout → 强制 `closeAllConnections` 并退出（否则卡住的连接会让部署挂住）；
 *   3. 第二次信号 → 立刻强制退出（运维着急时不必干等）；
 *   4. 退出前执行清理（终止 worker 池），清理失败也不阻断退出。
 */
import { describe, it, expect } from 'vitest';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { installGracefulShutdown } from '../../server/graceful.ts';

const ROOT = process.cwd();

describe('B3599 优雅停机', () => {
  it('锁1：首次信号先关监听、别急着退出；在途请求跑完后才 exit(0)', async () => {
    const exits: number[] = [];
    const logs: string[] = [];
    const fake = {
      closed: false,
      close(cb: (err?: Error) => void) { this.closed = true; setTimeout(() => cb(), 20); },
    };
    const c = installGracefulShutdown({
      server: fake, timeoutMs: 5000, exit: (n) => exits.push(n), log: (m) => logs.push(m),
      onShutdown: async () => { logs.push('cleanup'); },
    });
    await c.shutdown('SIGTERM');
    expect(fake.closed).toBe(true);
    expect(exits).toEqual([0]);
    expect(logs.some((l) => l.includes('停止接收新请求'))).toBe(true);
    expect(logs).toContain('cleanup');
    expect(c.isShuttingDown()).toBe(true);
  });

  it('锁2：第二次信号立刻强制退出（不等在途请求）', async () => {
    const exits: number[] = [];
    let closeCalls = 0;
    const fake = { close(_cb: (err?: Error) => void) { closeCalls += 1; /* 永不回调：模拟卡住的连接 */ }, closeAllConnections() { /* 记录即可 */ } };
    const c = installGracefulShutdown({ server: fake, timeoutMs: 60_000, exit: (n) => exits.push(n), log: () => {} });
    void c.shutdown('SIGTERM');           // 卡住在 close 回调上
    await new Promise((r) => setTimeout(r, 10));
    await c.shutdown('SIGTERM');          // 第二次 → 立即退
    expect(exits).toEqual([0]);
    expect(closeCalls).toBe(1);
  });

  it('锁3：超时兜底——没人再按第二次也必须能退出（否则部署挂住）', async () => {
    const exits: number[] = [];
    let forced = false;
    const fake = {
      close(_cb: (err?: Error) => void) { /* 永不回调 */ },
      closeAllConnections() { forced = true; },
    };
    installGracefulShutdown({ server: fake, timeoutMs: 30, exit: (n) => exits.push(n), log: () => {} })
      .shutdown('SIGTERM');
    await new Promise((r) => setTimeout(r, 120));
    expect(forced).toBe(true);
    expect(exits).toEqual([0]);
  });

  it('锁4：清理抛错不能阻断退出（磁盘/线程清理失败也要能停服务）', async () => {
    const exits: number[] = [];
    const fake = { close(cb: (err?: Error) => void) { cb(); } };
    const c = installGracefulShutdown({
      server: fake, timeoutMs: 1000, exit: (n) => exits.push(n), log: () => {},
      onShutdown: () => { throw new Error('cleanup boom'); },
    });
    await c.shutdown('SIGINT');
    expect(exits).toEqual([0]);
  });

  it('锁5：真 HTTP——在途请求确实被等完（不是靠"看起来优雅"）', async () => {
    const srv = http.createServer((req, res) => {
      if (req.url === '/slow') setTimeout(() => { res.writeHead(200); res.end('done'); }, 150);
      else { res.writeHead(200); res.end('fast'); }
    });
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    const port = (srv.address() as import('node:net').AddressInfo).port;
    const exits: number[] = [];
    const c = installGracefulShutdown({ server: srv, timeoutMs: 5000, exit: (n) => exits.push(n), log: () => {} });

    // 发起一个慢请求，然后立刻"停机"
    const pending = new Promise<string>((resolve, reject) => {
      const req = http.get({ host: '127.0.0.1', port, path: '/slow' }, (res) => {
        let b = ''; res.on('data', (d) => { b += d; }); res.on('end', () => resolve(b));
      });
      req.on('error', reject);
    });
    await new Promise((r) => setTimeout(r, 20));
    const shutdown = c.shutdown('SIGTERM');

    const body = await pending;                 // 若被硬断，这里会 reject（ECONNRESET）
    expect(body).toBe('done');
    await shutdown;
    expect(exits).toEqual([0]);

    // 停机后新连接必须被拒
    await expect(new Promise((resolve, reject) => {
      const req = http.get({ host: '127.0.0.1', port, path: '/fast' }, () => resolve('connected'));
      req.on('error', (e) => reject(e));
    })).rejects.toBeTruthy();
  });

  it('锁6：server.ts 真的装了（listen 之后安装 + 两个信号 + 清理 worker 池）', () => {
    const src = fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8');
    const listenIdx = src.indexOf('app.listen(PORT');
    const installIdx = src.indexOf('installShutdownHandlers();');
    expect(listenIdx).toBeGreaterThan(-1);
    expect(installIdx).toBeGreaterThan(listenIdx);      // 必须在 listen 之后（之前 httpServerRef 还是 null）
    expect(src).toContain("for (const sig of ['SIGTERM', 'SIGINT'] as const)");
    expect(src).toContain('onShutdown: async () => { await shutdownEnginePool(); }');
    expect(src).toContain('SHUTDOWN_TIMEOUT_MS');
  });
});
