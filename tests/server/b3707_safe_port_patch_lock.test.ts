/**
 * B3707 锁：**`listen(0)` 不许落到 Fetch 禁区端口**
 *
 * 由来（今天连续两次整片红）：`TypeError: fetch failed / Caused by: Error: bad port`，
 * 单跑必绿。根因是 `app.listen(0)` 可能被系统分配到 Fetch 规范禁用的端口（6000/6665-6669/10080…）。
 * 存量 29 个文件仍用裸 `listen(0)`，逐个改容易漏 → 加一层**全局兜底**（vitest setup 里拦 `listen(0)`）。
 */
import { describe, it, expect } from 'vitest';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { isFetchBlockedPort } from '../fixtures/fetch_safe_server.ts';

describe('B3707 安全端口兜底', () => {
  it('锁1：setup 已挂到 vitest 配置（能力锁）', () => {
    const cfg = fs.readFileSync(path.join(process.cwd(), 'vitest.config.ts'), 'utf8');
    expect(cfg).toContain('tests/global_setup_safe_ports.ts');
    expect(cfg).toContain('setupFiles');
  });

  it('锁2：**真的**生效——起一个 listen(0)，拿到的端口不在禁区', async () => {
    const srv = net.createServer();
    await new Promise<void>((r) => srv.listen(0, '127.0.0.1', () => r()));
    const addr = srv.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    await new Promise<void>((r) => srv.close(() => r()));
    expect(port).toBeGreaterThan(0);
    expect(isFetchBlockedPort(port)).toBe(false);
  });

  it('锁3：显式端口**不被改写**（只动 0）', async () => {
    const srv = net.createServer();
    const want = 41234;
    try {
      await new Promise<void>((r) => srv.listen(want, '127.0.0.1', () => r()));
      const addr = srv.address();
      expect(typeof addr === 'object' && addr ? addr.port : 0).toBe(want);
    } finally {
      await new Promise<void>((r) => srv.close(() => r()));
    }
  });

  it('锁4：补丁只在测试环境（生产代码不许 import 它）', () => {
    const src = fs.readFileSync(path.join(process.cwd(), 'tests', 'global_setup_safe_ports.ts'), 'utf8');
    expect(src).toContain('isFetchBlockedPort');
    // 生产侧不许引用
    const serverSrc = fs.readFileSync(path.join(process.cwd(), 'server.ts'), 'utf8');
    expect(serverSrc).not.toContain('global_setup_safe_ports');
  });
});
