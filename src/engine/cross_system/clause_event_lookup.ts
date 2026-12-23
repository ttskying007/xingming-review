/**
 * 神数条文事件标签查询（统一消费口）
 *
 * 消费 scripts/tag_clause_events.ts 生成的四个映射文件，
 * 为条文展示/事件融合提供 lib + 条文号 → EventType[] 查询。
 */
import type { EventType } from "../types.ts";
import { tiebanClauseEvents } from "../tieban/tieban_clause_events.ts";
import { shaoziClauseEvents } from "../shaozi/shaozi_clause_events.ts";
import { huangjiClauseEvents } from "../huangji/huangji_clause_events.ts";
import { dadingClauseEvents } from "../dading/dading_clause_events.ts";

export type ShenshuLib = "tieban" | "shaozi" | "huangji" | "dading";

const REGISTRY: Record<ShenshuLib, Record<number, EventType[]>> = {
  tieban: tiebanClauseEvents,
  shaozi: shaoziClauseEvents,
  huangji: huangjiClauseEvents,
  dading: dadingClauseEvents,
};

/** 单条查询：未命中返回空数组 */
export function lookupClauseEvents(lib: ShenshuLib, id: number): EventType[] {
  return REGISTRY[lib]?.[id] ?? [];
}

/** 批量查询：去重合并（如铁板一条多域） */
export function lookupClauseEventsMulti(lib: ShenshuLib, ids: number[]): EventType[] {
  const set = new Set<EventType>();
  for (const id of ids) {
    for (const t of lookupClauseEvents(lib, id)) set.add(t);
  }
  return [...set];
}
