// @vitest-environment jsdom
/**
 * B4387 —— 后台画像列表把 `anonymous` 当普通用户列出来 ⇒ 点一下必然 404
 *
 * 证据（`user_activity-20261113`，真实用户窗口）：
 *   `404 GET /api/admin/users/anonymous/profile ×4`（随后 60s 内同 IP 有 2xx ⇒ 管理员在点列表，不是攻击）
 * 原因：遥测把未登录请求记成 `userId: 'anonymous'`，`/api/admin/analytics/users` 原样返回，
 *   前端把每一行都渲染成可点按钮 ⇒ **可点但一定失败**，同时给日志制造 4 条 404 噪声。
 *
 * 处置：`isRealUser()` 过滤（`anonymous` / 空 id）⇒ 这些行渲染成**不可点的说明行**，不发起请求；
 *   `selectUser()` 里再加一道守卫（即便被误调用也不打 404）。
 *
 * 判据（渲染级，不只源码字面量）：
 *  ① 列表含 anonymous + 一个真实用户 ⇒ 只有 1 个 `profile_user_row`，anonymous 走 `profile_anon_row`；
 *  ② 点 anonymous 行 ⇒ **零** `users/<id>/profile` 请求；
 *  ③ 点真实行 ⇒ 恰恰 1 次请求（证明"过滤"没有把正常功能一起关掉）。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const calls: string[] = [];
const analytics = {
  summary: { totalUsers: 2, totalRequests: 10, totalStayMs: 1000, totalEntry: 0, totalCalc: 0, totalMap: 0, topRegions: [] },
  profiles: [
    { userId: 'anonymous', name: '', totalRequests: 4, totalStayMs: 100, lastSeen: '2026-11-13T00:00:00Z', topRegion: '' },
    { userId: 'u_real_1', name: '张三', totalRequests: 6, totalStayMs: 900, lastSeen: '2026-11-13T01:00:00Z', topRegion: '' },
  ],
};

vi.mock('../../src/components/admin/shared', () => ({
  useAdminToken: () => 'test-token',
  box: 'box',
  boxStyle: {},
  btnCls: 'btn',
  adminFetch: async (path: string) => {
    calls.push(path);
    if (path.startsWith('/api/admin/analytics/users')) return analytics;
    if (path.startsWith('/api/admin/audit')) return { logs: [] };
    if (path.startsWith('/api/admin/users/')) {
      return { user: {
        userId: decodeURIComponent(path.split('/')[4]), name: '张三', phone: '', email: '', status: 'ok',
        createdAt: '2026-01-01T00:00:00Z', profile: null, recentActivity: [],
      } };
    }
    return {};
  },
}));

import ProfileTab from '../../src/components/admin/ProfileTab';

const profileCalls = () => calls.filter((c) => /^\/api\/admin\/users\/.*\/profile$/.test(c));

beforeEach(() => { calls.length = 0; });

describe('B4387 后台画像列表：匿名行不可点', () => {
  it('① 匿名行渲染成说明行（不可点），真实行仍是按钮', async () => {
    render(React.createElement(ProfileTab));
    await waitFor(() => expect(screen.getAllByTestId('profile_user_row').length).toBe(1));
    const anonRows = screen.getAllByTestId('profile_anon_row');
    expect(anonRows.length).toBe(1);
    expect(anonRows[0].textContent).toContain('anonymous');
    expect(anonRows[0].tagName).not.toBe('BUTTON');
    expect(anonRows[0].className).toContain('cursor-not-allowed');
  });

  it('② 反证：点匿名行**不发** profile 请求（改前会 404 一次）', async () => {
    render(React.createElement(ProfileTab));
    await waitFor(() => expect(screen.getAllByTestId('profile_anon_row').length).toBe(1));
    fireEvent.click(screen.getByTestId('profile_anon_row'));
    await new Promise((r) => setTimeout(r, 60));
    expect(profileCalls().length).toBe(0);
  });

  it('③ 正常功能未被误关：点真实行恰好发 1 次，且渲染出详情', async () => {
    render(React.createElement(ProfileTab));
    await waitFor(() => expect(screen.getAllByTestId('profile_user_row').length).toBe(1));
    fireEvent.click(screen.getByTestId('profile_user_row'));
    await waitFor(() => expect(profileCalls().length).toBe(1));
    expect(profileCalls()[0]).toBe('/api/admin/users/u_real_1/profile');
    await waitFor(() => expect(screen.getByText('张三')).toBeTruthy());
  });
});
