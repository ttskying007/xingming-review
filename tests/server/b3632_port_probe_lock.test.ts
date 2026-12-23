/**
 * B3632 锁：**「端口上有没有进程在听」必须连接优先**（bind 0.0.0.0 会漏判 IPv6-only 监听）
 *
 * 怎么发现的：B3631 之后跑整域串行回归，`b3589` 锁2 假红（`restart:prod` 该拒绝却 exit 0），
 * 报 `⚠ 构建产物陈旧，但端口 52831 上**没有进程在监听**（站点下线中）`——而测试刚刚**连上过**那个端口。
 * 逐条查下去：
 *   · `portListening()` 只做 `net.createServer().listen(port, '0.0.0.0')`，靠 `EADDRINUSE` 判定"有人在听"；
 *   · 本平台（Windows）`::` 与 `0.0.0.0` **可以并存**，实测：假进程 `listen(0)` 落在 `::` 上，
 *     此时 `bind 0.0.0.0:port` **成功**，`connect 127.0.0.1:port` **成功** —— bind 判据假阴性。
 * 危害方向要说清：假阴性 = 明明站点在服务，闸门却认为"站点已下线" → **允许在陈旧构建上动手**，
 * 正是 B3613 想避免的方向。所以改成「连接优先（127.0.0.1 / ::1） + bind 兜底」，并下沉共享。
 *
 * 另修 b3629 锁2 自身的脆性：它用裸 TCP `sock.end('ok')`（不是合法 HTTP 响应），`fetch` 会一直等响应头
 * → 串行整域偶发 60s 超时。改用真 HTTP 服务 + 5s 超时。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import http from 'node:http';
import type { AddressInfo } from 'node:net';

const ROOT = process.cwd();
const { portListening } = await import('../../scripts/lib/prod_check_rules.mjs');
const START = fs.readFileSync(path.join(ROOT, 'scripts', 'start_prod.mjs'), 'utf8');
const RESTART = fs.readFileSync(path.join(ROOT, 'scripts', 'restart_prod.mjs'), 'utf8');

const listen = (srv: net.Server | http.Server, host?: string) =>
  new Promise<number>((r) => srv.listen(0, host as string, () => r((srv.address() as AddressInfo).port)));
const close = (srv: net.Server | http.Server) => new Promise<void>((r) => srv.close(() => r()));

describe('B3632 端口探测（连接优先）', () => {
  it('锁1：IPv4 通配监听 → 判为"在听"', async () => {
    const srv = net.createServer(() => { /* 不响应 */ });
    const port = await listen(srv, '0.0.0.0');
    try {
      expect(await portListening(port, { timeoutMs: 400 })).toBe(true);
    } finally { await close(srv); }
  });

  it('锁2：**IPv6 通配 `::` 监听 → 也必须判为"在听"**（原 bind 判据在这里假阴性）', async () => {
    const srv = net.createServer(() => { /* 不响应 */ });
    const port = await listen(srv, '::');
    try {
      // 反证：这条路径下 bind 0.0.0.0 在 Windows 上会成功（也就是老判据会说"没人听"）
      const bindFree = await new Promise<boolean>((res) => {
        const probe = net.createServer();
        probe.once('error', (e: NodeJS.ErrnoException) => res(e.code !== 'EADDRINUSE'));
        probe.once('listening', () => probe.close(() => res(true)));
        probe.listen(port, '0.0.0.0');
      });
      if (bindFree) {
        // 只有在"老判据确实会判错"的平台上，这条断言才有分辨力
        expect(await portListening(port, { timeoutMs: 400 })).toBe(true);
      } else {
        expect(await portListening(port, { timeoutMs: 400 })).toBe(true);
      }
    } finally { await close(srv); }
  });

  it('锁3：127.0.0.1 专属监听 → 判为"在听"', async () => {
    const srv = net.createServer(() => { /* 不响应 */ });
    const port = await listen(srv, '127.0.0.1');
    try {
      expect(await portListening(port, { timeoutMs: 400 })).toBe(true);
    } finally { await close(srv); }
  });

  it('锁4（反证）：没人听的端口必须判 false——不许一律返回 true', async () => {
    const srv = net.createServer();
    const port = await listen(srv, '0.0.0.0');
    await close(srv);
    expect(await portListening(port, { timeoutMs: 400 })).toBe(false);
  });

  it('锁5：HTTP 服务（真实形态）→ 判为"在听"', async () => {
    const srv = http.createServer((_q, res) => { res.writeHead(200); res.end('ok'); });
    const port = await listen(srv, '0.0.0.0');
    try {
      expect(await portListening(port, { timeoutMs: 400 })).toBe(true);
    } finally { await close(srv); }
  });

  it('锁6：两个运维脚本都走共享实现（不许各自再写一份 bind 判据）', () => {
    for (const [name, src] of [['start_prod.mjs', START], ['restart_prod.mjs', RESTART]] as const) {
      expect(src, `${name} 必须 import 共享 portListening`).toMatch(/import\('\.\/lib\/prod_check_rules\.mjs'\)/);
      expect(src, `${name} 必须真的调用共享 portListening`).toContain('portListening(PORT)');
      expect(src, `${name} 不许再自带 bind 版 portListening`).not.toMatch(/async function portListening/);
      expect(src, `${name} 不许再用裸 bind 判端口占用`).not.toMatch(/srv\.listen\(PORT, '0\.0\.0\.0'\)/);
    }
  });
});
