/**
 * B5092 —— **房间吉利度永远不更新**（`react-hooks/exhaustive-deps` 报的那一条，真 bug）
 *
 * 原实现：
 * ```ts
 * useEffect(() => { …floorPlan.rooms.map(…) ; if (changed) setFloorPlan(…) }, [roomsResult]);
 * ```
 * effect 读的是 `floorPlan.rooms`，依赖里却只有 `roomsResult`。
 * ⇒ **用户编辑户型图（增/改/删房间）后 `floorPlan.rooms` 变了、`roomsResult` 没变**
 * ⇒ effect 不重跑 ⇒ 新房间的 `auspiciousness`（吉利度）永远写不进去，界面底色一直是空的。
 *
 * 处置：判据抽成纯函数 `syncRoomAuspiciousness()`（B4430 口径），deps 补 `floorPlan.rooms` / `setFloorPlan`；
 * `changed === false` 时不 setState（**防死循环的关键**：写回后 rooms 又变了，再次进来无变化即止）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { syncRoomAuspiciousness } from '../../src/components/panels/yang/room_auspiciousness_sync.ts';
import { stripComments } from '../../scripts/lib/comment_strip.mjs';

describe('B5092 房间吉利度同步（纯函数）', () => {
  it('锁1：结果变化 ⇒ 写进 auspiciousness', () => {
    const rooms = [{ name: '主卧' }, { name: '客厅' }];
    const res = [{ roomName: '主卧', score: 82 }, { roomName: '客厅', score: 61 }];
    const r = syncRoomAuspiciousness(rooms, res);
    expect(r.changed).toBe(true);
    expect(r.rooms.map((x) => x.auspiciousness)).toEqual([82, 61]);
    // 不改原数组（不可变）
    expect(rooms[0]).not.toHaveProperty('auspiciousness');
  });

  it('锁2（本批核心）：**房间变了、结果没变**，新房间也必须能拿到吉利度', () => {
    // 第一次分析：只有主卧
    const res = [{ roomName: '主卧', score: 82 }, { roomName: '书房', score: 47 }];
    const before = [{ name: '主卧', auspiciousness: 82 }];
    // 用户后来加了一间「书房」——相同 res 仍要能把它同步上
    const after = [{ name: '主卧', auspiciousness: 82 }, { name: '书房' }];
    const r = syncRoomAuspiciousness(after, res);
    expect(r.changed).toBe(true);
    expect(r.rooms[1].auspiciousness).toBe(47);
  });

  it('锁3（反证·防死循环）：已同步好 ⇒ `changed === false`（调用方不许 setState）', () => {
    const rooms = [{ name: '主卧', auspiciousness: 82 }];
    const res = [{ roomName: '主卧', score: 82 }];
    const r = syncRoomAuspiciousness(rooms, res);
    expect(r.changed).toBe(false);
    expect(r.rooms).toBe(rooms); // 同一引用 ⇒ 即便调用方误 setState 也不会触发重渲染链
  });

  it('锁4：未匹配的房间保持原值（不抹、不置 0）；非有限 score 视为未匹配', () => {
    const rooms = [{ name: '主卧', auspiciousness: 70 }, { name: '阳台' }];
    const res = [{ roomName: '厨房', score: 90 }, { roomName: '阳台', score: Number.NaN }];
    const r = syncRoomAuspiciousness(rooms, res as { roomName: string; score: number }[]);
    expect(r.changed).toBe(false);
    expect(r.rooms[0].auspiciousness).toBe(70);
    expect(r.rooms[1]).not.toHaveProperty('auspiciousness');
  });

  it('锁5：空输入不抛、不产生变化', () => {
    expect(syncRoomAuspiciousness([], [{ roomName: 'a', score: 1 }])).toEqual({ rooms: [], changed: false });
    expect(syncRoomAuspiciousness([{ name: 'a' }], [])).toEqual({ rooms: [{ name: 'a' }], changed: false });
    expect(syncRoomAuspiciousness(null, null).changed).toBe(false);
    expect(syncRoomAuspiciousness(undefined, undefined).changed).toBe(false);
  });

  it('锁6（接线）：effect 的 deps 必须含 `floorPlan.rooms`（防回退到只盯 roomsResult）', () => {
    const src = stripComments(fs.readFileSync('src/components/panels/yang/useYangDerived.ts', 'utf8'));
    expect(src).toContain('syncRoomAuspiciousness(floorPlan.rooms, roomsResult)');
    expect(src).toContain('}, [roomsResult, floorPlan.rooms, setFloorPlan]);');
    // 旧的"只盯 roomsResult"写法不许复活
    expect(src).not.toMatch(/\}, \[roomsResult\]\);/);
  });
});
