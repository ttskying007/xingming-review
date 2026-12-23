/**
 * A6 批量授权 + 组合码核销（纯内存直测，不落盘、不触碰 process.env）
 *
 * - batchGrant：targets × modules 矩阵写入、账号/设备目标解析、同模块续期合并、家族大包折叠
 * - 组合码核销：展开为多 grants、台账 modules 字段、nonce 幂等、账号轨道写入
 */

import { describe, it, expect } from 'vitest';
import { generateRedeemCode, parseRedeemCode } from '../../server/license_core.ts';
import {
  applyRedemption, batchGrant, isRedeemed, createUser,
  createPayOrder, listPayOrders, getPayOrder, setPayOrderStatus,
  type LicenseStoreData,
} from '../../server/data_store.ts';
import { hashPassword } from '../../server/password_core.ts';

const SECRET = 'test-secret-for-vitest';
const DAY_MS = 24 * 3600 * 1000;

function emptyStore(): LicenseStoreData {
  return { devices: {}, redemptions: {}, grants: {}, users: {}, userGrants: {} };
}

describe('data_store: batchGrant 批量授权', () => {
  it('targets × modules 矩阵一次写入；设备目标不存在时幂等创建', () => {
    const store = emptyStore();
    const results = batchGrant(store, ['dev-X0000001', 'dev-X0000002'], ['bazi', 'ziwei'], 30);
    expect(results).toHaveLength(2);
    for (const r of results) {
      expect(r.grants.map(g => g.module).sort()).toEqual(['bazi', 'ziwei']);
      expect(r.grants[0].expiresAt).toBeGreaterThanOrEqual(Date.now() + 30 * DAY_MS - 1000);
    }
    expect(store.devices['dev-X0000001']).toBeDefined();
    expect(store.devices['dev-X0000002']).toBeDefined();
    expect(store.grants['dev-X0000001']).toHaveLength(2);
    expect(store.grants['dev-X0000002']).toHaveLength(2);
  });

  it('账号目标解析：手机号命中账号写入 userGrants；未命中标识走设备行', () => {
    const store = emptyStore();
    createUser(store, { name: '测试用户', phone: '13800138000', passwordHash: hashPassword('pass123456') });
    const results = batchGrant(store, ['13800138000', 'dev-Y0000001'], ['fengshui'], 7);
    expect(results[0].userId).toBeDefined();
    expect(results[0].deviceId).toBeUndefined();
    expect(store.userGrants[results[0].userId!]).toHaveLength(1);
    expect(results[1].deviceId).toBe('dev-Y0000001');
    expect(store.grants['dev-Y0000001']).toHaveLength(1);
    // 账号轨道已写则不再写设备轨道
    expect(store.grants['13800138000']).toBeUndefined();
  });

  it('同模块续期顺延合并（与单模块补发语义一致）', () => {
    const store = emptyStore();
    batchGrant(store, ['dev-Z0000001'], ['bazi'], 30);
    const firstExpire = store.grants['dev-Z0000001'][0].expiresAt;
    batchGrant(store, ['dev-Z0000001'], ['bazi', 'ziwei'], 7);
    const grants = store.grants['dev-Z0000001'];
    expect(grants).toHaveLength(2); // bazi 合并、ziwei 新增
    expect(grants.find(g => g.module === 'bazi')!.expiresAt)
      .toBeGreaterThanOrEqual(firstExpire + 7 * DAY_MS);
  });

  it('家族大包与子模块混合入参：expandModules 折叠后只写大包', () => {
    const store = emptyStore();
    batchGrant(store, ['dev-W0000001'], ['fengshui', 'fs_yang', 'fs_yin'], 30);
    expect(store.grants['dev-W0000001'].map(g => g.module)).toEqual(['fengshui']);
  });
});

