/**
 * graph_style 图形样式配置持久化测试
 *
 * 覆盖：默认值 / 空存储回退默认 / 坏 JSON 容错 / 部分字段合并默认 /
 *       越界值钳制 / save→load 往返一致 / 覆盖合并 / 事件常量
 */

import { describe, it, expect, vi } from 'vitest';
import {
  DEFAULT_GRAPH_STYLE,
  GRAPH_STYLE_CHANGE_EVENT,
  clampGraphStyle,
  loadGraphStyle,
  resolveGraphStyle,
  saveGraphStyle,
  GRAPH_STYLE_STORAGE_KEY,
} from '../../src/engine/graph_style';

/** 内存存储（模拟 localStorage 子集） */
function makeMemoryStorage(seed: Record<string, string> = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
    dump: () => Object.fromEntries(map),
  };
}

describe('graph_style 默认值与常量', () => {
  it('默认值：字号12 / 线色禁用 / 线宽系数1 / 背景深色', () => {
    expect(DEFAULT_GRAPH_STYLE).toEqual({
      fontSize: 12,
      lineColor: '#94a3b8',
      lineColorEnabled: false,
      lineWidth: 1,
      background: '#0d0d1a',
    });
  });

  it('存储 key 与变更事件名已定义', () => {
    expect(GRAPH_STYLE_STORAGE_KEY).toBe('xmsy:graph_style');
    expect(GRAPH_STYLE_CHANGE_EVENT).toBe('graph-style-change');
  });
});

describe('loadGraphStyle 容错', () => {
  it('空存储 → 返回默认值', () => {
    const cfg = loadGraphStyle(makeMemoryStorage());
    expect(cfg).toEqual(DEFAULT_GRAPH_STYLE);
  });

  it('坏 JSON → 返回默认值（不抛异常）', () => {
    const storage = makeMemoryStorage({ [GRAPH_STYLE_STORAGE_KEY]: '{oops' });
    expect(() => loadGraphStyle(storage)).not.toThrow();
    expect(loadGraphStyle(storage)).toEqual(DEFAULT_GRAPH_STYLE);
  });

  it('部分字段 → 与默认合并', () => {
    const storage = makeMemoryStorage({
      [GRAPH_STYLE_STORAGE_KEY]: JSON.stringify({ fontSize: 16 }),
    });
    const cfg = loadGraphStyle(storage);
    expect(cfg.fontSize).toBe(16);
    expect(cfg.lineWidth).toBe(DEFAULT_GRAPH_STYLE.lineWidth);
    expect(cfg.background).toBe(DEFAULT_GRAPH_STYLE.background);
  });

  it('越界值 → 钳制到合法区间（字号10-18、线宽0.5-2.5）', () => {
    const storage = makeMemoryStorage({
      [GRAPH_STYLE_STORAGE_KEY]: JSON.stringify({ fontSize: 99, lineWidth: 0.1 }),
    });
    const cfg = loadGraphStyle(storage);
    expect(cfg.fontSize).toBe(18);
    expect(cfg.lineWidth).toBe(0.5);
  });
});

describe('saveGraphStyle / loadGraphStyle 往返', () => {
  it('保存后可被完整读回', () => {
    const storage = makeMemoryStorage();
    const want = { ...DEFAULT_GRAPH_STYLE, fontSize: 14, lineWidth: 1.6, lineColorEnabled: true };
    saveGraphStyle(want, storage);
    expect(loadGraphStyle(storage)).toEqual(want);
  });

  it('写入失败（配额/禁用）时静默，不抛异常', () => {
    const storage = {
      getItem: () => null,
      setItem: vi.fn(() => { throw new Error('QuotaExceeded'); }),
    };
    expect(() => saveGraphStyle(DEFAULT_GRAPH_STYLE, storage)).not.toThrow();
  });
});

describe('resolveGraphStyle / clampGraphStyle', () => {
  it('覆盖合并：仅传入字段生效，其余取默认', () => {
    const cfg = resolveGraphStyle({ background: '#101828' });
    expect(cfg.background).toBe('#101828');
    expect(cfg.fontSize).toBe(DEFAULT_GRAPH_STYLE.fontSize);
    expect(cfg.lineWidth).toBe(DEFAULT_GRAPH_STYLE.lineWidth);
  });

  it('clamp 将非法数值回归合法区间', () => {
    const c = clampGraphStyle({ ...DEFAULT_GRAPH_STYLE, fontSize: 5, lineWidth: 9 });
    expect(c.fontSize).toBe(10);
    expect(c.lineWidth).toBe(2.5);
  });
});
