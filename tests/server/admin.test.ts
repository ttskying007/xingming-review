/**
 * R10 后台管理路由补测 — 用户/授权/模块启停/兑换码/审计/API 清单
 *
 * 模式沿用 tests/server/license.test.ts：withEnv 快照还原 + withServer 壳 + fetch 直测。
 * 写操作数据经 LICENSE_DATA_FILE 隔离到 os.tmpdir() 临时文件，测试后清理（不污染真实库）。
 */
import { startFetchSafe } from '../fixtures/fetch_safe_server.ts';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import express from 'express';
import type { AddressInfo } from 'net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { adminRouter } from '../../server/routes/admin';
import { licenseRouter } from '../../server/routes/license';
import { authRouter } from '../../server/routes/auth';
import { signToken, parseRedeemCode } from '../../server/license_core';
import { ADMIN_SESSION_TTL, verifyAdminToken } from '../../server/routes/admin';
import { saveConfig } from '../../server/config_store';
import { evaluateAuthDecision } from '../../server/middleware/authGuard';
import type { LicenseStoreData } from '../../server/data_store';
import { sendVerifyCode, consumeVerifyCode } from '../../server/verify_codes';

// R16 网络隔离：保留 verify_codes 实际实现，仅替换 sendVerifyCode/consumeVerifyCode 为 vi.fn()（现有用例零影响）
vi.mock('../../server/verify_codes', async () => {
  const actual = await vi.importActual<typeof import('../../server/verify_codes')>('../../server/verify_codes');
  return { ...actual, sendVerifyCode: vi.fn(), consumeVerifyCode: vi.fn() };
});

const SECRET = 'a'.repeat(40);
const DAY_MS = 24 * 3600 * 1000;

let tmpFile = '';
let tmpConfig = '';

beforeEach(() => {
  tmpFile = path.join(os.tmpdir(), `admin_test_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
  tmpConfig = path.join(os.tmpdir(), `admin_cfg_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
});

afterEach(() => {
  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  if (fs.existsSync(tmpConfig)) fs.unlinkSync(tmpConfig);
});

/** 测试涉及的全部鉴权/存储相关 env 键：用例开始前先清除，防并发文件残留污染 */
const ENV_KEYS = ['LICENSE_ENFORCE', 'LICENSE_JWT_SECRET', 'LICENSE_DATA_FILE', 'ADMIN_TOKEN', 'ADMIN_USERNAME', 'ADMIN_PASSWORD', 'NODE_ENV', 'CONFIG_FILE'] as const;

/** 快照并还原 process.env 相关变量，防跨用例污染（先清全部关键键，再应用 patch；值 undefined 表示删除） */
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
  app.use(adminRouter);
  app.use(authRouter);
  app.use(licenseRouter); // P3 收款流转：用户端提交/查询（Task 3.1/3.2 端点）
  // B3629：`listen(0)` 偶尔会拿到 fetch 禁区端口（6000/6665-6669…），fetch 会直接 bad port 失败
  const server = await startFetchSafe(() => app.listen(0) as never);
  try {
    await fn(server.base);
  } finally {
    await server.close();
  }
}

/** 预置初始库（2 用户 + 1 设备；u_test_001 持 bazi 过期授权 + 1 条核销记录） */
function seedStore(): LicenseStoreData {
  const now = Date.now();
  return {
    devices: { dev_seed_0001: { deviceId: 'dev_seed_0001', createdAt: now - 10 * DAY_MS } },
    redemptions: {
      nonce_seed_001: {
        nonce: 'nonce_seed_001',
        code: 'XM-FS_YANG-30D-AAAAAAAA-BBBBBBBBBB',
        module: 'fs_yang',
        modules: ['fs_yang'],
        days: 30,
        deviceId: 'dev_seed_0001',
        redeemedAt: now - 5 * DAY_MS,
        userId: 'u_test_001',
      },
    },
    grants: { dev_seed_0001: [{ module: 'fs_yang', expiresAt: now + 10 * DAY_MS }] },
    users: {
      u_test_001: {
        userId: 'u_test_001',
        name: '张三',
        phone: '13800138000',
        email: 'zhangsan@example.com',
        passwordHash: 'scrypt$16384$abc$def',
        source: '小红书',
        createdAt: now - 8 * DAY_MS,
      },
      u_test_002: {
        userId: 'u_test_002',
        name: '李四',
        phone: '13900139000',
        email: 'lisi@example.com',
        passwordHash: 'scrypt$16384$abc$def',
        createdAt: now - 3 * DAY_MS,
      },
    },
    userGrants: {
      u_test_001: [{ module: 'bazi', expiresAt: now - 1 * DAY_MS }], // 已过期授权
    },
  };
}

function writeSeed(): void {
  fs.writeFileSync(tmpFile, JSON.stringify(seedStore()), 'utf8');
}

/**
 * 管理环境：临时数据文件 + 临时 config.json（R12：凭证写文件，env 仅 CONFIG_FILE 定位）
 * 直配令牌模式
 */
const adminEnv = () => {
  saveConfig({ admin: { token: 'test-admin-token-123' }, license: { jwtSecret: SECRET, enforce: false } }, tmpConfig);
  return { LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig } as NodeJS.ProcessEnv;
};
/** 生产环境（无凭证 → 路由 404 分支） */
const prodNoTokenEnv = () => {
  if (fs.existsSync(tmpConfig)) fs.unlinkSync(tmpConfig);
  return { LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig, NODE_ENV: 'production' } as NodeJS.ProcessEnv;
};
/** enforce 开启环境（模块启停鉴权判定） */
const enforceEnv = () => {
  saveConfig({ admin: { token: 'test-admin-token-123' }, license: { jwtSecret: SECRET, enforce: true } }, tmpConfig);
  return { LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig } as NodeJS.ProcessEnv;
};

