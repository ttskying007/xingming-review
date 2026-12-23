/**
 * D2 次数授权 — quotaGuard 纯函数直测
 *
 * 延续 authGuard 测试约定：不引 supertest、不触碰 process.env（env 以参数注入）、
 * 不落盘（不调 loadStore/saveStore——evaluateQuotaDecision/applyQuotaConsume 均以内存 store 注入）。
 */
import { describe, it, expect } from 'vitest';
import { signToken, generateRedeemCode, generateQuotaCode, parseRedeemCode, type LicenseGrant } from '../../server/license_core.ts';
import { evaluateQuotaDecision, applyQuotaConsume } from '../../server/middleware/quotaGuard.ts';
import { applyRedemption, ensureDevice, type LicenseStoreData } from '../../server/data_store.ts';

const SECRET = 'test-secret-for-vitest';
const DAY_MS = 24 * 3600 * 1000;

function emptyStore(): LicenseStoreData {
  return { devices: {}, redemptions: {}, grants: {}, users: {}, userGrants: {} };
}

function tokenFor(deviceId: string, grants: LicenseGrant[]): string {
  return signToken({ deviceId, grants }, SECRET);
}

describe('quotaGuard: evaluateQuotaDecision', () => {
  it('无 Authorization 头 / 非法令牌 → 放行', () => {
    const store = emptyStore();
    expect(evaluateQuotaDecision('bazi', undefined, store, SECRET)).toEqual({ ok: true });
    expect(evaluateQuotaDecision('bazi', 'Bearer not-a-token', store, SECRET)).toEqual({ ok: true });
  });

  it('时间轨会话（无次数轨）→ 放行', () => {
    const store = emptyStore();
    const token = tokenFor('dev-time-0001', [{ module: 'bazi', expiresAt: Date.now() + DAY_MS }]);
    expect(evaluateQuotaDecision('bazi', `Bearer ${token}`, store, SECRET)).toEqual({ ok: true });
  });

  it('次数轨剩余 > 0 → 放行', () => {
    const store = emptyStore();
    const token = tokenFor('dev-quota-0001', [{ module: 'bazi', expiresAt: 0, quota: 5, used: 2 }]);
    expect(evaluateQuotaDecision('bazi', `Bearer ${token}`, store, SECRET)).toEqual({ ok: true });
  });

  it('次数轨全部耗尽 → 403（quotaExhausted）', () => {
    const store = emptyStore();
    const token = tokenFor('dev-quota-0001', [{ module: 'bazi', expiresAt: 0, quota: 5, used: 5 }]);
    expect(evaluateQuotaDecision('bazi', `Bearer ${token}`, store, SECRET)).toEqual({
      ok: false, status: 403, error: '次数已用完，请购买新的次数码', quotaExhausted: true,
    });
  });

  it('家族大包轨覆盖：持 fengshui 次数轨被 fs_yang 查询命中', () => {
    const store = emptyStore();
    const token = tokenFor('dev-quota-0001', [{ module: 'fengshui', expiresAt: 0, quota: 5, used: 5 }]);
    expect(evaluateQuotaDecision('fs_yang', `Bearer ${token}`, store, SECRET)).toEqual({
      ok: false, status: 403, error: '次数已用完，请购买新的次数码', quotaExhausted: true,
    });
  });

  it('登录态：次数轨在账号轨判定', () => {
    const store = emptyStore();
    store.userGrants['user-0001'] = [{ module: 'bazi', expiresAt: 0, quota: 5, used: 5 }];
    const token = signToken({ deviceId: 'dev-login-0001', userId: 'user-0001', grants: [] }, SECRET);
    expect(evaluateQuotaDecision('bazi', `Bearer ${token}`, store, SECRET)).toEqual({
      ok: false, status: 403, error: '次数已用完，请购买新的次数码', quotaExhausted: true,
    });
  });
});

describe('quotaGuard: applyQuotaConsume', () => {
  it('次数轨逐次扣减：扣成功 true，耗尽后 false', () => {
    const store = emptyStore();
    const deviceId = 'dev-consume-0001';
    const code = generateQuotaCode(['bazi'], 3, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    ensureDevice(store, deviceId);
    applyRedemption(store, deviceId, info, code);
    expect(applyQuotaConsume(store, deviceId, 'bazi')).toBe(true);
    expect(store.grants[deviceId]![0].used).toBe(1);
    expect(applyQuotaConsume(store, deviceId, 'bazi')).toBe(true);
    expect(applyQuotaConsume(store, deviceId, 'bazi')).toBe(true);
    expect(store.grants[deviceId]![0].used).toBe(3);
    expect(applyQuotaConsume(store, deviceId, 'bazi')).toBe(false);
  });

  it('时间轨会话 → 返回 false（不扣不重签）', () => {
    const store = emptyStore();
    const deviceId = 'dev-time-0001';
    const code = generateRedeemCode(['ziwei'], 30, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    ensureDevice(store, deviceId);
    applyRedemption(store, deviceId, info, code);
    expect(applyQuotaConsume(store, deviceId, 'ziwei')).toBe(false);
    expect(store.grants[deviceId]![0].used).toBeUndefined();
  });

  it('登录态扣账号轨', () => {
    const store = emptyStore();
    store.userGrants['user-0001'] = [{ module: 'bazi', expiresAt: 0, quota: 5, used: 0 }];
    expect(applyQuotaConsume(store, 'user-0001', 'bazi', 'user-0001')).toBe(true);
    expect(store.userGrants['user-0001']![0].used).toBe(1);
  });
});
