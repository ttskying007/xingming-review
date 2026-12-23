/**
 * 人气模型 v1.0 — 活动热力 + 顾客动线（纯函数，可离线测试）
 *
 * 风水语义："人气即阳气"，人活动越频繁的区域气越旺越散。
 * 1. generateOccupantHeat：按房间功能权重铺底 + "门→各房间"最短路径走廊高斯热带
 * 2. generateCustomerFlowPaths：门店入口→主通道→各展示/收银区动线（网格 BFS，墙为障碍）
 *
 * 网格复用 qi_flow_physics.rasterizeFloorPlan（10px/格，墙/门/窗/水语义一致）。
 */

import type { FloorPlan, FloorPlanRoom, FloorPlanRoomType } from './floorplan_models';
import { rasterizeFloorPlan } from './qi_flow_physics';
import type { CellType, QiFlowPath } from './qi_flow_physics';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface OccupantHeatResult {
  /** 热力网格 0-1（rows x cols，与 rasterizeFloorPlan 同维度） */
  grid: number[][];
  rows: number;
  cols: number;
  /** 每格像素尺寸 */
  cellSize: number;
}

/** 房间类型活动权重（住宅 + 门店 + 办公 + 农村院落） */
export const ROOM_ACTIVITY_WEIGHTS: Record<FloorPlanRoomType, number> = {
  living: 0.9,    // 客厅：全家活动中心
  dining: 0.8,
  kitchen: 0.7,
  bedroom: 0.6,
  study: 0.5,
  balcony: 0.35,
  bathroom: 0.3,
  storage: 0.1,
  hall: 0.85,     // 门店大厅/零售展示区
  booth: 0.7,
  cashier: 0.9,   // 收银区：客流汇聚
  rest: 0.5,
  warehouse: 0.15,
  office: 0.8,    // 办公区：工位密集
  meeting: 0.6,
  toilet: 0.3,
  corridor: 0.7,  // 走廊：人流必经
  reception: 0.85,// 前台：访客汇聚
  wing: 0.6,      // 厢房（同卧室）
  main_hall: 0.9, // 正房/堂屋：家庭活动中心
  courtyard_space: 0.65, // 院心
  gatehouse: 0.4, // 门楼/倒座
};

/** 入口（主门）活动权重：人人必经 */
const ENTRANCE_WEIGHT = 1.0;

// ═══════════════════════════════════════
// 活动热力
// ═══════════════════════════════════════

/**
 * 生成人气活动热力网格：
 * - 房间内部按类型权重铺底；
 * - 主门附近以 ENTRANCE_WEIGHT 叠加高斯热斑；
 * - 主门→各房间中心 BFS 最短路径沿线叠加高斯热带（走廊人流）；
 * - 最终归一化至 0-1。
 */
