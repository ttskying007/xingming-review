/**
 * R12 配置中心测试 — JSON 文件读写 / 合并语义 / 注册验证开关推导
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  loadConfig, saveConfig, mergeConfig, configFilePath,
  adminCredentialConfigured, registerVerifyPublic, requiredVerifyChannels,
  configPublicView, sanitizeConfigPatch, paymentConfig,
  type AppConfig,
} from '../../server/config_store';

let tmpFile = '';

beforeEach(() => {
  tmpFile = path.join(os.tmpdir(), `cfg_test_${Date.now()}_${Math.random().toString(36).slice(2)}.json`);
});

afterEach(() => {
  if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
  const tmp2 = `${tmpFile}.tmp`;
  if (fs.existsSync(tmp2)) fs.unlinkSync(tmp2);
});

describe('loadConfig / saveConfig', () => {
  it('文件不存在 → 默认配置（注册验证关闭）', () => {
    const cfg = loadConfig(tmpFile);
    expect(cfg.register?.mode).toBe('none');
    expect(cfg.register?.emailVerify).toBe(false);
    expect(cfg.admin).toEqual({});
  });

  it('写入后可读回，且不丢失未触碰字段', () => {
    saveConfig({ admin: { token: 'tok-1' } }, tmpFile);
    saveConfig({ license: { enforce: true } }, tmpFile); // 二次写入仅补丁
    const cfg = loadConfig(tmpFile);
    expect(cfg.admin?.token).toBe('tok-1');
    expect(cfg.license?.enforce).toBe(true);
    expect(cfg.register?.mode).toBe('none'); // 默认字段仍在
  });

  it('损坏文件 → 默认配置并告警（不抛错）', () => {
    fs.writeFileSync(tmpFile, '{broken json', 'utf8');
    const cfg = loadConfig(tmpFile);
    expect(cfg.register?.mode).toBe('none');
  });

  it('敏感字段保护：undefined 不覆盖旧值', () => {
    saveConfig({ admin: { password: 's3cret' }, gemini: { apiKey: 'key-1' } }, tmpFile);
    saveConfig({ admin: { password: undefined }, gemini: { apiKey: '' } }, tmpFile);
    const cfg = loadConfig(tmpFile);
    expect(cfg.admin?.password).toBe('s3cret'); // undefined 不覆盖
    expect(cfg.gemini?.apiKey).toBe(''); // 显式空串覆盖（清空）
  });

  it('mergeConfig 纯函数：仅 patch 提供的键生效', () => {
    const base: AppConfig = { admin: { token: 'a', username: 'u' }, register: { emailVerify: true, smsVerify: false, mode: 'either' } };
    const merged = mergeConfig(base, { admin: { token: 'b' } });
    expect(merged.admin?.token).toBe('b');
    expect(merged.admin?.username).toBe('u');
    expect(merged.register?.mode).toBe('either');
  });

  it('configFilePath 缺省指向 server/data/config.json', () => {
    expect(configFilePath()).toContain(path.join('server', 'data', 'config.json'));
  });
});

describe('adminCredentialConfigured', () => {
  it('token 或 username+password 任一模式即视为已配置', () => {
    expect(adminCredentialConfigured({ admin: { token: 't' } })).toBe(true);
    expect(adminCredentialConfigured({ admin: { username: 'u', password: 'p' } })).toBe(true);
    expect(adminCredentialConfigured({ admin: { username: 'u' } })).toBe(false);
    expect(adminCredentialConfigured({})).toBe(false);
  });
});

describe('requiredVerifyChannels 注册验证开关推导', () => {
  it('mode none → 全部不验证', () => {
    expect(requiredVerifyChannels({ register: { emailVerify: true, smsVerify: true, mode: 'none' } }))
      .toEqual({ email: false, sms: false });
  });
  it('mode both + 双开关 → 双验证', () => {
    expect(requiredVerifyChannels({ register: { emailVerify: true, smsVerify: true, mode: 'both' } }))
      .toEqual({ email: true, sms: true });
  });
  it('mode both + 单开关 → 仅开的那项验证', () => {
    expect(requiredVerifyChannels({ register: { emailVerify: false, smsVerify: true, mode: 'both' } }))
      .toEqual({ email: false, sms: true });
  });
  it('mode either + 双开关 → 前端择一（服务端校验提交项）', () => {
    expect(requiredVerifyChannels({ register: { emailVerify: true, smsVerify: true, mode: 'either' } }))
      .toEqual({ email: false, sms: false });
  });
  it('mode either + 仅邮箱开 → 邮箱必验', () => {
    expect(requiredVerifyChannels({ register: { emailVerify: true, smsVerify: false, mode: 'either' } }))
      .toEqual({ email: true, sms: false });
  });
  it('mode either + 全关 → 不验证', () => {
    expect(requiredVerifyChannels({ register: { emailVerify: false, smsVerify: false, mode: 'either' } }))
      .toEqual({ email: false, sms: false });
  });
  it('registerVerifyPublic 下发开关不含密钥', () => {
    const pub = registerVerifyPublic({ register: { emailVerify: true, smsVerify: true, mode: 'either' } });
    expect(pub.emailVerify).toBe(true);
    expect(pub.smsVerify).toBe(true);
    expect(pub.mode).toBe('either');
    expect(pub.required).toEqual({ email: false, sms: false }); // either+双开 → 前端择一
    expect(JSON.stringify(pub)).not.toContain('password');
  });
});

describe('configPublicView 脱敏视图', () => {
  it('敏感字段只暴露标志位，绝不回显明文', () => {
    const view = configPublicView({
      admin: { token: 'tok-secret', username: 'boss', password: 'pw-secret' },
      profile: { queryToken: 'qt-secret' },
      license: { enforce: true, jwtSecret: 'jwt-secret' },
      register: { emailVerify: true, smsVerify: true, mode: 'both' },
      sms: { httpUrl: 'https://sms/x', from: '测试', httpHeaders: { Authorization: 'hdr-secret' } },
      email: { httpUrl: 'https://mail/x', from: '测试' },
      gemini: { apiKey: 'gk-secret' },
    });
    expect(view.admin.tokenConfigured).toBe(true);
    expect(view.admin.username).toBe('boss');
    expect(view.admin.passwordConfigured).toBe(true);
    expect(view.admin.mode).toBe('token');
    expect(view.profile.queryTokenConfigured).toBe(true);
    expect(view.license.enforce).toBe(true);
    expect(view.license.jwtSecretConfigured).toBe(true);
    expect(view.register.required).toEqual({ email: true, sms: true });
    expect(view.sms.httpUrl).toBe('https://sms/x');
    expect(view.sms.httpHeadersConfigured).toBe(true);
    expect(view.email.httpHeadersConfigured).toBe(false);
    expect(view.gemini.apiKeyConfigured).toBe(true);
    const raw = JSON.stringify(view);
    for (const secret of ['tok-secret', 'pw-secret', 'qt-secret', 'jwt-secret', 'hdr-secret', 'gk-secret']) {
      expect(raw).not.toContain(secret);
    }
  });

  it('configPublicView 回显 payment 收款配置（非敏感字段全文，缺省按兜底值）', () => {
    const view = configPublicView({
      payment: { personalQrImage: 'data:image/png;base64,AAAA', personalQrText: '转账后提交单号', confirmMode: 'code', defaultDays: 7, defaultQuota: 50 },
    });
    expect(view.payment).toEqual({
      personalQrImage: 'data:image/png;base64,AAAA',
      personalQrText: '转账后提交单号',
      confirmMode: 'code',
      defaultDays: 7,
      defaultQuota: 50,
    });
    // 空配置 → 默认兜底（与 paymentConfig() 一致）
    const empty = configPublicView({});
    expect(empty.payment).toEqual({ personalQrImage: '', personalQrText: '', confirmMode: 'grant', defaultDays: 30, defaultQuota: 100 });
  });
});

describe('sanitizeConfigPatch 后台写入白名单', () => {
  it('合法 patch：开关/模式/通道/enforce 全部接受', () => {
    const r = sanitizeConfigPatch({
      register: { emailVerify: true, smsVerify: false, mode: 'either' },
      license: { enforce: true },
      sms: { httpUrl: 'https://sms/x', from: '签名' },
      admin: { username: 'boss', password: 'new-pass-123' },
      gemini: { apiKey: 'gk-1' },
      evil: { hack: 1 }, // 未知字段忽略
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.patch.register).toEqual({ emailVerify: true, smsVerify: false, mode: 'either' });
    expect(r.patch.license?.enforce).toBe(true);
    expect(r.patch.sms?.httpUrl).toBe('https://sms/x');
    expect(r.patch.admin?.password).toBe('new-pass-123');
    expect(r.patch.gemini?.apiKey).toBe('gk-1');
    expect((r.patch as Record<string, unknown>).evil).toBeUndefined();
  });
  it('空串/空 key → 不覆盖（undefined 语义）', () => {
    const r = sanitizeConfigPatch({ admin: { username: '', password: '' }, gemini: { apiKey: '' }, sms: { httpUrl: '' } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.patch.admin).toEqual({ username: '' }); // username 空串仍写入（可清空）
    expect(r.patch.admin?.password).toBeUndefined(); // 密码空串 → 不覆盖
    expect(r.patch.gemini).toBeUndefined(); // key 空串 → 不覆盖
    expect(r.patch.sms?.httpUrl).toBe(''); // 通道 URL 空串 → 清空（可编辑字段）
  });
  it('非法输入 → ok:false', () => {
    expect(sanitizeConfigPatch(null).ok).toBe(false);
    expect(sanitizeConfigPatch([1]).ok).toBe(false);
    expect(sanitizeConfigPatch({ register: { mode: 'hack' } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ admin: { password: 'short' } }).ok).toBe(false); // <8 位
    expect(sanitizeConfigPatch({ sms: { httpUrl: 123 } }).ok).toBe(false); // 非字符串
    expect(sanitizeConfigPatch({ sms: { httpUrl: 'x'.repeat(501) } }).ok).toBe(false); // 超长
  });
});

describe('R16 email.mode + logto 凭证区', () => {
  it('mergeConfig：email.mode=logto + logto 凭证合并，未触碰字段保留', () => {
    const base: AppConfig = {
      email: { httpUrl: 'https://old/send', from: '旧署名', mode: 'http' },
      logto: { endpoint: 'https://old.logto.app', appId: 'old-app', appSecret: 'old-sec' },
    };
    const merged = mergeConfig(base, {
      email: { mode: 'logto' },
      logto: { endpoint: 'https://new.logto.app', appId: 'new-app', appSecret: 'new-sec' },
    });
    expect(merged.email?.mode).toBe('logto');
    expect(merged.email?.httpUrl).toBe('https://old/send'); // 未触碰字段保留
    expect(merged.email?.from).toBe('旧署名');
    expect(merged.logto).toEqual({ endpoint: 'https://new.logto.app', appId: 'new-app', appSecret: 'new-sec' });
  });

  it('sanitizeConfigPatch：合法 email.mode/logto 凭证（trim 生效）', () => {
    const r = sanitizeConfigPatch({
      email: { mode: 'logto' },
      logto: { endpoint: ' https://x.logto.app/ ', appId: ' app-1 ', appSecret: ' sec-1 ' },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.patch.email?.mode).toBe('logto');
    expect(r.patch.logto).toEqual({ endpoint: 'https://x.logto.app/', appId: 'app-1', appSecret: 'sec-1' });
  });

  it('非法 mode（sms 与 email 两处）→ ok:false', () => {
    expect(sanitizeConfigPatch({ sms: { mode: 'hack' } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ email: { mode: 'hack' } }).ok).toBe(false);
  });

  it('logto.appSecret 空串不覆盖（endpoint/appId 空串可清空）', () => {
    const r = sanitizeConfigPatch({ logto: { endpoint: '', appId: '', appSecret: '' } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.patch.logto?.endpoint).toBe(''); // 可编辑字段空串 → 清空
    expect(r.patch.logto?.appId).toBe('');
    expect(r.patch.logto?.appSecret).toBeUndefined(); // 敏感字段空串 → 不覆盖
  });

  it('configPublicView：logto 仅标志位脱敏（endpoint/appId 可见、secret 永不明文）', () => {
    const view = configPublicView({
      email: { httpUrl: 'https://mail/x', from: '测试', mode: 'logto' },
      logto: { endpoint: 'https://x.logto.app', appId: 'app-1', appSecret: 'sec-secret' },
    });
    expect(view.email.mode).toBe('logto');
    expect(view.logto.endpoint).toBe('https://x.logto.app');
    expect(view.logto.appId).toBe('app-1');
    expect(view.logto.appSecretConfigured).toBe(true);
    expect(JSON.stringify(view)).not.toContain('sec-secret');
  });
});

describe('payment 收款配置白名单（spec 5.2）', () => {
  it('合法 payment patch：二维码/文案/模式/默认值全部接受', () => {
    const r = sanitizeConfigPatch({
      payment: {
        personalQrImage: 'data:image/png;base64,AAAA',
        personalQrText: '转账后请在系统内提交交易单号',
        confirmMode: 'code',
        defaultDays: 7,
        defaultQuota: 50,
      },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.patch.payment).toEqual({
      personalQrImage: 'data:image/png;base64,AAAA',
      personalQrText: '转账后请在系统内提交交易单号',
      confirmMode: 'code',
      defaultDays: 7,
      defaultQuota: 50,
    });
  });

  it('confirmMode 非法 / 数字越界非整数 / 文案超长 → ok:false', () => {
    expect(sanitizeConfigPatch({ payment: { confirmMode: 'hack' } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ payment: { defaultDays: 0 } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ payment: { defaultDays: 3651 } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ payment: { defaultDays: 1.5 } }).ok).toBe(false); // 非整数
    expect(sanitizeConfigPatch({ payment: { defaultQuota: 0 } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ payment: { defaultQuota: 100001 } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ payment: { personalQrImage: 'x'.repeat(2001) } }).ok).toBe(false);
    expect(sanitizeConfigPatch({ payment: { personalQrText: 'x'.repeat(201) } }).ok).toBe(false);
  });

  it('空串语义：personalQrImage/personalQrText 空串可清空（可编辑字段）', () => {
    const r = sanitizeConfigPatch({ payment: { personalQrImage: '', personalQrText: '' } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.patch.payment?.personalQrImage).toBe('');
    expect(r.patch.payment?.personalQrText).toBe('');
    expect(r.patch.payment?.confirmMode).toBeUndefined(); // 未触碰字段不写入
  });

  it('mergeConfig：payment pick 合并，未触碰字段保留', () => {
    const base: AppConfig = {
      payment: { personalQrImage: 'img://old', personalQrText: '旧说明', confirmMode: 'grant', defaultDays: 30, defaultQuota: 100 },
    };
    const merged = mergeConfig(base, { payment: { confirmMode: 'code', defaultDays: 7 } });
    expect(merged.payment?.confirmMode).toBe('code');
    expect(merged.payment?.defaultDays).toBe(7);
    expect(merged.payment?.defaultQuota).toBe(100); // 未触碰字段保留
    expect(merged.payment?.personalQrImage).toBe('img://old');
    expect(merged.payment?.personalQrText).toBe('旧说明');
  });

  it('configPublicView 含 payment（后台配置 UI 回显，spec 5.2 已升级）', () => {
    const view = configPublicView({
      payment: { personalQrImage: 'img://qr', personalQrText: '说明', confirmMode: 'grant', defaultDays: 30, defaultQuota: 100 },
    });
    // 后台脱敏视图可见（配置 UI 需回显编辑）；前台 /api/license/pay/info 才做最小暴露
    expect(view.payment.personalQrImage).toBe('img://qr');
    expect(view.payment.confirmMode).toBe('grant');
  });

  it('paymentConfig：逐字段兜底（grant/30/100），接受 cfg 对象不读文件', () => {
    expect(paymentConfig({}).confirmMode).toBe('grant');
    expect(paymentConfig({}).defaultDays).toBe(30);
    expect(paymentConfig({}).defaultQuota).toBe(100);
    expect(paymentConfig({ payment: { confirmMode: 'code', defaultDays: 7, defaultQuota: 50 } }))
      .toEqual({ confirmMode: 'code', defaultDays: 7, defaultQuota: 50 });
    const half = paymentConfig({ payment: { confirmMode: 'code' } }); // 半填兜底
    expect(half.defaultDays).toBe(30);
    expect(half.defaultQuota).toBe(100);
  });
});

describe('map 地图与数据源配置（管理员手工控制）', () => {
  it('DEFAULT_CONFIG 默认值：auto + routeMode=proxy（发布架构保持恒代理）', async () => {
    const { DEFAULT_CONFIG } = await import('../../server/config_store.ts');
    expect(DEFAULT_CONFIG.map).toEqual({ tileSource: 'auto', satelliteSource: 'auto', demSource: 'auto', geocodeSource: 'auto', routeMode: 'proxy' });
  });

  it('sanitizeConfigPatch 接受合法 map 配置', async () => {
    const { sanitizeConfigPatch } = await import('../../server/config_store.ts');
    const r = sanitizeConfigPatch({
      map: { tileSource: 'china', satelliteSource: 'global', demSource: 'auto', geocodeSource: 'china', routeMode: 'direct' },
    });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.patch.map).toEqual({ tileSource: 'china', satelliteSource: 'global', demSource: 'auto', geocodeSource: 'china', routeMode: 'direct' });
  });

  it('sanitizeConfigPatch 拒绝非法枚举', async () => {
    const { sanitizeConfigPatch } = await import('../../server/config_store.ts');
    const r = sanitizeConfigPatch({ map: { tileSource: 'japan' } });
    expect(r.ok).toBe(false);
  });

  it('configPublicView 暴露 map（非敏感）', async () => {
    const { configPublicView } = await import('../../server/config_store.ts');
    const v = configPublicView({ map: { tileSource: 'china', satelliteSource: 'auto', demSource: 'auto', geocodeSource: 'auto', routeMode: 'proxy' } });
    expect(v.map.tileSource).toBe('china');
  });

  it('MAP_SOURCE_DEFAULTS 单一来源：DEFAULT_CONFIG.map 与 configPublicView 兜底引用同一常量（防 F2/F3 副本漂移）', async () => {
    const { DEFAULT_CONFIG, MAP_SOURCE_DEFAULTS, configPublicView } = await import('../../server/config_store.ts');
    expect(DEFAULT_CONFIG.map).toEqual(MAP_SOURCE_DEFAULTS);
    // configPublicView 无 map 时兜底 = 默认值
    const v = configPublicView({});
    expect(v.map).toEqual(MAP_SOURCE_DEFAULTS);
  });

  it('mergeConfig：map 合并保留 + 未触碰字段不丢', async () => {
    const { mergeConfig } = await import('../../server/config_store.ts');
    const base = { map: { tileSource: 'auto', satelliteSource: 'auto', demSource: 'auto', geocodeSource: 'auto', routeMode: 'proxy' } };
    const merged = mergeConfig(base, { map: { tileSource: 'china' } });
    expect(merged.map.tileSource).toBe('china');
    expect(merged.map.satelliteSource).toBe('auto'); // 未触碰保留
    expect(merged.map.routeMode).toBe('proxy');
  });
});

describe('F8 白名单一致性（server.ts 公开端点防回归）', () => {
  it('userEnforce 白名单注释包含 /api/map-source（维护者删子句会触发该断言）', async () => {
    const fs = await import('fs');
    const src = fs.readFileSync('server.ts', 'utf8');
    // B3553：改为**锚定 userEnforce 注释块**再切到其后第一个 header 行。
    // 原写法 `indexOf("app.use((req, res, next) => {")` + 第一个 `const header = …`，
    // 在 B3550/B3551 给大 body 路由加前置鉴权守卫后失效（守卫里也有 `const header = req.headers.authorization`），
    // 切片变成空串 → 断言报 `expected ''`。这里保护的是「白名单子句仍在」，与切片方式无关。
    const start = src.indexOf('// R14 用户鉴权模式');
    const end = src.indexOf('const header = req.headers.authorization', start);
    expect(start).toBeGreaterThan(-1);
    expect(end).toBeGreaterThan(start);
    const whitelistSection = src.slice(start, end);
    expect(whitelistSection).toContain('/api/map-source');
    expect(whitelistSection).toContain('/api/tiles');
    expect(whitelistSection).toContain('/api/dem');
  });

  it('/api/map-source 挂载限流（RATE_LIMITS.geo）', async () => {
    const fs = await import('fs');
    const src = fs.readFileSync('server.ts', 'utf8');
    expect(src).toContain('app.use("/api/map-source", RATE_LIMITS.geo)');
    expect(src).toContain("Cache-Control', 'public, max-age=60");
  });
});
