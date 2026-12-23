import { describe, it, expect } from 'vitest';
import { resolveAuthGate, isPanelAuthorized, PANEL_MODULE } from '../../src/config/app_access.ts';

describe('AuthGate 决策矩阵 (resolveAuthGate)', () => {
  const USER = { userId: 'u1', name: '甲' };

  it('探测未完成（enforce=null）→ loading', () => {
    expect(resolveAuthGate(null, false, null, true, false)).toBe('loading');
    expect(resolveAuthGate(null, false, USER, true, false)).toBe('loading');
    expect(resolveAuthGate(null, false, null, false, false)).toBe('loading');
  });

  it('initializing 进行中 → loading', () => {
    expect(resolveAuthGate(true, true, USER, true, false)).toBe('loading');
    expect(resolveAuthGate(false, true, null, true, false)).toBe('loading');
  });

  it('超时兜底触发 → 不再 loading', () => {
    // enforce=null 但 timedOut=true：跳过 loading
    expect(resolveAuthGate(null, true, null, true, true)).toBe('login');
    expect(resolveAuthGate(null, true, USER, true, true)).toBe('app');
  });

  it('REQUIRE_LOGIN=true 且未登录 → login', () => {
    expect(resolveAuthGate(false, false, null, true, false)).toBe('login');
    expect(resolveAuthGate(true, false, null, true, false)).toBe('login');
  });

  it('REQUIRE_LOGIN=true 且已登录 → app', () => {
    expect(resolveAuthGate(false, false, USER, true, false)).toBe('app');
    expect(resolveAuthGate(true, false, USER, true, false)).toBe('app');
  });

  it('REQUIRE_LOGIN=false → 无论是否登录都放行 app', () => {
    expect(resolveAuthGate(false, false, null, false, false)).toBe('app');
    expect(resolveAuthGate(true, false, null, false, false)).toBe('app');
    expect(resolveAuthGate(false, false, USER, false, false)).toBe('app');
  });
});

describe('模块授权可见性 (isPanelAuthorized)', () => {
  it('免授权面板：无论 hasModule 如何均可见', () => {
    const deny = () => false;
    expect(isPanelAuthorized('qimen', deny)).toBe(true);
    expect(isPanelAuthorized('caselibrary', deny)).toBe(true);
    expect(isPanelAuthorized('account', deny)).toBe(true);
    expect(isPanelAuthorized('dataManage', deny)).toBe(true);
  });

  it('单模块面板：持有对应模块才可见', () => {
    const only = (m: string) => (has: string) => m === has;
    expect(isPanelAuthorized('fengshuiYin', only('fs_yin'))).toBe(true);
    expect(isPanelAuthorized('fengshuiYin', only('fs_yang'))).toBe(false);
    expect(isPanelAuthorized('ziwei', only('ziwei'))).toBe(true);
    expect(isPanelAuthorized('ziwei', only('bazi'))).toBe(false);
  });

  it('多模块面板：持有任一即可见', () => {
    const only = (m: string) => (has: string) => m === has;
    expect(isPanelAuthorized('export', only('bazi'))).toBe(true);
    expect(isPanelAuthorized('export', only('shenshu'))).toBe(true);
    expect(isPanelAuthorized('export', () => false)).toBe(false);
  });

  it('dev 态（hasModule 恒 true）→ 全部可见', () => {
    const allow = () => true;
    for (const panel of Object.keys(PANEL_MODULE)) {
      expect(isPanelAuthorized(panel, allow)).toBe(true);
    }
  });
});
