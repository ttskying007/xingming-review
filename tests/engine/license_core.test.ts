/**
 * W5 商业化 — 许可核心测试（JWT / 兑换码 / 鉴权双开关冒烟 / 核销顺延）
 *
 * 全部走纯函数直测（license_core / evaluateAuthDecision / data_store 内存操作），
 * 不引 supertest、不触碰 process.env（env 以参数注入）、不落盘（不调 loadStore/saveStore）。
 */

import { describe, it, expect } from 'vitest';
import {
  signToken,
  verifyToken,
  hasModuleGrant,
  grantCoversModule,
  MODULE_FAMILY,
  generateRedeemCode,
  batchGenerateRedeemCodes,
  parseRedeemCode,
  generateQuotaCode,
  isGrantActive,
  mergeGrantLists,
  expandModules,
  isLicenseModule,
  type LicenseGrant,
} from '../../server/license_core.ts';
import { evaluateAuthDecision, isEnforceEnabled, isUserEnforceEnabled, jwtSecret } from '../../server/middleware/authGuard.ts';
import {
  applyRedemption,
  isRedeemed,
  getActiveGrants,
  getActiveUserGrants,
  ensureDevice,
  batchGrant,
  claimDeviceGrants,
  consumeModuleCount,
  type LicenseStoreData,
} from '../../server/data_store.ts';

const SECRET = 'test-secret-for-vitest';
const DAY_MS = 24 * 3600 * 1000;

function emptyStore(): LicenseStoreData {
  return { devices: {}, redemptions: {}, grants: {}, users: {}, userGrants: {} };
}

describe('license_core: HS256 JWT', () => {
  const grants: LicenseGrant[] = [{ module: 'fengshui', expiresAt: Date.now() + 30 * DAY_MS }];

  it('签发→校验往返一致', () => {
    const token = signToken({ deviceId: 'device-test-0001', grants }, SECRET);
    const payload = verifyToken(token, SECRET);
    expect(payload).not.toBeNull();
    expect(payload!.deviceId).toBe('device-test-0001');
    expect(payload!.grants).toHaveLength(1);
    expect(payload!.exp).toBeGreaterThan(payload!.iat);
  });

  it('篡改载荷/密钥不符 → null', () => {
    const token = signToken({ deviceId: 'device-test-0001', grants }, SECRET);
    const [h, b, s] = token.split('.');
    const forgedBody = Buffer.from(JSON.stringify({ deviceId: 'hacker', grants, iat: 0, exp: 9999999999 })).toString('base64url');
    expect(verifyToken(`${h}.${forgedBody}.${s}`, SECRET)).toBeNull();
    expect(verifyToken(token, 'wrong-secret')).toBeNull();
    expect(verifyToken('not.a.jwt.at.all', SECRET)).toBeNull();
  });

  it('过期令牌 → null', () => {
    const expired = signToken({ deviceId: 'device-test-0001', grants }, SECRET, -10);
    expect(verifyToken(expired, SECRET)).toBeNull();
  });

  it('hasModuleGrant 只认未过期的对应模块', () => {
    const payload = verifyToken(signToken({ deviceId: 'd12345678', grants }, SECRET), SECRET)!;
    expect(hasModuleGrant(payload, 'fengshui')).toBe(true);
    expect(hasModuleGrant(payload, 'mingli')).toBe(false);
    expect(hasModuleGrant(payload, 'fengshui', Date.now() + 31 * DAY_MS)).toBe(false);
  });
});