describe('adminGuard 鉴权', () => {
  it('生产环境未配置 ADMIN_TOKEN → 整条路由 404', async () => {
    await withEnv(prodNoTokenEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/users`, { headers: { Authorization: 'Bearer anything' } });
        expect(resp.status).toBe(404);
      }),
    );
  });

  it('令牌不匹配 → 401', async () => {
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/users`, { headers: { Authorization: 'Bearer wrong-token' } });
        expect(resp.status).toBe(401);
      }),
    );
  });

  it('正确令牌 → 200 返回用户列表', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/users`, { headers: { Authorization: 'Bearer test-admin-token-123' } });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(body.users.length).toBe(2);
        expect(body.users[0].userId).toBe('u_test_002'); // 按注册时间倒序
        expect(body.users[0].status).toBe('active');
      }),
    );
  });
});

describe('管理员账号密码登录（R11）', () => {
  /** 账号密码模式环境（独立用户名避免共享限流器跨用例干扰） */
  const loginEnv = (username: string) => {
    saveConfig({ admin: { username, password: 's3cret-admin-pw' }, license: { jwtSecret: SECRET } }, tmpConfig);
    return { LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig } as NodeJS.ProcessEnv;
  };

  it('配置后登录成功 → 签发 2h 会话令牌，可访问管理端点', async () => {
    writeSeed();
    await withEnv(loginEnv('admin_main'), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'admin_main', password: 's3cret-admin-pw' }),
        });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(body.expiresIn).toBe(ADMIN_SESSION_TTL);
        // 令牌为 role=admin 的 JWT，有效期恰为 2 小时
        const payload = verifyAdminToken(body.token, SECRET);
        expect(payload).not.toBeNull();
        expect(payload!.role).toBe('admin');
        expect(payload!.sub).toBe('admin_main');
        expect(payload!.exp - payload!.iat).toBe(ADMIN_SESSION_TTL);
        // 会话令牌可访问管理端点
        const stats = await fetch(`${base}/api/admin/stats`, { headers: { Authorization: `Bearer ${body.token}` } });
        expect(stats.status).toBe(200);
      }),
    );
  });

  it('密码错误 → 401 统一文案「账号或密码错误」', async () => {
    writeSeed();
    await withEnv(loginEnv('admin_main'), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'admin_main', password: 'wrong-pw' }),
        });
        expect(resp.status).toBe(401);
        expect((await resp.json()).error).toBe('账号或密码错误');
      }),
    );
  });

  it('未知账号 → 401 且文案与密码错误一致（防枚举）', async () => {
    writeSeed();
    await withEnv(loginEnv('admin_main'), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'ghost_admin', password: 'whatever' }),
        });
        expect(resp.status).toBe(401);
        expect((await resp.json()).error).toBe('账号或密码错误');
      }),
    );
  });

  it('未配置账号密码（生产）→ login 与 admin 路由均 404 不暴露', async () => {
    writeSeed();
    await withEnv(prodNoTokenEnv(), () =>
      withServer(async base => {
        const login = await fetch(`${base}/api/admin/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'admin', password: 'x' }),
        });
        expect(login.status).toBe(404);
        const users = await fetch(`${base}/api/admin/users`, { headers: { Authorization: 'Bearer x' } });
        expect(users.status).toBe(404);
      }),
    );
  });

  it('连续 5 次失败 → 第 6 次 429 限流', async () => {
    writeSeed();
    await withEnv(loginEnv('admin_lock'), () =>
      withServer(async base => {
        const attempt = () =>
          fetch(`${base}/api/admin/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: 'admin_lock', password: 'bad' }),
          });
        for (let i = 0; i < 5; i++) {
          const r = await attempt();
          expect(r.status).toBe(401);
        }
        const sixth = await attempt();
        expect(sixth.status).toBe(429);
        const body = await sixth.json();
        expect(body.error).toContain('失败次数过多');
      }),
    );
  });

  it('普通用户令牌（无 role）访问管理端点 → 401 不被放行', async () => {
    writeSeed();
    await withEnv(loginEnv('admin_main'), () =>
      withServer(async base => {
        const userToken = signToken({ deviceId: 'dev_seed_0001', grants: [], userId: 'u_test_001' }, SECRET);
        const resp = await fetch(`${base}/api/admin/users`, { headers: { Authorization: `Bearer ${userToken}` } });
        expect(resp.status).toBe(401);
      }),
    );
  });

  it('登录成功写入审计日志 admin-login', async () => {
    writeSeed();
    await withEnv(loginEnv('admin_audit'), () =>
      withServer(async base => {
        const login = await fetch(`${base}/api/admin/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: 'admin_audit', password: 's3cret-admin-pw' }),
        });
        const { token } = await login.json();
        const logs = await (await fetch(`${base}/api/admin/audit-logs`, { headers: { Authorization: `Bearer ${token}` } })).json();
        expect(logs.logs[0].action).toBe('admin-login');
        expect(logs.logs[0].target).toBe('admin_audit');
      }),
    );
  });
});

describe('用户管理', () => {
  it('listUsers q 搜索：手机号/名字命中，未命中返回空', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const auth = { headers: { Authorization: 'Bearer test-admin-token-123' } };
        const hit = await (await fetch(`${base}/api/admin/users?q=13800138000`, auth)).json();
        expect(hit.users.length).toBe(1);
        expect(hit.users[0].userId).toBe('u_test_001');
        const hitName = await (await fetch(`${base}/api/admin/users?q=李四`, auth)).json();
        expect(hitName.users.length).toBe(1);
        expect(hitName.users[0].userId).toBe('u_test_002');
        const miss = await (await fetch(`${base}/api/admin/users?q=不存在的名字`, auth)).json();
        expect(miss.users.length).toBe(0);
      }),
    );
  });

  it('setUserStatus 禁用后列表显示 disabled；非法状态 400', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const auth = { headers: { Authorization: 'Bearer test-admin-token-123' } };
        const resp = await fetch(`${base}/api/admin/users/u_test_001/status`, {
          ...auth,
          method: 'POST',
          headers: { ...auth.headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'disabled' }),
        });
        expect(resp.status).toBe(200);
        const list = await (await fetch(`${base}/api/admin/users?q=13800138000`, auth)).json();
        expect(list.users[0].status).toBe('disabled');
        const bad = await fetch(`${base}/api/admin/users/u_test_001/status`, {
          ...auth,
          method: 'POST',
          headers: { ...auth.headers, 'Content-Type': 'application/json' },
          body: JSON.stringify({ status: 'banned' }),
        });
        expect(bad.status).toBe(400);
      }),
    );
  });

  it('getUserDetail：含过期授权与关联核销记录', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const auth = { headers: { Authorization: 'Bearer test-admin-token-123' } };
        const body = await (await fetch(`${base}/api/admin/users/u_test_001`, auth)).json();
        expect(body.user.userId).toBe('u_test_001');
        expect(body.user.grants.length).toBe(1); // 含已过期 bazi
        expect(body.user.grants[0].expiresAt).toBeLessThan(Date.now());
        expect(body.user.redemptions.length).toBe(1); // 关联核销记录
        expect(body.user.redemptions[0].code).toContain('FS_YANG');
        // 不存在 → 404
        const miss = await fetch(`${base}/api/admin/users/u_not_exist`, auth);
        expect(miss.status).toBe(404);
      }),
    );
  });
});

