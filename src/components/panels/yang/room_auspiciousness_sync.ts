/**
 * B5092 —— 「房间吉利度同步」纯函数（B4430 口径：写在 effect 里的判据无法被真实驱动地测）
 *
 * 原实现（`useYangDerived.ts`）：
 * ```ts
 * useEffect(() => {
 *   …floorPlan.rooms.map(…)
 *   if (changed) setFloorPlan(prev => ({ ...prev, rooms: updated }));
 * }, [roomsResult]);          // ← 只盯 roomsResult
 * ```
 * 缺陷：**用户编辑户型图（增/改/删房间）后 `floorPlan.rooms` 变了，而 `roomsResult` 没变**
 * ⇒ effect 不重跑 ⇒ 新房间的 `auspiciousness`（吉利度）永远不写进去，
 * 界面上那些房间的吉凶底色一直是空的（"前端同步性"，AGENTS §七 常驻迭代维度之一）。
 *
 * 把判据抽出来后，两种情形都能被单测直接驱动：
 * ① 分析结果变了 → 同步；
 * ② **房间变了（结果没变）→ 也要同步**。
 */

/**
 * 只描述**被读/被写的那两个字段**。
 * 不要加 `[k: string]: unknown` 索引签名 —— 那会让 `FloorPlanRoom` 这类接口**不满足**约束
 * ⇒ 泛型退化成 `RoomLike`，`setFloorPlan(prev => ({...prev, rooms}))` 直接类型失配。
 */
export interface RoomLike {
  name?: string;
  auspiciousness?: number;
}

export interface RoomResultLike {
  roomName?: string;
  score?: number;
}

export interface SyncOutcome<T extends RoomLike> {
  /** 写回后的房间数组（未命中结果时原样保留该房间） */
  rooms: T[];
  /** 是否真的有字段变化（false ⇒ 调用方**不要** setState，避免无谓重渲染 / 死循环） */
  changed: boolean;
}

/**
 * 按 `roomName` 把 `roomsResult[].score` 写进 `rooms[].auspiciousness`。
 *
 * - 输入为空（任一侧）⇒ 原样返回、`changed: false`；
 * - 未匹配到结果的房间 ⇒ **保持原值**（不抹掉、不置 0）；
 * - 结果里的 `score` 非有限数 ⇒ 视为未匹配（避免把 `undefined` 写成吉利度）。
 */
export function syncRoomAuspiciousness<T extends RoomLike>(
  rooms: readonly T[] | null | undefined,
  roomsResult: readonly RoomResultLike[] | null | undefined,
): SyncOutcome<T> {
  const src = (rooms ?? []) as T[];
  const res = (roomsResult ?? []) as RoomResultLike[];
  if (src.length === 0 || res.length === 0) return { rooms: src, changed: false };

  let changed = false;
  const out = src.map((room) => {
    const matched = res.find((r) => r && r.roomName === room?.name);
    const score = matched?.score;
    if (typeof score !== 'number' || !Number.isFinite(score)) return room;
    if (room.auspiciousness === score) return room;
    changed = true;
    return { ...room, auspiciousness: score } as T;
  });
  return { rooms: changed ? out : src, changed };
}
