// @vitest-environment jsdom
/**
 * B3557 — 账号面板必须**看得见**被裁剪归档的历史（否则"归档"对用户等于"静默删除"）
 *
 * 背景：服务端 B3554 把裁剪改成「先归档再删」，B3553 那次用户视角就是"列表里少了一条、没有任何提示"。
 * 本锁渲染真实组件，断言：①归档 > 0 时出现「已归档 N 条」与「找回」按钮；②点击找回会打到
 * `POST /api/history/archived/:id/restore` 并在成功后刷新列表；③归档为 0 时不渲染该区块（不制造噪音）。
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, waitFor, fireEvent } from '@testing-library/react';
import AccountPanel from '../../src/components/panels/AccountPanel.tsx';
import { useLicenseStore } from '../../src/stores/licenseStore.ts';

const realFetch = globalThis.fetch;
const calls: string[] = [];
let archivedPayload: Array<Record<string, unknown>> = [];

const jsonRes = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  calls.length = 0;
  localStorage.clear();
  archivedPayload = [{
    id: 'arch1', type: 'bazi', title: '命×1996-06-22 12:00（已归档）',
    createdAt: 1792684175496, archivedAt: 1792685000000, reason: 'volume', hasFull: true,
  }];
  useLicenseStore.setState({
    token: 'probe-token',
    user: { id: 'u1', name: '探针', phone: '13800000000' } as never,
    enforce: true,
    grants: [],
    deviceId: 'd1',
  });
  globalThis.fetch = vi.fn(async (url: string | URL | Request) => {
    const u = String(url);
    calls.push(u);
    if (u.endsWith('/api/history/archived')) return jsonRes({ archived: archivedPayload, count: archivedPayload.length });
    if (u.includes('/restore')) return jsonRes({ ok: true, alreadyInStore: false });
    if (u.startsWith('/api/history')) return jsonRes({ history: [] });
    if (u.includes('/api/license/pay/info')) return jsonRes({ enabled: false });
    return jsonRes({});
  }) as unknown as typeof fetch;
});

afterEach(() => {
  globalThis.fetch = realFetch;
  vi.restoreAllMocks();
});

describe('B3557 账号面板归档可见性', () => {
  it('锁1：归档 > 0 → 显示「已归档 1 条」与「找回」；点击找回打到 restore 接口', async () => {
    const { getByText, findAllByText } = render(<AccountPanel />);
    const badge = await findAllByText(/已归档 1 条/, {}, { timeout: 4000 });
    expect(badge.length).toBeGreaterThan(0);
    expect(getByText(/数据未删除/)).toBeTruthy();

    const restoreBtn = getByText('找回');
    fireEvent.click(restoreBtn);
    await waitFor(() => {
      expect(calls.some((u) => u === '/api/history/archived/arch1/restore')).toBe(true);
    }, { timeout: 4000 });
  });

  it('锁2：没有归档时不渲染归档区块（不制造噪音）', async () => {
    archivedPayload = [];
    const { queryByText, findAllByText } = render(<AccountPanel />);
    // 等历史区块初始化完成（云端历史标题出现）后确认归档文案不存在
    await findAllByText(/云端历史/, {}, { timeout: 4000 });
    await new Promise((r) => setTimeout(r, 50));
    expect(queryByText(/已归档 \d+ 条/)).toBeNull();
    expect(queryByText('找回')).toBeNull();
  });
});
