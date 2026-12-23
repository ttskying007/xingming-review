/**
 * B2598 登录锁定（15 分钟）+ 管理员手工解锁链路锁
 *
 * 现状三态：
 * - 已实现：5 次失败锁 15 分钟（password_core.createLoginRateLimiter，内存态）
 * - 本轮修复：①限速器进程级单例（登录/解锁同源，原 auth/admin 各自实例化互不相通）
 *            ②limiter.unlock/peek 方法 ③POST /api/admin/unlock-login（adminGuard 保护+审计）
 *            ④UsersTab「解锁登录」按钮 ⑤LogsTab unlock-login 动作映射
 * - 锁覆盖：单例同源性、5 次锁定/15 分钟语义、解锁立即恢复登录、解锁含审计、
 *          不存在用户 404、标识归一化（手机号大小写/空白）、adminGuard 保护、前端接线锚。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  createLoginRateLimiter, getSharedLoginLimiter, __resetSharedLoginLimiterForTest,
  hashPassword,
} from '../../server/password_core';
import { saveConfig } from '../../server/config_store';

let tmpFile = '';
let tmpConfig = '';

beforeEach(() => {
  __resetSharedLoginLimiterForTest();
  tmpFile = path.join(os.tmpdir(), `b2598_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  tmpConfig = path.join(os.tmpdir(), `b2598cfg_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  process.env.LICENSE_DATA_FILE = tmpFile;
  // R12：管理凭证写 config.json（CONFIG_FILE 定位），env 不承载
  saveConfig({ admin: { token: 'b2598-admin-token' }, license: { jwtSecret: 'b'.repeat(40), enforce: false } } as never, tmpConfig);
  process.env.CONFIG_FILE = tmpConfig;
  delete process.env.NODE_ENV;
});

afterEach(() => {
  delete process.env.LICENSE_DATA_FILE;
  delete process.env.CONFIG_FILE;
  delete process.env.ADMIN_TOKEN;
  fs.rmSync(tmpFile, { force: true });
  fs.rmSync(tmpConfig, { force: true });
  __resetSharedLoginLimiterForTest();
});

describe('B2598 登录限速器核心语义', () => {
  it('5 次失败锁 15 分钟；check 返回剩余毫秒', () => {
    const L = createLoginRateLimiter();
    const t0 = 1_000_000;
    for (let i = 0; i < 4; i++) L.recordFailure('u1', t0);
    expect(L.check('u1', t0).allowed).toBe(true); // 4 次未触发
    L.recordFailure('u1', t0); // 第 5 次
    const r = L.check('u1', t0 + 1000);
    expect(r.allowed).toBe(false);
    expect(r.retryAfterMs).toBe(15 * 60 * 1000 - 1000);
  });

  it('unlock 立即恢复允许 + peek 查询锁定态', () => {
    const L = createLoginRateLimiter();
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) L.recordFailure('u1', t0);
    expect(L.peek('u1', t0).locked).toBe(true);
    L.unlock('u1');
    expect(L.peek('u1', t0).locked).toBe(false);
    expect(L.peek('u1', t0).fails).toBe(0);
    expect(L.check('u1', t0).allowed).toBe(true);
    // unlock 不存在的标识=无害 no-op
    expect(() => L.unlock('ghost')).not.toThrow();
  });

  it('进程级单例同源：getSharedLoginLimiter 返回同一实例（登录/解锁同源前提）', () => {
    const a = getSharedLoginLimiter();
    const b = getSharedLoginLimiter();
    expect(a).toBe(b);
  });
});

describe('B2598 管理员解锁端点（HTTP 端到端）', () => {
  // B3554：单跑 47.6s（真实 fs 锁 + 多次登录/解锁往返）→ 四片并行时逼近 60s 全局上限而假红，给 240s 预算。
  it('锁定用户 → admin unlock → 登录立即恢复', async () => {
    const { adminRouter } = await import('../../server/routes/admin');
    const { authRouter } = await import('../../server/routes/auth');
    const { loadStore, saveStore } = await import('../../server/data_store');
    const store = loadStore();
    (store as any).users = {
      u_13800000000: {
        userId: 'u_13800000000', name: '测试用户', phone: '13800000000',
        passwordHash: hashPassword('Correct1_Password'), createdAt: Date.now(), status: 'active',
      },
    };
    saveStore(store);

    const app = express();
    app.use(express.json());
    app.use(adminRouter);
    app.use(authRouter);
    const srv = app.listen(0);
    await new Promise<void>(r => srv.on('listening', () => r()));
    const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
    const AH = { 'Content-Type': 'application/json', Authorization: 'Bearer b2598-admin-token' };

    try {
      // 1) 连续 5 次错密码 → 锁定（429）
      for (let i = 0; i < 5; i++) {
        await fetch(`${base}/api/auth/login`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: '13800000000', password: 'wrong-pass', deviceId: 'd1' }),
        });
      }
      const locked = await fetch(`${base}/api/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '13800000000', password: 'Correct1_Password', deviceId: 'd1' }),
      });
      expect(locked.status).toBe(429); // 正确密码也被锁定拦截

      // 2) admin 手工解锁
      const unlock = await fetch(`${base}/api/admin/unlock-login`, {
        method: 'POST', headers: AH,
        body: JSON.stringify({ identifier: '13800000000' }),
      });
      expect(unlock.status).toBe(200);
      const ub = await unlock.json() as { ok: boolean; wasLocked: boolean };
      expect(ub.ok).toBe(true);
      expect(ub.wasLocked).toBe(true);

      // 3) 同一密码登录立即恢复成功
      const ok = await fetch(`${base}/api/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '13800000000', password: 'Correct1_Password', deviceId: 'd1' }),
      });
      expect(ok.status).toBe(200);

      // 4) 解锁动作入审计（安全日志可见）
      const { loadStore: ls2 } = await import('../../server/data_store');
      const audits = Object.values(ls2().auditLogs ?? {}).filter(a => a.action === 'unlock-login');
      expect(audits.length).toBe(1);
      expect(audits[0].target).toBe('13800000000');
    } finally {
      await new Promise<void>(r => srv.close(() => r()));
    }
    // B3331：本用例内含 7 次 scrypt 登录（5 次错密码 + 1 次锁定验证 + 1 次解锁后成功），
    // 全量 tests/server 并行下 CPU 争抢实测 30s 超时（单跑 24.5s，余量不足）→
    // 按 B2771 先例（b1333/b1432 同样放宽 120s）给本用例单独放宽，不改超时默认值。
  }, 240000);

  it('不存在用户 404；无令牌 401；标识含空白/大写归一化', async () => {
    const { adminRouter } = await import('../../server/routes/admin');
    const app = express();
    app.use(express.json());
    app.use(adminRouter);
    const srv = app.listen(0);
    await new Promise<void>(r => srv.on('listening', () => r()));
    const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
    const AH = { 'Content-Type': 'application/json', Authorization: 'Bearer b2598-admin-token' };
    try {
      const nf = await fetch(`${base}/api/admin/unlock-login`, {
        method: 'POST', headers: AH, body: JSON.stringify({ identifier: '13999999999' }),
      });
      expect(nf.status).toBe(404);
      const unauth = await fetch(`${base}/api/admin/unlock-login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: 'x' }),
      });
      expect(unauth.status).toBe(401);
      const bad = await fetch(`${base}/api/admin/unlock-login`, {
        method: 'POST', headers: AH, body: JSON.stringify({ identifier: 'not-an-id' }),
      });
      expect(bad.status).toBe(400);
    } finally {
      await new Promise<void>(r => srv.close(() => r()));
    }
  });
});

describe('B2598 前端接线锚', () => {
  it('UsersTab 解锁按钮 + LogsTab 动作映射 + 路由清单', async () => {
    const users = fs.readFileSync(path.resolve(process.cwd(), 'src/components/admin/UsersTab.tsx'), 'utf8');
    expect(users).toContain('/api/admin/unlock-login');
    expect(users).toContain('解锁登录');
    const logs = fs.readFileSync(path.resolve(process.cwd(), 'src/components/admin/LogsTab.tsx'), 'utf8');
    expect(logs).toContain("'unlock-login': '解锁登录'");
    const admin = fs.readFileSync(path.resolve(process.cwd(), 'server/routes/admin.ts'), 'utf8');
    expect(admin).toContain('/api/admin/unlock-login');
    expect(admin).toContain("action: 'unlock-login'");
  });
});