describe('用户授权（grant/revoke）', () => {
  it('账号轨道：grant → 详情含新授权 → revoke 撤销 → 再 revoke 404', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const auth = { headers: { Authorization: 'Bearer test-admin-token-123' } };
        const post = (path: string, body: unknown) =>
          fetch(`${base}${path}`, {
            ...auth,
            method: 'POST',
            headers: { ...auth.headers, 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
        const g = await post('/api/admin/grant', { target: '13800138000', module: 'ziwei', days: 30 });
        expect(g.status).toBe(200);
        const d1 = await (await fetch(`${base}/api/admin/users/u_test_001`, auth)).json();
        expect(d1.user.grants.some((x: { module: string }) => x.module === 'ziwei')).toBe(true);
        const r = await post('/api/admin/revoke', { target: '13800138000', module: 'ziwei' });
        expect(r.status).toBe(200);
        const d2 = await (await fetch(`${base}/api/admin/users/u_test_001`, auth)).json();
        expect(d2.user.grants.some((x: { module: string }) => x.module === 'ziwei')).toBe(false);
        const r2 = await post('/api/admin/revoke', { target: '13800138000', module: 'ziwei' });
        expect(r2.status).toBe(404);
      }),
    );
  });

  it('设备轨道：未注册设备 grant 建行，devices 列表可查，revoke 后清空', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const auth = { headers: { Authorization: 'Bearer test-admin-token-123' } };
        const post = (path: string, body: unknown) =>
          fetch(`${base}${path}`, {
            ...auth,
            method: 'POST',
            headers: { ...auth.headers, 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
        await post('/api/admin/grant', { target: 'dev_new_9999', module: 'fs_yin', days: 7 });
        const devices = await (await fetch(`${base}/api/admin/devices?q=dev_new_9999`, auth)).json();
        expect(devices.devices.length).toBe(1);
        expect(devices.devices[0].grants.some((x: { module: string }) => x.module === 'fs_yin')).toBe(true);
        await post('/api/admin/revoke', { target: 'dev_new_9999', module: 'fs_yin' });
        const after = await (await fetch(`${base}/api/admin/devices?q=dev_new_9999`, auth)).json();
        expect(after.devices[0].grants.length).toBe(0);
        // 不存在的设备 revoke → 404
        const miss = await post('/api/admin/revoke', { target: 'dev_nope', module: 'fs_yin' });
        expect(miss.status).toBe(404);
      }),
    );
  });

  it('grant 非法模块/天数 → 400', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/grant`, {
          method: 'POST',
          headers: { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' },
          body: JSON.stringify({ target: '13800138000', module: 'hack', days: 30 }),
        });
        expect(resp.status).toBe(400);
      }),
    );
  });
});

describe('兑换码生成', () => {
  it('生成成功且可验签；count 超限/非法模块 → 400', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const post = (body: unknown) =>
          fetch(`${base}/api/admin/generate-codes`, {
            method: 'POST',
            headers: { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
        const ok = await post({ module: 'fs_yang', days: 30, count: 5 });
        expect(ok.status).toBe(200);
        const body = await ok.json();
        expect(body.codes.length).toBe(5);
        for (const code of body.codes) {
          const info = parseRedeemCode(code, SECRET);
          expect(info).not.toBeNull();
          expect(info!.module).toBe('fs_yang');
        }
        const over = await post({ module: 'fs_yang', days: 30, count: 1001 });
        expect(over.status).toBe(400);
        const badModule = await post({ module: 'hack', days: 30, count: 1 });
        expect(badModule.status).toBe(400);
      }),
    );
  });

  it('次数码：quota 入参生成 N 码并验签（days 同时传入被忽略）；quota 边界 → 400', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const post = (body: unknown) =>
          fetch(`${base}/api/admin/generate-codes`, {
            method: 'POST',
            headers: { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
        const ok = await post({ module: 'fs_yang', quota: 100, days: 30, count: 5 });
        expect(ok.status).toBe(200);
        const body = await ok.json();
        expect(body.codes.length).toBe(5);
        expect(body.quota).toBe(100);
        expect(body.days).toBeUndefined(); // 次数码响应不带 days
        for (const code of body.codes) {
          const info = parseRedeemCode(code, SECRET);
          expect(info).not.toBeNull();
          expect(info!.module).toBe('fs_yang');
          expect(info!.quota).toBe(100);
          expect(info!.days).toBe(0); // 次数码 days=0（spec 4.1 RedeemInfo）
        }
        const zero = await post({ module: 'fs_yang', quota: 0, count: 1 });
        expect(zero.status).toBe(400);
        const over = await post({ module: 'fs_yang', quota: 100001, count: 1 });
        expect(over.status).toBe(400);
      }),
    );
  });

  it('时间码缺省天数（days 与 quota 都未传）→ 默认 30D', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const post = (body: unknown) =>
          fetch(`${base}/api/admin/generate-codes`, {
            method: 'POST',
            headers: { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
        const ok = await post({ module: 'fs_yang', count: 2 });
        expect(ok.status).toBe(200);
        const body = await ok.json();
        expect(body.days).toBe(30);
        expect(body.quota).toBeUndefined();
        const info = parseRedeemCode(body.codes[0], SECRET);
        expect(info).not.toBeNull();
        expect(info!.days).toBe(30);
        expect(info!.quota).toBeUndefined();
      }),
    );
  });
});

describe('前台模块管理（启停）', () => {
  it('toggleModule → /api/auth/status 下发 moduleFlags', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const toggle = await fetch(`${base}/api/admin/modules/toggle`, {
          method: 'POST',
          headers: { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' },
          body: JSON.stringify({ module: 'fs_yang', enabled: false }),
        });
        expect(toggle.status).toBe(200);
        const status = await (await fetch(`${base}/api/auth/status`)).json();
        expect(status.moduleFlags.fs_yang.enabled).toBe(false);
        expect(status.moduleFlags.bazi).toBeUndefined(); // 未记录 = 启用
        const catalog = await (await fetch(`${base}/api/admin/modules`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        const fsYang = catalog.modules.find((m: { id: string }) => m.id === 'fs_yang');
        expect(fsYang.enabled).toBe(false);
        expect(fsYang.mounts.length).toBeGreaterThan(0);
        expect(fsYang.label).toBe('阳宅风水');
      }),
    );
  });

  it('evaluateAuthDecision：enforce 开启 + 模块下线 → 403；关闭 → 放行；数组任一可用放行', async () => {
    const flags = { fs_yang: { enabled: false, updatedAt: Date.now() } };
    const token = signToken({ deviceId: 'dev_test', grants: [{ module: 'fs_yang', expiresAt: Date.now() + DAY_MS }] }, SECRET);
    // R12：enforce 由 config.json 驱动，withEnv 注入 CONFIG_FILE 定位临时配置，evaluateAuthDecision 走真实业务路径
    await withEnv(enforceEnv(), async () => {
      // enforce 开 + 下线 → 403（无论是否持有效授权）
      const d1 = evaluateAuthDecision('fs_yang', `Bearer ${token}`, undefined, flags);
      expect(d1.ok).toBe(false);
      expect(d1.status).toBe(403);
      // 数组守卫：fs_yang 下线但 fs_yin 在线 → 任一可用放行
      const d3 = evaluateAuthDecision(['fs_yang', 'fs_yin'], undefined, undefined, flags);
      expect(d3.ok).toBe(false); // 无令牌仍 401（enforce 开），但不会因维护中 403 —— 检查错误信息区分
      expect(d3.status).toBe(401);
      const d4 = evaluateAuthDecision(['fs_yang', 'fs_yin'], `Bearer ${signToken({ deviceId: 'dev', grants: [{ module: 'fs_yin', expiresAt: Date.now() + DAY_MS }] }, SECRET)}`, undefined, flags);
      expect(d4.ok).toBe(true);
      // 全部下线 → 403 维护中
      const flags2 = { fs_yang: { enabled: false, updatedAt: 1 }, fs_yin: { enabled: false, updatedAt: 1 } };
      const d5 = evaluateAuthDecision(['fs_yang', 'fs_yin'], `Bearer ${token}`, undefined, flags2);
      expect(d5.ok).toBe(false);
      expect(d5.status).toBe(403);
      expect(d5.error).toContain('维护中');
    });
    // enforce 关（dev 零感知）→ 放行
    await withEnv(adminEnv(), async () => {
      const d2 = evaluateAuthDecision('fs_yang', undefined, undefined, flags);
      expect(d2.ok).toBe(true);
    });
  });
});

describe('系统配置读写（R12 config.json）', () => {
  it('GET 脱敏视图：开关/标志可见，明文敏感字段不回显', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const b = await (await fetch(`${base}/api/admin/config`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        const c = b.config;
        expect(c.register).toEqual({ emailVerify: false, smsVerify: false, mode: 'none', required: { email: false, sms: false } });
        expect(c.admin.tokenConfigured).toBe(true);
        expect(c.admin.passwordConfigured).toBe(false);
        expect(c.license.enforce).toBe(false);
        expect(c.gemini.apiKeyConfigured).toBe(false);
        const raw = JSON.stringify(b);
        expect(raw).not.toContain('test-admin-token-123'); // 令牌不回显
        expect(raw).not.toContain(SECRET); // jwtSecret 不回显
      }),
    );
  });

  it('POST 白名单写入：register 开关 + enforce 生效（config.json 驱动）', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const save = await fetch(`${base}/api/admin/config`, {
          method: 'POST',
          headers: { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' },
          body: JSON.stringify({ register: { emailVerify: true, smsVerify: true, mode: 'both' }, license: { enforce: true } }),
        });
        expect(save.status).toBe(200);
        const c = (await save.json()).config;
        expect(c.register.emailVerify).toBe(true);
        expect(c.register.required).toEqual({ email: true, sms: true });
        expect(c.license.enforce).toBe(true);
        // 写文件后重新读（无缓存）：文件里真实含新配置
        const onDisk = JSON.parse(fs.readFileSync(tmpConfig, 'utf8'));
        expect(onDisk.register.mode).toBe('both');
        expect(onDisk.license.enforce).toBe(true);
        // 审计日志记录
        const logs = await (await fetch(`${base}/api/admin/audit-logs`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(logs.logs.some((l: { action: string }) => l.action === 'update-config')).toBe(true);
      }),
    );
  });

  it('POST 空密码/空 key 不覆盖旧值；非法 mode → 400', async () => {
    writeSeed();
    // 先写入既有密码与 key
    saveConfig({ admin: { username: 'boss', password: 'old-password-9' }, gemini: { apiKey: 'gk-old' } }, tmpConfig);
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const auth = { headers: { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' } };
        // 空密码/空 key → 不覆盖
        const save = await fetch(`${base}/api/admin/config`, {
          ...auth,
          method: 'POST',
          body: JSON.stringify({ admin: { username: 'boss', password: '' }, gemini: { apiKey: '' } }),
        });
        expect(save.status).toBe(200);
        const onDisk = JSON.parse(fs.readFileSync(tmpConfig, 'utf8'));
        expect(onDisk.admin.password).toBe('old-password-9');
        expect(onDisk.gemini.apiKey).toBe('gk-old');
        // 非法 mode → 400
        const bad = await fetch(`${base}/api/admin/config`, { ...auth, method: 'POST', body: JSON.stringify({ register: { mode: 'hack' } }) });
        expect(bad.status).toBe(400);
        // 非对象体 → 400
        const bad2 = await fetch(`${base}/api/admin/config`, { ...auth, method: 'POST', body: JSON.stringify('x') });
        expect(bad2.status).toBe(400);
      }),
    );
  });
});

describe('P3 收款码图片上传（/api/admin/payment/qr-upload）', () => {
  // 1x1 透明 png 的最小 dataURI
  const TINY_PNG_BASE64 = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

  it('未带令牌 → 401；非法 dataURI → 400', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const noAuth = await fetch(`${base}/api/admin/payment/qr-upload`, { method: 'POST', body: '{}' });
        expect(noAuth.status).toBe(401);
        const auth = { headers: { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' } };
        const bad = await fetch(`${base}/api/admin/payment/qr-upload`, { ...auth, method: 'POST', body: JSON.stringify({ dataUrl: 'http://evil/x.png' }) });
        expect(bad.status).toBe(400);
        const bad2 = await fetch(`${base}/api/admin/payment/qr-upload`, { ...auth, method: 'POST', body: JSON.stringify({ dataUrl: 'data:image/svg+xml;base64,AAAA' }) });
        expect(bad2.status).toBe(400);
      }),
    );
  });

  it('合法 png 落盘 uploads/ 并返回 /uploads/ 地址；审计留痕', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const auth = { headers: { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' } };
        const up = await fetch(`${base}/api/admin/payment/qr-upload`, { ...auth, method: 'POST', body: JSON.stringify({ dataUrl: `data:image/png;base64,${TINY_PNG_BASE64}` }) });
        expect(up.status).toBe(200);
        const { url } = (await up.json()) as { url: string };
        expect(url).toMatch(/^\/uploads\/payment-qr-\d+-[0-9a-f]+\.png$/);
        // 落盘校验后清理（进程 cwd = 项目根，不污染仓库）
        const disk = path.join(process.cwd(), url);
        expect(fs.existsSync(disk)).toBe(true);
        expect(fs.statSync(disk).size).toBeGreaterThan(0);
        fs.unlinkSync(disk);
        // 审计留痕
        const logs = await (await fetch(`${base}/api/admin/audit-logs`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(logs.logs.some((l: { action: string }) => l.action === 'upload-payment-qr')).toBe(true);
      }),
    );
  });
});

describe('操作审计', () => {
  it('写操作记录 audit，listAuditLogs 倒序返回', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const auth = { headers: { Authorization: 'Bearer test-admin-token-123' } };
        const post = (path: string, body: unknown) =>
          fetch(`${base}${path}`, {
            ...auth,
            method: 'POST',
            headers: { ...auth.headers, 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
        await post('/api/admin/grant', { target: '13800138000', module: 'ziwei', days: 30 });
        await post('/api/admin/revoke', { target: '13800138000', module: 'ziwei' });
        await post('/api/admin/users/u_test_001/status', { status: 'disabled' });
        await post('/api/admin/modules/toggle', { module: 'fs_yang', enabled: false });
        const logs = await (await fetch(`${base}/api/admin/audit-logs`, auth)).json();
        expect(logs.logs.length).toBe(4);
        // 倒序：最新在前
        const times = logs.logs.map((l: { at: number }) => l.at);
        expect([...times].sort((a, b) => b - a)).toEqual(times);
        const actions = logs.logs.map((l: { action: string }) => l.action);
        expect(actions).toContain('grant');
        expect(actions).toContain('revoke');
        expect(actions).toContain('set-status');
        expect(actions).toContain('toggle-module');
        expect(logs.logs[0].detail).toContain('模块下线');
      }),
    );
  });
});

describe('后台用户增删（R3）', () => {
  const authJson = { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' };

  it('POST 创建用户成功 → 返回 userId/name，列表可见，手机号归一化', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/users`, {
          method: 'POST',
          headers: authJson,
          body: JSON.stringify({ name: '王五', phone: ' 13700137000 ', email: '', password: 'new-pass-123' }),
        });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(body.userId).toMatch(/^u_/);
        expect(body.name).toBe('王五');
        expect(body.phone).toBe('13700137000'); // normalizeIdentifier 归一化
        expect(body.email).toBeUndefined();
        // 列表可见（注册时间倒序，新用户在前）
        const list = await (await fetch(`${base}/api/admin/users?q=王五`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(list.users.length).toBe(1);
        expect(list.users[0].userId).toBe(body.userId);
        expect(list.users[0].status).toBe('active');
        // 审计留痕
        const logs = await (await fetch(`${base}/api/admin/audit-logs`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(logs.logs.some((l: { action: string }) => l.action === 'create-user')).toBe(true);
      }),
    );
  });

  it('标识冲突（手机号/邮箱已注册）→ 409；非法入参 → 400', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const post = (body: unknown) =>
          fetch(`${base}/api/admin/users`, { method: 'POST', headers: authJson, body: JSON.stringify(body) });
        // 手机号冲突
        const dupPhone = await post({ name: '某人', phone: '13800138000', password: 'new-pass-123' });
        expect(dupPhone.status).toBe(409);
        expect((await dupPhone.json()).error).toContain('已注册');
        // 邮箱冲突
        const dupEmail = await post({ name: '某人', email: 'lisi@example.com', password: 'new-pass-123' });
        expect(dupEmail.status).toBe(409);
        // 缺名字
        const noName = await post({ phone: '13700137000', password: 'new-pass-123' });
        expect(noName.status).toBe(400);
        // 密码过短
        const shortPwd = await post({ name: '某人', phone: '13700137000', password: '1234567' });
        expect(shortPwd.status).toBe(400);
        // 手机邮箱全缺
        const noContact = await post({ name: '某人', password: 'new-pass-123' });
        expect(noContact.status).toBe(400);
        expect((await noContact.json()).error).toContain('至少填一个');
        // 手机号格式错误
        const badPhone = await post({ name: '某人', phone: '12345', password: 'new-pass-123' });
        expect(badPhone.status).toBe(400);
      }),
    );
  });

  it('DELETE 删除用户 → 授权/用户行清除，核销台账保留，详情 404', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/users/u_test_001`, {
          method: 'DELETE',
          headers: { Authorization: 'Bearer test-admin-token-123' },
        });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(body.userId).toBe('u_test_001');
        expect(body.name).toBe('张三');
        expect(body.removedGrants).toBe(1); // 过期 bazi 授权随删
        expect(body.relatedRedemptions).toBe(1); // 关联核销记录数返回
        // 详情 → 404
        const detail = await fetch(`${base}/api/admin/users/u_test_001`, { headers: { Authorization: 'Bearer test-admin-token-123' } });
        expect(detail.status).toBe(404);
        // 列表仅剩 1 人
        const list = await (await fetch(`${base}/api/admin/users`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(list.users.length).toBe(1);
        expect(list.users[0].userId).toBe('u_test_002');
        // 核销台账保留（nonce 是防重复核销主键，删除会导致已用兑换码可再次核销）
        const disk = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
        expect(disk.redemptions.nonce_seed_001).toBeDefined();
        expect(disk.redemptions.nonce_seed_001.userId).toBe('u_test_001'); // 仅解除归属关联保留记录
        expect(disk.userGrants.u_test_001).toBeUndefined();
        // 审计留痕
        const logs = await (await fetch(`${base}/api/admin/audit-logs`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(logs.logs.some((l: { action: string }) => l.action === 'delete-user')).toBe(true);
      }),
    );
  });

  it('DELETE 不存在的用户 → 404', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/users/u_not_exist`, {
          method: 'DELETE',
          headers: { Authorization: 'Bearer test-admin-token-123' },
        });
        expect(resp.status).toBe(404);
      }),
    );
  });
});

