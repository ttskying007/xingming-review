/**
 * 阴宅寻龙手动干预 Store — Zustand
 *
 * 保存用户对分析要素的手动覆盖记录（穴位/朝向/龙脉/砂体/水口/来去水/明堂/朝案乐鬼山），
 * 每条含原自动值备份与时间戳，支持单要素回滚与全部清除。
 * 覆盖记录经 applyYinOverrides（yin/manual_merge.ts）合并进报告，
 * 面板派生 memo 与三套可视化读合并后的 effectiveReport，三端天然同步。
 *
 * 持久化：localStorage，键含 bbox 指纹防止换地块串数据（沿用面板 localStorage 惯例，
 * 不引 persist 中间件，保持与 analysisStore 相同的极简 create 模式）。
 */

import { create } from 'zustand';
import type {
  YinOverrideKey,
  YinOverrideRecord,
  YinOverrideMap,
} from '../engine/fengshui/yin/manual_merge.ts';

// 覆盖记录类型定义在引擎侧 manual_merge.ts（保持 UI→engine 单向依赖），此处重导出供 UI 使用
export type { YinOverrideKey, YinOverrideRecord, YinOverrideMap };

const STORAGE_PREFIX = 'yin_overrides:';

/**
 * bbox 指纹：取中心点并按 2 位小数网格化（约 1.1km 格）。
 * 之前用完整 bbox 4 位小数做键：点位偏移 10 米或改寻龙半径都会换仓，
 * 造成"手工修正瞬间消失"。中心点网格化后同一地块（含改半径）稳定同仓。
 */
export function bboxFingerprint(bbox: [number, number, number, number] | null | undefined): string {
  if (!bbox) return 'no-bbox';
  const cLng = (bbox[0] + bbox[2]) / 2;
  const cLat = (bbox[1] + bbox[3]) / 2;
  return `c:${cLat.toFixed(2)},${cLng.toFixed(2)}`;
}

/** 从指纹解析中心点（新格式 c:lat,lng 或旧格式 minLng,minLat,maxLng,maxLat） */
function fingerprintCenter(fp: string): [number, number] | null {
  if (fp.startsWith('c:')) {
    const parts = fp.slice(2).split(',').map(Number);
    return parts.length === 2 && parts.every(Number.isFinite) ? [parts[0], parts[1]] : null;
  }
  const nums = fp.split(',').map(Number);
  if (nums.length === 4 && nums.every(Number.isFinite)) {
    return [(nums[1] + nums[3]) / 2, (nums[0] + nums[2]) / 2]; // [lat, lng]
  }
  return null;
}

/** 目标仓为空时，从近邻旧仓（含旧 bbox 格式键）迁移数据，避免历史手工修正失联 */
function migrateNearby(fp: string): YinOverrideMap {
  const center = fingerprintCenter(fp);
  if (!center) return {};
  try {
    let bestKey: string | null = null;
    let bestDist = 0.015; // ~1.6km 内视为同一地块
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(STORAGE_PREFIX)) continue;
      const otherFp = key.slice(STORAGE_PREFIX.length);
      if (otherFp === fp || otherFp === 'no-bbox') continue;
      const c = fingerprintCenter(otherFp);
      if (!c) continue;
      const d = Math.max(Math.abs(c[0] - center[0]), Math.abs(c[1] - center[1]));
      if (d < bestDist) { bestDist = d; bestKey = key; }
    }
    if (bestKey) {
      const raw = localStorage.getItem(bestKey);
      const data = raw ? (JSON.parse(raw) as YinOverrideMap) : {};
      if (Object.keys(data).length > 0) {
        localStorage.setItem(STORAGE_PREFIX + fp, JSON.stringify(data));
        localStorage.removeItem(bestKey);
        return data;
      }
    }
  } catch {
    // localStorage 不可用时静默跳过迁移
  }
  return {};
}

function loadFromStorage(fingerprint: string): YinOverrideMap {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + fingerprint);
    return raw ? (JSON.parse(raw) as YinOverrideMap) : {};
  } catch {
    return {};
  }
}

function saveToStorage(fingerprint: string, overrides: YinOverrideMap): void {
  try {
    const keys = Object.keys(overrides);
    if (keys.length === 0) {
      localStorage.removeItem(STORAGE_PREFIX + fingerprint);
    } else {
      localStorage.setItem(STORAGE_PREFIX + fingerprint, JSON.stringify(overrides));
    }
  } catch {
    // localStorage 不可用（隐私模式等）时静默降级为纯内存
  }
}

