/**
 * 发布前体检 — license 路由补测（/api/license/passages/generated 鉴权分支）
 * 覆盖：enforce 开启下 401 拦截 / 无模块授权 403 / 持 fs_* 授权放行 /
 *       enforce 关闭全放行 / 条文分片加载失败 500
 * 注：authGuard 业务路径自 R12 起读 config.json（loadConfig）而非 env，
 *     故 withEnv 同时注入 CONFIG_FILE 指向临时配置文件实现测试隔离
 *     （LICENSE_ENFORCE env 仅作本文件的用例语义开关，不直接驱动中间件）。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'net';
import path from 'node:path';
import os from 'node:os';
import { writeFileSync, rmSync } from 'node:fs';
import { licenseRouter } from '../../server/routes/license';
import { signToken } from '../../server/license_core';

const SECRET = 'a'.repeat(40);
const DAY_MS = 24 * 3600 * 1000;

/** 测试涉及的全部鉴权/存储相关 env 键：用例开始前先清除，防并发文件残留污染 */
const ENV_KEYS = ['LICENSE_ENFORCE', 'LICENSE_USER_ENFORCE', 'LICENSE_JWT_SECRET', 'LICENSE_DATA_FILE', 'ADMIN_TOKEN', 'ADMIN_USERNAME', 'ADMIN_PASSWORD', 'CONFIG_FILE', 'NODE_ENV'] as const;

/** 快照并还原 process.env 相关变量，防跨用例污染（先清全部关键键，再应用 patch；值 undefined 表示删除） */
function withEnv(patch: NodeJS.ProcessEnv, fn: () => Promise<void>): Promise<void> {
  const saved = new Map<string, string | undefined>();
  for (const k of ENV_KEYS) saved.set(k, process.env[k]);
  for (const k of ENV_KEYS) delete process.env[k];
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) delete process.env[k];
    else process.env[k] = v;
  }
  // R16 修复：authGuard 业务路径读 config.json，注入 CONFIG_FILE 指向临时文件，
  // enforce/jwtSecret 按用例语义落地（userEnforce 不设 = 关，聚焦模块授权体系）。
  const tmpConfig = path.join(os.tmpdir(), `license-test-${process.pid}-${Date.now()}.json`);
  writeFileSync(
    tmpConfig,
    JSON.stringify({
      license: {
        enforce: patch.LICENSE_ENFORCE === '1' || patch.LICENSE_ENFORCE === 'true',
        jwtSecret: patch.LICENSE_JWT_SECRET ?? SECRET,
      },
    }),
    'utf8',
  );
  process.env.CONFIG_FILE = tmpConfig;
  return fn().finally(() => {
    for (const [k, v] of saved) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    rmSync(tmpConfig, { force: true });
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

const noAuth = { LICENSE_ENFORCE: '1', LICENSE_JWT_SECRET: SECRET } as NodeJS.ProcessEnv;

/** 持 fs_yang 授权的有效令牌 */
function fsYangToken(): string {
  return signToken(
    { deviceId: 'dev_test_0001', grants: [{ module: 'fs_yang', expiresAt: Date.now() + 30 * DAY_MS }] },
    SECRET,
  );
}

/** 无任何授权的有效令牌 */
function noGrantToken(): string {
  return signToken({ deviceId: 'dev_test_0002', grants: [] }, SECRET);
}

beforeEach(() => {
  vi.restoreAllMocks();
});

afterEach(() => {
  vi.doUnmock('../../src/engine/fengshui/passages/generated/index.ts');
});

describe('GET /api/license/passages/generated', () => {
  it('enforce 开启 + 无令牌 → 401 拦截（不触达业务）', async () => {
    await withEnv(noAuth, () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/license/passages/generated`);
        expect(resp.status).toBe(401);
        const body = await resp.json();
        expect(body.licenseRequired).toBe(true);
      }),
    );
  });

  it('enforce 开启 + 令牌无模块授权 → 403', async () => {
    await withEnv(noAuth, () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/license/passages/generated`, {
          headers: { Authorization: `Bearer ${noGrantToken()}` },
        });
        expect(resp.status).toBe(403);
      }),
    );
  });

  // passages 为 5500+ 条大模块，首次加载耗时可达 5-10s，放宽超时防并发 CPU 争抢下超时
  it('enforce 开启 + 持 fs_yang 授权 → 200 返回条文分片与计数', async () => {
    await withEnv(noAuth, () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/license/passages/generated`, {
          headers: { Authorization: `Bearer ${fsYangToken()}` },
        });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(Array.isArray(body.passages)).toBe(true);
        expect(body.count).toBe(body.passages.length);
        expect(body.count).toBeGreaterThan(0);
      }),
    );
  }, 30000);

  it('enforce 关闭 → 无令牌也放行（dev 零感知）', async () => {
    await withEnv({ LICENSE_JWT_SECRET: SECRET, LICENSE_ENFORCE: '0' }, () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/license/passages/generated`);
        expect(resp.status).toBe(200);
      }),
    );
  });

  it('条文分片加载失败 → 500 + 错误信息', async () => {
    await withEnv(noAuth, async () => {
      vi.doMock('../../src/engine/fengshui/passages/generated/index.ts', () => ({
        allGeneratedPassages: undefined,
      }));
      await withServer(async base => {
        const resp = await fetch(`${base}/api/license/passages/generated`, {
          headers: { Authorization: `Bearer ${fsYangToken()}` },
        });
        expect(resp.status).toBe(500);
        const body = await resp.json();
        expect(body.error).toContain('条文分片加载失败');
      });
    });
  });
});