describe('API 清单与统计', () => {
  it('api-catalog：端点清单 + 限流快照 + 配置问题 + 引擎健康', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const body = await (await fetch(`${base}/api/admin/api-catalog`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(body.endpoints.length).toBeGreaterThan(40);
        expect(body.endpoints.some((e: { path: string }) => e.path === '/api/calculate')).toBe(true);
        expect(body.endpoints.some((e: { path: string }) => e.path === '/api/admin/stats')).toBe(true);
        expect(body.rateLimits.analyze).toContain('60');
        expect(Array.isArray(body.configIssues)).toBe(true);
        expect(Array.isArray(body.engines)).toBe(true);
        expect(body.engines.length).toBeGreaterThan(0);
      }),
    );
  });

  it('stats 统计数值正确', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const body = await (await fetch(`${base}/api/admin/stats`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(body.users).toBe(2);
        expect(body.devices).toBe(1);
        expect(body.redemptions).toBe(1);
        expect(body.activeGrants).toBe(1); // 设备 fs_yang 有效；用户 bazi 已过期不计
        expect(body.disabledUsers).toBe(0);
        expect(body.disabledModules).toBe(0);
      }),
    );
  });

  it('stats：次数轨授权双轨计数 + pendingPayOrders 统计（spec 6.2 / 5.4）', async () => {
    const store = seedStore();
    store.grants.dev_seed_0001.push({ module: 'ziwei', expiresAt: 0, quota: 100, used: 30 }); // 次数轨有效
    store.grants.dev_seed_0001.push({ module: 'fs_yin', expiresAt: 0, quota: 10, used: 10 }); // 次数轨耗尽
    store.payOrders = {
      P_test_001: { id: 'P_test_001', deviceId: 'dev_seed_0001', module: 'bazi', payChannel: 'personal', status: 'pending', submittedAt: Date.now() - 2000, note: '微信-001' },
      P_test_002: { id: 'P_test_002', deviceId: 'dev_seed_0001', module: 'ziwei', payChannel: 'personal', status: 'confirmed', submittedAt: Date.now() - 3000, confirmedAt: Date.now() - 1000, note: '微信-002' },
    };
    fs.writeFileSync(tmpFile, JSON.stringify(store), 'utf8');
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const body = await (await fetch(`${base}/api/admin/stats`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(body.activeGrants).toBe(2); // 设备 fs_yang 时间轨 + ziwei 次数轨；fs_yin 耗尽不计、用户 bazi 已过期不计
        expect(body.pendingPayOrders).toBe(1);
      }),
    );
  });
});

