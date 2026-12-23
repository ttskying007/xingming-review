/**
 * 发布前体检 — auth 路由补测（session 换发 / redeem 核销 / 非法输入 / 登录限流）
 * 隔离：LICENSE_DATA_FILE 指向临时 JSON 文件，每用例重建，防跨用例污染；
 *       登录限速为模块级单例，各用例使用不同登录标识避免互相影响。
 *       B878：redeem/verify/send 接入 createRateLimiter 后，beforeEach 清空共享限流桶。
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { resetRateLimitBucketsForTest } from '../../server/middleware/rateLimit.ts';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'net';
import { authRouter } from '../../server/routes/auth';
import { generateRedeemCode } from '../../server/license_core';
import { saveConfig } from '../../server/config_store';
import { peekVerifyCode } from '../../server/verify_codes';
import { loadStore } from '../../server/data_store';
import { listUsers } from '../../server/routes/admin';
import { setRegionResolverForTest, clearRegionCacheForTest } from '../../server/middleware/activityLog';

const SECRET = 'a'.repeat(40);
const STORE_FILE = path.resolve(process.cwd(), 'tests', 'server', '.tmp_auth_store.json');
const TMP_CONFIG = path.resolve(process.cwd(), 'tests', 'server', '.tmp_auth_config.json');

async function withServer(fn: (base: string) => Promise<void>): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(authRouter);
  const srv = app.listen(0);
  await new Promise<void>(r => srv.on('listening', () => r()));
  const addr = srv.address() as AddressInfo;
  try {
    await fn(`http://127.0.0.1:${addr.port}`);
  } finally {
    await new Promise<void>(r => srv.close(() => r()));
  }
}

beforeEach(() => {
  // B878：清空共享限流桶（redeem/verify/send 限流跨用例累积会 429）
  resetRateLimitBucketsForTest();
  process.env.LICENSE_DATA_FILE = STORE_FILE;
  process.env.LICENSE_JWT_SECRET = SECRET;
  process.env.CONFIG_FILE = TMP_CONFIG;
  saveConfig({ license: { jwtSecret: SECRET }, register: { emailVerify: false, smsVerify: false, mode: 'none' } }, TMP_CONFIG); // 默认：不验证（向后兼容）
  // 主文件与 .bak 都需清理：readJsonWithFallback 在主文件缺失时会回退读 .bak（残留旧用户会导致 409）
  for (const f of [STORE_FILE, `${STORE_FILE}.bak`]) {
    if (fs.existsSync(f)) fs.rmSync(f);
  }
});

afterEach(() => {
  delete process.env.LICENSE_DATA_FILE;
  delete process.env.LICENSE_JWT_SECRET;
  delete process.env.CONFIG_FILE;
  for (const f of [STORE_FILE, `${STORE_FILE}.bak`]) {
    if (fs.existsSync(f)) fs.rmSync(f);
  }
  if (fs.existsSync(TMP_CONFIG)) fs.rmSync(TMP_CONFIG);
});

const DEVICE = 'dev_test_0001';

describe('POST /api/auth/session', () => {
  it('合法 deviceId → 200 + token + grants（新设备空授权）', async () => {
    await withServer(async base => {
      const resp = await fetch(`${base}/api/auth/session`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: DEVICE }),
      });
      expect(resp.status).toBe(200);
      const body = await resp.json();
      expect(typeof body.token).toBe('string');
      expect(body.token.split('.')).toHaveLength(3);
      expect(Array.isArray(body.grants)).toBe(true);
    });
  });

  it('deviceId 非法（过短/含非法字符/缺省）→ 400', async () => {
    await withServer(async base => {
      for (const deviceId of ['short', 'bad char!', '', undefined]) {
        const resp = await fetch(`${base}/api/auth/session`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ deviceId }),
        });
        expect(resp.status).toBe(400);
      }
    });
  });
});

describe('POST /api/auth/redeem', () => {
  it('有效兑换码 → 200 + 授权入 grants；重复核销 → 409', async () => {
    const code = generateRedeemCode(['fs_yang'], 30, SECRET);
    await withServer(async base => {
      const r1 = await fetch(`${base}/api/auth/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: DEVICE, code }),
      });
      expect(r1.status).toBe(200);
      const b1 = await r1.json();
      expect(b1.redeemed).toEqual({ module: 'fs_yang', days: 30 });
      expect(b1.grants.some((g: any) => g.module === 'fs_yang' && g.expiresAt > Date.now())).toBe(true);

      // 同一 nonce 二次核销 → 409
      const r2 = await fetch(`${base}/api/auth/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: DEVICE, code }),
      });
      expect(r2.status).toBe(409);
    });
  });

  it('无效兑换码 → 400；缺 deviceId → 400', async () => {
    await withServer(async base => {
      const bad = await fetch(`${base}/api/auth/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ deviceId: DEVICE, code: 'XM-FS_YANG-30D-AAAAAAA-BADBADBAD' }),
      });
      expect(bad.status).toBe(400);

      const noDev = await fetch(`${base}/api/auth/redeem`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: generateRedeemCode(['fs_yin'], 7, SECRET) }),
      });
      expect(noDev.status).toBe(400);
    });
  });
});

describe('POST /api/auth/register + login', () => {
  it('注册（手机+邮箱+密码）→ 登录成功返回 token 与账号', async () => {
    await withServer(async base => {
      const reg = await fetch(`${base}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: '测试用户', phone: '13800138000', email: 'tester@example.com',
          password: 'pass12345', deviceId: DEVICE, source: '测试',
        }),
      });
      expect(reg.status).toBe(200);

      const login = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: '13800138000', password: 'pass12345', deviceId: DEVICE }),
      });
      expect(login.status).toBe(200);
      const body = await login.json();
      expect(body.user.name).toBe('测试用户');
      expect(typeof body.token).toBe('string');
    });
  });

  it('注册重复手机号 → 409；缺字段 → 400', async () => {
    await withServer(async base => {
      const payload = {
        name: '重复用户', phone: '13700137000', email: 'dup@example.com',
        password: 'pass12345', deviceId: DEVICE, source: '测试',
      };
      expect((await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      })).status).toBe(200);
      expect((await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
      })).status).toBe(409);

      const missing = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '缺邮箱', phone: '13600136000', password: 'pass12345' }),
      });
      expect(missing.status).toBe(400);
    });
  });

  it('注册格式校验：非法手机号/非法邮箱 → 400（计划步骤6 加固验收）', async () => {
    await withServer(async base => {
      const reg = (body: Record<string, unknown>) =>
        fetch(`${base}/api/auth/register`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
        });
      // 手机号：非 1 开头 / 位数不足 / 位数超长 → 400
      const badPhone = await reg({ name: '手机号错', phone: '23800138000', email: 'a@b.com', password: 'pass12345' });
      expect(badPhone.status).toBe(400);
      expect((await badPhone.json()).error).toContain('手机号');
      for (const phone of ['138001380', '138001380000']) {
        const r = await reg({ name: '手机号错', phone, email: 'p@b.com', password: 'pass12345' });
        expect(r.status).toBe(400);
      }
      // 邮箱：无 @ / 尾部点 / @ 后直接点 / 含空格 → 400
      const badEmail = await reg({ name: '邮箱错', phone: '13600136000', email: 'not-an-email', password: 'pass12345' });
      expect(badEmail.status).toBe(400);
      expect((await badEmail.json()).error).toContain('邮箱');
      for (const email of ['a@b.', 'a@.com', 'a @b.com']) {
        const r = await reg({ name: '邮箱错', phone: '13500135000', email, password: 'pass12345' });
        expect(r.status).toBe(400);
      }
      // 合法标识归一化后注册成功（大小写邮箱）
      const ok = await reg({ name: '归一化', phone: '13400134000', email: 'UPPER@Example.COM', password: 'pass12345', source: '测试' });
      expect(ok.status).toBe(200);
      const body = await ok.json();
      expect(typeof body.token).toBe('string');
    });
  });

  it('登录限流：同一标识连续 5 次失败后 → 429', async () => {
    const phone = '13900009999'; // 独立标识，避免与其他用例共享限速计数
    await withServer(async base => {
      // 先注册一个可用账号
      await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: '限流用户', phone, email: 'ratelimit@example.com',
          password: 'pass12345', deviceId: DEVICE, source: '测试',
        }),
      });
      // 连续 5 次错误密码（前 4 次 401；第 5 次触发锁定并即时 429 反馈——B2630 语义演进，
      // 原实现第 5 次仍 401、第 6 次才 429，用户无预警）
      for (let i = 0; i < 4; i++) {
        const r = await fetch(`${base}/api/auth/login`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ identifier: phone, password: 'wrong-pass', deviceId: DEVICE }),
        });
        expect(r.status).toBe(401);
      }
      const fifth = await fetch(`${base}/api/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: phone, password: 'wrong-pass', deviceId: DEVICE }),
      });
      expect(fifth.status).toBe(429); // B2630：锁定触达即时反馈 + retryAfterMs
      // 第 6 次即使密码正确也被限流
      const locked = await fetch(`${base}/api/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: phone, password: 'pass12345', deviceId: DEVICE }),
      });
      expect(locked.status).toBe(429);
    });
  });
});

describe('R12 注册验证码（config.json 开关驱动）', () => {
  it('GET /api/auth/status 下发 register 开关（默认 none 不验证）', async () => {
    await withServer(async base => {
      const status = await (await fetch(`${base}/api/auth/status`)).json();
      expect(status.register).toEqual({ emailVerify: false, smsVerify: false, mode: 'none', required: { email: false, sms: false } });
    });
  });

  it('verify/send：通道未启用 → 400；非法 channel → 400；mode none 注册无需验证码', async () => {
    await withServer(async base => {
      const post = (body: unknown) =>
        fetch(`${base}/api/auth/verify/send`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      expect((await post({ channel: 'email', to: 'a@b.com' })).status).toBe(400); // 未启用
      expect((await post({ channel: 'sms', to: '13800138000' })).status).toBe(400); // 未启用
      expect((await post({ channel: 'wechat', to: 'x' })).status).toBe(400);
      // mode none：注册不带验证码仍成功（向后兼容）
      const reg = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '免验证', phone: '13500135000', email: 'noverify@example.com', password: 'pass12345', deviceId: DEVICE, source: '测试' }),
      });
      expect(reg.status).toBe(200);
    });
  });

  it('mode both + 双开：缺码/错码 → 400；正确双码 → 200 注册成功', async () => {
    saveConfig({ register: { emailVerify: true, smsVerify: true, mode: 'both' } }, TMP_CONFIG);
    await withServer(async base => {
      const phone = '13400134000';
      const email = 'both@example.com';
      const payload = { name: '双验证', phone, email, password: 'pass12345', deviceId: DEVICE, source: '测试' };
      // 未获取验证码 → 400
      const noCode = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      expect(noCode.status).toBe(400);
      // 获取验证码（通道未配置 → 400，但 code 已生成，测试经 peek 直读）
      await fetch(`${base}/api/auth/verify/send`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel: 'sms', to: phone }),
      });
      await fetch(`${base}/api/auth/verify/send`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel: 'email', to: email }),
      });
      const smsCode = peekVerifyCode('sms', phone)!;
      const emailCode = peekVerifyCode('email', email)!;
      expect(smsCode).toMatch(/^\d{6}$/);
      // 错码 → 400
      const bad = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, emailCode: '000000', smsCode }),
      });
      expect(bad.status).toBe(400);
      // 正确双码 → 200
      const ok = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, emailCode, smsCode }),
      });
      expect(ok.status).toBe(200);
      // 验证码一次性：再注册同码 → 400（但手机已注册先挡 409 —— 用新手机号验证一次性）
      const again = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, name: '再试', phone: '13300133000', emailCode, smsCode }),
      });
      expect(again.status).toBe(400); // 验证码已被消耗
    });
  });

  it('mode either + 双开：任一所获验证码通过即可注册', async () => {
    saveConfig({ register: { emailVerify: true, smsVerify: true, mode: 'either' } }, TMP_CONFIG);
    await withServer(async base => {
      const email = 'either@example.com';
      await fetch(`${base}/api/auth/verify/send`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channel: 'email', to: email }),
      });
      const emailCode = peekVerifyCode('email', email)!;
      // 仅邮箱码 → 200（短信码可不填）
      const ok = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '择一', phone: '13200132000', email, password: 'pass12345', deviceId: DEVICE, emailCode, source: '测试' }),
      });
      expect(ok.status).toBe(200);
      // 一个码都不带 → 400
      const none = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '择一2', phone: '13100131000', email: 'either2@example.com', password: 'pass12345', deviceId: DEVICE, source: '测试' }),
      });
      expect(none.status).toBe(400);
      expect((await none.json()).error).toContain('验证');
    });
  });

  it('同目标 60s 内重发 → 429；验证码失败 5 次锁定', async () => {
    saveConfig({ register: { emailVerify: true, smsVerify: false, mode: 'either' } }, TMP_CONFIG);
    await withServer(async base => {
      const email = 'retry@example.com';
      const send = () =>
        fetch(`${base}/api/auth/verify/send`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ channel: 'email', to: email }) });
      await send();
      const again = await send();
      expect(again.status).toBe(429); // 60s 重发间隔
      // 失败 5 次后锁定：错误码连错 5 次 → 第 5 次后 code 作废
      const code = peekVerifyCode('email', email)!;
      for (let i = 0; i < 5; i++) {
        const r = await fetch(`${base}/api/auth/register`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: `锁${i}`, phone: `1300013000${i}`, email: `lock${i}@example.com`, password: 'pass12345', deviceId: DEVICE, emailCode: '000000', source: '测试' }),
        });
        expect(r.status).toBe(400);
      }
      // 原始验证码已锁定作废
      const locked = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '锁定后', phone: '13900139001', email: 'locked@example.com', password: 'pass12345', deviceId: DEVICE, emailCode: code, source: '测试' }),
      });
      expect(locked.status).toBe(400);
    });
  });
});

describe('R16 注册来源（source 必填 ≤32 字符）', () => {
  it('缺 source → 400「来源必填」', async () => {
    await withServer(async base => {
      const reg = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '无来源', phone: '13100131001', email: 'nosource@example.com', password: 'pass12345', deviceId: DEVICE }),
      });
      expect(reg.status).toBe(400);
      expect((await reg.json()).error).toContain('来源必填');
    });
  });

  it('source 超 32 字符 → 400「来源过长」', async () => {
    await withServer(async base => {
      const reg = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '来源过长', phone: '13100131002', email: 'longsource@example.com', password: 'pass12345', deviceId: DEVICE, source: '源'.repeat(33) }),
      });
      expect(reg.status).toBe(400);
      expect((await reg.json()).error).toContain('来源过长');
    });
  });

  it('带 source 注册 → 200 且落库 source 字段', async () => {
    await withServer(async base => {
      const reg = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '小红书用户', phone: '13100131003', email: 'xiaohongshu@example.com', password: 'pass12345', deviceId: DEVICE, source: '小红书' }),
      });
      expect(reg.status).toBe(200);
      const store = loadStore();
      const user = Object.values(store.users).find(u => u.email === 'xiaohongshu@example.com');
      expect(user?.source).toBe('小红书');
    });
  });
});

describe('T2 注册/登录落 IP 与地域归属', () => {
  afterEach(() => {
    setRegionResolverForTest(null);
    clearRegionCacheForTest();
  });

  it('注册落库 ip（本机内网 IP 不解析归属）；登录更新 lastLoginAt', async () => {
    await withServer(async base => {
      const phone = '13300133001';
      const reg = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'IP用户', phone, email: 'ipuser@example.com', password: 'pass12345', deviceId: DEVICE, source: '测试' }),
      });
      expect(reg.status).toBe(200);
      const store = loadStore();
      const user = Object.values(store.users).find(u => u.email === 'ipuser@example.com')!;
      expect(user.ip).toBe('127.0.0.1');      // 本机直连 socket IP 落库
      expect(user.ipRegion).toBeUndefined();   // 内网 IP 不解析归属

      // 登录 → 更新最近登录时间
      const firstLogin = user.lastLoginAt ?? 0;
      await fetch(`${base}/api/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: phone, password: 'pass12345', deviceId: DEVICE }),
      });
      const after = loadStore();
      const u2 = Object.values(after.users).find(u => u.email === 'ipuser@example.com')!;
      expect(typeof u2.lastLoginAt).toBe('number');
      expect(u2.lastLoginAt).toBeGreaterThanOrEqual(firstLogin);
      expect(u2.ip).toBe('127.0.0.1');
    });
  });

  it('登录后归属解析失败不阻塞登录（服务端容错）', async () => {
    // 注入解析器抛错模拟出站失败；本机内网请求不触发解析，登录仍成功
    setRegionResolverForTest(async () => { throw new Error('amap down'); });
    await withServer(async base => {
      const phone = '13300133002';
      const reg = await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '容错用户', phone, email: 'fault@example.com', password: 'pass12345', deviceId: DEVICE, source: '测试' }),
      });
      expect(reg.status).toBe(200);
      const login = await fetch(`${base}/api/auth/login`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: phone, password: 'pass12345', deviceId: DEVICE }),
      });
      expect(login.status).toBe(200);
    });
  });

  it('后台用户视图回显 ip/lastLoginAt（地域内网缺省）', async () => {
    await withServer(async base => {
      await fetch(`${base}/api/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: '视图用户', phone: '13300133003', email: 'view@example.com', password: 'pass12345', deviceId: DEVICE, source: '测试' }),
      });
      const views = listUsers(loadStore());
      const v = views.find(x => x.email === 'view@example.com')!;
      expect(v.ip).toBe('127.0.0.1');
      expect(v.lastLoginAt).toBeUndefined(); // 未登录过
      expect(v.ipRegion).toBeUndefined();     // 内网不解析
    });
  });
});
