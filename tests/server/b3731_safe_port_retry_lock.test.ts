/**
 * B3731 锁：**安全端口兜底不能再引入"端口撞车"假红**
 *
 * B3707 让 `listen(0)` 改挑 41,000–48,999 的随机安全端口（避开 Fetch 禁区）。
 * 但"随机挑"会与同进程内另一个测试服务撞车（`EADDRINUSE`），而"交给系统挑"永不撞车。
 * 实测：整片 `tests/server` 偶发 `b3593_history_full_slim_lock` 锁3 失败，单跑必绿。
 *
 * 现在的行为：抽到端口若被占用 → **自动换一个重试**（最多 6 次），语义仍是"给我一个能用的端口"。
 */
import { describe, it, expect } from 'vitest';
import net from 'node:net';
import fs from 'node:fs';
import path from 'node:path';
import { isFetchBlockedPort } from '../fixtures/fetch_safe_server.ts';

const SETUP = () => fs.readFileSync(path.join(process.cwd(), 'tests', 'global_setup_safe_ports.ts'), 'utf8');

/**
 * **B5137**：`port === 0` 时**要容忍 EADDRINUSE**。
 *
 * 全局补丁（`tests/global_setup_safe_ports.ts`）对 `listen(0)` 的语义是"抽到被占 ⇒ 换一个重试"，
 * 但补丁重试期间**原始 EADDRINUSE 仍会以 `error` 事件冒出来**；本 helper 原来 `once('error', reject)`
 * ⇒ 整片并行跑时（3,749 个用例抢端口）偶发
 *   `Error: listen EADDRINUSE: address already in use 127.0.0.1:44733`
 * 而单跑必绿。这不是补丁坏了，是**断言挂在了"第一次尝试"上**。
 * 现：`port === 0` 忽略 EADDRINUSE（等补丁换端口后的 `listening`），显式端口仍立即失败。
 */
function listenOnce(server: net.Server, port: number): Promise<number> {
  return new Promise((resolve, reject) => {
    const tolerant = port === 0;
    const onErr = (e: NodeJS.ErrnoException) => {
      if (tolerant && e?.code === 'EADDRINUSE') return;   // 交给全局补丁重试
      reject(e);
    };
    server.on('error', onErr);
    server.listen(port, '127.0.0.1', () => {
      server.off('error', onErr);
      const addr = server.address();
      resolve(typeof addr === 'object' && addr ? addr.port : 0);
    });
  });
}

describe('B3731 安全端口重试', () => {
  it('锁1：有 EADDRINUSE 重试逻辑（不是"抽到就听天由命"）', () => {
    const s = SETUP();
    expect(s).toContain("err?.code !== 'EADDRINUSE'");
    expect(s).toContain('attemptsLeft');
    expect(s).toContain('MAX_ATTEMPTS');
  });

  it('锁2：**行为锁**——把随机候选端口全占满前，先占一个；listen(0) 仍能拿到可用端口', async () => {
    // 占掉一批端口（模拟撞车环境），再 listen(0)：必须成功且端口不在 Fetch 禁区
    const squatters: net.Server[] = [];
    try {
      for (let i = 0; i < 3; i++) {
        const s = net.createServer();
        await listenOnce(s, 0);          // 走的是打过补丁的 listen（安全端口）
        squatters.push(s);
      }
      const srv = net.createServer();
      const port = await listenOnce(srv, 0);
      await new Promise<void>((r) => srv.close(() => r()));
      expect(port).toBeGreaterThan(0);
      expect(isFetchBlockedPort(port)).toBe(false);
    } finally {
      for (const s of squatters) await new Promise<void>((r) => s.close(() => r()));
    }
  });

  it('锁3：显式端口不被改写（只动 0）', async () => {
    const srv = net.createServer();
    const want = 41337;
    try {
      expect(await listenOnce(srv, want)).toBe(want);
    } finally {
      await new Promise<void>((r) => srv.close(() => r()));
    }
  });

  it('锁4：放弃重试时**退回系统分配**（port 0），不退化成"报错"', () => {
    expect(SETUP()).toContain('applyListen(server, args)');
  });
});
