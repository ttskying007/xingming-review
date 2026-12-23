/**
 * B2630 登录失败「剩余尝试次数」预警锁（日志驱动：2026-10-09 单日登录 401×13 + 429×7，
 * 用户拿旧密码反复试错被锁 15 分钟无预警）
 *
 * 三态：
 * - 已实现：5 次失败锁 15 分钟（B2598 族）
 * - 本轮修复：①auth login 失败响应带 attemptsLeft（仅剩 ≤2 次时返回，避免辅助穷举）
 *            ②锁定时 429+retryAfterMs（保持既有语义，错误文案含分钟数）
 *            ③licenseStore.login 透传 attemptsLeft ④AccountPanel run() 拼接「还可尝试 N 次」预警
 * - 诚实差距：成功登录不重置其它标识计数（内存态语义不变）；暂无找回密码自助链路（提示联系客服）
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import {
  createLoginRateLimiter, getSharedLoginLimiter, __resetSharedLoginLimiterForTest,
  hashPassword, LOGIN_ATTEMPTS_LEFT_THRESHOLD,
} from '../../server/password_core';
import { saveConfig } from '../../server/config_store';

let tmpFile = '';
let tmpConfig = '';

beforeEach(() => {
  __resetSharedLoginLimiterForTest();
  tmpFile = path.join(os.tmpdir(), `b2630_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  tmpConfig = path.join(os.tmpdir(), `b2630cfg_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  process.env.LICENSE_DATA_FILE = tmpFile;
  saveConfig({ admin: { token: 'b2630-admin-token' }, license: { jwtSecret: 'c'.repeat(40), enforce: false } } as never, tmpConfig);
  process.env.CONFIG_FILE = tmpConfig;
  delete process.env.NODE_ENV;
});

afterEach(() => {
  delete process.env.LICENSE_DATA_FILE;
  delete process.env.CONFIG_FILE;
  fs.rmSync(tmpFile, { force: true });
  fs.rmSync(tmpConfig, { force: true });
  __resetSharedLoginLimiterForTest();
});

describe('B2630 登录失败剩余尝试次数预警', () => {
  it('锁1 第4次失败(剩1次)响应带 attemptsLeft=1，第5次失败转 429+retryAfterMs', async () => {
    const { authRouter } = await import('../../server/routes/auth');
    const { loadStore, saveStore } = await import('../../server/data_store');
    const store = loadStore();
    (store as any).users = {
      u_13900000000: {
        userId: 'u_13900000000', name: '预警用户', phone: '13900000000',
        passwordHash: hashPassword('Right2_Password'), createdAt: Date.now(), status: 'active',
      },
    };
    saveStore(store);

    const app = express();
    app.use(express.json());
    app.use(authRouter);
    const srv = app.listen(0);
    await new Promise<void>(r => srv.on('listening', () => r()));
    const base = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`;
    const post = (pwd: string) => fetch(`${base}/api/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier: '13900000000', password: pwd, deviceId: 'd1' }),
    });

    try {
      // 前 2 次失败：remaining=4/3 > 阈值 2，不返回 attemptsLeft（远离阈值不预警，防辅助穷举）
      for (let i = 0; i < 2; i++) {
        const r = await post('wrong-pass');
        expect(r.status).toBe(401);
        const j = await r.json() as { attemptsLeft?: number };
        expect(j.attemptsLeft, `第${i + 1}次失败不应预警`).toBeUndefined();
      }
      // 第 3 次失败：剩 2 次 → attemptsLeft=2（LOGIN_ATTEMPTS_LEFT_THRESHOLD=2）
      const r3 = await post('wrong-pass');
      expect(r3.status).toBe(401);
      const j3 = await r3.json() as { attemptsLeft?: number };
      expect(j3.attemptsLeft).toBe(2);
      // 第 4 次失败：仅剩 1 次 → attemptsLeft=1
      const r4 = await post('wrong-pass');
      expect(r4.status).toBe(401);
      const j4 = await r4.json() as { attemptsLeft?: number; error: string };
      expect(j4.attemptsLeft).toBe(1);
      expect(j4.error).toContain('账号或密码错误');
      // 第 5 次失败：触发锁定 → 429 + retryAfterMs
      const r5 = await post('wrong-pass');
      expect(r5.status).toBe(429);
      const j5 = await r5.json() as { retryAfterMs?: number; error: string };
      expect(j5.retryAfterMs).toBeGreaterThan(0);
      expect(j5.error).toContain('分钟');
      // 锁定期内正确密码也被拦（429 语义不变）
      const rOk = await post('Right2_Password');
      expect(rOk.status).toBe(429);
      // 成功登录清零：admin 共享单例手工解锁后登录成功
      getSharedLoginLimiter().unlock('13900000000');
      const r6 = await post('Right2_Password');
      expect(r6.status).toBe(200);
    } finally {
      srv.close();
    }
  });

  it('锁2 阈值语义：LOGIN_ATTEMPTS_LEFT_THRESHOLD=2 且预警条件为 remaining<=threshold', () => {
    const L = createLoginRateLimiter();
    L.recordFailure('u_a');
    expect(L.peek('u_a').fails).toBe(1);
    expect(L.peek('u_a').locked).toBe(false);
    expect(LOGIN_ATTEMPTS_LEFT_THRESHOLD).toBe(2);
  });

  it('锁3 前端接线锚：licenseStore 透传 attemptsLeft + AccountPanel 预警文案', () => {
    const store = readFileSync('src/stores/licenseStore.ts', 'utf-8');
    expect(store).toContain('attemptsLeft: data.attemptsLeft');
    expect(store).toContain('attemptsLeft?: number');
    const panel = readFileSync('src/components/panels/AccountPanel.tsx', 'utf-8');
    expect(panel).toContain('还可尝试');
    expect(panel).toContain('result.attemptsLeft');
  });
});
