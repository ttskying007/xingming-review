/**
 * 发布前体检 — 罗盘自由缩放：尺寸状态持久化与钳制逻辑单测
 * （node 环境无 jsdom，hook 的 React 挂载行为由浏览器实测验收清单覆盖）
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  LUOPAN_SIZE_STORAGE_PREFIX,
  clampSize,
  readStoredSize,
} from '../../src/hooks/useLuopanSize';

/** 简单 localStorage mock（node 环境） */
const store = new Map<string, string>();
(globalThis as any).localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => { store.set(k, v); },
  removeItem: (k: string) => { store.delete(k); },
  clear: () => store.clear(),
};

describe('useLuopanSize 尺寸钳制（clampSize）', () => {
  it('正常值取整钳制', () => {
    expect(clampSize(255.6, 150, 700)).toBe(256);
    expect(clampSize(150, 150, 700)).toBe(150);
    expect(clampSize(700, 150, 700)).toBe(700);
  });

  it('越界值钳到边界', () => {
    expect(clampSize(10, 150, 700)).toBe(150);
    expect(clampSize(9999, 150, 700)).toBe(700);
  });

  it('无效值（NaN/Infinity/非数字）返回 0 由调用方回退默认', () => {
    expect(clampSize(NaN, 150, 700)).toBe(0);
    expect(clampSize(Infinity, 150, 700)).toBe(0);
    expect(clampSize(Number('abc'), 150, 700)).toBe(0);
  });
});

describe('useLuopanSize 持久化读写（readStoredSize）', () => {
  beforeEach(() => store.clear());

  it('无存储值时返回默认', () => {
    expect(readStoredSize('yang_overlay', 260, 150, 700)).toBe(260);
  });

  it('持久化往返：写入后按存储 key 读取', () => {
    store.set(LUOPAN_SIZE_STORAGE_PREFIX + 'yang_overlay', '400');
    expect(readStoredSize('yang_overlay', 260, 150, 700)).toBe(400);
  });

  it('越界/损坏数据回退默认', () => {
    store.set(LUOPAN_SIZE_STORAGE_PREFIX + 'a', '9999');
    expect(readStoredSize('a', 260, 150, 700)).toBe(260);
    store.set(LUOPAN_SIZE_STORAGE_PREFIX + 'b', 'not-a-number');
    expect(readStoredSize('b', 260, 150, 700)).toBe(260);
    store.set(LUOPAN_SIZE_STORAGE_PREFIX + 'c', '');
    expect(readStoredSize('c', 260, 150, 700)).toBe(260);
  });

  it('小数存储值取整', () => {
    store.set(LUOPAN_SIZE_STORAGE_PREFIX + 'd', '412.8');
    expect(readStoredSize('d', 260, 150, 700)).toBe(413);
  });

  it('不同使用点 key 相互隔离', () => {
    store.set(LUOPAN_SIZE_STORAGE_PREFIX + 'store', '320');
    expect(readStoredSize('store', 280, 150, 700)).toBe(320);
    expect(readStoredSize('yin', 250, 150, 700)).toBe(250);
    expect(readStoredSize('yang_center', 420, 150, 700)).toBe(420);
    expect(readStoredSize('yang_overlay', 260, 150, 700)).toBe(260);
  });

  it('localStorage 不可用时静默回退默认', () => {
    const backup = (globalThis as any).localStorage;
    (globalThis as any).localStorage = undefined;
    expect(readStoredSize('a', 260, 150, 700)).toBe(260);
    (globalThis as any).localStorage = backup;
  });
});
