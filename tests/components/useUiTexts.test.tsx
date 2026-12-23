// @vitest-environment jsdom
/**
 * useUiTexts hook 快照引用稳定性测试（需求 7 后台文案即时生效）
 *
 * 背景：useSyncExternalStore 要求 getSnapshot 返回稳定引用；此前多 key 版每次
 * 返回新对象 → 无限重渲染风险。此处通过实际渲染验证：挂载不循环、取值回退内置默认。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import { useUiTexts, useUiText } from '../../src/hooks/useUiTexts';
import { resetUiTexts, UI_TEXT_DEFAULTS } from '../../src/services/ui_texts';

function Multi() {
  const map = useUiTexts(['overview.title', 'export.title']);
  return <div data-testid="multi">{map['overview.title']}|{map['export.title']}</div>;
}

function Single() {
  return <span data-testid="single">{useUiText('overview.title')}</span>;
}

describe('useUiTexts / useUiText', () => {
  beforeEach(() => {
    resetUiTexts();
    vi.unstubAllGlobals();
    // 拉取 404 → 会话内静默，回退内置默认
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }));
  });

  it('多 key 版渲染不循环，回退内置默认文案', async () => {
    const { container } = render(<Multi />);
    expect(container.textContent).toBe(`${UI_TEXT_DEFAULTS['overview.title']}|${UI_TEXT_DEFAULTS['export.title']}`);
  });

  it('单 key 版渲染正常', async () => {
    const { container } = render(<Single />);
    expect(container.textContent).toBe(UI_TEXT_DEFAULTS['overview.title']);
  });

  it('服务端配置成功拉取 → 定制文案即时生效（非仅 404 降级路径）', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ key: 'ui_texts', html: JSON.stringify({ 'overview.title': '综合报告·定制' }) }),
    }));
    const { container } = render(<Single />);
    // 初始为内置默认，waitFor 等待服务端覆盖生效
    await waitFor(() => {
      expect(container.textContent).toBe('综合报告·定制');
    });
  });

  it('服务端覆盖到达后多 key 版同步更新（快照引用稳定不无限重渲染）', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ key: 'ui_texts', html: JSON.stringify({ 'overview.title': '甲', 'export.title': '乙' }) }),
    }));
    const { container } = render(<Multi />);
    await waitFor(() => {
      expect(container.textContent).toBe('甲|乙');
    });
    // 渲染循环不触发（waitFor 已隐式验证；此处再确认引用稳定性：仍为定制值且挂载无异常）
    expect(container.textContent).toBe('甲|乙');
  });
});
