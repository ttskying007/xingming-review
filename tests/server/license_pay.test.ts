/**
 * P3 用户收款 API — pay/info 脱敏 + pay/orders 提交/校验/列表
 *
 * 模式沿用 tests/server/license.test.ts：withEnv 快照还原 + withServer 壳 + fetch 直测。
 * 写操作数据经 LICENSE_DATA_FILE 隔离到 os.tmpdir() 临时文件，测试后清理（不污染真实库）。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import express from 'express';
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { licenseRouter } from '../../server/routes/license';
import { signToken } from '../../server/license_core';
import { saveConfig } from '../../server/config_store';

let tmpFile = '';
let tmpConfig = '';

beforeEach(() => {
  tmpFile = path.join(os.tmpdir(), `pay_test_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  tmpConfig = path.join(os.tmpdir(), `pay_cfg_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
});

afterEach(() => {
  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  if (fs.existsSync(tmpConfig)) fs.unlinkSync(tmpConfig);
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
  // B3706：**别用裸 `listen(0)`** —— 系统偶尔会分配 Fetch 规范禁用的端口（如 6000/10080），
  // 于是 `fetch` 直接 `bad port` 失败、整条用例假红（B3629 踩过一次，今天这条又踩）。
  // `startFetchSafe` 会换端口重试，其余语义不变。
  const srv = await startFetchSafe(() => app.listen(0));
  try {
    await fn(srv.base);
  } finally {
    await srv.close();
  }
}

describe('P3 pay/info 收款码配置下发', () => {
  it('未配置 → enabled:false，不暴露后台参数', async () => {
    await withEnv({ LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig }, () =>
      withServer(async (base) => {
        const res = await fetch(`${base}/api/license/pay/info`);
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.enabled).toBe(false);
        expect(JSON.stringify(body)).not.toContain('confirmMode');
        expect(JSON.stringify(body)).not.toContain('defaultDays');
        expect(JSON.stringify(body)).not.toContain('defaultQuota');
      }),
    );
  });

  it('配置收款码 → enabled:true 含图与文案；仍不暴露后台参数', async () => {
    await withEnv({ LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig }, async () => {
      saveConfig({
        payment: {
          personalQrImage: 'data:image/png;base64,AAAA',
          personalQrText: '转账后提交单号',
          confirmMode: 'grant',
          defaultDays: 30,
          defaultQuota: 100,
        },
      }, tmpConfig);
      await withServer(async (base) => {
        const res = await fetch(`${base}/api/license/pay/info`);
        expect(res.status).toBe(200);
        const body = await res.json();
        expect(body.enabled).toBe(true);
        expect(body.personalQrImage).toBe('data:image/png;base64,AAAA');
        expect(body.personalQrText).toBe('转账后提交单号');
        expect(JSON.stringify(body)).not.toContain('confirmMode');
        expect(JSON.stringify(body)).not.toContain('defaultDays');
        expect(JSON.stringify(body)).not.toContain('defaultQuota');
      });
    });
  });
});

describe('P3 pay/orders 提交与查询', () => {
  it('提交成功 → 201 返回 pending 订单，落库可查', async () => {
    await withEnv({ LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig }, () =>
      withServer(async (base) => {
        const res = await fetch(`${base}/api/license/pay/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: 'dev-PAY0000001', module: 'bazi', note: '微信-20260810-001', amount: 9.9 }),
        });
        expect(res.status).toBe(201);
        const body = await res.json();
        expect(body.order.id).toMatch(/^P-\d{13}-[0-9a-f]{4}$/);
        expect(body.order.status).toBe('pending');
        expect(body.order.module).toBe('bazi');
        expect(body.order.amount).toBe(9.9);
        expect(body.order.payChannel).toBe('personal');
        const list = await (await fetch(`${base}/api/license/pay/orders?deviceId=dev-PAY0000001`)).json();
        expect(list.orders).toHaveLength(1);
        expect(list.orders[0].id).toBe(body.order.id);
      }),
    );
  });

  it('校验失败 → 400：缺 deviceId / 未知模块 / 空 note / 超长 note / 金额非法，且不落库', async () => {
    await withEnv({ LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig }, () =>
      withServer(async (base) => {
        const post = (payload: unknown) =>
          fetch(`${base}/api/license/pay/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
        expect((await post({ module: 'bazi', note: 'x' })).status).toBe(400); // 缺 deviceId
        expect((await post({ deviceId: 'dev-PAY0000001', module: 'nope', note: 'x' })).status).toBe(400); // 未知模块
        expect((await post({ deviceId: 'dev-PAY0000001', module: 'bazi', note: '  ' })).status).toBe(400); // 空 note
        expect((await post({ deviceId: 'dev-PAY0000001', module: 'bazi', note: 'x'.repeat(65) })).status).toBe(400); // 超长
        expect((await post({ deviceId: 'dev-PAY0000001', module: 'bazi', note: 'x', amount: -1 })).status).toBe(400);
        expect((await post({ deviceId: 'dev-PAY0000001', module: 'bazi', note: 'x', amount: 100001 })).status).toBe(400);
        const list = await (await fetch(`${base}/api/license/pay/orders?deviceId=dev-PAY0000001`)).json();
        expect(list.orders).toHaveLength(0);
      }),
    );
  });

  it('列表按设备过滤；其他设备订单不可见', async () => {
    await withEnv({ LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig }, () =>
      withServer(async (base) => {
        const post = (deviceId: string, note: string) =>
          fetch(`${base}/api/license/pay/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ deviceId, module: 'ziwei', note }),
          });
        await post('dev-PAY0000001', '单A');
        await post('dev-PAY0000002', '单B');
        const listA = await (await fetch(`${base}/api/license/pay/orders?deviceId=dev-PAY0000001`)).json();
        expect(listA.orders.map((o: { note: string }) => o.note)).toEqual(['单A']);
      }),
    );
  });

  it('同一 deviceId 的 pending 单数达上限 → 429 拒绝（防无界堆积）', async () => {
    await withEnv({ LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig }, () =>
      withServer(async (base) => {
        const post = (note: string) =>
          fetch(`${base}/api/license/pay/orders`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ deviceId: 'dev-PAY0000001', module: 'bazi', note }),
          });
        for (let i = 1; i <= 5; i++) {
          expect((await post(`单${i}`)).status).toBe(201);
        }
        expect((await post('第6单')).status).toBe(429);
        const list = await (await fetch(`${base}/api/license/pay/orders?deviceId=dev-PAY0000001`)).json();
        expect(list.orders).toHaveLength(5);
      }),
    );
  });

  it('登录态按 userId 归属过滤：匿名订单不可被登录态枚举，绑定订单不可被匿名枚举', async () => {
    const SECRET = 'pay-owner-test-secret';
    await withEnv({ LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig }, () =>
      withServer(async (base) => {
        saveConfig({ license: { jwtSecret: SECRET } }, tmpConfig);
        const token = signToken({ userId: 'u_alice', deviceId: 'dev-PAY0000001', grants: [] }, SECRET);
        // 匿名提交一单（无登录态）
        const anon = await fetch(`${base}/api/license/pay/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: 'dev-PAY0000001', module: 'bazi', note: '匿名单' }),
        });
        expect(anon.status).toBe(201);
        // 登录态提交一单（绑定 alice）
        const authed = await fetch(`${base}/api/license/pay/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ deviceId: 'dev-PAY0000001', module: 'bazi', note: '登录单' }),
        });
        expect(authed.status).toBe(201);
        // 登录态 GET：只见本人订单（匿名单不可被登录态枚举）
        const mine = await (await fetch(`${base}/api/license/pay/orders`, { headers: { Authorization: `Bearer ${token}` } })).json();
        expect(mine.orders.map((o: { note: string }) => o.note)).toEqual(['登录单']);
        // 匿名 GET：只见匿名订单（绑定单不可被匿名枚举）
        const anonList = await (await fetch(`${base}/api/license/pay/orders?deviceId=dev-PAY0000001`)).json();
        expect(anonList.orders.map((o: { note: string }) => o.note)).toEqual(['匿名单']);
      }),
    );
  });
});
