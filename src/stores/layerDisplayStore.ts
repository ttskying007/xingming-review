/**
 * 图层显示状态 Store（深度设计 M1：开关 + 密度 + 优先级徽章）
 *
 * 设计文档：docs/阴宅图层显示深度设计方案.md
 * - visibility: 每图层开关（兼容既有 layers Record<string,boolean>）
 * - density: 每图层密度 0-100（按评分优先级截断显示比例；支持手工调整）
 * - 持久化：localStorage（yin_layer_display_v1），刷新保留用户调整
 * - 手工 pin 的节点永不被密度截断隐藏
 */

import { create } from 'zustand';

const STORAGE_KEY = 'yin_layer_display_v1';
/** 龙脉单脉隐藏索引存储 key（龙脉调试面板） */
const VEIN_HIDDEN_KEY = 'yin_vein_hidden_v1';
/** 过峡/剥换图层开关 + 龙穴相关性过滤存储 key */
const FEATURE_LAYER_KEY = 'yin_feature_layer_v1';

/** 图层显示配置（工具栏渲染与过滤共用） */
export interface LayerDisplayConfig {
  key: string;
  label: string;
  /** 是否支持密度调节（大量要素图层：过峡/剥换/节点/水线等） */
  densityAdjustable: boolean;
  /** 默认密度（0-100，100=全显） */
  defaultDensity: number;
  /** 密度截断依据 */
  densityBy: 'score' | 'relevance' | 'distance';
  /** 低于此分的要素即使密度 100 也不显示 */
  minScore: number;
  /** 优先级徽章：high/medium/low/independent（independent=与穴位无关，默认隐藏多数） */
  badge: 'high' | 'medium' | 'low' | 'independent';
  /** 要素几何表达 */
  geometry: 'point' | 'curve' | 'range' | 'shape';
}

/** 图层显示配置表（设计文档第三节） */
export const LAYER_DISPLAY_CONFIGS: Record<string, LayerDisplayConfig> = {
  '龙脉': { key: '龙脉', label: '龙脉线', densityAdjustable: true, defaultDensity: 100, densityBy: 'relevance', minScore: 0, badge: 'high', geometry: 'curve' },
  '寻龙': { key: '寻龙', label: '入首龙', densityAdjustable: false, defaultDensity: 100, densityBy: 'relevance', minScore: 0, badge: 'high', geometry: 'curve' },
  '砂手': { key: '砂手', label: '砂体', densityAdjustable: true, defaultDensity: 80, densityBy: 'score', minScore: 25, badge: 'medium', geometry: 'shape' },
  '四象': { key: '四象', label: '四象', densityAdjustable: false, defaultDensity: 100, densityBy: 'score', minScore: 0, badge: 'medium', geometry: 'shape' },
  '朝案山': { key: '朝案山', label: '案朝山', densityAdjustable: true, defaultDensity: 80, densityBy: 'score', minScore: 20, badge: 'medium', geometry: 'range' },
  '水法': { key: '水法', label: '元辰/随龙', densityAdjustable: true, defaultDensity: 60, densityBy: 'distance', minScore: 15, badge: 'medium', geometry: 'curve' },
  '河流': { key: '河流', label: '河流', densityAdjustable: false, defaultDensity: 100, densityBy: 'score', minScore: 0, badge: 'medium', geometry: 'curve' },
  '湖泊': { key: '湖泊', label: '湖泊', densityAdjustable: false, defaultDensity: 100, densityBy: 'score', minScore: 0, badge: 'low', geometry: 'range' },
  '罗城': { key: '罗城', label: '水口罗城', densityAdjustable: true, defaultDensity: 70, densityBy: 'score', minScore: 25, badge: 'medium', geometry: 'shape' },
  '穴位': { key: '穴位', label: '穴点热力', densityAdjustable: false, defaultDensity: 100, densityBy: 'score', minScore: 0, badge: 'high', geometry: 'range' },
  '明堂': { key: '明堂', label: '明堂', densityAdjustable: false, defaultDensity: 100, densityBy: 'score', minScore: 0, badge: 'medium', geometry: 'range' },
  '过峡': { key: '过峡', label: '过峡', densityAdjustable: true, defaultDensity: 60, densityBy: 'score', minScore: 30, badge: 'medium', geometry: 'point' },
  '剥换': { key: '剥换', label: '剥换', densityAdjustable: true, defaultDensity: 50, densityBy: 'score', minScore: 25, badge: 'medium', geometry: 'point' },
  '节点': { key: '节点', label: '龙脉节点', densityAdjustable: true, defaultDensity: 100, densityBy: 'relevance', minScore: 0, badge: 'high', geometry: 'point' },
  '独立散点': { key: '独立散点', label: '独立散点', densityAdjustable: true, defaultDensity: 20, densityBy: 'relevance', minScore: 50, badge: 'independent', geometry: 'point' },
  '九曲水': { key: '九曲水', label: '九曲水', densityAdjustable: true, defaultDensity: 70, densityBy: 'score', minScore: 20, badge: 'medium', geometry: 'curve' },
  // 寻龙深化 8 项（用户反馈：只有开关无可调项）——支持密度调节，按评分/相关性截断
  '出脉': { key: '出脉', label: '出脉三格', densityAdjustable: true, defaultDensity: 100, densityBy: 'score', minScore: 0, badge: 'medium', geometry: 'point' },
  '入首': { key: '入首', label: '入首五格', densityAdjustable: true, defaultDensity: 100, densityBy: 'score', minScore: 0, badge: 'high', geometry: 'point' },
  '星峰': { key: '星峰', label: '星峰九星', densityAdjustable: true, defaultDensity: 80, densityBy: 'score', minScore: 10, badge: 'medium', geometry: 'point' },
  '龙格': { key: '龙格', label: '龙之四格', densityAdjustable: true, defaultDensity: 100, densityBy: 'score', minScore: 0, badge: 'medium', geometry: 'shape' },
  '三落': { key: '三落', label: '三势三落', densityAdjustable: true, defaultDensity: 100, densityBy: 'score', minScore: 0, badge: 'medium', geometry: 'point' },
  '七要': { key: '七要', label: '龙法七要', densityAdjustable: true, defaultDensity: 100, densityBy: 'score', minScore: 0, badge: 'medium', geometry: 'point' },
  '水口砂': { key: '水口砂', label: '水口砂六类', densityAdjustable: true, defaultDensity: 80, densityBy: 'score', minScore: 10, badge: 'medium', geometry: 'shape' },
  '官鬼禽曜': { key: '官鬼禽曜', label: '官鬼禽曜', densityAdjustable: true, defaultDensity: 80, densityBy: 'score', minScore: 10, badge: 'medium', geometry: 'point' },
};