export interface YinOverrideState {
  /** 当前地块指纹（bboxFingerprint 产出），切换时自动加载对应覆盖记录 */
  fingerprint: string;
  overrides: YinOverrideMap;
  /** 编辑模式开关（地图点选写覆盖而非重设 bbox） */
  editMode: boolean;
  /** 编辑模式下待录入的目标要素（点选类） */
  editTarget: YinOverrideKey | null;
  /** 撤销/重做栈（4.3 手工模式强化：快照式，上限 30 步） */
  undoStack: YinOverrideMap[];
  redoStack: YinOverrideMap[];
  /** 撤销/重做（4.3：Ctrl+Z / Ctrl+Y） */
  undo: () => void;
  redo: () => void;
  // actions
  setContext: (bbox: [number, number, number, number] | null | undefined) => void;
  setOverride: (key: YinOverrideKey, value: unknown, autoValue?: unknown) => void;
  clearOverride: (key: YinOverrideKey) => void;
  clearAll: () => void;
  setEditMode: (on: boolean) => void;
  setEditTarget: (key: YinOverrideKey | null) => void;
  /** 导出当前地块覆盖记录为 JSON 字符串 */
  exportJSON: () => string;
  /** 导入 JSON（与当前记录合并，同键以导入为准）；非法 JSON 返回 false */
  importJSON: (json: string) => boolean;
}

export const useYinOverrideStore = create<YinOverrideState>((set, get) => ({
  fingerprint: 'no-bbox',
  // 初始即加载：修复"刷新后 no-bbox 仓数据在 localStorage 里却永远加载不出来"
  overrides: loadFromStorage('no-bbox'),
  editMode: false,
  editTarget: null,
  undoStack: [],
  redoStack: [],

  setContext: (bbox) => {
    const fp = bboxFingerprint(bbox);
    if (fp === get().fingerprint) return;
    // 编辑模式锁仓：手工修正过程中误点地图不应换仓丢数据
    if (get().editMode) return;
    let loaded = loadFromStorage(fp);
    // 目标仓为空时尝试近邻旧仓迁移（含 4 位小数 bbox 旧格式键）
    if (Object.keys(loaded).length === 0) loaded = migrateNearby(fp);
    set({ fingerprint: fp, overrides: loaded });
  },

  setOverride: (key, value, autoValue) => {
    const { fingerprint, overrides } = get();
    const prev = overrides[key];
    const record: YinOverrideRecord = {
      key,
      value,
      // 首次覆盖时备份自动值；再次修改沿用最初的自动值备份
      autoValue: prev ? prev.autoValue : autoValue,
      source: 'manual',
      timestamp: Date.now(),
    };
    const next = { ...overrides, [key]: record };
    saveToStorage(fingerprint, next);
    // 4.3 撤销栈：变更前快照入栈（上限 30），清空重做栈
    set({
      overrides: next,
      undoStack: [...get().undoStack.slice(-29), overrides],
      redoStack: [],
    });
  },

  clearOverride: (key) => {
    const { fingerprint, overrides } = get();
    if (!(key in overrides)) return;
    const next = { ...overrides };
    delete next[key];
    saveToStorage(fingerprint, next);
    set({
      overrides: next,
      undoStack: [...get().undoStack.slice(-29), overrides],
      redoStack: [],
    });
  },

  clearAll: () => {
    const { fingerprint, overrides } = get();
    saveToStorage(fingerprint, {});
    set({ overrides: {}, undoStack: [...get().undoStack.slice(-29), overrides], redoStack: [] });
  },

  undo: () => {
    const { undoStack, overrides, redoStack, fingerprint } = get();
    if (undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    saveToStorage(fingerprint, prev);
    set({ overrides: prev, undoStack: undoStack.slice(0, -1), redoStack: [...redoStack, overrides] });
  },

  redo: () => {
    const { redoStack, overrides, undoStack, fingerprint } = get();
    if (redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    saveToStorage(fingerprint, next);
    set({ overrides: next, redoStack: redoStack.slice(0, -1), undoStack: [...undoStack, overrides] });
  },

  setEditMode: (on) => set({ editMode: on, editTarget: on ? get().editTarget : null }),
  setEditTarget: (key) => set({ editTarget: key }),

  exportJSON: () => {
    const { fingerprint, overrides } = get();
    return JSON.stringify({ fingerprint, overrides }, null, 2);
  },

  importJSON: (json) => {
    try {
      const parsed = JSON.parse(json) as { overrides?: YinOverrideMap };
      if (!parsed || typeof parsed !== 'object' || !parsed.overrides) return false;
      const { fingerprint, overrides } = get();
      const next = { ...overrides, ...parsed.overrides };
      saveToStorage(fingerprint, next);
      set({ overrides: next });
      return true;
    } catch {
      return false;
    }
  },
}));
