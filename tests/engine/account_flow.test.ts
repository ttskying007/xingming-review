/**
 * R8 商业化 — 账号流程测试（register/login/claim-device 纯函数层）
 *
 * data_store 内存操作 + password_core + license_core 直测，不起 Express、不落盘。
 * 复刻 auth 路由的核心业务口径（建号唯一性、登录验密、设备授权迁移、账号∪设备 grants）。
 */

import { describe, it, expect } from 'vitest';
import {
  createUser,
  findUserByIdentifier,
  applyRedemption,
  claimDeviceGrants,
  getActiveUserGrants,
  getActiveGrants,
  type LicenseStoreData,
} from '../../server/data_store.ts';
import { hashPassword, verifyPassword, normalizeIdentifier } from '../../server/password_core.ts';
import type { LicenseGrant } from '../../server/license_core.ts';

const DAY_MS = 24 * 3600 * 1000;

function emptyStore(): LicenseStoreData {
  return { devices: {}, redemptions: {}, grants: {}, users: {}, userGrants: {} };
}

/** 账号授权 ∪ 设备授权（同模块取到期较大者），复刻 auth.ts mergedGrants */
function mergedGrants(userGrants: LicenseGrant[], deviceGrants: LicenseGrant[]): LicenseGrant[] {
  const merged = userGrants.map(g => ({ ...g }));
  for (const dg of deviceGrants) {
    const existing = merged.find(g => g.module === dg.module);
    if (existing) existing.expiresAt = Math.max(existing.expiresAt, dg.expiresAt);
    else merged.push({ ...dg });
  }
  return merged;
}

describe('account_flow: 注册', () => {
  it('建号后可按手机/邮箱归一化标识查回', () => {
    const store = emptyStore();
    const phone = normalizeIdentifier('13812345678')!.value;
    const email = normalizeIdentifier(' Foo@Bar.com ')!.value;
    const user = createUser(store, { name: '张三', phone, email, passwordHash: hashPassword('secret123') });
    expect(user.userId).toMatch(/^u_/);
    expect(findUserByIdentifier(store, '13812345678')).toBe(user);
    expect(findUserByIdentifier(store, 'foo@bar.com')).toBe(user);
    expect(findUserByIdentifier(store, '13800000000')).toBeNull();
  });

  it('标识唯一性：同手机再注册可被 findUserByIdentifier 拦截', () => {
    const store = emptyStore();
    createUser(store, { name: 'A', phone: '13800000001', passwordHash: hashPassword('secret123') });
    expect(findUserByIdentifier(store, '13800000001')).not.toBeNull();
  });
});

describe('account_flow: 登录', () => {
  it('正确密码验证通过并取账号∪设备授权', () => {
    const store = emptyStore();
    const user = createUser(store, { name: 'B', email: 'b@x.com', passwordHash: hashPassword('mypassword') });
    // 账号已有 mingli 授权，当前设备有 fs_yang 授权
    store.userGrants[user.userId] = [{ module: 'mingli', expiresAt: Date.now() + 30 * DAY_MS }];
    applyRedemption(store, 'dev-login-0001', { modules: ['fs_yang'], days: 10, nonce: 'NL1' }, 'C');

    expect(verifyPassword('mypassword', user.passwordHash)).toBe(true);
    expect(verifyPassword('wrong', user.passwordHash)).toBe(false);

    const active = mergedGrants(getActiveUserGrants(store, user.userId), getActiveGrants(store, 'dev-login-0001'));
    expect(active.map(g => g.module).sort()).toEqual(['fs_yang', 'mingli']);
  });
});

describe('account_flow: claim-device 设备授权迁移', () => {
  it('设备授权并入账号，同模块取较大到期，迁移后清空设备轨道', () => {
    const store = emptyStore();
    const user = createUser(store, { name: 'C', phone: '13800000002', passwordHash: hashPassword('secret123') });
    // 账号已有 bazi（较短），设备有 bazi（较长）+ ziwei
    const now = Date.now();
    store.userGrants[user.userId] = [{ module: 'bazi', expiresAt: now + 5 * DAY_MS }];
    applyRedemption(store, 'dev-claim-0001', { modules: ['bazi'], days: 30, nonce: 'NC1' }, 'C1');
    applyRedemption(store, 'dev-claim-0001', { modules: ['ziwei'], days: 30, nonce: 'NC2' }, 'C2');

    const result = claimDeviceGrants(store, 'dev-claim-0001', user.userId);
    const byModule = Object.fromEntries(result.map(g => [g.module, g.expiresAt]));
    // bazi 取设备的较大到期（30 天 > 5 天）
    expect(byModule['bazi']).toBeGreaterThan(now + 20 * DAY_MS);
    expect(byModule['ziwei']).toBeGreaterThan(now + 20 * DAY_MS);
    // 设备轨道已清空防双轨重复
    expect(store.grants['dev-claim-0001']).toBeUndefined();
  });

  it('空设备 claim 幂等（无授权可迁移）', () => {
    const store = emptyStore();
    const user = createUser(store, { name: 'D', email: 'd@x.com', passwordHash: hashPassword('secret123') });
    expect(claimDeviceGrants(store, 'dev-empty-0001', user.userId)).toEqual([]);
  });
});
