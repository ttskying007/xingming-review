/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 自定义条文 Store — Zustand（R5 数据管理可视化）
 *
 * 保存用户手工新增/编辑的风水条文（FengshuiPassage 全字段），持久化到 localStorage
 * （沿用 envFeatureStore/yinOverrideStore 极简 create 模式，不引 persist 中间件）。
 * 自定义条文经 passage_provider.injectPassages 与静态全集合并注入，条文引擎零改动消费。
 *
 * 冲突防护：
 *  - id 强制 custom_ 前缀且全局唯一（含静态库查重）；
 *  - rule.effect.scoreDelta 硬 clamp 到 ±10（单条评分上限，与引擎 MAX_SINGLE_DELTA 对齐）；
 *  - feature_match 引用的特征 token 必须在校验词表（PRODUCED_TOKENS + DERIVE_RULES + KEYWORD_BRIDGES）内。
 */

import { create } from 'zustand';
import type { FengshuiPassage, PassageCondition } from '../engine/fengshui/passages/types';
import {
  PRODUCED_TOKENS,
  DERIVE_RULES,
  KEYWORD_BRIDGES,
} from '../engine/fengshui/feature_registry';

// 类型定义在引擎侧（保持 UI→engine 单向依赖），此处重导出供 UI 使用
export type { FengshuiPassage };

const STORAGE_KEY = 'custom_passages:v1';
const ID_PREFIX = 'custom_';

/** 单条评分上限（与 passage_rule_engine.MAX_SINGLE_DELTA 一致） */
export const MAX_SINGLE_DELTA = 10;

// ═══════════════════════════════════════
// 校验词表（feature_match 引用校验）
// ═══════════════════════════════════════

/** 合并三层特征来源，得到 feature_match 合法 token 全集 */
export function buildKnownFeatureTokens(): Set<string> {
  const set = new Set<string>();
  for (const c of PRODUCED_TOKENS) set.add(c.token);
  for (const d of DERIVE_RULES) set.add(d.token);
  for (const b of KEYWORD_BRIDGES) set.add(b.keyword);
  return set;
}

const KNOWN_TOKENS = buildKnownFeatureTokens();

/** 校验 feature_match 引用的 token 是否全部已知，返回未知 token 列表（空=全部合法） */
export function validateFeatureTokens(features: string[]): string[] {
  return features.filter(f => !KNOWN_TOKENS.has(f));
}

/** 递归收集条件中 feature_match 引用的全部 token */
function collectFeatureTokens(cond: PassageCondition): string[] {
  if (cond.type === 'feature_match') return cond.features;
  if (cond.type === 'negation') return collectFeatureTokens(cond.condition);
  return [];
}

// ═══════════════════════════════════════
// 持久化
// ═══════════════════════════════════════

function loadFromStorage(): FengshuiPassage[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as FengshuiPassage[]) : [];
  } catch {
    return [];
  }
}

function saveToStorage(passages: FengshuiPassage[]): void {
  try {
    if (passages.length === 0) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(passages));
    }
  } catch {
    // localStorage 不可用（隐私模式等）时静默降级为纯内存
  }
}

let idSeq = 0;
function nextId(): string {
  idSeq += 1;
  return `${ID_PREFIX}${Date.now().toString(36)}_${idSeq}`;
}

// ═══════════════════════════════════════
// 校验
// ═══════════════════════════════════════

export interface PassageValidation {
  ok: boolean;
  errors: string[];
  /** 归一化后的条文（id 补前缀、scoreDelta 已 clamp） */
  normalized: FengshuiPassage;
}

/**
 * 校验并归一化一条自定义条文。
 * @param passage 待校验条文
 * @param existingIds 现有 id 集合（用于查重，应含静态库 + 其它自定义条文的 id）
 */
