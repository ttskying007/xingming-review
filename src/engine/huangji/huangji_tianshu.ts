/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极天书 · 惰性访问器
 *
 * 封装 huangji_tianshu_data.ts（126 组、6144 条天书条文，~244KB）的惰性加载。
 * 首次访问时构建缓存，后续复用。
 * Vite manualChunks 可将 data 文件拆分为独立 chunk，实现按需加载。
 *
 * API:
 *   - preloadTianshu()         — 异步触发 chunk 加载
 *   - getAllGroups()            — 获取全部 126 组
 *   - getGroup(n)               — 按组号查（1-127，缺 56）
 *   - getGroupCount()           — 组数（126）
 *   - getTotalTextCount()       — 条文总数（6144）
 *   - getGroupTextCount(n)      — 单组条文数
 *   - searchTianshu(keyword)    — 关键词搜索
 *   - getGroupsByRange(a,b)     — 按组号范围筛选
 */

import { loadTianshuData, type TianshuGroup } from './huangji_tianshu_data.ts';

// ── 惰性单例 ──────────────────────────────────────────────

let _allGroups: TianshuGroup[] | null = null;
let _groupMap: Map<number, TianshuGroup> | null = null;
let _preloadPromise: Promise<void> | null = null;

/** 异步预加载（触发 chunk 加载，确保后续同步调用无延迟） */
export function preloadTianshu(): Promise<void> {
  if (_allGroups) return Promise.resolve();
  if (_preloadPromise) return _preloadPromise;
  _preloadPromise = import('./huangji_tianshu_data.ts').then(() => {
    _preloadPromise = null;
  });
  return _preloadPromise;
}

/** 惰性获取全部 126 组天书 */
export function getAllGroups(): TianshuGroup[] {
  if (!_allGroups) {
    _allGroups = loadTianshuData();
  }
  return _allGroups;
}

/** 惰性获取组号索引 Map */
function getGroupMap(): Map<number, TianshuGroup> {
  if (!_groupMap) {
    _groupMap = new Map(getAllGroups().map(g => [g.group, g]));
  }
  return _groupMap;
}

// ── 查询函数 ──────────────────────────────────────────────

/** 按组号查询天书（1-127，缺 56）；不存在返回 undefined */
export function getGroup(groupNum: number): TianshuGroup | undefined {
  return getGroupMap().get(groupNum);
}

/** 获取天书组数 */
export function getGroupCount(): number {
  return getAllGroups().length;
}

/** 获取全部条文总数 */
export function getTotalTextCount(): number {
  return getAllGroups().reduce((s, g) => s + g.texts.length, 0);
}

/** 获取指定组的条文数 */
export function getGroupTextCount(groupNum: number): number {
  return getGroup(groupNum)?.texts.length ?? 0;
}

/** 按组号范围筛选（含两端） */
export function getGroupsByRange(start: number, end: number): TianshuGroup[] {
  return getAllGroups().filter(g => g.group >= start && g.group <= end);
}

/** 关键词搜索（在 texts 中全文匹配，返回 {group, index, text}） */
export function searchTianshu(keyword: string): { group: number; index: number; text: string }[] {
  const results: { group: number; index: number; text: string }[] = [];
  for (const g of getAllGroups()) {
    for (let i = 0; i < g.texts.length; i++) {
      if (g.texts[i].includes(keyword)) {
        results.push({ group: g.group, index: i, text: g.texts[i] });
      }
    }
  }
  return results;
}

/** 按地支/生肖搜索（如"鼠""猪""虎"等） */
export function searchByZodiac(zodiac: string): { group: number; index: number; text: string }[] {
  return searchTianshu(zodiac);
}

/** 获取所有组号列表（有序） */
export function getGroupNumbers(): number[] {
  return getAllGroups().map(g => g.group);
}

/** 获取缺失组号（1-127 范围内不在数据中的组号） */
export function getMissingGroups(): number[] {
  const existing = new Set(getAllGroups().map(g => g.group));
  const missing: number[] = [];
  for (let i = 1; i <= 127; i++) {
    if (!existing.has(i)) missing.push(i);
  }
  return missing;
}
