/**
 * @deprecated 已废弃 - 请使用 tieban_clauses_full.ts 中的 loadFullClauses()
 * 原有996条真实条文已被铁板.txt全量12000条真实数据替换
 * @see tieban_clauses_full.ts
 */
import type { TiebanClause } from './tieban_clause_index.ts';
import { loadFullClauses } from './tieban_clauses_full.ts';

/** @deprecated 请使用 loadFullClauses() */
export function loadAuthenticClauses(): TiebanClause[] {
  return loadFullClauses().filter(c => c.id >= 1001 && c.id <= 2000);
}

/** @deprecated 请使用 getFullIdRange() */
/**
 * 铁板真本的 id 区间。
 *
 * @unwired 已知未接线（B4852）：主链按本命数直接取 id；区间仅供审计脚本核对（`audit` 侧自算）。
 */
export function getAuthenticIdRange(): { min: number; max: number; count: number } {
  const clauses = loadAuthenticClauses();
  return { min: 1001, max: 2000, count: clauses.length };
}

/** @deprecated 请使用 getFullClauseById() */
/**
 * 按 id 取铁板真本条文。
 *
 * @unwired 已知未接线（B4852）：id → 条文由 `tieban_clause_index.findNearestClause` 统一处理，
 * 本查询器无读者。
 */
export function getAuthenticClauseById(id: number): TiebanClause | undefined {
  return loadFullClauses().find(c => c.id === id);
}