export function validateCustomPassage(
  passage: FengshuiPassage,
  existingIds: Set<string>,
): PassageValidation {
  const errors: string[] = [];
  const normalized: FengshuiPassage = { ...passage };

  // id：强制 custom_ 前缀
  if (!normalized.id || !normalized.id.startsWith(ID_PREFIX)) {
    normalized.id = normalized.id ? `${ID_PREFIX}${normalized.id}` : nextId();
  }
  if (existingIds.has(normalized.id)) {
    errors.push(`条文 id「${normalized.id}」与现有条文重复`);
  }

  // 必填字段
  if (!normalized.text || !normalized.text.trim()) errors.push('条文原文（text）不能为空');
  if (!normalized.source || !normalized.source.trim()) errors.push('古籍来源（source）不能为空');

  // rule 校验
  if (normalized.rule) {
    const eff = normalized.rule.effect;
    // scoreDelta 硬 clamp 到 ±10
    if (typeof eff.scoreDelta !== 'number' || !isFinite(eff.scoreDelta)) {
      errors.push('scoreDelta 必须为有限数值');
    } else {
      const clamped = Math.max(-MAX_SINGLE_DELTA, Math.min(MAX_SINGLE_DELTA, eff.scoreDelta));
      if (clamped !== eff.scoreDelta) {
        normalized.rule = {
          ...normalized.rule,
          effect: { ...eff, scoreDelta: clamped },
        };
      }
    }
    // confidence 0-1
    const conf = normalized.rule.effect.confidence;
    if (typeof conf !== 'number' || conf < 0 || conf > 1) {
      errors.push('confidence 必须在 0-1 之间');
    }
    // feature_match token 校验
    const unknown = validateFeatureTokens(collectFeatureTokens(normalized.rule.condition));
    if (unknown.length > 0) {
      errors.push(`feature_match 引用未知特征 token：${unknown.join('、')}`);
    }
  }

  return { ok: errors.length === 0, errors, normalized };
}

// ═══════════════════════════════════════
// Store
// ═══════════════════════════════════════

export interface CustomPassageState {
  passages: FengshuiPassage[];
  /** 最近一次操作的错误信息（null=成功） */
  lastError: string | null;
  // ── actions ──
  /** 新增/更新一条：校验通过返回归一化后的 id，失败返回 null 并写 lastError */
  upsert: (passage: FengshuiPassage) => string | null;
  remove: (id: string) => void;
  clearAll: () => void;
  exportJSON: () => string;
  importJSON: (json: string) => boolean;
  /** 生成一个新的 custom_ 前缀 id（供 UI 表单初始化） */
  makeId: () => string;
}

export const useCustomPassageStore = create<CustomPassageState>((set, get) => ({
  passages: loadFromStorage(),
  lastError: null,

  upsert: (passage) => {
    const { passages } = get();
    // 查重集合：其它自定义条文的 id（编辑自身时排除）
    const existing = new Set(passages.filter(p => p.id !== passage.id).map(p => p.id));
    const { ok, errors, normalized } = validateCustomPassage(passage, existing);
    if (!ok) {
      set({ lastError: errors.join('；') });
      return null;
    }
    const idx = passages.findIndex(p => p.id === normalized.id);
    const next = passages.slice();
    if (idx >= 0) next[idx] = normalized;
    else next.push(normalized);
    saveToStorage(next);
    set({ passages: next, lastError: null });
    return normalized.id;
  },

  remove: (id) => {
    const { passages } = get();
    const next = passages.filter(p => p.id !== id);
    if (next.length === passages.length) return;
    saveToStorage(next);
    set({ passages: next });
  },

  clearAll: () => {
    saveToStorage([]);
    set({ passages: [], lastError: null });
  },

  exportJSON: () => JSON.stringify({ passages: get().passages }, null, 2),

  importJSON: (json) => {
    try {
      const parsed = JSON.parse(json) as { passages?: FengshuiPassage[] };
      const arr = Array.isArray(parsed?.passages) ? parsed.passages : null;
      if (!arr) {
        set({ lastError: '导入格式无效：缺少 passages 数组' });
        return false;
      }
      const map = new Map<string, FengshuiPassage>();
      for (const p of get().passages) map.set(p.id, p);
      const errs: string[] = [];
      for (const p of arr) {
        const existing = new Set([...map.keys()].filter(k => k !== p.id));
        const { ok, errors, normalized } = validateCustomPassage(p, existing);
        if (ok) map.set(normalized.id, normalized);
        else errs.push(`${p.id ?? '(无id)'}: ${errors.join('，')}`);
      }
      const next = [...map.values()];
      saveToStorage(next);
      set({ passages: next, lastError: errs.length ? `部分条文跳过：${errs.join('；')}` : null });
      return true;
    } catch {
      set({ lastError: '导入失败：JSON 解析错误' });
      return false;
    }
  },

  makeId: () => nextId(),
}));

/** 供非 React 环境读取当前自定义条文快照 */
export function getCustomPassagesSnapshot(): FengshuiPassage[] {
  return useCustomPassageStore.getState().passages;
}