/** R16 Logto 实测端点环境：email.mode=logto + 可选 logto 凭证（不传凭证 → 凭证不全分支） */
const logtoEnv = (logto?: { endpoint: string; appId: string; appSecret: string }) => {
  saveConfig(
    { admin: { token: 'test-admin-token-123' }, license: { jwtSecret: SECRET }, email: { mode: 'logto' }, ...(logto ? { logto } : {}) },
    tmpConfig,
  );
  return { LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig } as NodeJS.ProcessEnv;
};

describe('R16 用户来源字段', () => {
  it('列表与详情透传 source（种子用户为小红书）', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const list = await (await fetch(`${base}/api/admin/users`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        const u1 = list.users.find((u: { userId: string }) => u.userId === 'u_test_001');
        expect(u1.source).toBe('小红书');
        const detail = await (await fetch(`${base}/api/admin/users/u_test_001`, { headers: { Authorization: 'Bearer test-admin-token-123' } })).json();
        expect(detail.user.source).toBe('小红书');
      }),
    );
  });
});

describe('R16 Logto 实测端点 /api/admin/verify/logto-test', () => {
  const H = { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' };

  it('action 非法 / 邮箱不合法 / verify 缺 6 位码 → 400', async () => {
    await withEnv(logtoEnv({ endpoint: 'https://logto.example.com', appId: 'app-1', appSecret: 'sec-1' }), () =>
      withServer(async base => {
        const r1 = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'hack', email: 'a@b.com' }) });
        expect(r1.status).toBe(400);
        const r2 = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'send', email: 'not-an-email' }) });
        expect(r2.status).toBe(400);
        const r3 = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'verify', email: 'a@b.com', code: '12ab' }) });
        expect(r3.status).toBe(400);
      }),
    );
  });

  it('email.mode 非 logto → 400 提示切换模式', async () => {
    writeSeed();
    await withEnv(adminEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'send', email: 'a@b.com' }) });
        expect(resp.status).toBe(400);
        expect(await resp.text()).toContain('logto');
      }),
    );
  });

  it('凭证不全 → 400 提示未配置', async () => {
    await withEnv(logtoEnv(), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'send', email: 'a@b.com' }) });
        expect(resp.status).toBe(400);
        expect(await resp.text()).toContain('未配置');
      }),
    );
  });

  it('send → 透传 sendVerifyCode 结果与参数', async () => {
    vi.mocked(sendVerifyCode).mockResolvedValueOnce({ ok: true });
    await withEnv(logtoEnv({ endpoint: 'https://logto.example.com', appId: 'app-1', appSecret: 'sec-1' }), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'send', email: 'a@b.com' }) });
        expect(resp.status).toBe(200);
        expect(await resp.json()).toEqual({ ok: true });
        expect(vi.mocked(sendVerifyCode)).toHaveBeenCalledWith(
          'email',
          'a@b.com',
          expect.objectContaining({ mode: 'logto' }),
          expect.objectContaining({ endpoint: 'https://logto.example.com', appId: 'app-1', appSecret: 'sec-1' }),
        );
      }),
    );
  });

  it('verify → 透传 consumeVerifyCode 结果与参数', async () => {
    vi.mocked(consumeVerifyCode).mockResolvedValueOnce({ ok: true });
    await withEnv(logtoEnv({ endpoint: 'https://logto.example.com', appId: 'app-1', appSecret: 'sec-1' }), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/verify/logto-test`, { method: 'POST', headers: H, body: JSON.stringify({ action: 'verify', email: 'a@b.com', code: '123456' }) });
        expect(resp.status).toBe(200);
        expect(await resp.json()).toEqual({ ok: true });
        expect(vi.mocked(consumeVerifyCode)).toHaveBeenCalledWith(
          'email',
          'a@b.com',
          '123456',
          expect.objectContaining({ mode: 'logto' }),
          expect.objectContaining({ endpoint: 'https://logto.example.com' }),
        );
      }),
    );
  });
});

// ─── P3 收款订单管理（spec 5.4/5.6/5.7） ───

/** P3 收款订单种子：1 用户待确认单 + 1 设备待确认单 + 1 已确认历史单（含 grantedCode） */
function seedPayOrders(): LicenseStoreData {
  const store = seedStore();
  const now = Date.now();
  store.payOrders = {
    P_u001: { id: 'P_u001', deviceId: 'dev_seed_0001', userId: 'u_test_001', module: 'bazi', amount: 98, payChannel: 'personal', status: 'pending', submittedAt: now - 2000, note: '微信-001' },
    P_dev001: { id: 'P_dev001', deviceId: 'dev_seed_0001', module: 'ziwei', payChannel: 'personal', status: 'pending', submittedAt: now - 3000, note: '支付宝-002' },
    P_hist001: { id: 'P_hist001', deviceId: 'dev_seed_0001', module: 'fs_yang', payChannel: 'personal', status: 'confirmed', submittedAt: now - 4000, confirmedAt: now - 1000, note: '历史-003', grantedCode: 'XM-FS_YANG-30D-AAAA-BBBBBBBBBB' },
  };
  return store;
}

/** P3 收款环境：payment.confirmMode 可配（grant 直接落轨 / code 生成码） */
const payEnv = (confirmMode: 'grant' | 'code') => {
  saveConfig(
    { admin: { token: 'test-admin-token-123' }, license: { jwtSecret: SECRET, enforce: false }, payment: { confirmMode, defaultDays: 30, defaultQuota: 100 } },
    tmpConfig,
  );
  return { LICENSE_DATA_FILE: tmpFile, CONFIG_FILE: tmpConfig } as NodeJS.ProcessEnv;
};

describe('P3 收款订单管理（admin pay-orders）', () => {
  const H = { Authorization: 'Bearer test-admin-token-123', 'Content-Type': 'application/json' };
  const AH = { Authorization: 'Bearer test-admin-token-123' };

  it('列表：all 倒序 + join 用户信息；pending 过滤；非法 status 400', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedPayOrders()), 'utf8');
    await withEnv(payEnv('grant'), () =>
      withServer(async base => {
        const all = await (await fetch(`${base}/api/admin/pay-orders`, { headers: AH })).json();
        expect(all.orders.length).toBe(3);
        expect(all.orders[0].id).toBe('P_u001'); // 按 submittedAt 倒序
        expect(all.orders[0].user).toEqual(expect.objectContaining({ userId: 'u_test_001', name: '张三', source: '小红书' }));
        expect(all.orders[1].user).toBeUndefined(); // 设备单无 join
        const pend = await (await fetch(`${base}/api/admin/pay-orders?status=pending`, { headers: AH })).json();
        expect(pend.orders.length).toBe(2);
        const bad = await fetch(`${base}/api/admin/pay-orders?status=hack`, { headers: AH });
        expect(bad.status).toBe(400);
      }),
    );
  });

  it('confirm：grant 模式 + grantDays 直接落轨（userGrants 叠加、台账不变、pendingPayOrders 递减、审计）', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedPayOrders()), 'utf8');
    const t0 = Date.now();
    await withEnv(payEnv('grant'), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/pay-orders/P_u001/confirm`, { method: 'POST', headers: H, body: JSON.stringify({ grantDays: 15 }) });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(body.order.status).toBe('confirmed');
        expect(body.code).toBeUndefined(); // grant 模式无码
        const disk = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
        const g = disk.userGrants.u_test_001.find((x: { module: string }) => x.module === 'bazi');
        expect(g).toBeDefined();
        // mergeGrants 叠加：旧过期授权 → expiresAt = max(旧, now) + 15 天 ≈ now + 15 天
        expect(g.expiresAt).toBeGreaterThanOrEqual(t0 + 15 * DAY_MS);
        expect(g.expiresAt).toBeLessThan(t0 + 16 * DAY_MS);
        expect(Object.keys(disk.redemptions).length).toBe(1); // grant 不经 applyRedemption，台账不变
        // 统计递减：2 pending → 1
        const stats = await (await fetch(`${base}/api/admin/stats`, { headers: AH })).json();
        expect(stats.pendingPayOrders).toBe(1);
        // 审计留痕
        const logs = await (await fetch(`${base}/api/admin/audit-logs`, { headers: AH })).json();
        expect(logs.logs.some((l: { action: string }) => l.action === 'pay-confirm')).toBe(true);
      }),
    );
  });

  it('confirm：grant 模式 + grantQuota 次数轨（设备单落 grants，expiresAt=0）', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedPayOrders()), 'utf8');
    await withEnv(payEnv('grant'), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/pay-orders/P_dev001/confirm`, { method: 'POST', headers: H, body: JSON.stringify({ grantQuota: 50 }) });
        expect(resp.status).toBe(200);
        const disk = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
        const g = disk.grants.dev_seed_0001.find((x: { module: string }) => x.module === 'ziwei');
        expect(g).toEqual(expect.objectContaining({ module: 'ziwei', expiresAt: 0, quota: 50, used: 0 }));
      }),
    );
  });

  it('confirm：参数校验（双传 400 / 非法 400）+ 非 pending 409 + 不存在 404', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedPayOrders()), 'utf8');
    await withEnv(payEnv('grant'), () =>
      withServer(async base => {
        const r1 = await fetch(`${base}/api/admin/pay-orders/P_u001/confirm`, { method: 'POST', headers: H, body: JSON.stringify({ grantDays: 15, grantQuota: 10 }) });
        expect(r1.status).toBe(400);
        const r2 = await fetch(`${base}/api/admin/pay-orders/P_u001/confirm`, { method: 'POST', headers: H, body: JSON.stringify({ grantDays: 'abc' }) });
        expect(r2.status).toBe(400);
        const r3 = await fetch(`${base}/api/admin/pay-orders/P_hist001/confirm`, { method: 'POST', headers: H, body: JSON.stringify({}) });
        expect(r3.status).toBe(409); // 已处理订单不可再确认
        const r4 = await fetch(`${base}/api/admin/pay-orders/P_ghost/confirm`, { method: 'POST', headers: H, body: JSON.stringify({}) });
        expect(r4.status).toBe(404);
      }),
    );
  });

  it('confirm：code 模式 + 不传参数 → 默认时间码返回 code 存 grantedCode（不入台账不落轨）', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedPayOrders()), 'utf8');
    await withEnv(payEnv('code'), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/pay-orders/P_u001/confirm`, { method: 'POST', headers: H, body: JSON.stringify({}) });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(typeof body.code).toBe('string');
        expect(body.code.length).toBeGreaterThan(10);
        expect(body.order.grantedCode).toBe(body.code);
        const disk = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
        expect(Object.keys(disk.redemptions).length).toBe(1); // 不入台账（未核销）
        expect(disk.userGrants.u_test_001.length).toBe(1); // 不落轨（仍只有旧过期 bazi 授权）
      }),
    );
  });

  it('reject：填备注 → rejected + adminNote 存储 + 审计 + 无授权落库', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedPayOrders()), 'utf8');
    await withEnv(payEnv('grant'), () =>
      withServer(async base => {
        const resp = await fetch(`${base}/api/admin/pay-orders/P_dev001/reject`, { method: 'POST', headers: H, body: JSON.stringify({ adminNote: '收款码截图模糊，请重新提交' }) });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(body.order.status).toBe('rejected');
        expect(body.order.adminNote).toBe('收款码截图模糊，请重新提交');
        const disk = JSON.parse(fs.readFileSync(tmpFile, 'utf8'));
        expect(disk.payOrders.P_dev001.status).toBe('rejected');
        expect(disk.grants.dev_seed_0001.find((x: { module: string }) => x.module === 'ziwei')).toBeUndefined(); // 无授权落库
        const logs = await (await fetch(`${base}/api/admin/audit-logs`, { headers: AH })).json();
        expect(logs.logs.some((l: { action: string }) => l.action === 'pay-reject')).toBe(true);
      }),
    );
  });

  it('流转闭环（spec 5.7）：license 提交 → admin 待确认可见 → confirm 次数轨 → 用户端查询 confirmed', async () => {
    fs.writeFileSync(tmpFile, JSON.stringify(seedStore()), 'utf8'); // 无预置订单
    await withEnv(payEnv('grant'), () =>
      withServer(async base => {
        // 1. 用户端提交（Task 3.2 license.ts 端点）
        const sub = await fetch(`${base}/api/license/pay/orders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId: 'dev_seed_0001', module: 'bazi', note: '微信-流转-001', amount: 98 }),
        });
        expect(sub.status).toBe(201);
        const orderId = (await sub.json()).order.id;
        // 2. admin 待确认列表可见
        const pend = await (await fetch(`${base}/api/admin/pay-orders?status=pending`, { headers: AH })).json();
        expect(pend.orders.some((o: { id: string }) => o.id === orderId)).toBe(true);
        // 3. admin confirm 次数轨
        const conf = await fetch(`${base}/api/admin/pay-orders/${orderId}/confirm`, { method: 'POST', headers: H, body: JSON.stringify({ grantQuota: 30 }) });
        expect(conf.status).toBe(200);
        // 4. 用户端查询状态流转为 confirmed
        const mine = await (await fetch(`${base}/api/license/pay/orders?deviceId=dev_seed_0001`)).json();
        const mineOrder = mine.orders.find((o: { id: string }) => o.id === orderId);
        expect(mineOrder.status).toBe('confirmed');
      }),
    );
  });
});