describe('license_core: 兑换码', () => {
  it('生成→解析往返一致（格式 XM-模块-天数D-NONCE8-SIG10）', () => {
    const code = generateRedeemCode(['fengshui'], 30, SECRET);
    expect(code).toMatch(/^XM-FENGSHUI-30D-[A-Z2-9]{8}-[A-Z2-9]{10}$/);
    const info = parseRedeemCode(code, SECRET);
    expect(info).toEqual({ modules: ['fengshui'], module: 'fengshui', days: 30, nonce: expect.any(String) });
    // 小写输入也可解析（parseRedeemCode 内部 toUpperCase）
    expect(parseRedeemCode(code.toLowerCase(), SECRET)).not.toBeNull();
  });

  it('签名不符/密钥不同/非法模块 → null', () => {
    const code = generateRedeemCode(['mingli'], 7, SECRET);
    expect(parseRedeemCode(code, 'other-secret')).toBeNull();
    // 篡改天数使签名失配
    expect(parseRedeemCode(code.replace('-7D-', '-8D-'), SECRET)).toBeNull();
    expect(parseRedeemCode('XM-UNKNOWN-30D-ABCDEFGH-ABCDEFGHJK', SECRET)).toBeNull();
    expect(parseRedeemCode('随便一串', SECRET)).toBeNull();
  });

  it('批量生成互不重复且全部可验', () => {
    const codes = batchGenerateRedeemCodes(['fengshui'], 30, 20, SECRET);
    expect(new Set(codes).size).toBe(20);
    for (const c of codes) expect(parseRedeemCode(c, SECRET)).not.toBeNull();
  });

  it('isLicenseModule 目录判定（R8 细分后 9 模块）', () => {
    expect(isLicenseModule('fengshui')).toBe(true);
    expect(isLicenseModule('mingli')).toBe(true);
    expect(isLicenseModule('ziwei')).toBe(true);
    expect(isLicenseModule('fs_yang')).toBe(true);
    expect(isLicenseModule('tarot')).toBe(false);
  });

  it('R8 新模块出码/解析往返（含下划线模块名）', () => {
    const code = generateRedeemCode(['fs_yang'], 30, SECRET);
    expect(code).toMatch(/^XM-FS_YANG-30D-[A-Z2-9]{8}-[A-Z2-9]{10}$/);
    expect(parseRedeemCode(code, SECRET)).toEqual({ modules: ['fs_yang'], module: 'fs_yang', days: 30, nonce: expect.any(String) });
    const shenshu = generateRedeemCode(['shenshu'], 365, SECRET);
    expect(parseRedeemCode(shenshu, SECRET)).toEqual({ modules: ['shenshu'], module: 'shenshu', days: 365, nonce: expect.any(String) });
  });

  it('组合码：一码多模块生成→解析→验签往返（模块段 + 连接）', () => {
    const code = generateRedeemCode(['bazi', 'ziwei'], 30, SECRET);
    expect(code).toMatch(/^XM-BAZI\+ZIWEI-30D-[A-Z2-9]{8}-[A-Z2-9]{10}$/);
    const info = parseRedeemCode(code, SECRET);
    expect(info).toEqual({ modules: ['bazi', 'ziwei'], module: 'bazi', days: 30, nonce: expect.any(String) });
    // 大小写混合输入亦可解析
    expect(parseRedeemCode(code.toLowerCase(), SECRET)?.modules).toEqual(['bazi', 'ziwei']);
  });

  it('组合码：+ 注入防护（篡改模块段使签名失配 → null）', () => {
    const combo = generateRedeemCode(['bazi', 'ziwei'], 30, SECRET);
    // 删除一个模块段（XML-BAZI+ZIWEI → XM-BAZI），签名原文变化 → 验签失败
    expect(parseRedeemCode(combo.replace('BAZI+ZIWEI', 'BAZI'), SECRET)).toBeNull();
    // 追加一个模块段（XM-BAZI → XM-BAZI+ZIWEI），签名原文变化 → 验签失败
    const single = generateRedeemCode(['bazi'], 30, SECRET);
    expect(parseRedeemCode(single.replace('XM-BAZI-', 'XM-BAZI+ZIWEI-'), SECRET)).toBeNull();
  });

  it('组合码：非法模块/空模块段 → null（XM-FOO+BAZI 拒绝）', () => {
    expect(parseRedeemCode('XM-FOO+BAZI-30D-ABCDEFGH-ABCDEFGHJK', SECRET)).toBeNull();
    expect(parseRedeemCode('XM-BAZI+FOO-30D-ABCDEFGH-ABCDEFGHJK', SECRET)).toBeNull();
    expect(parseRedeemCode('XM-BAZI+ZIWEI-30D-ABCDEFGH-ABCDEFGHJK', 'other-secret')).toBeNull();
  });

  it('expandModules：去重 + 家族大包覆盖折叠（供核销/批量授权共用）', () => {
    expect(expandModules(['fengshui', 'fs_yang', 'fs_yin', 'fs_yang'])).toEqual(['fengshui']);
    expect(expandModules(['mingli', 'bazi', 'ziwei'])).toEqual(['mingli']);
    expect(expandModules(['bazi', 'ziwei', 'mingli'])).toEqual(['mingli']);
    expect(expandModules(['bazi', 'ziwei', 'bazi'])).toEqual(['bazi', 'ziwei']);
    expect(expandModules([])).toEqual([]);
    expect(expandModules(['tarot'])).toEqual([]);
  });
});

