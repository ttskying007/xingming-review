/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 铁板神数条文统一索引 (Tieban Clause Unified Index)
 *
 * 汇总四卷条文数据，提供：
 *   - 类型定义：TiebanClause, TiebanDomain, SourceVerification
 *   - 惰性单例：getAllTiebanClauses(), getTiebanClauseMap()
 *   - 搜索函数：getClauseById, searchClauses, getClausesByIdRange
 *
 * 条文总量：11985+ 条（铁板.txt真实古文 + 皇极神数.txt补充，已去重）
 */

// ── 条文结构定义 ──────────────────────────────────────────────

export type TiebanDomain =
  | 'father'
  | 'mother'
  | 'spouse'
  | 'children'
  | 'sibling'
  | 'destiny'
  | 'annual'
  | 'special';

export type SourceVerification = 'verified' | 'traditional' | 'unverified' | 'synthetic' | 'paraphrased';

export interface TiebanClause {
  id: number;
  hexagram: string;
  clause: string;
  domain: TiebanDomain;
  ageRange?: [number, number];
  source: string;
  sourceUrl?: string;
  sourceVerification: SourceVerification;
  /** 六亲属相关键词（仅六亲属相专项条文包含） */
  keywords?: string[];
}

// ── 惰性单例数据 ──────────────────────────────────────────────
// 保留静态 import 以确保同步 API 可用（测试及引擎直接调用依赖）
// Vite manualChunks 已将 tieban_clauses_full 拆分为独立 chunk
import { loadFullClauses } from './tieban_clauses_full.ts';
import { loadKinshipZodiacClauses } from './tieban_kinship_clauses.ts';
import { perfStart, perfEnd } from '../utils/perf_logger.ts';

let _allClauses: TiebanClause[] | null = null;
let _clauseMap: Map<number, TiebanClause> | null = null;
let _preloadPromise: Promise<void> | null = null;

/** 异步预加载条文数据（触发 chunk 加载，确保后续同步调用无延迟） */
export function preloadTiebanClauses(): Promise<void> {
  if (_allClauses) return Promise.resolve();
  if (_preloadPromise) return _preloadPromise;
  _preloadPromise = import('./tieban_clauses_full.ts').then(() => {
    _preloadPromise = null;
  });
  return _preloadPromise;
}

/** 惰性获取全部条文（首次调用时构建，后续复用缓存） */
export function getAllTiebanClauses(): TiebanClause[] {
  if (!_allClauses) {
    perfStart('[perf] Tieban条文构建');
    _allClauses = [
      ...loadFullClauses(),          // 16924条真实古文条文（铁板.txt + 皇极神数.txt，已去重）
      ...loadKinshipZodiacClauses(), // 204条六亲属相专项条文
    ];
    perfEnd('[perf] Tieban条文构建');
  }
  return _allClauses;
}

/** 惰性获取条文ID索引Map */
export function getTiebanClauseMap(): Map<number, TiebanClause> {
  if (!_clauseMap) {
    _clauseMap = new Map(getAllTiebanClauses().map((c) => [c.id, c]));
  }
  return _clauseMap;
}

/** 条文总数（惰性） */
export function getTiebanClauseCount(): number {
  return getAllTiebanClauses().length;
}

// ── 搜索函数 ──────────────────────────────────────────────────

/** 按ID精确查找条文 */
export function getClauseById(id: number): TiebanClause | undefined {
  return getTiebanClauseMap().get(id);
}

/** 按关键词搜索条文（在 clause 字段中模糊匹配） */
export function searchClauses(keyword: string): TiebanClause[] {
  return getAllTiebanClauses().filter((c) => c.clause.includes(keyword));
}

/** 按 ID 范围筛选条文 */
export function getClausesByIdRange(start: number, end: number): TiebanClause[] {
  return getAllTiebanClauses().filter((c) => c.id >= start && c.id <= end);
}

/** 按领域筛选条文 */
export function getClausesByDomain(domain: TiebanDomain): TiebanClause[] {
  return getAllTiebanClauses().filter((c) => c.domain === domain);
}

/** 按卦象筛选条文 */
export function getClausesByHexagram(hexagram: string): TiebanClause[] {
  return getAllTiebanClauses().filter((c) => c.hexagram === hexagram);
}

/** 获取各领域条文统计 */
export function getDomainStats(): Record<string, number> {
  const stats: Record<string, number> = {};
  for (const c of getAllTiebanClauses()) {
    stats[c.domain] = (stats[c.domain] || 0) + 1;
  }
  return stats;
}