interface LayerDisplayState {
  /** 密度（0-100） */
  density: Record<string, number>;
  /** 手工 pin 的要素 id（永不被密度截断隐藏） */
  pinned: string[];
  /** B3314：要素清单是否展开（与结果面板互斥——同处右上，1600 宽下无法并列） */
  veinListOpen: boolean;
  setVeinListOpen: (v: boolean) => void;
  /** 单脉隐藏索引（龙脉调试：按 vein 在 dragonVeins 中的顺序索引隐藏，Key = '龙脉:idx'） */
  veinHidden: Record<string, boolean>;
  /** 过峡/剥换等要素图层总开关（true=显示；未记录=显示） */
  featureLayerVisible: Record<string, boolean>;
  /** 仅显示与龙穴/龙脉相关的过峡/剥换（默认 true：主脉归属或近穴高分才显，其余隐藏） */
  relatedOnly: Record<string, boolean>;
  /** 手工调整密度 */
  setDensity: (key: string, pct: number) => void;
  /** pin 要素 */
  pin: (id: string) => void;
  unpin: (id: string) => void;
  /** 切换单脉显隐（key = `龙脉:${idx}`） */
  toggleVein: (key: string) => void;
  /** 显示全部龙脉 */
  showAllVeins: () => void;
  /** 过峡/剥换图层总开关（手工开关控制显隐） */
  toggleFeatureLayer: (key: string, visible: boolean) => void;
  /** 仅显示与龙穴/龙脉相关的过峡/剥换（默认开） */
  setRelatedOnly: (key: string, v: boolean) => void;
  /** 恢复某图层默认密度 */
  resetLayer: (key: string) => void;
  /** 恢复全部默认 */
  resetAll: () => void;
}

function loadDensity(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const d = JSON.parse(raw) as Record<string, number>;
    return typeof d === 'object' && d !== null ? d : {};
  } catch { return {}; }
}

function persist(density: Record<string, number>): void {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(density)); } catch { /* 隐私模式忽略 */ }
}

