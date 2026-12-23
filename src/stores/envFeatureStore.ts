/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 外环境特征标注 Store — Zustand（R2a）
 *
 * 保存用户对地块外环境的手动标注（山体/水路/道路/反弓/高楼/尖角煞/目标点/能量点），
 * 每地块以 bbox 指纹独立持久化到 localStorage（沿用 yinOverrideStore 极简 create 模式，
 * 不引 persist 中间件）。特征经 env_feature_merge.expandEnvFeatures 展开为分析 token，
 * 由面板派生 memo 注入阴宅/阳宅分析上下文，条文引擎零改动自动消费。
 */

import { create } from 'zustand';
import type { EnvFeature, EnvFeatureType } from '../engine/fengshui/sha_detection.ts';
import type { LatLng } from '../engine/fengshui/annotation_schema.ts';

// 类型定义在引擎侧（保持 UI→engine 单向依赖），此处重导出供 UI 使用
export type { EnvFeature, EnvFeatureType };

const STORAGE_PREFIX = 'env_features:';

/**
 * bbox 指纹：取中心点并按 2 位小数网格化（约 1.1km 格）。
 * 之前用完整 bbox 4 位小数做键：点位偏移 10 米或改搜索半径都会换仓，
 * 造成"手工标注瞬间消失"。中心点网格化后同一地块（含改半径）稳定同仓。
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

/** 目标仓为空时，从近邻旧仓（含旧 bbox 格式键）迁移数据，避免历史标注失联 */
function migrateNearby(fp: string): EnvFeature[] {
  const center = fingerprintCenter(fp);
  if (!center) return [];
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
      const data = raw ? (JSON.parse(raw) as EnvFeature[]) : [];
      if (data.length > 0) {
        localStorage.setItem(STORAGE_PREFIX + fp, JSON.stringify(data));
        localStorage.removeItem(bestKey);
        return data;
      }
    }
  } catch {
    // localStorage 不可用时静默跳过迁移
  }
  return [];
}

function loadFromStorage(fingerprint: string): EnvFeature[] {
  try {
    const raw = localStorage.getItem(STORAGE_PREFIX + fingerprint);
    return raw ? (JSON.parse(raw) as EnvFeature[]) : [];
  } catch {
    return [];
  }
}

function saveToStorage(fingerprint: string, features: EnvFeature[]): void {
  try {
    if (features.length === 0) {
      localStorage.removeItem(STORAGE_PREFIX + fingerprint);
    } else {
      localStorage.setItem(STORAGE_PREFIX + fingerprint, JSON.stringify(features));
    }
  } catch {
    // localStorage 不可用（隐私模式等）时静默降级为纯内存
  }
}

let idSeq = 0;
function nextId(type: EnvFeatureType): string {
  idSeq += 1;
  return `env-${type}-${Date.now().toString(36)}-${idSeq}`;
}

/** 当前激活的绘制工具（null=非绘制态） */
export type EnvDrawTool = EnvFeatureType | null;

export interface EnvFeatureState {
  /** 当前地块指纹 */
  fingerprint: string;
  features: EnvFeature[];
  /** 激活的绘制工具 */
  drawTool: EnvDrawTool;
  /** 正在编辑（拖拽顶点）的特征 id */
  editingId: string | null;
  // ── actions ──
  setContext: (bbox: [number, number, number, number] | null | undefined) => void;
  setDrawTool: (tool: EnvDrawTool) => void;
  setEditingId: (id: string | null) => void;
  /** 新增一条特征，返回其 id */
  addFeature: (feature: Omit<EnvFeature, 'id' | 'enabled'> & { id?: string; enabled?: boolean }) => string;
  updateFeature: (id: string, patch: Partial<Omit<EnvFeature, 'id'>>) => void;
  removeFeature: (id: string) => void;
  /** 撤销最近一条 */
  undoLast: () => void;
  clearAll: () => void;
  exportJSON: () => string;
  importJSON: (json: string) => boolean;
}

export const useEnvFeatureStore = create<EnvFeatureState>((set, get) => ({
  fingerprint: 'no-bbox',
  // 初始即加载：修复"刷新后 no-bbox 仓数据在 localStorage 里却永远加载不出来"
  features: loadFromStorage('no-bbox'),
  drawTool: null,
  editingId: null,

  setContext: (bbox) => {
    const fp = bboxFingerprint(bbox);
    if (fp === get().fingerprint) return;
    let loaded = loadFromStorage(fp);
    // 目标仓为空时尝试近邻旧仓迁移（含 4 位小数 bbox 旧格式键）
    if (loaded.length === 0) loaded = migrateNearby(fp);
    set({ fingerprint: fp, features: loaded, drawTool: null, editingId: null });
  },

  setDrawTool: (tool) => set({ drawTool: tool }),
  setEditingId: (id) => set({ editingId: id }),

  addFeature: (feature) => {
    const { fingerprint, features } = get();
    const id = feature.id ?? nextId(feature.type);
    const record: EnvFeature = {
      id,
      type: feature.type,
      points: feature.points ?? [],
      direction: feature.direction,
      height: feature.height,
      label: feature.label,
      enabled: feature.enabled ?? true,
    };
    // target 唯一：新增 target 时移除旧 target
    let base = features;
    if (feature.type === 'target') base = features.filter(f => f.type !== 'target');
    const next = [...base, record];
    saveToStorage(fingerprint, next);
    set({ features: next });
    return id;
  },

  updateFeature: (id, patch) => {
    const { fingerprint, features } = get();
    const idx = features.findIndex(f => f.id === id);
    if (idx < 0) return;
    const next = features.slice();
    next[idx] = { ...next[idx], ...patch, id };
    saveToStorage(fingerprint, next);
    set({ features: next });
  },

  removeFeature: (id) => {
    const { fingerprint, features } = get();
    const next = features.filter(f => f.id !== id);
    if (next.length === features.length) return;
    saveToStorage(fingerprint, next);
    set({ features: next, editingId: get().editingId === id ? null : get().editingId });
  },

  undoLast: () => {
    const { fingerprint, features } = get();
    if (features.length === 0) return;
    const next = features.slice(0, -1);
    saveToStorage(fingerprint, next);
    set({ features: next });
  },

  clearAll: () => {
    const { fingerprint } = get();
    saveToStorage(fingerprint, []);
    set({ features: [], drawTool: null, editingId: null });
  },

  exportJSON: () => {
    const { fingerprint, features } = get();
    return JSON.stringify({ fingerprint, features }, null, 2);
  },

  importJSON: (json) => {
    try {
      const parsed = JSON.parse(json) as { features?: EnvFeature[] };
      if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.features)) return false;
      const { fingerprint, features } = get();
      // 合并：按 id 去重，导入优先
      const map = new Map<string, EnvFeature>();
      for (const f of features) map.set(f.id, f);
      for (const f of parsed.features) map.set(f.id, f);
      const next = [...map.values()];
      saveToStorage(fingerprint, next);
      set({ features: next });
      return true;
    } catch {
      return false;
    }
  },
}));

/** 供非 React 环境读取当前特征快照 */
export function getEnvFeaturesSnapshot(): EnvFeature[] {
  return useEnvFeatureStore.getState().features;
}

// 保留 LatLng 引用（类型联动）
export type EnvLatLng = LatLng;