describe('license_core: R8 家族大包展开', () => {
  it('grantCoversModule：相等/家族包含/其余为否', () => {
    expect(grantCoversModule('fs_yang', 'fs_yang')).toBe(true);
    expect(grantCoversModule('fengshui', 'fs_yang')).toBe(true);
    expect(grantCoversModule('fengshui', 'fs_yin')).toBe(true);
    expect(grantCoversModule('fengshui', 'fs_tools')).toBe(true);
    expect(grantCoversModule('mingli', 'bazi')).toBe(true);
    expect(grantCoversModule('mingli', 'shenshu')).toBe(true);
    expect(grantCoversModule('fengshui', 'bazi')).toBe(false);
    expect(grantCoversModule('mingli', 'fs_yang')).toBe(false);
    // 子模块不反向覆盖大包
    expect(grantCoversModule('fs_yang', 'fengshui')).toBe(false);
    expect(grantCoversModule('bazi', 'mingli')).toBe(false);
  });

  it('MODULE_FAMILY 子模块均在目录内', () => {
    for (const subs of Object.values(MODULE_FAMILY)) {
      for (const s of subs) expect(isLicenseModule(s)).toBe(true);
    }
  });

  it('hasModuleGrant：持旧大包码命中全部子模块（已售旧码零影响）', () => {
    const grants: LicenseGrant[] = [{ module: 'mingli', expiresAt: Date.now() + DAY_MS }];
    const payload = verifyToken(signToken({ deviceId: 'd12345678', grants }, SECRET), SECRET)!;
    for (const sub of ['bazi', 'ziwei', 'qizheng', 'shenshu'] as const) {
      expect(hasModuleGrant(payload, sub)).toBe(true);
    }
    expect(hasModuleGrant(payload, 'fs_yang')).toBe(false);
    // 大包过期后子模块同步失效
    expect(hasModuleGrant(payload, 'bazi', Date.now() + 2 * DAY_MS)).toBe(false);
  });
});

