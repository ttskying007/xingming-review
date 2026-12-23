/**
 * R10 — 独立页 hash 路由纯函数单测
 */
import { describe, it, expect } from 'vitest';
import { isAdminHash, ADMIN_HASH } from './hash_route';

describe('isAdminHash', () => {
  it('#/admin 与 #/admin/ 判定为管理页', () => {
    expect(isAdminHash('#/admin')).toBe(true);
    expect(isAdminHash('#/admin/')).toBe(true);
    expect(isAdminHash(ADMIN_HASH)).toBe(true);
  });

  it('空 hash / 其他 hash / 近似路径均非管理页', () => {
    expect(isAdminHash('')).toBe(false);
    expect(isAdminHash('#/')).toBe(false);
    expect(isAdminHash('#/adminx')).toBe(false);
    expect(isAdminHash('#/admin/x')).toBe(false);
    expect(isAdminHash('#/overview')).toBe(false);
  });
});
