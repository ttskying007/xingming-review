/**
 * 户型方案本地持久化（板块4 point 2：修复"手工编辑刷新后失效"）
 *
 * - 当前编辑中的户型自动持久化（刷新后恢复）
 * - 具名方案库：命名保存 / 列表 / 加载 / 删除
 *
 * 纯 localStorage 读写，SSR/测试环境无 localStorage 时安全降级为无操作。
 */

import type { FloorPlan } from './floorplan_models';

const LS_KEY_CURRENT = 'fengshui_home_floorplan_current';
const LS_KEY_SAVED = 'fengshui_home_floorplan_saved';

export interface SavedFloorPlan {
  id: string;
  name: string;
  savedAt: number;
  plan: FloorPlan;
}

function getStore(): Storage | null {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    /* 访问被禁用（隐私模式等） */
  }
  return null;
}

/** 自动持久化当前编辑中的户型 */
export function saveCurrentFloorPlan(plan: FloorPlan | null): void {
  const ls = getStore();
  if (!ls) return;
  try {
    if (plan) ls.setItem(LS_KEY_CURRENT, JSON.stringify(plan));
    else ls.removeItem(LS_KEY_CURRENT);
  } catch {
    /* 配额超限等，静默 */
  }
}

/** 恢复上次编辑中的户型 */
export function loadCurrentFloorPlan(): FloorPlan | null {
  const ls = getStore();
  if (!ls) return null;
  try {
    const raw = ls.getItem(LS_KEY_CURRENT);
    if (!raw) return null;
    return JSON.parse(raw) as FloorPlan;
  } catch {
    return null;
  }
}

/** 列出全部具名方案（按保存时间倒序） */
export function listSavedPlans(): SavedFloorPlan[] {
  const ls = getStore();
  if (!ls) return [];
  try {
    const raw = ls.getItem(LS_KEY_SAVED);
    if (!raw) return [];
    const arr = JSON.parse(raw);
    if (!Array.isArray(arr)) return [];
    return (arr as SavedFloorPlan[]).sort((a, b) => b.savedAt - a.savedAt);
  } catch {
    return [];
  }
}

/** 具名保存当前户型，返回更新后的方案列表 */
export function saveNamedPlan(name: string, plan: FloorPlan): SavedFloorPlan[] {
  const ls = getStore();
  const list = listSavedPlans();
  const trimmed = name.trim() || `方案 ${new Date().toLocaleString('zh-CN')}`;
  const entry: SavedFloorPlan = {
    id: `plan_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: trimmed,
    savedAt: Date.now(),
    plan,
  };
  const next = [entry, ...list];
  if (ls) {
    try {
      ls.setItem(LS_KEY_SAVED, JSON.stringify(next));
    } catch {
      /* 静默 */
    }
  }
  return next.sort((a, b) => b.savedAt - a.savedAt);
}

/** 删除具名方案，返回更新后的方案列表 */
export function deleteNamedPlan(id: string): SavedFloorPlan[] {
  const ls = getStore();
  const next = listSavedPlans().filter((p) => p.id !== id);
  if (ls) {
    try {
      ls.setItem(LS_KEY_SAVED, JSON.stringify(next));
    } catch {
      /* 静默 */
    }
  }
  return next;
}