describe('authGuard: 双开关冒烟（env 注入，不动 process.env）', () => {
  // 注：env 显式双开关覆盖（'0'=关/'1'=开），避免回落到真实 config.json（可能已开启 enforce）
  const OFF = { LICENSE_ENFORCE: '0', LICENSE_USER_ENFORCE: '0', LICENSE_JWT_SECRET: SECRET } as NodeJS.ProcessEnv;
  const ON = { LICENSE_ENFORCE: '1', LICENSE_USER_ENFORCE: '0', LICENSE_JWT_SECRET: SECRET } as NodeJS.ProcessEnv;
  const UON = { LICENSE_USER_ENFORCE: '1', LICENSE_ENFORCE: '0', LICENSE_JWT_SECRET: SECRET } as NodeJS.ProcessEnv;
  const BOTH = { LICENSE_USER_ENFORCE: '1', LICENSE_ENFORCE: '1', LICENSE_JWT_SECRET: SECRET } as NodeJS.ProcessEnv;

  it('enforce 关闭 → 无条件放行（dev 零感知）', () => {
    expect(isEnforceEnabled(OFF)).toBe(false);
    expect(evaluateAuthDecision('fengshui', undefined, OFF)).toEqual({ ok: true });
    expect(evaluateAuthDecision('mingli', 'Bearer garbage', OFF)).toEqual({ ok: true });
  });

  it('enforce 开启：无 token → 401；无效 token → 401', () => {
    expect(isEnforceEnabled(ON)).toBe(true);
    expect(jwtSecret(ON)).toBe(SECRET);
    expect(evaluateAuthDecision('fengshui', undefined, ON).status).toBe(401);
    expect(evaluateAuthDecision('fengshui', 'Bearer bad.token.sig', ON).status).toBe(401);
  });

  it('enforce 开启：有 token 无模块授权 → 403；有授权 → ok', () => {
    const grants: LicenseGrant[] = [{ module: 'fengshui', expiresAt: Date.now() + DAY_MS }];
    const token = signToken({ deviceId: 'device-test-0001', grants }, SECRET);
    expect(evaluateAuthDecision('mingli', `Bearer ${token}`, ON).status).toBe(403);
    expect(evaluateAuthDecision('fengshui', `Bearer ${token}`, ON)).toEqual({ ok: true });
  });

  it('R8 数组模块：任一命中放行，全不命中 403', () => {
    const grants: LicenseGrant[] = [{ module: 'ziwei', expiresAt: Date.now() + DAY_MS }];
    const token = signToken({ deviceId: 'device-test-0001', grants }, SECRET);
    // /api/calculate 兜底：命理家族任一命中
    expect(evaluateAuthDecision(['bazi', 'ziwei', 'qizheng', 'shenshu'], `Bearer ${token}`, ON)).toEqual({ ok: true });
    expect(evaluateAuthDecision(['fs_yang', 'fs_yin', 'fs_tools'], `Bearer ${token}`, ON).status).toBe(403);
    // 持大包旧码经家族展开命中数组
    const bigToken = signToken({ deviceId: 'device-test-0001', grants: [{ module: 'fengshui', expiresAt: Date.now() + DAY_MS }] }, SECRET);
    expect(evaluateAuthDecision(['fs_yang', 'fs_yin', 'fs_tools'], `Bearer ${bigToken}`, ON)).toEqual({ ok: true });
  });

  it('R14 用户鉴权模式单独开启（enforce 关）：仅要求登录态，不查模块授权', () => {
    expect(isUserEnforceEnabled(UON)).toBe(true);
    // 无 token → 401
    expect(evaluateAuthDecision('fengshui', undefined, UON).status).toBe(401);
    // 匿名设备令牌（无 userId）→ 401
    const anonToken = signToken({ deviceId: 'device-anon-0001', grants: [{ module: 'fengshui', expiresAt: Date.now() + DAY_MS }] }, SECRET);
    expect(evaluateAuthDecision('fengshui', `Bearer ${anonToken}`, UON).status).toBe(401);
    // 无效 token → 401
    expect(evaluateAuthDecision('fengshui', 'Bearer bad.token.sig', UON).status).toBe(401);
    // 登录态令牌（含 userId，无任何模块授权）→ ok（userEnforce 只管登录）
    const loginToken = signToken({ deviceId: 'device-user-0001', userId: 'user-test-0001', grants: [] }, SECRET);
    expect(evaluateAuthDecision('fengshui', `Bearer ${loginToken}`, UON)).toEqual({ ok: true });
  });

  it('R14 双开关全开：登录态通过后再查模块授权', () => {
    const loginToken = signToken({ deviceId: 'device-user-0001', userId: 'user-test-0001', grants: [] }, SECRET);
    // 登录但无模块授权 → 403
    expect(evaluateAuthDecision('fengshui', `Bearer ${loginToken}`, BOTH).status).toBe(403);
    // 登录且持模块授权 → ok
    const grantedToken = signToken({ deviceId: 'device-user-0001', userId: 'user-test-0001', grants: [{ module: 'fengshui', expiresAt: Date.now() + DAY_MS }] }, SECRET);
    expect(evaluateAuthDecision('fengshui', `Bearer ${grantedToken}`, BOTH)).toEqual({ ok: true });
    // 匿名设备令牌即使持授权也 401（先拦截登录态）
    const anonToken = signToken({ deviceId: 'device-anon-0001', grants: [{ module: 'fengshui', expiresAt: Date.now() + DAY_MS }] }, SECRET);
    expect(evaluateAuthDecision('fengshui', `Bearer ${anonToken}`, BOTH).status).toBe(401);
  });
});

