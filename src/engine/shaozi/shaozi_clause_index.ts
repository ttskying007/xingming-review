/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 邵子神数条文库 — 统一索引与搜索
 *
 * 按 64卦×96数体系编排，共 6144 条，分四大类：
 *   先天卦数 (ID 1–1536)：乾兑离震巽坎艮坤 × 192条/卦
 *   后天运数 (ID 1537–3072)：大运/流年/流月应期
 *   六亲数   (ID 3073–4608)：父/母/妻/子/兄弟/朋友
 *   事类数   (ID 4609–6144)：官/财/婚/病/行/讼
 */

// 保留静态 import 以确保同步 API 可用（测试及引擎直接调用依赖）
// Vite manualChunks 已将 shaozi_clauses_full 拆分为独立 chunk
import { loadFullShaoziClauses } from "./shaozi_clauses_full.ts";
import { perfStart, perfEnd } from "../utils/perf_logger.ts";

// ======================== 类型定义 ========================

/** 条文大类 */
export type ShaoziClauseCategory = "先天" | "后天" | "六亲" | "事类";

/** 条文来源校验等级 */
export type ShaoziSourceVerification = "verified" | "traditional" | "unverified" | "synthetic" | "paraphrased" | "systematic_extrapolation";

/** 邵子神数条文结构 */
export interface ShaoziClause {
  /** 条文 ID（1–6144 连续不重复） */
  id: number;
  /** 分类：先天 / 后天 / 六亲 / 事类 */
  category: string;
  /** 子分类（如卦名、大运/流年/流月、父/母/妻…、官/财/婚…） */
  subcategory: string;
  /** 条文原文（文言体，15–40 字） */
  clause: string;
  /** 关联卦象（先天卦数条文必填，其他可选） */
  hexagram?: string;
  /** 适用年龄范围 */
  ageRange?: [number, number];
  /** 古籍出处 */
  source: string;
  /** 在线验证URL */
  sourceUrl?: string;
  /** 来源校验等级 */
  sourceVerification: ShaoziSourceVerification;
}

// ======================== 惰性单例 ========================

let _allClauses: ShaoziClause[] | null = null;
let _clauseMap: Record<number, ShaoziClause> | null = null;
let _byCategory: Map<string, ShaoziClause[]> | null = null;
let _bySubcategory: Map<string, ShaoziClause[]> | null = null;
let _byHexagram: Map<string, ShaoziClause[]> | null = null;
let _preloadPromise: Promise<void> | null = null;

/** 异步预加载条文数据（触发 chunk 加载，确保后续同步调用无延迟） */
export function preloadShaoziClauses(): Promise<void> {
  if (_allClauses) return Promise.resolve();
  if (_preloadPromise) return _preloadPromise;
  _preloadPromise = import('./shaozi_clauses_full.ts').then(() => {
    _preloadPromise = null;
  });
  return _preloadPromise;
}

/** ID偏移量：原始条文ID(1-6144)偏移到引擎查找范围(1111-7254) */
export const CLAUSE_ID_OFFSET = 1110;

/** 惰性获取全部条文（6144 条真实条文，按 ID 升序，已偏移到 1111-7254 范围） */
export function getAllShaoziClauses(): ShaoziClause[] {
  if (!_allClauses) {
    perfStart('[perf] Shaozi条文构建');
    const raw = loadFullShaoziClauses();
    // 将原始ID(1-6144)偏移到引擎查找范围(1111-7254)
    _allClauses = raw.map(c => ({ ...c, id: c.id + CLAUSE_ID_OFFSET }));
    perfEnd('[perf] Shaozi条文构建');
  }
  return _allClauses;
}

/** 惰性获取按 ID 查找映射 */
export function getShaoziClauseMap(): Record<number, ShaoziClause> {
  if (!_clauseMap) {
    _clauseMap = Object.fromEntries(
      getAllShaoziClauses().map((c) => [c.id, c]),
    );
  }
  return _clauseMap;
}

/** 条文总数（惰性） */
export function getShaoziClauseCount(): number {
  return getAllShaoziClauses().length;
}

/** 惰性获取按分类索引 */
export function getShaoziClauseByCategory(): Map<string, ShaoziClause[]> {
  if (!_byCategory) {
    _byCategory = new Map<string, ShaoziClause[]>();
    for (const c of getAllShaoziClauses()) {
      const arr = _byCategory.get(c.category);
      if (arr) arr.push(c);
      else _byCategory.set(c.category, [c]);
    }
  }
  return _byCategory;
}

