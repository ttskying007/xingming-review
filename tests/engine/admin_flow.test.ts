/**
 * R9 后台管理 — 核心逻辑纯函数层测试（listUsers/listRedemptions/grant/reset-password）
 *
 * 直测 admin.ts 导出的纯函数，不起 Express、不落盘、不依赖 ADMIN_TOKEN。
 */

import { describe, it, expect } from 'vitest';
import {
  listUsers,
  listRedemptions,
  grantToTarget,
  resetUserPassword,
} from '../../server/routes/admin.ts';
import {
  createUser,
  applyRedemption,
  getActiveUserGrants,
  type LicenseStoreData,
} from '../../server/data_store.ts';
import { hashPassword, verifyPassword } from '../../server/password_core.ts';

function emptyStore(): LicenseStoreData {
  return { devices: {}, redemptions: {}, grants: {}, users: {}, userGrants: {} };
}

describe('admin listUsers', () => {
  it('返回用户列表并附当前有效授权', () => {
    const store = emptyStore();
    createUser(store, { name: '甲', phone: '13800000001', email: 'a@x.com', passwordHash: hashPassword('secret123') });
    const list = listUsers(store);
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('甲');
    expect(Array.isArray(list[0].activeGrants)).toBe(true);
  });

  it('按创建时间倒序', () => {
    const store = emptyStore();
    const u1 = createUser(store, { name: '早', email: 'e1@x.com', passwordHash: hashPassword('secret123') });
    const u2 = createUser(store, { name: '晚', email: 'e2@x.com', passwordHash: hashPassword('secret123') });
    // 强制时间差
    store.users[u1.userId].createdAt = 1000;
    store.users[u2.userId].createdAt = 2000;
    const list = listUsers(store);
    expect(list[0].userId).toBe(u2.userId);
  });
});

describe('admin listRedemptions', () => {
  it('列出全部并按时间倒序', () => {
    const store = emptyStore();
    applyRedemption(store, 'devA', { modules: ['bazi'], days: 30, nonce: 'N1' }, 'CODE1');
    applyRedemption(store, 'devB', { modules: ['ziwei'], days: 30, nonce: 'N2' }, 'CODE2');
    const rows = listRedemptions(store);
    expect(rows).toHaveLength(2);
  });

  it('按 deviceId 过滤', () => {
    const store = emptyStore();
    applyRedemption(store, 'devA', { modules: ['bazi'], days: 30, nonce: 'N1' }, 'CODE1');
    applyRedemption(store, 'devB', { modules: ['ziwei'], days: 30, nonce: 'N2' }, 'CODE2');
    const rows = listRedemptions(store, 'devA');
    expect(rows).toHaveLength(1);
    expect(rows[0].deviceId).toBe('devA');
  });
});

describe('admin grantToTarget', () => {
  it('给账号补发授权成功', () => {
    const store = emptyStore();
    const user = createUser(store, { name: '乙', email: 'b@x.com', passwordHash: hashPassword('secret123') });
    const r = grantToTarget(store, 'b@x.com', ['fs_yang'], 30);
    expect(r.ok).toBe(true);
    expect(getActiveUserGrants(store, user.userId).some(g => g.module === 'fs_yang')).toBe(true);
  });

  it('非法模块拒绝', () => {
    const store = emptyStore();
    createUser(store, { name: '丙', email: 'c@x.com', passwordHash: hashPassword('secret123') });
    const r = grantToTarget(store, 'c@x.com', ['not_a_module'], 30);
    expect(r.ok).toBe(false);
    expect(r.status).toBe(400);
  });

  it('非法天数拒绝', () => {
    const store = emptyStore();
    createUser(store, { name: '丁', email: 'd@x.com', passwordHash: hashPassword('secret123') });
    const r = grantToTarget(store, 'd@x.com', ['bazi'], 0);
    expect(r.ok).toBe(false);
  });

  it('同模块顺延合并而非新增', () => {
    const store = emptyStore();
    const user = createUser(store, { name: '戊', email: 'e@x.com', passwordHash: hashPassword('secret123') });
    grantToTarget(store, 'e@x.com', ['bazi'], 10);
    grantToTarget(store, 'e@x.com', ['bazi'], 10);
    const baziGrants = store.userGrants[user.userId].filter(g => g.module === 'bazi');
    expect(baziGrants).toHaveLength(1);
  });
});

describe('admin resetUserPassword', () => {
  it('重置成功且新密码可验证', () => {
    const store = emptyStore();
    const user = createUser(store, { name: '己', email: 'f@x.com', passwordHash: hashPassword('oldpassword') });
    const r = resetUserPassword(store, 'f@x.com', 'newpassword1');
    expect(r.ok).toBe(true);
    expect(verifyPassword('newpassword1', store.users[user.userId].passwordHash)).toBe(true);
  });

  it('账号不存在返回 404', () => {
    const store = emptyStore();
    const r = resetUserPassword(store, 'nobody@x.com', 'newpassword1');
    expect(r.ok).toBe(false);
    expect(r.status).toBe(404);
  });

  it('弱密码拒绝', () => {
    const store = emptyStore();
    createUser(store, { name: '庚', email: 'g@x.com', passwordHash: hashPassword('oldpassword') });
    const r = resetUserPassword(store, 'g@x.com', '123');
    expect(r.ok).toBe(false);
    expect(r.status).toBe(400);
  });
});
