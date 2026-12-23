/**
 * 发布前体检 — admin_token 会话级存储与迁移逻辑单测
 * 断言：sessionStorage 优先、旧 localStorage 值迁移后删除、读写清空行为
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { getAdminToken, setAdminToken, clearAdminToken, hasAdminToken } from '../../src/utils/admin_token';

/** 简单 storage mock（node 环境，session/local 双份独立） */
function makeMockStorage(): Storage {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => { m.set(k, v); },
    removeItem: (k: string) => { m.delete(k); },
    clear: () => m.clear(),
    key: (i: number) => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  } as unknown as Storage;
}

const session = makeMockStorage();
const local = makeMockStorage();

beforeEach(() => {
  session.clear();
  local.clear();
  (globalThis as any).sessionStorage = session;
  (globalThis as any).localStorage = local;
});

describe('admin_token 存取', () => {
  it('setAdminToken 写入 sessionStorage（不落 localStorage）', () => {
    setAdminToken('tok-abc');
    expect(session.getItem('admin_token')).toBe('tok-abc');
    expect(local.getItem('admin_token')).toBeNull();
  });

  it('getAdminToken 优先读 sessionStorage', () => {
    session.setItem('admin_token', 'session-val');
    local.setItem('admin_token', 'legacy-val');
    expect(getAdminToken()).toBe('session-val');
    // 不触发迁移（session 有值），localStorage 遗留值保留不动
    expect(local.getItem('admin_token')).toBe('legacy-val');
  });

  it('仅存在 localStorage 旧值时：迁移至 sessionStorage 并删除旧 key', () => {
    local.setItem('admin_token', 'legacy-val');
    expect(getAdminToken()).toBe('legacy-val');
    expect(session.getItem('admin_token')).toBe('legacy-val'); // 已迁移
    expect(local.getItem('admin_token')).toBeNull(); // 旧 key 已删除
  });

  it('无任何存储时返回空串', () => {
    expect(getAdminToken()).toBe('');
  });

  it('clearAdminToken 同时清理 session 与遗留 local 存储', () => {
    setAdminToken('tok-x');
    local.setItem('admin_token', 'leftover');
    clearAdminToken();
    expect(session.getItem('admin_token')).toBeNull();
    expect(local.getItem('admin_token')).toBeNull();
    expect(hasAdminToken()).toBe(false);
  });

  it('hasAdminToken 语义正确', () => {
    expect(hasAdminToken()).toBe(false);
    setAdminToken('tok-y');
    expect(hasAdminToken()).toBe(true);
  });
});