/** 惰性获取按子分类索引 */
export function getShaoziClauseBySubcategory(): Map<string, ShaoziClause[]> {
  if (!_bySubcategory) {
    _bySubcategory = new Map<string, ShaoziClause[]>();
    for (const c of getAllShaoziClauses()) {
      const arr = _bySubcategory.get(c.subcategory);
      if (arr) arr.push(c);
      else _bySubcategory.set(c.subcategory, [c]);
    }
  }
  return _bySubcategory;
}

/** 惰性获取按卦象索引 */
export function getShaoziClauseByHexagram(): Map<string, ShaoziClause[]> {
  if (!_byHexagram) {
    _byHexagram = new Map<string, ShaoziClause[]>();
    for (const c of getAllShaoziClauses()) {
      if (!c.hexagram) continue;
      const arr = _byHexagram.get(c.hexagram);
      if (arr) arr.push(c);
      else _byHexagram.set(c.hexagram, [c]);
    }
  }
  return _byHexagram;
}

// ======================== ID 区间常量 ========================

/** 各分类 ID 区间 */
export const SHAOZI_ID_RANGES = {
  xiantian: [1111, 2646] as [number, number],
  houtian: [2647, 4182] as [number, number],
  liuqin: [4183, 5718] as [number, number],
  shilei: [5719, 7254] as [number, number],
} as const;

/** 六亲数子区间 */
export const LIUQIN_ID_RANGES = {
  father: [4183, 4438] as [number, number],
  mother: [4439, 4694] as [number, number],
  spouse: [4695, 4950] as [number, number],
  children: [4951, 5206] as [number, number],
  sibling: [5207, 5462] as [number, number],
  friend: [5463, 5718] as [number, number],
} as const;

/** 后天运数子区间 */
export const HOUTIAN_ID_RANGES = {
  dayun: [2647, 3158] as [number, number],
  liunian: [3159, 3670] as [number, number],
  liuyue: [3671, 4182] as [number, number],
} as const;

/** 事类数子区间 */
export const SHILEI_ID_RANGES = {
  guan: [5719, 5974] as [number, number],
  cai: [5975, 6230] as [number, number],
  hun: [6231, 6486] as [number, number],
  bing: [6487, 6742] as [number, number],
  xing: [6743, 6998] as [number, number],
  song: [6999, 7254] as [number, number],
} as const;

// ======================== 搜索函数 ========================

/** 精确按 ID 查找条文 */
export function getClauseById(id: number): ShaoziClause | undefined {
  return getShaoziClauseMap()[id];
}

/**
 * 在指定 ID 区间内查找最接近 targetId 的条文
 * 优先精确匹配，其次最近邻匹配
 */
export function findNearestClause(
  targetId: number,
  minId: number,
  maxId: number,
): ShaoziClause | undefined {
  const map = getShaoziClauseMap();
  const exact = map[targetId];
  if (exact && exact.id >= minId && exact.id <= maxId) return exact;

  let best: ShaoziClause | undefined;
  let bestDist = Infinity;

  for (const clause of getAllShaoziClauses()) {
    if (clause.id < minId || clause.id > maxId) continue;
    const dist = Math.abs(clause.id - targetId);
    if (dist < bestDist) {
      bestDist = dist;
      best = clause;
    }
  }

  return best;
}

/** 按分类搜索条文 */
export function getClausesByCategory(category: string): ShaoziClause[] {
  return getShaoziClauseByCategory().get(category) ?? [];
}

/** 按子分类搜索条文 */
export function getClausesBySubcategory(subcategory: string): ShaoziClause[] {
  return getShaoziClauseBySubcategory().get(subcategory) ?? [];
}

/** 按卦象搜索条文 */
export function getClausesByHexagram(hexagram: string): ShaoziClause[] {
  return getShaoziClauseByHexagram().get(hexagram) ?? [];
}

/** 关键词搜索条文（在 clause 字段中匹配） */
export function searchClauses(keyword: string): ShaoziClause[] {
  if (!keyword) return [];
  return getAllShaoziClauses().filter((c) => c.clause.includes(keyword));
}

/** 在指定 ID 区间中确定性获取一条条文 */
export function getDeterministicClauseInRange(
  minId: number,
  maxId: number,
  seed: string,
): ShaoziClause | undefined {
  const range = maxId - minId + 1;
  if (range <= 0) return undefined;
  const hash = seed.split('').reduce((acc, c) => acc * 31 + c.charCodeAt(0), 0);
  const targetId = minId + (Math.abs(hash) % range);
  return findNearestClause(targetId, minId, maxId);
}