/** 读取单脉隐藏索引（龙脉调试） */
function loadVeinHidden(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(VEIN_HIDDEN_KEY);
    if (!raw) return {};
    const d = JSON.parse(raw) as Record<string, boolean>;
    return typeof d === 'object' && d !== null ? d : {};
  } catch { return {}; }
}

/** 读取过峡/剥换图层开关 + 相关性过滤（默认：图层全开、仅显龙穴相关） */
function loadFeatureLayerState(): { featureLayerVisible: Record<string, boolean>; relatedOnly: Record<string, boolean> } {
  try {
    const raw = localStorage.getItem(FEATURE_LAYER_KEY);
    if (!raw) return { featureLayerVisible: {}, relatedOnly: { '过峡': true, '剥换': true } };
    const d = JSON.parse(raw) as { featureLayerVisible?: Record<string, boolean>; relatedOnly?: Record<string, boolean> };
    return {
      featureLayerVisible: typeof d.featureLayerVisible === 'object' && d.featureLayerVisible !== null ? d.featureLayerVisible : {},
      relatedOnly: typeof d.relatedOnly === 'object' && d.relatedOnly !== null ? d.relatedOnly : { '过峡': true, '剥换': true },
    };
  } catch { return { featureLayerVisible: {}, relatedOnly: { '过峡': true, '剥换': true } }; }
}

function persistFeatureLayerState(s: { featureLayerVisible: Record<string, boolean>; relatedOnly: Record<string, boolean> }): void {
  try { localStorage.setItem(FEATURE_LAYER_KEY, JSON.stringify(s)); } catch { /* 隐私模式忽略 */ }
}

export const useLayerDisplayStore = create<LayerDisplayState>((set, get) => ({
  density: loadDensity(),
  pinned: [],
  veinListOpen: false,
  setVeinListOpen: (v) => set({ veinListOpen: v }),
  veinHidden: loadVeinHidden(),
  ...loadFeatureLayerState(),
  setDensity: (key, pct) => {
    const v = Math.max(0, Math.min(100, Math.round(pct)));
    const density = { ...get().density, [key]: v };
    persist(density);
    set({ density });
  },
  toggleVein: (key) => {
    const veinHidden = { ...get().veinHidden, [key]: !get().veinHidden[key] };
    try { localStorage.setItem(VEIN_HIDDEN_KEY, JSON.stringify(veinHidden)); } catch { /* ignore */ }
    set({ veinHidden });
  },
  showAllVeins: () => {
    try { localStorage.setItem(VEIN_HIDDEN_KEY, JSON.stringify({})); } catch { /* ignore */ }
    set({ veinHidden: {} });
  },
  toggleFeatureLayer: (key, visible) => {
    const featureLayerVisible = { ...get().featureLayerVisible, [key]: visible };
    persistFeatureLayerState({ featureLayerVisible, relatedOnly: get().relatedOnly });
    set({ featureLayerVisible });
  },
  setRelatedOnly: (key, v) => {
    const relatedOnly = { ...get().relatedOnly, [key]: v };
    persistFeatureLayerState({ featureLayerVisible: get().featureLayerVisible, relatedOnly });
    set({ relatedOnly });
  },
  pin: (id) => set((s) => ({ pinned: s.pinned.includes(id) ? s.pinned : [...s.pinned, id] })),
  unpin: (id) => set((s) => ({ pinned: s.pinned.filter((p) => p !== id) })),
  resetLayer: (key) => {
    const cfg = LAYER_DISPLAY_CONFIGS[key];
    const density = { ...get().density, [key]: cfg?.defaultDensity ?? 100 };
    persist(density);
    set({ density });
  },
  resetAll: () => {
    const density: Record<string, number> = {};
    for (const [k, cfg] of Object.entries(LAYER_DISPLAY_CONFIGS)) density[k] = cfg.defaultDensity;
    persist(density);
    try { localStorage.removeItem(VEIN_HIDDEN_KEY); } catch { /* 隐私模式忽略 */ }
    set({ density, pinned: [], veinHidden: {} });
  },
}));

/** 读取某图层有效密度（未手工调整 → 配置默认） */
export function effectiveDensity(key: string): number {
  const cfg = LAYER_DISPLAY_CONFIGS[key];
  const manual = useLayerDisplayStore.getState().density[key];
  return manual ?? cfg?.defaultDensity ?? 100;
}