export function generateOccupantHeat(floorPlan: FloorPlan): OccupantHeatResult {
  const { grid: cellGrid, gridW, gridH, cellSize } = rasterizeFloorPlan(floorPlan);
  const heat: number[][] = Array.from({ length: gridH }, () => new Array(gridW).fill(0));

  // 1) 房间功能底热
  for (const room of floorPlan.rooms) {
    const w = ROOM_ACTIVITY_WEIGHTS[room.type] ?? 0.4;
    const x1 = Math.max(0, Math.floor(room.x / cellSize));
    const y1 = Math.max(0, Math.floor(room.y / cellSize));
    const x2 = Math.min(gridW - 1, Math.floor((room.x + room.width) / cellSize));
    const y2 = Math.min(gridH - 1, Math.floor((room.y + room.height) / cellSize));
    for (let gy = y1; gy <= y2; gy++) {
      for (let gx = x1; gx <= x2; gx++) {
        if (cellGrid[gy][gx] !== 'wall') heat[gy][gx] = Math.max(heat[gy][gx], w);
      }
    }
  }

  // 2) 入口热斑 + 走廊热带
  const start = mainDoorCell(floorPlan, cellGrid, gridW, gridH, cellSize);
  if (start) {
    depositGaussian(heat, gridW, gridH, start.x, start.y, ENTRANCE_WEIGHT, 4);
    for (const room of floorPlan.rooms) {
      const goal = roomCenterCell(room, cellGrid, gridW, gridH, cellSize);
      if (!goal) continue;
      const path = bfsPath(cellGrid, gridW, gridH, start, goal);
      if (!path) continue;
      // 走廊人流强度与目标房间活跃度挂钩（去卫生间的人少于去客厅的人）
      const corridorStrength = 0.35 + (ROOM_ACTIVITY_WEIGHTS[room.type] ?? 0.4) * 0.45;
      for (const p of path) depositGaussian(heat, gridW, gridH, p.x, p.y, corridorStrength, 2);
    }
  }

  // 3) 墙体清零 + 归一化
  let max = 0;
  for (let gy = 0; gy < gridH; gy++) {
    for (let gx = 0; gx < gridW; gx++) {
      if (cellGrid[gy][gx] === 'wall') heat[gy][gx] = 0;
      else if (heat[gy][gx] > max) max = heat[gy][gx];
    }
  }
  if (max > 0) {
    for (let gy = 0; gy < gridH; gy++) {
      for (let gx = 0; gx < gridW; gx++) heat[gy][gx] = heat[gy][gx] / max;
    }
  }

  return { grid: heat, rows: gridH, cols: gridW, cellSize };
}

// ═══════════════════════════════════════
// 顾客动线
// ═══════════════════════════════════════

/** 门店顾客目标房间类型（按到访优先级排序，收银区殿后成主动线终点） */
const CUSTOMER_TARGET_TYPES: FloorPlanRoomType[] = ['hall', 'booth', 'rest', 'cashier'];

/**
 * 生成顾客动线路径（QiFlowPath 兼容结构，可直接喂给粒子渲染）：
 * 入口→各展示/包厢/休息区→收银区；BFS 最短路径，墙为障碍。
 * 住宅户型（无门店房间类型）降级为 入口→客厅/餐厅。
 */
export function generateCustomerFlowPaths(floorPlan: FloorPlan): QiFlowPath[] {
  const { grid: cellGrid, gridW, gridH, cellSize } = rasterizeFloorPlan(floorPlan);
  const start = mainDoorCell(floorPlan, cellGrid, gridW, gridH, cellSize);
  if (!start) return [];

  let targets = floorPlan.rooms.filter(r => CUSTOMER_TARGET_TYPES.includes(r.type));
  if (targets.length === 0) {
    targets = floorPlan.rooms.filter(r => r.type === 'living' || r.type === 'dining');
  }
  // 收银区动线为主路径，其余按类型优先级排序
  targets = [...targets].sort(
    (a, b) => CUSTOMER_TARGET_TYPES.indexOf(a.type) - CUSTOMER_TARGET_TYPES.indexOf(b.type)
  );

  const paths: QiFlowPath[] = [];
  for (const room of targets) {
    const goal = roomCenterCell(room, cellGrid, gridW, gridH, cellSize);
    if (!goal) continue;
    const cellPath = bfsPath(cellGrid, gridW, gridH, start, goal);
    if (!cellPath || cellPath.length < 2) continue;

    const points = cellPath.map(p => ({
      x: p.x * cellSize + cellSize / 2,
      y: p.y * cellSize + cellSize / 2,
      z: 0,
    }));
    const n = points.length;
    // 入口快、深处慢；强度与目标房间活跃度一致
    const targetW = ROOM_ACTIVITY_WEIGHTS[room.type] ?? 0.5;
    const speeds = points.map((_, i) => 0.9 - 0.4 * (i / Math.max(1, n - 1)));
    const intensities = points.map(() => targetW);
    paths.push({
      points,
      speeds,
      intensities,
      type: room.type === 'cashier' ? 'main' : 'branch',
    });
  }
  return paths;
}

// ═══════════════════════════════════════
// 网格辅助（BFS / 高斯叠加 / 定位）
// ═══════════════════════════════════════