describe('data_store: 组合码核销', () => {
  it('生成→解析→核销展开为多 grants；台账记录 modules', () => {
    const store = emptyStore();
    const code = generateRedeemCode(['bazi', 'ziwei'], 30, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    expect(info.modules).toEqual(['bazi', 'ziwei']);
    const grants = applyRedemption(store, 'dev-C0000001', info, code, 'user-0001');
    expect(grants).toHaveLength(2);
    expect(store.redemptions[info.nonce].modules).toEqual(['bazi', 'ziwei']);
    expect(isRedeemed(store, info.nonce)).toBe(true);
  });

  it('重复提交幂等：nonce 主键判定在调用方（isRedeemed），二次核销被拒绝不重复写授权', () => {
    const store = emptyStore();
    const code = generateRedeemCode(['ziwei'], 7, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    applyRedemption(store, 'dev-D0000001', info, code);
    expect(isRedeemed(store, info.nonce)).toBe(true);
    // 调用方守卫语义：已核销 nonce 直接拒绝，授权表不重复累积
    if (!isRedeemed(store, info.nonce)) applyRedemption(store, 'dev-D0000001', info, code);
    expect(store.grants['dev-D0000001']).toHaveLength(1);
    expect(Object.keys(store.redemptions)).toHaveLength(1);
  });

  it('账号轨道核销：组合码写入 userGrants，不写设备轨道', () => {
    const store = emptyStore();
    const code = generateRedeemCode(['fs_yang', 'fs_yin'], 15, SECRET);
    const info = parseRedeemCode(code, SECRET)!;
    applyRedemption(store, 'dev-E0000001', info, code, 'user-0002');
    expect(store.userGrants['user-0002']).toHaveLength(2);
    expect(store.grants['dev-E0000001'] ?? []).toHaveLength(0);
  });
});

describe('data_store: 收款单（PaymentOrder）', () => {
  it('createPayOrder：生成 P-<ts>-<rand4> 单号，字段落库，初始 pending', () => {
    const store = emptyStore();
    const before = Date.now();
    const order = createPayOrder(store, 'dev-P0000001', { module: 'bazi', note: '微信-20260810-001' });
    expect(order.id).toMatch(/^P-\d{13}-[0-9a-f]{4}$/);
    expect(order.deviceId).toBe('dev-P0000001');
    expect(order.module).toBe('bazi');
    expect(order.note).toBe('微信-20260810-001');
    expect(order.status).toBe('pending');
    expect(order.payChannel).toBe('personal');
    expect(order.submittedAt).toBeGreaterThanOrEqual(before);
    expect(store.payOrders?.[order.id]).toBe(order);
  });

  it('createPayOrder：amount/userId 可选透传；listPayOrders 按 submittedAt 倒序', () => {
    const store = emptyStore();
    const a = createPayOrder(store, 'dev-P0000001', { module: 'bazi', note: '旧单', amount: 9.9 });
    const b = createPayOrder(store, 'dev-P0000002', { module: 'ziwei', note: '新单', userId: 'user-0001' });
    a.submittedAt = b.submittedAt - 1000; // 手动错开时间戳，保证排序确定性
    expect(a.amount).toBe(9.9);
    expect(b.userId).toBe('user-0001');
    expect(listPayOrders(store).map(o => o.id)).toEqual([b.id, a.id]); // 新单在前
  });

  it('listPayOrders(status?) 过滤 + getPayOrder 精确读取/不存在 undefined', () => {
    const store = emptyStore();
    const a = createPayOrder(store, 'dev-P0000001', { module: 'bazi', note: '单A' });
    const b = createPayOrder(store, 'dev-P0000002', { module: 'ziwei', note: '单B' });
    setPayOrderStatus(store, a.id, 'rejected', { adminNote: '用户撤单' });
    expect(listPayOrders(store, 'pending').map(o => o.id)).toEqual([b.id]);
    expect(listPayOrders(store, 'rejected').map(o => o.id)).toEqual([a.id]);
    expect(getPayOrder(store, b.id)!.status).toBe('pending');
    expect(getPayOrder(store, 'P-nope')).toBeUndefined();
  });

  it('setPayOrderStatus：仅写 patch 字段并落 confirmedAt，原字段不被覆盖', () => {
    const store = emptyStore();
    const order = createPayOrder(store, 'dev-P0000001', { module: 'fengshui', note: '测单', amount: 19.9 });
    const confirmed = setPayOrderStatus(store, order.id, 'confirmed', { grantedCode: 'XM-ABC-30D' })!;
    expect(confirmed.status).toBe('confirmed');
    expect(confirmed.grantedCode).toBe('XM-ABC-30D');
    expect(confirmed.adminNote).toBeUndefined();
    expect(confirmed.confirmedAt).toBeGreaterThanOrEqual(Date.now() - 1000);
    expect(confirmed.module).toBe('fengshui'); // 原字段保留
    expect(confirmed.amount).toBe(19.9);
    expect(store.payOrders?.[order.id]).toBe(confirmed); // 原地更新同一对象
  });
});
