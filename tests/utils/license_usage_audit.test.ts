/**
 * Task E1 — 授权使用监管纯函数引擎（聚合/重复/越权）
 * 断言：按 code 聚合核销台账、重复使用告警、越权访问告警（家族大包展开）。
 * 注：项目测试环境为 node（无 jsdom），纯函数直测。
 */
import { describe, it, expect } from 'vitest';
import {
  aggregateRedemptionUsage,
  detectRepeatedUsage,
  detectUnauthorizedAccess,
} from '../../server/license_usage_audit';
import type { LicenseStoreData } from '../../server/data_store';

const base = (): LicenseStoreData => ({
  devices: {},
  redemptions: {
    r1: { nonce: 'r1', code: 'ABC123', module: 'bazi', modules: ['bazi'], days: 30, deviceId: 'dev-1', redeemedAt: 1000, userId: 'u1' },
    r2: { nonce: 'r2', code: 'ABC123', module: 'bazi', modules: ['bazi'], days: 30, deviceId: 'dev-2', redeemedAt: 2000, userId: 'u2' }, // 同码第二设备
    r3: { nonce: 'r3', code: 'XYZ789', module: 'ziwei', modules: ['ziwei'], days: 30, deviceId: 'dev-1', redeemedAt: 1500, userId: 'u1' },
  },
  grants: {},
  // G7.1：注册账号（台账聚合应按 userId 映射登记姓名）
  users: {
    u1: { userId: 'u1', name: '张三', passwordHash: 'x', createdAt: 1 } as any,
    u2: { userId: 'u2', name: '李四', passwordHash: 'x', createdAt: 1 } as any,
  },
  userGrants: {},
} as LicenseStoreData);

describe('aggregateRedemptionUsage', () => {
  it('按 code 分组聚合：核销次数/设备数/用户数/首末时间/使用者列表', () => {
    const rows = aggregateRedemptionUsage(base());
    expect(rows).toHaveLength(2);
    const abc = rows.find(r => r.code === 'ABC123')!;
    expect(abc.usedCount).toBe(2);
    expect(abc.deviceCount).toBe(2);
    expect(abc.userCount).toBe(2);
    expect(abc.firstUsedAt).toBe(1000);
    expect(abc.lastUsedAt).toBe(2000);
    expect(abc.users).toHaveLength(2);
  });

  it('G7.1 台账按 userId 映射登记姓名（账号未登记时缺省）', () => {
    const rows = aggregateRedemptionUsage(base());
    const abc = rows.find(r => r.code === 'ABC123')!;
    const u1Row = abc.users.find(u => u.userId === 'u1')!;
    const u2Row = abc.users.find(u => u.userId === 'u2')!;
    expect(u1Row.userName).toBe('张三');
    expect(u2Row.userName).toBe('李四');
    // 账号已删除/未登记：userName 缺省 undefined（前端降级显示 ID 并标注）
    const orphan = aggregateRedemptionUsage({ ...base(), users: {} });
    expect(orphan.find(r => r.code === 'ABC123')!.users.every(u => u.userName === undefined)).toBe(true);
  });
});

describe('detectRepeatedUsage', () => {
  it('同码多设备/多用户核销 → 重复使用告警', () => {
    const v = detectRepeatedUsage(base());
    expect(v.some(x => x.code === 'ABC123' && x.kind === 'repeated')).toBe(true);
    expect(v.some(x => x.code === 'XYZ789')).toBe(false);
  });
});

describe('detectUnauthorizedAccess', () => {
  it('无有效授权却访问受保护模块 → 越权告警（家族大包可覆盖子模块）', () => {
    const store: LicenseStoreData = {
      devices: {},
      redemptions: {},
      grants: {},
      users: {},
      userGrants: { u1: [{ module: 'fengshui', expiresAt: Date.now() + 86400_000 }] },
    } as LicenseStoreData;
    const events = [
      { at: Date.now(), userId: 'u1', deviceId: 'd1', module: 'fs_yang' },   // 家族大包覆盖 → 合法
      { at: Date.now(), userId: 'u2', deviceId: 'd2', module: 'bazi' },      // 无任何授权 → 越权
    ];
    const v = detectUnauthorizedAccess(store, events);
    expect(v).toHaveLength(1);
    expect(v[0].module).toBe('bazi');
  });
});
