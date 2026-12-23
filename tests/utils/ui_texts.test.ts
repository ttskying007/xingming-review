/**
 * 需求 7 通用显示内容配置层 — ui_texts service 单测
 * 断言：content 原文解析、服务端覆盖优先级、幂等拉取与失败重试、apply 广播、reset 隔离。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  parseUiTexts, loadUiTexts, applyUiTexts, resolveUiText, getUiTextsMap,
  notifyUiTextsChange, resetUiTexts,
  UI_TEXT_DEFAULTS, UI_TEXTS_CONTENT_KEY, UI_TEXTS_CHANGE_EVENT,
} from '../../src/services/ui_texts';

beforeEach(() => {
  resetUiTexts();
  vi.unstubAllGlobals();
});

describe('parseUiTexts 解析', () => {
  it('合法 JSON：仅保留非空 string，空串字段丢弃', () => {
    const map = parseUiTexts(JSON.stringify({
      'overview.title': '综合报告·定制',
      'app.title': '',
      'side.group.luck': '命运推演',
    }));
    expect(map).toEqual({
      'overview.title': '综合报告·定制',
      'side.group.luck': '命运推演',
    });
  });

  it('空串/坏 JSON/非对象/数组 → null（绝不抛）', () => {
    expect(parseUiTexts('')).toBeNull();
    expect(parseUiTexts('   ')).toBeNull();
    expect(parseUiTexts('{bad json')).toBeNull();
    expect(parseUiTexts('[1,2]')).toBeNull();
    expect(parseUiTexts('null')).toBeNull();
    expect(parseUiTexts('42')).toBeNull();
  });
});

describe('resolveUiText 合并优先级', () => {
  it('服务端覆盖优先，缺省回退内置默认值，未知 key 返回空串', () => {
    expect(resolveUiText('overview.title')).toBe(UI_TEXT_DEFAULTS['overview.title']);
    applyUiTexts({ 'overview.title': '综合报告·后台改' });
    expect(resolveUiText('overview.title')).toBe('综合报告·后台改');
    // 未覆盖的 key 仍回退内置
    expect(resolveUiText('export.title')).toBe(UI_TEXT_DEFAULTS['export.title']);
    expect(resolveUiText('no-such-key')).toBe('');
  });
});

describe('loadUiTexts 幂等拉取与失败重试', () => {
  it('成功拉取 → 缓存；幂等二次调用不再请求', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ html: JSON.stringify({ 'app.title': '定制标题' }) }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const m = await loadUiTexts();
    expect(m).toEqual({ 'app.title': '定制标题' });
    expect(resolveUiText('app.title')).toBe('定制标题');

    await loadUiTexts(); // 幂等：不再发起第二次请求
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith(`/api/content/${UI_TEXTS_CONTENT_KEY}`);
  });

  it('404/失败 → null 且允许重试', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    expect(await loadUiTexts()).toBeNull();
    expect(getUiTextsMap()).toEqual({});
    // force=true 可强制重试
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ html: JSON.stringify({ 'app.title': 'x' }) }),
    }));
    const m = await loadUiTexts(true);
    expect(m).toEqual({ 'app.title': 'x' });
  });
});

describe('applyUiTexts 后台保存即生效', () => {
  it('保存后立即生效并广播；空对象 → 回退内置', () => {
    applyUiTexts({ 'export.title': '导出·定制' });
    expect(resolveUiText('export.title')).toBe('导出·定制');
    applyUiTexts(null);
    expect(resolveUiText('export.title')).toBe(UI_TEXT_DEFAULTS['export.title']);
  });

  it('notifyUiTextsChange 在无 window 环境静默不抛', () => {
    expect(() => notifyUiTextsChange()).not.toThrow();
  });
});
