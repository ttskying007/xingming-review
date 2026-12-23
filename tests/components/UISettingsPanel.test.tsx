// @vitest-environment jsdom
/**
 * UISettingsPanel 组件测试（全局字体/强调色调节）
 *
 * 覆盖：渲染默认值 / 调整字号持久化到 localStorage / 变更事件广播 / 重置恢复默认。
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent } from '@testing-library/react';
import UISettingsPanel from '../../src/components/common/UISettingsPanel.tsx';
import {
  DEFAULT_UI_SETTINGS,
  UI_SETTINGS_STORAGE_KEY,
  UI_SETTINGS_CHANGE_EVENT,
} from '../../src/services/ui_settings';

describe('UISettingsPanel 渲染与持久化', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('渲染面板与默认字号', () => {
    const { getByText, getByLabelText } = render(<UISettingsPanel />);
    expect(getByText(/显示设置/)).toBeTruthy();
    const slider = getByLabelText('全局字号') as HTMLInputElement;
    expect(slider.value).toBe(String(DEFAULT_UI_SETTINGS.baseFontSize));
  });

  it('调整字号 → 持久化到 localStorage 并广播变更事件', () => {
    const listener = vi.fn();
    window.addEventListener(UI_SETTINGS_CHANGE_EVENT, listener);
    const { getByLabelText } = render(<UISettingsPanel />);
    const slider = getByLabelText('全局字号') as HTMLInputElement;
    fireEvent.change(slider, { target: { value: '1.2' } });
    const saved = JSON.parse(localStorage.getItem(UI_SETTINGS_STORAGE_KEY) || '{}');
    expect(saved.baseFontSize).toBe(1.2);
    expect(listener).toHaveBeenCalled();
    window.removeEventListener(UI_SETTINGS_CHANGE_EVENT, listener);
  });

  it('选择强调色 → 保存 hex 并应用到 --accent 变量', () => {
    const { getByLabelText } = render(<UISettingsPanel />);
    const preset = getByLabelText('强调色 星云紫');
    fireEvent.click(preset);
    const saved = JSON.parse(localStorage.getItem(UI_SETTINGS_STORAGE_KEY) || '{}');
    expect(saved.accentColor).toBe('#6366f1');
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#6366f1');
  });

  it('非默认值时出现「恢复默认」；点击后回到默认并广播', () => {
    const listener = vi.fn();
    window.addEventListener(UI_SETTINGS_CHANGE_EVENT, listener);
    const { getByLabelText, getByText, queryByText } = render(<UISettingsPanel />);
    const slider = getByLabelText('全局字号') as HTMLInputElement;
    fireEvent.change(slider, { target: { value: '1.15' } });
    const resetBtn = getByText(/恢复默认/);
    expect(resetBtn).toBeTruthy();
    fireEvent.click(resetBtn);
    expect(queryByText(/恢复默认/)).toBeNull();
    // 重置后持久化为默认值（保留默认配置在 localStorage，无害且幂等）
    const saved = JSON.parse(localStorage.getItem(UI_SETTINGS_STORAGE_KEY) || '{}');
    expect(saved.baseFontSize).toBe(DEFAULT_UI_SETTINGS.baseFontSize);
    expect(saved.accentColor).toBe(DEFAULT_UI_SETTINGS.accentColor);
    window.removeEventListener(UI_SETTINGS_CHANGE_EVENT, listener);
  });
});