describe('data_store: 核销与授权（纯内存）', () => {
  it('applyRedemption 首次授权从当前时刻起算，nonce 登记防重放', () => {
    const store = emptyStore();
    const before = Date.now();
    const grants = applyRedemption(store, 'dev-A0000001', { modules: ['fengshui'], days: 30, nonce: 'NONCE001' }, 'XM-TEST');
    expect(grants).toHaveLength(1);
    expect(grants[0].expiresAt).toBeGreaterThanOrEqual(before + 30 * DAY_MS);
    expect(isRedeemed(store, 'NONCE001')).toBe(true);
    expect(isRedeemed(store, 'NONCE999')).toBe(false);
    expect(store.devices['dev-A0000001']).toBeDefined();
  });

  it('同模块续费在剩余期上顺延（Math.max 语义）', () => {
    const store = emptyStore();
    applyRedemption(store, 'dev-A0000001', { modules: ['fengshui'], days: 30, nonce: 'N1' }, 'C1');
    const firstExpire = store.grants['dev-A0000001'][0].expiresAt;
    applyRedemption(store, 'dev-A0000001', { modules: ['fengshui'], days: 7, nonce: 'N2' }, 'C2');
    const second = store.grants['dev-A0000001'];
    expect(second).toHaveLength(1); // 同模块合并不新增行
    expect(second[0].expiresAt).toBeGreaterThanOrEqual(firstExpire + 7 * DAY_MS);
  });

  it('组合码核销：逐模块写入 grants，同模块顺延合并（与旧单模块语义一致）', () => {
    const store = emptyStore();
    applyRedemption(store, 'dev-C0000001', { modules: ['bazi', 'ziwei'], days: 30, nonce: 'NC1' }, 'XM-COMBO');
    expect(store.grants['dev-C0000001']).toHaveLength(2);
    expect(store.redemptions['NC1'].modules).toEqual(['bazi', 'ziwei']);
    expect(store.redemptions['NC1'].module).toBe('bazi');
    // 续费组合码：bazi 在剩余期上顺延，ziwei 不受影响
    applyRedemption(store, 'dev-C0000001', { modules: ['bazi'], days: 7, nonce: 'NC2' }, 'XM-SINGLE');
    const grants = store.grants['dev-C0000001'];
    expect(grants).toHaveLength(2);
    const bazi = grants.find(g => g.module === 'bazi')!.expiresAt;
    const ziwei = grants.find(g => g.module === 'ziwei')!.expiresAt;
    expect(bazi).toBeGreaterThanOrEqual(ziwei + 7 * DAY_MS - 1);
  });

  it('getActiveGrants 过滤过期授权；ensureDevice 幂等', () => {
    const store = emptyStore();
    ensureDevice(store, 'dev-B0000001');
    const created = store.devices['dev-B0000001'].createdAt;
    ensureDevice(store, 'dev-B0000001');
    expect(store.devices['dev-B0000001'].createdAt).toBe(created);
    store.grants['dev-B0000001'] = [
      { module: 'fengshui', expiresAt: Date.now() + DAY_MS },
      { module: 'mingli', expiresAt: Date.now() - 1000 },
    ];
    const active = getActiveGrants(store, 'dev-B0000001');
    expect(active).toHaveLength(1);
    expect(active[0].module).toBe('fengshui');
  });
});

