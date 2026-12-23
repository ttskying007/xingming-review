// @vitest-environment jsdom
/**
 * 全局 UI 设置（全局字体/强调色） — ui_settings service 单测
 * 断言：钳制/合并/持久化/应用 DOM/颜色工具。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  clampUISettings, resolveUISettings, loadUISettings, saveUISettings,
  applyUISettingsToDom, resetUISettingsDom, lightenHex, withAlpha,
  DEFAULT_UI_SETTINGS, UI_SETTINGS_STORAGE_KEY, BASE_FONT_RANGE,
} from '../../src/services/ui_settings';

beforeEach(() => {
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('clampUISettings 钳制', () => {
  it('合法值原样保留', () => {
    expect(clampUISettings({ baseFontSize: 1.1, accentColor: '#d97706' })).toEqual({
      baseFontSize: 1.1, accentColor: '#d97706',
    });
  });

  it('越界钳制到边界 / 坏类型回退默认', () => {
    const c = clampUISettings({ baseFontSize: 5, accentColor: 'red' });
    expect(c.baseFontSize).toBe(BASE_FONT_RANGE[1]); // 5 → 钳到上限 1.3
    expect(c.accentColor).toBe(DEFAULT_UI_SETTINGS.accentColor);
    expect(clampUISettings({ baseFontSize: -1 }).baseFontSize).toBe(BASE_FONT_RANGE[0]);
    // 边界值（下限/上限）
    expect(clampUISettings({ baseFontSize: BASE_FONT_RANGE[0] }).baseFontSize).toBe(BASE_FONT_RANGE[0]);
    expect(clampUISettings({ baseFontSize: BASE_FONT_RANGE[1] }).baseFontSize).toBe(BASE_FONT_RANGE[1]);
  });

  it('空输入 → 默认', () => {
    expect(resolveUISettings(null)).toEqual(DEFAULT_UI_SETTINGS);
    expect(resolveUISettings(undefined)).toEqual(DEFAULT_UI_SETTINGS);
    expect(resolveUISettings({})).toEqual(DEFAULT_UI_SETTINGS);
  });
});

describe('持久化', () => {
  it('save → load 往返一致；坏 JSON 回退默认', () => {
    saveUISettings({ baseFontSize: 1.2, accentColor: '#6366f1' });
    expect(loadUISettings()).toEqual({ baseFontSize: 1.2, accentColor: '#6366f1' });
    localStorage.setItem(UI_SETTINGS_STORAGE_KEY, '{bad json');
    expect(loadUISettings()).toEqual(DEFAULT_UI_SETTINGS);
  });
});

describe('DOM 应用', () => {
  it('applyUISettingsToDom 设置 --accent 与 font-size；reset 清除', () => {
    applyUISettingsToDom({ baseFontSize: 1.1, accentColor: '#d97706' });
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#d97706');
    expect(document.documentElement.style.fontSize).toBe('17.6px');
    expect(document.documentElement.style.getPropertyValue('--accent-strong')).toBeTruthy();
    resetUISettingsDom();
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('');
    expect(document.documentElement.style.fontSize).toBe('');
  });

  it('默认配置不写内联变量（让 .light-theme/.high-contrast 主题类规则生效）', () => {
    // 模拟主题类已挂 <html>（内联为空时类规则可见）
    applyUISettingsToDom({ ...DEFAULT_UI_SETTINGS });
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('');
    expect(document.documentElement.style.fontSize).toBe('');
    // 自定义后再恢复默认：内联必须被清除（reset 路径不得重新加回）
    applyUISettingsToDom({ baseFontSize: 1.2, accentColor: '#6366f1' });
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('#6366f1');
    applyUISettingsToDom({ ...DEFAULT_UI_SETTINGS });
    expect(document.documentElement.style.getPropertyValue('--accent')).toBe('');
    expect(document.documentElement.style.fontSize).toBe('');
  });
});

describe('颜色工具', () => {
  it('lightenHex 向白混合 / withAlpha 生成 rgba', () => {
    expect(lightenHex('#d97706', 0)).toBe('#d97706');
    const light = lightenHex('#000000', 0.5);
    expect(light).toBe('#808080');
    expect(withAlpha('#d97706', 0.2)).toBe('rgba(217,119,6,0.2)');
    // 坏输入原样返回
    expect(lightenHex('red', 0.5)).toBe('red');
    expect(withAlpha('bad', 0.5)).toBe('bad');
  });
});