interface Cell { x: number; y: number }

function isPassable(c: CellType): boolean {
  return c !== 'wall' && c !== 'water';
}

/** 主门所在网格坐标（不可通行时向邻域找最近可通行格） */
function mainDoorCell(
  floorPlan: FloorPlan, grid: CellType[][],
  gridW: number, gridH: number, cellSize: number
): Cell | null {
  const door = floorPlan.doors.find(d => d.isMain) || floorPlan.doors[0];
  if (!door) return null;
  const gx = Math.min(gridW - 1, Math.max(0, Math.floor((door.x + door.width / 2) / cellSize)));
  const gy = Math.min(gridH - 1, Math.max(0, Math.floor((door.y + door.height / 2) / cellSize)));
  return nearestPassable(grid, gridW, gridH, gx, gy);
}

/** 房间中心网格坐标（落在墙上时向邻域找最近可通行格） */
function roomCenterCell(
  room: FloorPlanRoom, grid: CellType[][],
  gridW: number, gridH: number, cellSize: number
): Cell | null {
  const gx = Math.min(gridW - 1, Math.max(0, Math.floor((room.x + room.width / 2) / cellSize)));
  const gy = Math.min(gridH - 1, Math.max(0, Math.floor((room.y + room.height / 2) / cellSize)));
  return nearestPassable(grid, gridW, gridH, gx, gy);
}

/** 从 (gx,gy) 螺旋扩环找最近可通行格（半径上限 5 格） */
function nearestPassable(
  grid: CellType[][], gridW: number, gridH: number, gx: number, gy: number
): Cell | null {
  if (isPassable(grid[gy][gx])) return { x: gx, y: gy };
  for (let r = 1; r <= 5; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = gx + dx, ny = gy + dy;
        if (nx < 0 || nx >= gridW || ny < 0 || ny >= gridH) continue;
        if (isPassable(grid[ny][nx])) return { x: nx, y: ny };
      }
    }
  }
  return null;
}

/** 4 邻接 BFS 最短路径（含起终点）；不可达返回 null */
function bfsPath(
  grid: CellType[][], gridW: number, gridH: number,
  start: Cell, goal: Cell
): Cell[] | null {
  if (start.x === goal.x && start.y === goal.y) return [start];
  const prev = new Int32Array(gridW * gridH).fill(-2); // -2 未访问，-1 起点
  const idx = (x: number, y: number) => y * gridW + x;
  const queue: Cell[] = [start];
  prev[idx(start.x, start.y)] = -1;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.x === goal.x && cur.y === goal.y) {
      // 回溯
      const path: Cell[] = [];
      let ci = idx(cur.x, cur.y);
      let c: Cell | null = cur;
      while (c) {
        path.push(c);
        const p = prev[ci];
        if (p < 0) break;
        c = { x: p % gridW, y: Math.floor(p / gridW) };
        ci = p;
      }
      return path.reverse();
    }
    for (const [dx, dy] of dirs) {
      const nx = cur.x + dx, ny = cur.y + dy;
      if (nx < 0 || nx >= gridW || ny < 0 || ny >= gridH) continue;
      const ni = idx(nx, ny);
      if (prev[ni] !== -2) continue;
      if (!isPassable(grid[ny][nx])) continue;
      prev[ni] = idx(cur.x, cur.y);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/** 以 (cx,cy) 为中心叠加高斯热斑（radius 格，σ=radius/2），取 max 而非累加防爆表 */
function depositGaussian(
  heat: number[][], gridW: number, gridH: number,
  cx: number, cy: number, peak: number, radius: number
): void {
  const sigma = Math.max(0.8, radius / 2);
  const twoSigma2 = 2 * sigma * sigma;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const gx = cx + dx, gy = cy + dy;
      if (gx < 0 || gx >= gridW || gy < 0 || gy >= gridH) continue;
      const v = peak * Math.exp(-(dx * dx + dy * dy) / twoSigma2);
      if (v > heat[gy][gx]) heat[gy][gx] = v;
    }
  }
}
