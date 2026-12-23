import { describe, it, expect } from 'vitest';
import { lookupClauseEvents, lookupClauseEventsMulti } from '../../src/engine/cross_system/clause_event_lookup';
import { tiebanClauseEvents } from '../../src/engine/tieban/tieban_clause_events';
import { shaoziClauseEvents } from '../../src/engine/shaozi/shaozi_clause_events';

describe('clause_event_lookup 神数条文事件查询', () => {
  it('铁板：命中条文返回非空标签，未命中返回空数组', () => {
    // 取打标映射中的一个真实 ID 做锚点
    const ids = Object.keys(tiebanClauseEvents).map(Number);
    expect(ids.length).toBeGreaterThan(0);
    expect(lookupClauseEvents('tieban', ids[0]).length).toBeGreaterThan(0);
    expect(lookupClauseEvents('tieban', -1)).toEqual([]);
  });

  it('邵子：合法查询路径可用', () => {
    const ids = Object.keys(shaoziClauseEvents).map(Number);
    if (ids.length > 0) {
      expect(lookupClauseEvents('shaozi', ids[0]).length).toBeGreaterThan(0);
    }
  });

  it('批量查询去重合并', () => {
    const merged = lookupClauseEventsMulti('huangji', [14001, 14001, 14002]);
    expect(new Set(merged).size).toBe(merged.length);
  });

  it('未知库返回空数组（防御）', () => {
    expect(lookupClauseEvents('dading', 1)).toEqual([]);
  });
});