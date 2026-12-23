/**
 * G41 模块文案服务端覆盖 — module_labels service 单测
 * 断言：content 原文解析/字段过滤、合并回退优先级、幂等拉取与失败重试、事件广播静默。
 */
import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  parseModuleLabels, loadModuleLabels, applyModuleLabels, resolveModuleLabels,
  getModuleEntry, getModuleLabelsMap, notifyModuleLabelsChange, resetModuleLabels,
  MODULE_LABELS_CONTENT_KEY, MODULE_LABELS_CHANGE_EVENT,
} from '../../src/services/module_labels';

const BUILTIN = { bazi: '子平八字', ziwei: '紫微斗数', fs_yin: '阴宅风水' };

beforeEach(() => {
  resetModuleLabels(); // 重置为未加载状态（隔离测试间缓存）
  vi.unstubAllGlobals();
});

describe('parseModuleLabels 解析', () => {
  it('合法 JSON：仅保留非空 string 字段，全空条目丢弃', () => {
    const map = parseModuleLabels(JSON.stringify({
      bazi: { label: '子平八字·定制', desc: ' 八字精批 ', hint: '' },
      ziwei: { label: '', desc: '', hint: '' },
      fs_yin: { label: '阴宅风水' },
    }));
    expect(map).toEqual({
      bazi: { label: '子平八字·定制', desc: '八字精批' },
      fs_yin: { label: '阴宅风水' },
    });
  });

  it('空串/坏 JSON/非对象/数组 → null（绝不抛）', () => {
    expect(parseModuleLabels('')).toBeNull();
    expect(parseModuleLabels('   ')).toBeNull();
    expect(parseModuleLabels('{bad json')).toBeNull();
    expect(parseModuleLabels('[1,2]')).toBeNull();
    expect(parseModuleLabels('null')).toBeNull();
    expect(parseModuleLabels('42')).toBeNull();
  });

  it('非对象条目/非 string 字段被忽略（坏数据不炸）', () => {
    const map = parseModuleLabels(JSON.stringify({
      a: 'just-string',
      b: { label: 123, desc: null, hint: undefined },
      c: { label: 'ok' },
    }));
    expect(map).toEqual({ c: { label: 'ok' } });
  });
});

describe('合并与快照', () => {
  it('无服务端配置：resolveModuleLabels 原样返回内置', () => {
    expect(resolveModuleLabels(BUILTIN)).toEqual(BUILTIN);
    expect(getModuleEntry('bazi')).toBeNull();
    expect(getModuleLabelsMap()).toEqual({});
  });

  it('有服务端配置：label 覆盖、缺省保留内置；getModuleEntry 可读 desc', () => {
    applyModuleLabels({ bazi: { label: '子平·定制', desc: '定制简介' } });
    expect(resolveModuleLabels(BUILTIN)).toEqual({
      bazi: '子平·定制',
      ziwei: '紫微斗数',
      fs_yin: '阴宅风水',
    });
    expect(getModuleEntry('bazi')).toEqual({ label: '子平·定制', desc: '定制简介' });
    expect(getModuleEntry('ziwei')).toBeNull();
  });

  it('applyModuleLabels(null) 清空覆盖回退内置（后台删除 moduleLabels 即时生效）', () => {
    applyModuleLabels({ bazi: { label: '子平·定制' } });
    expect(resolveModuleLabels(BUILTIN).bazi).toBe('子平·定制');
    applyModuleLabels(null);
    expect(resolveModuleLabels(BUILTIN)).toEqual(BUILTIN);
    expect(getModuleLabelsMap()).toEqual({});
    expect(getModuleEntry('bazi')).toBeNull();
  });
});

describe('loadModuleLabels 拉取', () => {
  it('404/未配置：返回 null 且会话内静默缓存（force=true 可强制重拉）', async () => {
    const fn = vi.fn(async () => ({ ok: false, status: 404, json: async () => ({ error: 'not found' }) }));
    vi.stubGlobal('fetch', fn);
    expect(await loadModuleLabels()).toBeNull();
    expect(await loadModuleLabels()).toBeNull();
    expect(fn).toHaveBeenCalledTimes(1); // 会话级静默：不重复刷 404
    expect(await loadModuleLabels(true)).toBeNull(); // force 强制重拉
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('成功：解析 html 并缓存（幂等：二次调用不再请求）', async () => {
    const fn = vi.fn(async () => ({
      ok: true, status: 200,
      json: async () => ({ key: MODULE_LABELS_CONTENT_KEY, html: JSON.stringify({ bazi: { label: '子平·定制' } }) }),
    }));
    vi.stubGlobal('fetch', fn);
    const map = await loadModuleLabels();
    expect(map).toEqual({ bazi: { label: '子平·定制' } });
    expect(await loadModuleLabels()).toEqual(map); // 缓存命中
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith(`/api/content/${MODULE_LABELS_CONTENT_KEY}`);
    // 缓存与合并联动
    expect(resolveModuleLabels(BUILTIN).bazi).toBe('子平·定制');
  });

  it('坏 JSON 响应：返回 null（静默）', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ html: '{bad' }) })));
    expect(await loadModuleLabels()).toBeNull();
  });

  it('fetch 抛异常：返回 null（静默，不污染后续）', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network'); }));
    expect(await loadModuleLabels()).toBeNull();
  });
});

describe('事件广播', () => {
  it('node 环境（无 window）广播静默不抛', () => {
    expect(() => notifyModuleLabelsChange()).not.toThrow();
    expect(() => applyModuleLabels({ bazi: { label: 'x' } })).not.toThrow();
    expect(MODULE_LABELS_CHANGE_EVENT).toBe('xmsy:module-labels-change');
  });
});