describe('D2 次数码双轨（quota 轨道）', () => {
  it('生成→解析往返：次数码携带 quota，days=0', () => {
    const code = generateQuotaCode(['fs_yang'], 100, SECRET);
    expect(code).toMatch(/^XM-FS_YANG-100N-[A-Z2-9]{8}-[A-Z2-9]{10}$/);
    const info = parseRedeemCode(code, SECRET);
    expect(info).not.toBeNull();
    expect(info!.modules).toEqual(['fs_yang']);
    expect(info!.quota).toBe(100);
    expect(info!.days).toBe(0);
  });

  it('quota 越界/非整数 → 抛错（合法区间 1-100000）', () => {
    expect(() => generateQuotaCode(['bazi'], 0, SECRET)).toThrow();
    expect(() => generateQuotaCode(['bazi'], -1, SECRET)).toThrow();
    expect(() => generateQuotaCode(['bazi'], 100001, SECRET)).toThrow();
    expect(() => generateQuotaCode(['bazi'], 1.5, SECRET)).toThrow();
    expect(() => generateQuotaCode(['bazi'], 100000, SECRET)).not.toThrow();
  });

  it('组合次数码：XM-BAZI+ZIWEI-500N', () => {
    const code = generateQuotaCode(['bazi', 'ziwei'], 500, SECRET);
    expect(code).toMatch(/^XM-BAZI\+ZIWEI-500N-[A-Z2-9]{8}-[A-Z2-9]{10}$/);
    const info = parseRedeemCode(code, SECRET);
    expect(info).not.toBeNull();
    expect(info!.modules).toEqual(['bazi', 'ziwei']);
    expect(info!.quota).toBe(500);
  });

  it('时间码旧格式逐字节不变（quota 为 undefined）', () => {
    const code = generateRedeemCode(['bazi'], 30, SECRET);
    expect(code).toMatch(/^XM-BAZI-30D-[A-Z2-9]{8}-[A-Z2-9]{10}$/);
    const info = parseRedeemCode(code, SECRET);
    expect(info!.days).toBe(30);
    expect(info!.quota).toBeUndefined();
  });

  it('篡改次数码任一段 → 解析 null', () => {
    const code = generateQuotaCode(['bazi'], 100, SECRET);
    const [head, mod, , nonce, sig] = code.split('-');
    const tampered = [head, mod, '101N', nonce, sig].join('-');
    expect(parseRedeemCode(tampered, SECRET)).toBeNull();
    const last = code.slice(0, -1) + (code.endsWith('A') ? 'B' : 'A');
    expect(parseRedeemCode(last, SECRET)).toBeNull();
  });

  it('isGrantActive：次数轨按剩余次数、时间轨按到期时刻', () => {
    const now = Date.now();
    const timeGrant: LicenseGrant = { module: 'bazi', expiresAt: now + DAY_MS };
    const quotaGrant: LicenseGrant = { module: 'bazi', expiresAt: 0, quota: 5, used: 2 };
    expect(isGrantActive(timeGrant, now)).toBe(true);
    expect(isGrantActive(timeGrant, now + 2 * DAY_MS)).toBe(false);
    expect(isGrantActive(quotaGrant, now)).toBe(true);
    expect(isGrantActive({ ...quotaGrant, used: 5 }, now)).toBe(false);
  });

  it('hasModuleGrant：次数轨未用完即算有效，用完即失效', () => {
    const now = Date.now();
    const payloadExhausted = verifyToken(
      signToken({ deviceId: 'd12345678', grants: [{ module: 'fs_yin', expiresAt: 0, quota: 5, used: 5 }] }, SECRET),
      SECRET,
    )!;
    expect(hasModuleGrant(payloadExhausted, 'fs_yin', now)).toBe(false);
    const payloadRemaining = verifyToken(
      signToken({ deviceId: 'd12345678', grants: [{ module: 'fs_yin', expiresAt: 0, quota: 5, used: 3 }] }, SECRET),
      SECRET,
    )!;
    expect(hasModuleGrant(payloadRemaining, 'fs_yin', now)).toBe(true);
  });
});

