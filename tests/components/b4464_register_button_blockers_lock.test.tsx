// @vitest-environment jsdom
/**
 * B4464 —— 用户反馈：「注册所有信息填完后，无法点击注册并登录」
 *
 * 复查：按钮 `disabled` 由 6 个条件拼成，而**解释为什么不能提交的文案全写在 `onClick` 里**
 * —— `disabled` 的按钮永远不会触发 `onClick` ⇒ 用户只看到灰色按钮，没有任何提示
 * （最常见：密码不足 8 位 / 没选「从哪里知道我们」）。
 *
 * 处置：`describeRegisterBlockers()` 纯函数同时驱动 `disabled` 与「还差：…」提示（同源，不许两套口径）。
 *
 * 判据：
 *  ① 纯函数：全空列 5 条原因；只缺密码长度时点名"当前 N 位"；来源=其他未填要单列；
 *     需要验证码时才要求验证码；全部满足 ⇒ 空数组（可提交）；
 *  ② **渲染**：真实 `AccountPanel` —— 提示节点出现且文案含缺失项；按钮 disabled；
 *  ③ 填全后提示消失、按钮可点，点击真的发出 `POST /api/auth/register` 且 body 含来源；
 *  ④ **反证**：源码不许再出现旧的六条件 `disabled={busy || !regName.trim() …}`（防两套口径漂移）。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import fs from 'node:fs';
import {
  describeRegisterBlockers, registerBlockersText, REGISTER_MIN_PASSWORD,
} from '../../src/components/panels/register_blockers';
import AccountPanel from '../../src/components/panels/AccountPanel';
import { useLicenseStore } from '../../src/stores/licenseStore';

const SRC = fs.readFileSync('src/components/panels/AccountPanel.tsx', 'utf8');
const base = { name: '', phone: '', email: '', password: '', source: '', sourceOther: '' };

describe('B4464 注册阻塞原因（纯函数）', () => {
  it('① 全空列 5 条；密码点名当前位数；来源=其他单列；验证码按需', () => {
    const all = describeRegisterBlockers(base);
    expect(all).toEqual([
      '请填写名字', '请填写手机号', '请填写邮箱', '请选择「从哪里知道我们」',
      `密码至少 ${REGISTER_MIN_PASSWORD} 位（当前 0 位）`,
    ]);
    const onlyPwd = describeRegisterBlockers({
      ...base, name: '甲', phone: '13800000000', email: 'a@b.c', password: '123456', source: '小红书',
    });
    expect(onlyPwd).toEqual(['密码至少 8 位（当前 6 位）']);
    expect(describeRegisterBlockers({ ...base, name: '甲', source: '其他' })).toContain('来源选了「其他」，请填写具体来源');
    // 验证码：仅在 need* 为真时要求
    // B4465：手机号要能被识别（`138` 会被判"无法识别"——那是另一条判据，见 b4465）
    const fill = { name: '甲', phone: '13800000000', email: 'a@b', password: '12345678', source: '抖音', sourceOther: '' };
    expect(describeRegisterBlockers(fill)).toEqual([]);
    expect(describeRegisterBlockers({ ...fill, needEmail: true, emailCode: '' })).toContain('请获取并填写邮箱验证码');
    expect(describeRegisterBlockers({ ...fill, needEmail: true, emailCode: '123456' })).toEqual([]);
    expect(registerBlockersText(fill)).toBeNull();
    expect(registerBlockersText(base)).toContain('还差：请填写名字');
  });

  it('⑤ 真机证据（缺文件则 skip）：空表单有提示、填全后按钮可点', () => {
    const p = 'docs/evidence/_tmp_b4464_register_ui.json';
    if (!fs.existsSync(p)) return;
    const e = JSON.parse(fs.readFileSync(p, 'utf8'));
    expect(e.ok).toBe(true);
    expect(e.steps[0].disabled).toBe(true);
    expect(String(e.steps[0].hint)).toContain('请填写名字');
    expect(String(e.steps[1].hint)).toContain('密码至少 8 位（当前 6 位）');
    const last = e.steps[e.steps.length - 1];
    expect(last.hint).toBeNull();
    expect(last.disabled).toBe(false);
    expect(e.registerPostsBlocked).toBe(0);   // 探针不许真的提交注册
    expect(e.pageErrors).toEqual([]);
  });

  it('④ 反证：面板不许再写旧的六条件 disabled 长串', () => {
    expect(SRC).toContain('describeRegisterBlockers');
    expect(SRC).toContain('disabled={busy || registerBlockers.length > 0}');
    expect(SRC).not.toContain("disabled={busy || !regName.trim() || !regPhone.trim()");
    expect(SRC).toContain('data-testid="register_blockers"');
  });
});

const jsonRes = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const calls: Array<{ url: string; body: unknown }> = [];

describe('B4464 渲染：填完能不能点 / 点了有没有提示', () => {
  beforeEach(() => {
    calls.length = 0;
    cleanup();
    useLicenseStore.setState({
      user: null as never, token: null, grants: [], enforce: false, moduleFlags: {},
      registerVerify: null, deviceId: 'probe-b4464', clockSkew: 0, initializing: false,
    });
    globalThis.fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      let body: unknown = null;
      try { body = init?.body ? JSON.parse(String(init.body)) : null; } catch { /* ignore */ }
      calls.push({ url: u, body });
      if (u.endsWith('/api/auth/register')) {
        return jsonRes({ token: 't', user: { userId: 'u1', name: '甲' }, grants: [] });
      }
      if (u.endsWith('/api/auth/status')) return jsonRes({ enforce: false });
      if (u.includes('/api/license/pay/info')) return jsonRes({ enabled: false });
      if (u.includes('/api/history')) return jsonRes({ history: [] });
      return jsonRes({});
    }) as never;
  });
  afterEach(() => { cleanup(); });

  const fill = (placeholder: string, value: string) => {
    fireEvent.change(screen.getByPlaceholderText(placeholder), { target: { value } });
  };

  it('② 未填全 ⇒ 提示"还差什么"且按钮禁用；③ 填全 ⇒ 提示消失、可点击并真的发注册请求', async () => {
    render(<AccountPanel />);
    fireEvent.click(screen.getByRole('button', { name: '注册' }));

    // 全部为空：提示要写出缺项，按钮不可点
    const hint0 = await screen.findByTestId('register_blockers');
    expect(hint0.textContent).toContain('请填写名字');
    const btn = screen.getByRole('button', { name: '注册并登录' }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);

    fill('名字（必填）', '甲');
    fill('手机号（必填）', '13800000000');
    fill('邮箱（必填）', 'a@b.c');
    fill('密码（至少 8 位，必填）', '123456');
    // 注册来源是 `<select>`（占位 option 为 disabled）——按 combobox 设置
    const sel = screen.getByRole('combobox') as HTMLSelectElement;
    fireEvent.change(sel, { target: { value: '小红书' } });

    // 只剩密码长度问题（提示必须点名"当前 6 位"）
    await waitFor(() => {
      expect(screen.getByTestId('register_blockers').textContent).toContain('密码至少 8 位（当前 6 位）');
    });
    expect(screen.getByTestId('register_password_hint').textContent).toContain('6/8');
    expect((screen.getByRole('button', { name: '注册并登录' }) as HTMLButtonElement).disabled).toBe(true);

    fill('密码（至少 8 位，必填）', '12345678');
    await waitFor(() => {
      expect(screen.queryByTestId('register_blockers')).toBeNull();
    });
    const btn2 = screen.getByRole('button', { name: '注册并登录' }) as HTMLButtonElement;
    expect(btn2.disabled).toBe(false);

    fireEvent.click(btn2);
    await waitFor(() => {
      const reg = calls.find((c) => c.url.endsWith('/api/auth/register'));
      expect(reg).toBeTruthy();
      expect((reg!.body as Record<string, unknown>).source).toBe('小红书');
      expect((reg!.body as Record<string, unknown>).password).toBe('12345678');
    });
  });
});
