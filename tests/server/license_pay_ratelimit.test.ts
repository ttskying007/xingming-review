/**
 * P3 收款单提交限流（审计 SHOULD FIX 4）— 独立文件验证 429 触发与 Retry-After。
 *
 * 与 license_pay.test.ts 分离的原因：payOrderLimiter 为 license.ts 模块级单例，
 * 同一进程内跨用例共享计数；vitest 按文件隔离模块实例，独立文件可确定性验证
 * "60s 内 ≤30 次/ IP → 第 31 次 429"。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { licenseRouter } from '../../server/routes/license';

let tmpFile = '';

beforeEach(() => {
  tmpFile = path.join(os.tmpdir(), `pay_rl_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
});

afterEach(() => {
  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
});

const ENV_KEYS = ['LICENSE_ENFORCE', 'LICENSE_JWT_SECRET', 'LICENSE_DATA_FILE', 'ADMIN_TOKEN', 'ADMIN_USERNAME', 'ADMIN_PASSWORD', 'NODE_ENV', 'CONFIG_FILE'] as const;

/** 快照并还原 process.env 相关变量，防跨用例污染 */
function withEnv(patch: NodeJS.ProcessEnv, fn: () => Promise<void>): Promise<void> {
  const saved = new Map<string, string | undefined>();
  for (const k of ENV_KEYS) saved.set(k, process.env[k]);
  for (const k of ENV_KEYS) delete process.env[k];
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  return fn().finally(() => {
    for (const [k, v] of saved) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  });
}

async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(licenseRouter);
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>(r => srv.close(() => r()));
  }
}

describe('P3 pay/orders 提交限流（60s ≤30 次/IP）', () => {
  it('第 31 次请求触发 429 + retryAfter；前 30 次正常过限流（校验失败 400，不落库）', async () => {
    await withEnv({ LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpFile }, () =>
      withServer(async (base) => {
        const statuses: number[] = [];
        let lastBody: { retryAfter?: number } = {};
        for (let i = 1; i <= 31; i++) {
          // 缺 deviceId → 400（纯刷请求，不落库；中间件先行计数）
          const res = await fetch(`${base}/api/license/pay/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ module: 'bazi', note: `刷单${i}` }),
          });
          statuses.push(res.status);
          if (i === 31) lastBody = await res.json();
        }
        expect(statuses.slice(0, 30).every(s => s === 400)).toBe(true);
        expect(statuses[30]).toBe(429);
        expect(lastBody.retryAfter).toBeGreaterThan(0);
      }),
    );
  });
});