describe('D2 双轨合并与扣次（data_store 语义）', () => {
  it('mergeGrantLists：时间轨取 max、次数轨累加，双轨并存', () => {
    const a: LicenseGrant[] = [
      { module: 'bazi', expiresAt: 1000 },
      { module: 'fs_yin', expiresAt: 0, quota: 10, used: 2 },
    ];
    const b: LicenseGrant[] = [
      { module: 'bazi', expiresAt: 2000 },
      { module: 'fs_yin', expiresAt: 0, quota: 5, used: 1 },
    ];
    const merged = mergeGrantLists(a, b);
    expect(merged).toHaveLength(2);
    expect(merged[0]).toEqual({ module: 'bazi', expiresAt: 2000 });
    expect(merged[1]).toEqual({ module: 'fs_yin', expiresAt: 0, quota: 15, used: 3 });
  });

  it('applyRedemption 次数码：写入 quota 轨（expiresAt=0）与台账 quota', () => {
    const store = emptyStore();
    const deviceId = 'dev-quota-0001';
    const code = generateQuotaCode(['bazi'], 30, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    ensureDevice(store, deviceId);
    applyRedemption(store, deviceId, info, code);
    const grants = store.grants[deviceId]!;
    expect(grants).toHaveLength(1);
    expect(grants[0]).toEqual({ module: 'bazi', expiresAt: 0, quota: 30, used: 0 });
    expect(store.redemptions[info.nonce].quota).toBe(30);
  });

  it('applyRedemption 时间码：不产生 quota 字段，expiresAt 为未来时刻', () => {
    const store = emptyStore();
    const deviceId = 'dev-time-0001';
    const code = generateRedeemCode(['ziwei'], 30, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    ensureDevice(store, deviceId);
    applyRedemption(store, deviceId, info, code);
    const grants = store.grants[deviceId]!;
    expect(grants[0].quota).toBeUndefined();
    expect(grants[0].expiresAt).toBeGreaterThan(Date.now());
    expect(store.redemptions[info.nonce].quota).toBeUndefined();
  });

  it('consumeModuleCount：精确模块扣次、耗尽与跨模块未命中', () => {
    const store = emptyStore();
    const deviceId = 'dev-consume-0001';
    const code = generateQuotaCode(['bazi'], 5, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    ensureDevice(store, deviceId);
    applyRedemption(store, deviceId, info, code);
    expect(consumeModuleCount(store, deviceId, 'bazi')).toEqual({ remaining: 4, total: 5, target: deviceId });
    expect(consumeModuleCount(store, deviceId, 'bazi')).toEqual({ remaining: 3, total: 5, target: deviceId });
    expect(consumeModuleCount(store, deviceId, 'ziwei')).toEqual({ remaining: 0 });
  });

  it('consumeModuleCount：家族大包轨覆盖子模块扣次（持 fengshui 扣 fs_yang/fs_yin）', () => {
    const store = emptyStore();
    const deviceId = 'dev-consume-fam-0001';
    const code = generateQuotaCode(['fengshui'], 10, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    ensureDevice(store, deviceId);
    applyRedemption(store, deviceId, info, code);
    expect(consumeModuleCount(store, deviceId, 'fs_yang')).toEqual({ remaining: 9, total: 10, target: deviceId });
    expect(consumeModuleCount(store, deviceId, 'fs_yin')).toEqual({ remaining: 8, total: 10, target: deviceId });
    expect(consumeModuleCount(store, deviceId, 'fs_yang')).toEqual({ remaining: 7, total: 10, target: deviceId });
  });

  it('consumeModuleCount：登录态扣账号轨（含 userId），不触碰设备轨', () => {
    const store = emptyStore();
    store.userGrants['user-0001'] = [{ module: 'bazi', expiresAt: 0, quota: 5, used: 0 }];
    expect(consumeModuleCount(store, 'user-0001', 'bazi', 'user-0001')).toEqual({
      remaining: 4,
      total: 5,
      target: 'user-0001',
      userId: 'user-0001',
    });
    expect(store.grants['user-0001']).toBeUndefined();
  });

  it('claimDeviceGrants：时间轨取 max、次数轨累加，迁移后清空设备轨', () => {
    const store = emptyStore();
    store.grants['dev-migrate-0001'] = [
      { module: 'bazi', expiresAt: 1000 },
      { module: 'fs_yin', expiresAt: 0, quota: 10, used: 2 },
    ];
    store.userGrants['user-0001'] = [
      { module: 'bazi', expiresAt: 2000 },
      { module: 'fs_yin', expiresAt: 0, quota: 5, used: 1 },
    ];
    const merged = claimDeviceGrants(store, 'dev-migrate-0001', 'user-0001');
    expect(merged).toHaveLength(2);
    expect(merged[0]).toEqual({ module: 'bazi', expiresAt: 2000 });
    expect(merged[1]).toEqual({ module: 'fs_yin', expiresAt: 0, quota: 15, used: 3 });
    expect(store.grants['dev-migrate-0001']).toBeUndefined();
  });

  it('getActiveGrants：次数轨不滤（expiresAt=0 仍返回），时间轨照滤', () => {
    const store = emptyStore();
    const now = Date.now();
    store.grants['dev-active-0001'] = [
      { module: 'bazi', expiresAt: 0, quota: 5, used: 1 },
      { module: 'ziwei', expiresAt: now - 1000 },
      { module: 'fs_yang', expiresAt: now + DAY_MS },
    ];
    const active = getActiveGrants(store, 'dev-active-0001', now);
    expect(active.map(g => g.module)).toEqual(['bazi', 'fs_yang']);
  });

  it('batchGrant：quota 参数写入次数轨', () => {
    const store = emptyStore();
    const results = batchGrant(store, ['dev-batch-0001'], ['fs_tools'], 0, 50);
    expect(results[0].grants).toEqual([{ module: 'fs_tools', expiresAt: 0, quota: 50, used: 0 }]);
  });
});
