/**
 * 气流物理模型 v1.0 — "气是贴壁而行"视觉模拟引擎
 *
 * 实现风水气流的四大物理规则（视觉近似，非真实CFD）：
 * 1. 贴壁而行：气沿墙面行进，距墙<0.3m时吸附并沿墙法向偏转
 * 2. 拾阶而上：遇到高度差（楼梯/台阶）时气流上升
 * 3. 遇水则止：遇到水景/鱼缸区域时气流速度衰减至0并消散
 * 4. 从门入窗出：门为主进气口、窗为出气口的气流路径
 *
 * 输入：FloorPlan + 门窗位置 + 坐向
 * 输出：气流路径数组 + 每个房间的太极场能量分布
 *
 * 算法：简化 Lattice Boltzmann 视觉近似版
 */

import type { FloorPlan, FloorPlanRoom, DoorPosition } from './floorplan_models';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface QiFlowConfig {
  /** 网格分辨率（米），默认0.1 */
  gridResolution: number;
  /** 气流扩散角度（度），默认30 */
  diffusionAngle: number;
  /** 初始气流速度，默认1.0 */
  initialSpeed: number;
  /** 墙壁吸附距离（格子数），默认3 */
  wallAttractRange: number;
  /** 衰减系数（0-1），默认0.9985（保证气流可穿越2-3个房间后自然衰减） */
  decayFactor: number;
  /** 模拟迭代次数，默认200 */
  iterations: number;
  /** 逆时针偏置强度（0-1）：“气逆时针行”，每步给行进方向小幅左旋，默认0.12 */
  ccwBias: number;
}

export interface QiFlowPath {
  /** 路径点序列 [{x,y,z}] 单位：像素坐标 */
  points: Array<{ x: number; y: number; z: number }>;
  /** 每点的速度（0-1） */
  speeds: number[];
  /** 每点的能量强度（0-1） */
  intensities: number[];
  /** 路径类型 */
  type: 'main' | 'branch' | 'eddy' | 'dead';
}

export interface TaijiField {
  /** 房间ID */
  roomId: string;
  /** 能量中心点（像素坐标） */
  center: { x: number; y: number };
  /** 能量等级（0-100） */
  energy: number;
  /** 能量衰减环（内到外的半径和能量值） */
  rings: Array<{ radius: number; energy: number }>;
  /** 是否为太极分割（>180cm）或分隔（120-150cm） */
  separationType: 'division' | 'partition' | 'none';
}

/** 发布前体检：风场模拟性质明示文案（UI 结果卡/说明区复用） */
export const QI_FLOW_DISCLAIMER = '气流/风场为示意性模拟，非实测数据';

export interface QiFlowResult {
  /** 所有气流路径 */
  paths: QiFlowPath[];
  /** 每个房间的太极场 */
  taijiFields: TaijiField[];
  /** 涡流区域（气流循环的死角） */
  eddyZones: Array<{ x: number; y: number; radius: number; intensity: number }>;
  /** 气流死区（无气流到达的区域） */
  deadZones: Array<{ x: number; y: number; width: number; height: number }>;
  /** 整体气场评分 */
  overallScore: number;
  /** 诊断信息 */
  diagnostics: string[];
  /** 发布前体检：模拟性质明示（恒为 true，供 UI 展示免责声明） */
  simulated: boolean;
  /** 发布前体检：免责声明文案 */
  disclaimer: string;
}

/** 障碍物类型 */
export type CellType = 'empty' | 'wall' | 'door' | 'window' | 'water' | 'stairs';

// ═══════════════════════════════════════
// 默认配置
// ═══════════════════════════════════════

const DEFAULT_CONFIG: QiFlowConfig = {
  gridResolution: 0.1,
  diffusionAngle: 45,
  initialSpeed: 1.0,
  wallAttractRange: 3,
  // A3：衰减放缓至 0.997 + 迭代 300 步 → 气流扩散更远更均匀，避免风场只在门口
  decayFactor: 0.997,
  iterations: 300,
  ccwBias: 0.12,
};

// ═══════════════════════════════════════
// 主函数
// ═══════════════════════════════════════

/**
 * 计算户型气流分布
 * @param floorPlan 户型数据
 * @param sitting 坐山方位
 * @param facing 朝向方位
 * @param waterFeatures 水景位置（可选）
 * @param stairsPositions 楼梯位置（可选）
 * @param config 配置参数
 */
export function simulateQiFlow(
  floorPlan: FloorPlan,
  sitting: string,
  facing: string,
  waterFeatures: Array<{ x: number; y: number; radius: number }> = [],
  stairsPositions: Array<{ x: number; y: number; width: number; height: number }> = [],
  config: Partial<QiFlowConfig> = {}
): QiFlowResult {
  const cfg = { ...DEFAULT_CONFIG, ...config };
  const { width, height } = floorPlan.dimensions;
  
  // 构建障碍物网格
  const gridW = Math.ceil(width / 10); // 10px per cell for performance
  const gridH = Math.ceil(height / 10);
  const grid = buildObstacleGrid(floorPlan, waterFeatures, stairsPositions, gridW, gridH);
  
  // 识别进气口（门）和出气口（窗）
  const inlets = identifyInlets(floorPlan, facing);
  const outlets = identifyOutlets(floorPlan);
  
  // 模拟气流路径（第一遍：门入窗出）
  const paths = traceQiPaths(grid, gridW, gridH, inlets, outlets, cfg);

  // 第二遍反向模拟：窗为进气、门为出气（对流回风路径，"窗入门出"）
  const reverseInlets: FlowPort[] = outlets.map(o => ({
    x: o.x, y: o.y,
    direction: (o.direction + 180) % 360, // 窗口朝内进气
    strength: o.strength * 0.5,
    type: 'inlet' as const,
  }));
  const reverseOutlets: FlowPort[] = inlets.map(i => ({ ...i, type: 'outlet' as const }));
  const reversePaths = traceQiPaths(grid, gridW, gridH, reverseInlets, reverseOutlets, cfg)
    .map(p => ({ ...p, type: (p.type === 'main' ? 'branch' : p.type) as QiFlowPath['type'] }));
  paths.push(...reversePaths);

  // 走廊 BFS 引导：主门→各房间中心的最短可通行路径，
  // 保证每个连通房间都有流线（粒子追踪可能因反弹/偏转覆盖不到深处房间）
  paths.push(...generateCorridorGuidePaths(floorPlan, grid, gridW, gridH));
  
  // 计算太极场
  const taijiFields = computeTaijiFields(floorPlan, paths, grid, gridW, gridH);
  
  // 检测涡流区和死区
  const { eddyZones, deadZones } = detectFlowAnomalies(grid, gridW, gridH, paths, floorPlan);
  
  // 计算整体评分
  const overallScore = calculateOverallScore(paths, taijiFields, eddyZones, deadZones);
  
  // 生成诊断信息
  const diagnostics = generateDiagnostics(paths, taijiFields, eddyZones, deadZones, inlets, outlets);
  
  return { paths, taijiFields, eddyZones, deadZones, overallScore, diagnostics, simulated: true, disclaimer: QI_FLOW_DISCLAIMER };
}

// ═══════════════════════════════════════
// 障碍物网格构建
// ═══════════════════════════════════════

/**
 * 户型栅格化（导出供人气模型 occupant_activity 等模块复用）：
 * 返回墙体/门/窗/水/楼梯的 CellType 网格（每格 10px）及维度。
 */
export function rasterizeFloorPlan(
  floorPlan: FloorPlan,
  waterFeatures: Array<{ x: number; y: number; radius: number }> = [],
  stairsPositions: Array<{ x: number; y: number; width: number; height: number }> = [],
): { grid: CellType[][]; gridW: number; gridH: number; cellSize: number } {
  const gridW = Math.ceil(floorPlan.dimensions.width / 10);
  const gridH = Math.ceil(floorPlan.dimensions.height / 10);
  const grid = buildObstacleGrid(floorPlan, waterFeatures, stairsPositions, gridW, gridH);
  return { grid, gridW, gridH, cellSize: 10 };
}

function buildObstacleGrid(
  floorPlan: FloorPlan,
  waterFeatures: Array<{ x: number; y: number; radius: number }>,
  stairsPositions: Array<{ x: number; y: number; width: number; height: number }>,
  gridW: number, gridH: number
): CellType[][] {
  const grid: CellType[][] = Array.from({ length: gridH }, () =>
    Array.from({ length: gridW }, () => 'empty')
  );
  
  const w = floorPlan.dimensions.width;
  const h = floorPlan.dimensions.height;
  const cellSize = 10;
  
  // 绘制外墙
  for (let gx = 0; gx < gridW; gx++) {
    if (gx < gridW) { grid[0][gx] = 'wall'; grid[gridH - 1][gx] = 'wall'; }
  }
  for (let gy = 0; gy < gridH; gy++) {
    grid[gy][0] = 'wall'; grid[gy][gridW - 1] = 'wall';
  }
  
  // 真实墙体优先：墙线光栅化（含厚度）；无墙数据时降级为房间边界推断
  if (floorPlan.walls && floorPlan.walls.length > 0) {
    for (const wall of floorPlan.walls) {
      rasterizeWallSegment(grid, gridW, gridH, wall.x1, wall.y1, wall.x2, wall.y2, wall.thickness || 12, cellSize);
    }
  } else {
    // 降级：用房间边界推断内墙
    for (const room of floorPlan.rooms) {
      const rx1 = Math.floor(room.x / cellSize);
      const ry1 = Math.floor(room.y / cellSize);
      const rx2 = Math.floor((room.x + room.width) / cellSize);
      const ry2 = Math.floor((room.y + room.height) / cellSize);

      // 画房间边界
      for (let gx = rx1; gx <= rx2 && gx < gridW; gx++) {
        if (ry1 >= 0 && ry1 < gridH) grid[ry1][gx] = 'wall';
        if (ry2 >= 0 && ry2 < gridH) grid[ry2][gx] = 'wall';
      }
      for (let gy = ry1; gy <= ry2 && gy < gridH; gy++) {
        if (rx1 >= 0 && rx1 < gridW) grid[gy][rx1] = 'wall';
        if (rx2 >= 0 && rx2 < gridW) grid[gy][rx2] = 'wall';
      }
    }

    // 推断内部门洞：房间矩形封闭栅格会把气流锁在门口，
    // 按"门开向走道优先"在墙上打通 door 格（isPassableCell 已放行），BFS/粒子即全屋贯通
    const openings = inferInteriorOpenings(floorPlan.rooms, floorPlan.doors, floorPlan.dimensions);
    for (const op of openings) {
      const ox = Math.floor(op.x / cellSize);
      const oy = Math.floor(op.y / cellSize);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const gx = ox + dx, gy = oy + dy;
          if (gx > 0 && gx < gridW - 1 && gy > 0 && gy < gridH - 1) grid[gy][gx] = 'door';
        }
      }
    }
  }

  // 家具障碍：净高≥180cm 隔断气流视作墙，鱼缸视作水（遇水则止）
  for (const f of floorPlan.furniture || []) {
    const asWater = f.kind === 'aquarium';
    const asWall = (f.realHeightCm ?? 0) >= 180;
    if (!asWater && !asWall) continue;
    const fx1 = Math.floor(f.x / cellSize);
    const fy1 = Math.floor(f.y / cellSize);
    const fx2 = Math.ceil((f.x + f.width) / cellSize);
    const fy2 = Math.ceil((f.y + f.height) / cellSize);
    for (let gy = fy1; gy < fy2 && gy < gridH; gy++) {
      for (let gx = fx1; gx < fx2 && gx < gridW; gx++) {
        if (gx >= 0 && gy >= 0) grid[gy][gx] = asWater ? 'water' : 'wall';
      }
    }
  }
  
  // 标记门位置（B3：覆盖完整门矩形——原仅单行，厚墙/双格高门会留墙体封死开口）
  for (const door of floorPlan.doors) {
    const dx1 = Math.max(0, Math.floor(door.x / cellSize));
    const dy1 = Math.max(0, Math.floor(door.y / cellSize));
    const dx2 = Math.min(gridW, Math.ceil((door.x + Math.max(door.width, cellSize)) / cellSize));
    const dy2 = Math.min(gridH, Math.ceil((door.y + Math.max(door.height || cellSize, cellSize)) / cellSize));
    for (let gy = dy1; gy < dy2; gy++) {
      for (let gx = dx1; gx < dx2; gx++) {
        grid[gy][gx] = 'door';
      }
    }
  }

  // 标记窗户（出气口，打通所在墙体细胞）
  for (const win of floorPlan.windows || []) {
    const wx1 = Math.floor(win.x / cellSize);
    const wy1 = Math.floor(win.y / cellSize);
    const wx2 = Math.ceil((win.x + Math.max(win.width, cellSize)) / cellSize);
    const wy2 = Math.ceil((win.y + Math.max(win.height, cellSize)) / cellSize);
    for (let gy = wy1; gy < wy2 && gy < gridH; gy++) {
      for (let gx = wx1; gx < wx2 && gx < gridW; gx++) {
        if (gx >= 0 && gy >= 0) grid[gy][gx] = 'window';
      }
    }
  }
  
  // 标记水景
  for (const water of waterFeatures) {
    const cx = Math.floor(water.x / cellSize);
    const cy = Math.floor(water.y / cellSize);
    const r = Math.ceil(water.radius / cellSize);
    for (let gy = cy - r; gy <= cy + r; gy++) {
      for (let gx = cx - r; gx <= cx + r; gx++) {
        if (gx >= 0 && gx < gridW && gy >= 0 && gy < gridH) {
          const dist = Math.sqrt((gx - cx) ** 2 + (gy - cy) ** 2);
          if (dist <= r) grid[gy][gx] = 'water';
        }
      }
    }
  }
  
  // 标记楼梯
  for (const stairs of stairsPositions) {
    const sx1 = Math.floor(stairs.x / cellSize);
    const sy1 = Math.floor(stairs.y / cellSize);
    const sx2 = Math.ceil((stairs.x + stairs.width) / cellSize);
    const sy2 = Math.ceil((stairs.y + stairs.height) / cellSize);
    for (let gy = sy1; gy < sy2 && gy < gridH; gy++) {
      for (let gx = sx1; gx < sx2 && gx < gridW; gx++) {
        if (gx >= 0 && gy >= 0) grid[gy][gx] = 'stairs';
      }
    }
  }
  
  return grid;
}

// ═══════════════════════════════════════
// 内部开口推断（降级模式专用）
// ═══════════════════════════════════════

/** 推断出的内部开口（世界坐标，px） */
export interface InferredOpening { x: number; y: number; }

type RectLike = { x: number; y: number; width: number; height: number };

/**
 * 共享墙开口推断：无真实墙体数据时，房间矩形栅格化会把每个房间封成闭盒，
 * 气流 BFS/粒子永远进不了房间（风场只在门口）。本函数推断内部门洞位置：
 * 1. 房间边缘外侧紧邻自由空间（户型内非房间区域=走道）→ 在该边中点开口（门开向走道优先）；
 * 2. 无任何自由空间边的房间 → 与相邻房间的共享边中点开口；
 * 3. 真实 door 已落在附近的边不重复开口；外墙边不开口。
 * 纯函数，qi_flow_physics 栅格与 CFDOverlay 兜底流线共用。
 */
export function inferInteriorOpenings(
  rooms: RectLike[],
  doors: Array<{ x: number; y: number; width: number; height: number }>,
  dimensions: { width: number; height: number },
): InferredOpening[] {
  const { width: W, height: H } = dimensions;
  const probe = Math.max(12, Math.min(W, H) * 0.025); // 探测距离：略大于一格墙厚
  const openings: InferredOpening[] = [];

  const inAnyRoom = (px: number, py: number): boolean =>
    rooms.some(r => px > r.x + 1 && px < r.x + r.width - 1 && py > r.y + 1 && py < r.y + r.height - 1);
  const nearRealDoor = (px: number, py: number): boolean =>
    doors.some(d => Math.hypot(d.x + d.width / 2 - px, d.y + d.height / 2 - py) < Math.max(d.width, d.height, 60));

  // 1) 自由空间边：每房间最多开一口（边中点外侧在户型内且不属于任何房间）
  const hasOpening = new Set<number>();
  rooms.forEach((r, i) => {
    // [边中点x, 边中点y, 外侧探测x, 外侧探测y]，按 南/北/东/西 优先（住宅门多朝南）
    const edges: Array<[number, number, number, number]> = [
      [r.x + r.width / 2, r.y + r.height, r.x + r.width / 2, r.y + r.height + probe], // 南
      [r.x + r.width / 2, r.y, r.x + r.width / 2, r.y - probe],                       // 北
      [r.x + r.width, r.y + r.height / 2, r.x + r.width + probe, r.y + r.height / 2], // 东
      [r.x, r.y + r.height / 2, r.x - probe, r.y + r.height / 2],                     // 西
    ];
    for (const [mx, my, ox, oy] of edges) {
      if (ox <= probe || ox >= W - probe || oy <= probe || oy >= H - probe) continue; // 外墙边不开
      if (inAnyRoom(ox, oy)) continue; // 外侧是别的房间 → 留给共享墙逻辑
      hasOpening.add(i);
      if (!nearRealDoor(mx, my)) openings.push({ x: mx, y: my }); // 已有真门则不重复开
      break;
    }
  });

  // 2) 共享墙开口：无自由空间边的房间与相邻房间打通（每房间一口即可保证连通）
  const minOverlap = probe * 3;
  for (let i = 0; i < rooms.length; i++) {
    if (hasOpening.has(i)) continue;
    const a = rooms[i];
    for (let j = 0; j < rooms.length && !hasOpening.has(i); j++) {
      if (j === i) continue;
      const b = rooms[j];
      // 垂直共享边（a 与 b 左右相贴）
      const yLo = Math.max(a.y, b.y), yHi = Math.min(a.y + a.height, b.y + b.height);
      if (yHi - yLo >= minOverlap) {
        for (const edgeX of [
          Math.abs(a.x + a.width - b.x) <= probe ? (a.x + a.width + b.x) / 2 : null,
          Math.abs(b.x + b.width - a.x) <= probe ? (b.x + b.width + a.x) / 2 : null,
        ]) {
          if (edgeX === null) continue;
          const my = (yLo + yHi) / 2;
          if (!nearRealDoor(edgeX, my)) openings.push({ x: edgeX, y: my });
          hasOpening.add(i);
          break;
        }
      }
      if (hasOpening.has(i)) break;
      // 水平共享边（a 与 b 上下相贴）
      const xLo = Math.max(a.x, b.x), xHi = Math.min(a.x + a.width, b.x + b.width);
      if (xHi - xLo >= minOverlap) {
        for (const edgeY of [
          Math.abs(a.y + a.height - b.y) <= probe ? (a.y + a.height + b.y) / 2 : null,
          Math.abs(b.y + b.height - a.y) <= probe ? (b.y + b.height + a.y) / 2 : null,
        ]) {
          if (edgeY === null) continue;
          const mx = (xLo + xHi) / 2;
          if (!nearRealDoor(mx, edgeY)) openings.push({ x: mx, y: edgeY });
          hasOpening.add(i);
          break;
        }
      }
    }
  }
  return openings;
}

/** 墙线段光栅化：沿线段步进，按厚度膨胀为 wall 细胞 */
function rasterizeWallSegment(
  grid: CellType[][], gridW: number, gridH: number,
  x1: number, y1: number, x2: number, y2: number,
  thickness: number, cellSize: number
): void {
  const len = Math.hypot(x2 - x1, y2 - y1);
  const steps = Math.max(1, Math.ceil(len / (cellSize / 2)));
  const halfT = Math.max(0, Math.round(thickness / cellSize / 2));
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const cx = Math.floor((x1 + (x2 - x1) * t) / cellSize);
    const cy = Math.floor((y1 + (y2 - y1) * t) / cellSize);
    for (let dy = -halfT; dy <= halfT; dy++) {
      for (let dx = -halfT; dx <= halfT; dx++) {
        const gx = cx + dx, gy = cy + dy;
        if (gx >= 0 && gx < gridW && gy >= 0 && gy < gridH) grid[gy][gx] = 'wall';
      }
    }
  }
}

// ═══════════════════════════════════════
// 进出气口识别
// ═══════════════════════════════════════

interface FlowPort {
  x: number; y: number; // 网格坐标
  direction: number; // 角度（0=北, 90=东, 180=南, 270=西）
  strength: number; // 气流强度 0-1
  type: 'inlet' | 'outlet';
}

function identifyInlets(floorPlan: FloorPlan, facing: string): FlowPort[] {
  const cellSize = 10;
  const ports: FlowPort[] = [];
  
  // 主门是主要进气口
  const mainDoor = floorPlan.doors.find(d => d.isMain) || floorPlan.doors[0];
  if (mainDoor) {
    ports.push({
      x: Math.floor(mainDoor.x / cellSize),
      y: Math.floor(mainDoor.y / cellSize),
      direction: directionToAngle(mainDoor.direction),
      strength: 1.0,
      type: 'inlet',
    });
  }
  
  // 次要门为次要进气口
  for (const door of floorPlan.doors) {
    if (door === mainDoor) continue;
    ports.push({
      x: Math.floor(door.x / cellSize),
      y: Math.floor(door.y / cellSize),
      direction: directionToAngle(door.direction),
      strength: 0.5,
      type: 'inlet',
    });
  }

  // 窗户为次级进气口（自然通风对流；朝向按最近外墙推断，向内吹入）
  const { width, height } = floorPlan.dimensions;
  for (const win of floorPlan.windows || []) {
    const cx = win.x + win.width / 2;
    const cy = win.y + win.height / 2;
    const dists: Array<[number, number]> = [
      [cy, 180],           // 北墙窗 → 向南吹入
      [width - cx, 270],   // 东墙窗 → 向西吹入
      [height - cy, 0],    // 南墙窗 → 向北吹入
      [cx, 90],            // 西墙窗 → 向东吹入
    ];
    dists.sort((a, b) => a[0] - b[0]);
    ports.push({
      x: Math.floor(cx / cellSize),
      y: Math.floor(cy / cellSize),
      direction: dists[0][1],
      strength: 0.6,
      type: 'inlet',
    });
  }

  return ports;
}

function identifyOutlets(floorPlan: FloorPlan): FlowPort[] {
  const cellSize = 10;
  const ports: FlowPort[] = [];
  const { width, height } = floorPlan.dimensions;

  // 真实窗户优先：每扇窗为一个出气口，朝向按最近外墙推断
  if (floorPlan.windows && floorPlan.windows.length > 0) {
    for (const win of floorPlan.windows) {
      const cx = win.x + win.width / 2;
      const cy = win.y + win.height / 2;
      // 距四周边界最近的一侧即窗所在墙面朝向
      const dists: Array<[number, number]> = [
        [cy, 0],            // 北墙
        [width - cx, 90],   // 东墙
        [height - cy, 180], // 南墙
        [cx, 270],          // 西墙
      ];
      dists.sort((a, b) => a[0] - b[0]);
      ports.push({
        x: Math.floor(cx / cellSize),
        y: Math.floor(cy / cellSize),
        direction: dists[0][1],
        strength: 0.7,
        type: 'outlet',
      });
    }
    return ports;
  }

  // 降级：在外墙中点放置虚拟窗口
  const wallMidpoints = [
    { x: width / 2, y: 0, dir: 0 },       // 北墙中点
    { x: width, y: height / 2, dir: 90 },  // 东墙中点
    { x: width / 2, y: height, dir: 180 }, // 南墙中点
    { x: 0, y: height / 2, dir: 270 },     // 西墙中点
  ];
  
  for (const mp of wallMidpoints) {
    ports.push({
      x: Math.floor(mp.x / cellSize),
      y: Math.floor(mp.y / cellSize),
      direction: mp.dir,
      strength: 0.6,
      type: 'outlet',
    });
  }
  
  return ports;
}

function directionToAngle(dir: string): number {
  switch (dir) {
    case 'north': return 180; // 向南吹入
    case 'south': return 0;   // 向北吹入
    case 'east': return 270;  // 向西吹入
    case 'west': return 90;   // 向东吹入
    default: return 0;
  }
}

// ═══════════════════════════════════════
// 气流路径追踪（核心算法）
// ═══════════════════════════════════════

function traceQiPaths(
  grid: CellType[][], gridW: number, gridH: number,
  inlets: FlowPort[], outlets: FlowPort[],
  cfg: QiFlowConfig
): QiFlowPath[] {
  const paths: QiFlowPath[] = [];
  const cellSize = 10;
  // 射线预算：气口多（门+窗）时降低单口射线数并封顶总路径数，防止路径爆炸掉帧
  const MAX_PATHS = 60;
  const lowBudget = inlets.length > 6;

  for (const inlet of inlets) {
    if (paths.length >= MAX_PATHS) break;
    // 从每个进气口发射多条粒子路径
    const numRays = inlet.strength > 0.8 ? (lowBudget ? 4 : 8) : (lowBudget ? 3 : 4);
    const baseAngle = inlet.direction;
    const spread = cfg.diffusionAngle;
    
    for (let r = 0; r < numRays; r++) {
      if (paths.length >= MAX_PATHS) break;
      const angleOffset = (r / (numRays - 1) - 0.5) * spread;
      const angle = (baseAngle + angleOffset) * Math.PI / 180;
      
      const path = traceSinglePath(
        grid, gridW, gridH,
        inlet.x, inlet.y, angle,
        inlet.strength * cfg.initialSpeed,
        cfg, cellSize
      );
      
      if (path.points.length > 3) {
        paths.push(path);
      }
    }
  }
  
  return paths;
}

// ═══════════════════════════════════
// 走廊 BFS 引导路径（主门→各房间中心）
// ═══════════════════════════════════

function isPassableCell(c: CellType): boolean {
  return c !== 'wall' && c !== 'water';
}

/** 从 (gx,gy) 螺旋扩环找最近可通行格（半径上限 5 格） */
function nearestPassableCell(
  grid: CellType[][], gridW: number, gridH: number, gx: number, gy: number
): { x: number; y: number } | null {
  gx = Math.min(gridW - 1, Math.max(0, gx));
  gy = Math.min(gridH - 1, Math.max(0, gy));
  if (isPassableCell(grid[gy][gx])) return { x: gx, y: gy };
  for (let r = 1; r <= 5; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const nx = gx + dx, ny = gy + dy;
        if (nx < 0 || nx >= gridW || ny < 0 || ny >= gridH) continue;
        if (isPassableCell(grid[ny][nx])) return { x: nx, y: ny };
      }
    }
  }
  return null;
}

/** 4 邻接 BFS 最短路径（含起终点）；不可达返回 null */
function bfsCellPath(
  grid: CellType[][], gridW: number, gridH: number,
  start: { x: number; y: number }, goal: { x: number; y: number }
): Array<{ x: number; y: number }> | null {
  if (start.x === goal.x && start.y === goal.y) return [start];
  const prev = new Int32Array(gridW * gridH).fill(-2); // -2 未访问，-1 起点
  const idx = (x: number, y: number) => y * gridW + x;
  const queue: Array<{ x: number; y: number }> = [start];
  prev[idx(start.x, start.y)] = -1;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.x === goal.x && cur.y === goal.y) {
      const path: Array<{ x: number; y: number }> = [];
      let ci = idx(cur.x, cur.y);
      let c: { x: number; y: number } | null = cur;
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
      if (prev[idx(nx, ny)] !== -2) continue;
      if (!isPassableCell(grid[ny][nx])) continue;
      prev[idx(nx, ny)] = idx(cur.x, cur.y);
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

/**
 * 走廊引导流线：主门→各房间中心的 BFS 最短路径，转为 branch 型 QiFlowPath。
 * intensities 按 BFS 步数指数衰减（0.95^step，下限 0.08 保证末端仍可见），
 * 保证每个连通房间都有沿通道行进且逐步衰减的流线。
 */
function generateCorridorGuidePaths(
  floorPlan: FloorPlan,
  grid: CellType[][], gridW: number, gridH: number,
): QiFlowPath[] {
  const cellSize = 10;
  // 多源起点：主门优先，次门补充（某些房间可能离次门更近或仅与次门连通）
  const doorsSorted = [...floorPlan.doors].sort((a, b) => (b.isMain ? 1 : 0) - (a.isMain ? 1 : 0));
  const starts: Array<{ x: number; y: number }> = [];
  for (const door of doorsSorted) {
    const s = nearestPassableCell(
      grid, gridW, gridH,
      Math.floor((door.x + door.width / 2) / cellSize),
      Math.floor((door.y + door.height / 2) / cellSize),
    );
    if (s) starts.push(s);
  }
  if (starts.length === 0) return [];

  const paths: QiFlowPath[] = [];
  for (const room of floorPlan.rooms) {
    const goal = nearestPassableCell(
      grid, gridW, gridH,
      Math.floor((room.x + room.width / 2) / cellSize),
      Math.floor((room.y + room.height / 2) / cellSize),
    );
    if (!goal) continue;
    let cellPath: Array<{ x: number; y: number }> | null = null;
    for (const start of starts) {
      cellPath = bfsCellPath(grid, gridW, gridH, start, goal);
      if (cellPath && cellPath.length >= 3) break;
    }
    if (!cellPath || cellPath.length < 3) continue;

    const points = cellPath.map(p => ({
      x: p.x * cellSize + cellSize / 2,
      y: p.y * cellSize + cellSize / 2,
      z: 0.5,
    }));
    const intensities = cellPath.map((_, i) => Math.max(0.08, Math.pow(0.95, i)));
    const speeds = intensities.slice();
    paths.push({ points, speeds, intensities, type: 'branch' });
  }
  return paths;
}

function traceSinglePath(
  grid: CellType[][], gridW: number, gridH: number,
  startX: number, startY: number, angle: number,
  speed: number, cfg: QiFlowConfig, cellSize: number
): QiFlowPath {
  const points: Array<{ x: number; y: number; z: number }> = [];
  const speeds: number[] = [];
  const intensities: number[] = [];
  
  let x = startX;
  let y = startY;
  let z = 0.5; // 默认高度0.5m
  let vx = Math.sin(angle) * speed;
  let vy = -Math.cos(angle) * speed; // y轴向下
  let currentSpeed = speed;
  let pathType: QiFlowPath['type'] = 'main';
  
  for (let iter = 0; iter < cfg.iterations; iter++) {
    // 记录当前点
    points.push({ x: x * cellSize, y: y * cellSize, z });
    speeds.push(currentSpeed);
    intensities.push(currentSpeed / cfg.initialSpeed);
    
    // 计算下一步位置
    let nx = x + vx;
    let ny = y + vy;
    
    // 边界检查
    if (nx < 0 || nx >= gridW || ny < 0 || ny >= gridH) break;
    
    const cellX = Math.floor(nx);
    const cellY = Math.floor(ny);
    if (cellX < 0 || cellX >= gridW || cellY < 0 || cellY >= gridH) break;
    
    const cell = grid[cellY]?.[cellX];
    
    // 规则1：贴壁而行 - 检测附近墙壁并吸附
    const wallForce = computeWallAttraction(grid, gridW, gridH, x, y, cfg.wallAttractRange);
    vx += wallForce.fx * 0.3;
    vy += wallForce.fy * 0.3;

    // 规则5：气逆时针行 - 每步给行进方向小幅左旋（屏幕坐标 y 向下，左旋=视觉逆时针）
    if (cfg.ccwBias > 0) {
      const th = cfg.ccwBias * 0.06; // 0.12 → 每步约 0.41°，轻微倾向不破坏贴壁/绕障
      const cosT = Math.cos(th), sinT = Math.sin(th);
      const rvx2 = vx * cosT + vy * sinT;
      const rvy2 = -vx * sinT + vy * cosT;
      vx = rvx2;
      vy = rvy2;
    }
    
    // 规则2：遇墙反弹/沿墙偏转
    if (cell === 'wall') {
      // 找到反射方向（沿墙面行进）
      const reflection = reflectOffWall(grid, gridW, gridH, x, y, vx, vy);
      vx = reflection.vx;
      vy = reflection.vy;
      nx = x + vx;
      ny = y + vy;
      pathType = 'branch';
    }
    
    // 规则2补：门洞穿越——室内门是通道不是墙（非起点门），不反弹、轻微减速继续前行
    if (cell === 'door' && iter > 2) {
      currentSpeed *= 0.9;
    }

    // 规则3：遇水则止
    if (cell === 'water') {
      currentSpeed *= 0.3; // 急剧衰减
      if (currentSpeed < 0.05) {
        pathType = 'dead';
        break;
      }
    }

    // 规则4补：气至窗口即排出（门入窗出的终点）
    if (cell === 'window') {
      points.push({ x: nx * cellSize, y: ny * cellSize, z });
      speeds.push(currentSpeed);
      intensities.push(currentSpeed / cfg.initialSpeed);
      break;
    }
    
    // 规则4：拾阶而上
    if (cell === 'stairs') {
      z += 0.3; // 上升
    }
    
    // 速度衰减（停止阈值 0.008：原 0.02 会让流线在穿越第二个房间前即停）
    currentSpeed *= cfg.decayFactor;
    if (currentSpeed < 0.008) break;
    
    // 归一化速度方向
    const mag = Math.sqrt(vx * vx + vy * vy);
    if (mag > 0.001) {
      vx = (vx / mag) * currentSpeed;
      vy = (vy / mag) * currentSpeed;
    }
    
    x = nx;
    y = ny;
  }
  
  // 检测是否形成涡流
  if (points.length > 20) {
    const first = points[0];
    const last = points[points.length - 1];
    const dist = Math.sqrt((last.x - first.x) ** 2 + (last.y - first.y) ** 2);
    if (dist < 50) pathType = 'eddy';
  }
  
  return { points, speeds, intensities, type: pathType };
}

/**
 * 贴壁效应：计算墙壁对气流的吸引力
 * 当气流距墙壁在 attractRange 之内时，产生沿墙方向的吸引力
 */
function computeWallAttraction(
  grid: CellType[][], gridW: number, gridH: number,
  px: number, py: number, attractRange: number
): { fx: number; fy: number } {
  let fx = 0, fy = 0;
  const ix = Math.floor(px), iy = Math.floor(py);
  
  for (let dy = -attractRange; dy <= attractRange; dy++) {
    for (let dx = -attractRange; dx <= attractRange; dx++) {
      const nx = ix + dx, ny = iy + dy;
      if (nx < 0 || nx >= gridW || ny < 0 || ny >= gridH) continue;
      if (grid[ny][nx] !== 'wall') continue;
      
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < 0.5 || dist > attractRange) continue;
      
      // 沿墙切线方向施加力（而非朝向墙壁）
      // 切线方向 = 法向量旋转90度
      const normalX = dx / dist;
      const normalY = dy / dist;
      // 切线方向
      const tangentX = -normalY;
      const tangentY = normalX;
      
      const force = 0.1 / (dist * dist);
      fx += tangentX * force;
      fy += tangentY * force;
    }
  }
  
  return { fx, fy };
}

/**
 * 墙壁反射：气流遇墙后沿墙面偏转
 */
function reflectOffWall(
  grid: CellType[][], gridW: number, gridH: number,
  px: number, py: number, vx: number, vy: number
): { vx: number; vy: number } {
  const ix = Math.floor(px), iy = Math.floor(py);
  
  // 检测墙壁法向量
  let normalX = 0, normalY = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = ix + dx, ny = iy + dy;
      if (nx >= 0 && nx < gridW && ny >= 0 && ny < gridH && grid[ny][nx] === 'wall') {
        normalX -= dx;
        normalY -= dy;
      }
    }
  }
  
  const nMag = Math.sqrt(normalX * normalX + normalY * normalY);
  if (nMag < 0.001) return { vx: -vx, vy: -vy }; // 完全反弹
  
  normalX /= nMag;
  normalY /= nMag;
  
  // 反射公式: v' = v - 2(v·n)n
  const dot = vx * normalX + vy * normalY;
  let rvx = vx - 2 * dot * normalX;
  let rvy = vy - 2 * dot * normalY;
  
  // 增加沿墙分量（贴壁效应）
  const tangentX = -normalY;
  const tangentY = normalX;
  const tangentDot = vx * tangentX + vy * tangentY;
  rvx = rvx * 0.3 + tangentX * Math.abs(tangentDot) * 0.7;
  rvy = rvy * 0.3 + tangentY * Math.abs(tangentDot) * 0.7;
  
  return { vx: rvx, vy: rvy };
}

// ═══════════════════════════════════════
// 太极场计算
// ═══════════════════════════════════════

function computeTaijiFields(
  floorPlan: FloorPlan, paths: QiFlowPath[],
  grid: CellType[][], gridW: number, gridH: number
): TaijiField[] {
  const fields: TaijiField[] = [];
  
  for (const room of floorPlan.rooms) {
    const cx = room.x + room.width / 2;
    const cy = room.y + room.height / 2;
    const maxRadius = Math.min(room.width, room.height) / 2;
    
    // 统计经过此房间的气流能量
    let totalEnergy = 0;
    let pathCount = 0;
    
    for (const path of paths) {
      for (let i = 0; i < path.points.length; i++) {
        const p = path.points[i];
        if (p.x >= room.x && p.x <= room.x + room.width &&
            p.y >= room.y && p.y <= room.y + room.height) {
          totalEnergy += path.intensities[i];
          pathCount++;
        }
      }
    }
    
    const avgEnergy = pathCount > 0 ? Math.min(100, (totalEnergy / pathCount) * 100) : 10;
    
    // 生成同心环
    const ringCount = 4;
    const rings: TaijiField['rings'] = [];
    for (let i = 0; i < ringCount; i++) {
      const t = (i + 1) / ringCount;
      rings.push({
        radius: maxRadius * t,
        energy: avgEnergy * (1 - t * 0.6), // 由内向外衰减
      });
    }
    
    // 判断分割类型：优先用房间内家具/隔断的真实净高，无家具数据时沿用尺寸推断
    let separationType: TaijiField['separationType'] = 'none';
    const roomFurniture = (floorPlan.furniture || []).filter(f =>
      f.x + f.width > room.x && f.x < room.x + room.width &&
      f.y + f.height > room.y && f.y < room.y + room.height
    );
    const maxHeightCm = Math.max(0, ...roomFurniture.map(f => f.realHeightCm ?? 0));
    if (maxHeightCm >= 180) {
      separationType = 'division'; // 高隔断完全分割太极（独立气场）
    } else if (maxHeightCm >= 120) {
      separationType = 'partition'; // 半高隔断分隔太极（半独立）
    } else if (room.height >= 180 || room.width >= 180) {
      separationType = 'division';
    } else if (room.height >= 120 || room.width >= 120) {
      separationType = 'partition';
    }
    
    fields.push({
      roomId: room.id,
      center: { x: cx, y: cy },
      energy: avgEnergy,
      rings,
      separationType,
    });
  }
  
  return fields;
}

// ═══════════════════════════════════════
// 异常检测
// ═══════════════════════════════════════

function detectFlowAnomalies(
  grid: CellType[][], gridW: number, gridH: number,
  paths: QiFlowPath[], floorPlan: FloorPlan
): {
  eddyZones: Array<{ x: number; y: number; radius: number; intensity: number }>;
  deadZones: Array<{ x: number; y: number; width: number; height: number }>;
} {
  const cellSize = 10;
  
  // 标记所有被气流经过的区域
  const visited = new Uint8Array(gridW * gridH);
  for (const path of paths) {
    for (const p of path.points) {
      const gx = Math.floor(p.x / cellSize);
      const gy = Math.floor(p.y / cellSize);
      if (gx >= 0 && gx < gridW && gy >= 0 && gy < gridH) {
        visited[gy * gridW + gx] = 1;
      }
    }
  }
  
  // 涡流区域：eddy类型路径的中心
  const eddyZones: Array<{ x: number; y: number; radius: number; intensity: number }> = [];
  for (const path of paths) {
    if (path.type === 'eddy' && path.points.length > 0) {
      const avgX = path.points.reduce((s, p) => s + p.x, 0) / path.points.length;
      const avgY = path.points.reduce((s, p) => s + p.y, 0) / path.points.length;
      const maxDist = Math.max(...path.points.map(p =>
        Math.sqrt((p.x - avgX) ** 2 + (p.y - avgY) ** 2)
      ));
      eddyZones.push({ x: avgX, y: avgY, radius: maxDist, intensity: 0.7 });
    }
  }
  
  // 死区：房间内未被气流经过的大片区域
  const deadZones: Array<{ x: number; y: number; width: number; height: number }> = [];
  for (const room of floorPlan.rooms) {
    const rx1 = Math.floor(room.x / cellSize);
    const ry1 = Math.floor(room.y / cellSize);
    const rx2 = Math.ceil((room.x + room.width) / cellSize);
    const ry2 = Math.ceil((room.y + room.height) / cellSize);
    
    let unvisitedCount = 0;
    let totalCount = 0;
    for (let gy = ry1; gy < ry2 && gy < gridH; gy++) {
      for (let gx = rx1; gx < rx2 && gx < gridW; gx++) {
        if (gx >= 0 && gy >= 0 && grid[gy][gx] === 'empty') {
          totalCount++;
          if (!visited[gy * gridW + gx]) unvisitedCount++;
        }
      }
    }
    
    // 超过60%未被覆盖认为是死区
    if (totalCount > 0 && unvisitedCount / totalCount > 0.6) {
      deadZones.push({
        x: room.x, y: room.y, width: room.width, height: room.height,
      });
    }
  }
  
  return { eddyZones, deadZones };
}

// ═══════════════════════════════════════
// 评分与诊断
// ═══════════════════════════════════════

function calculateOverallScore(
  paths: QiFlowPath[], taijiFields: TaijiField[],
  eddyZones: Array<any>, deadZones: Array<any>
): number {
  let score = 60; // 基础分
  
  // 气流畅通度加分
  const mainPaths = paths.filter(p => p.type === 'main');
  score += Math.min(20, mainPaths.length * 3);
  
  // 太极场能量均衡加分
  if (taijiFields.length > 0) {
    const avgEnergy = taijiFields.reduce((s, f) => s + f.energy, 0) / taijiFields.length;
    const variance = taijiFields.reduce((s, f) => s + (f.energy - avgEnergy) ** 2, 0) / taijiFields.length;
    score += Math.max(0, 15 - variance / 100); // 方差越小越好
  }
  
  // 涡流扣分
  score -= eddyZones.length * 5;
  
  // 死区扣分
  score -= deadZones.length * 8;
  
  return Math.max(0, Math.min(100, Math.round(score)));
}

function generateDiagnostics(
  paths: QiFlowPath[], taijiFields: TaijiField[],
  eddyZones: Array<any>, deadZones: Array<any>,
  inlets: FlowPort[], outlets: FlowPort[]
): string[] {
  const diag: string[] = [];
  
  diag.push(`进气口: ${inlets.length}处 (主门+次要门)`);
  diag.push(`出气口: ${outlets.length}处 (窗户)`);
  diag.push(`气流路径: ${paths.length}条 (主路径${paths.filter(p => p.type === 'main').length})`);
  
  if (eddyZones.length > 0) {
    diag.push(`⚠️ 检测到${eddyZones.length}处气流涡旋（气滞区域）`);
  }
  if (deadZones.length > 0) {
    diag.push(`⚠️ 检测到${deadZones.length}处气流死角（需要改善通风）`);
  }
  
  const lowEnergyRooms = taijiFields.filter(f => f.energy < 30);
  if (lowEnergyRooms.length > 0) {
    diag.push(`⚠️ ${lowEnergyRooms.length}个房间能量不足（建议调整门窗位置）`);
  }
  
  return diag;
}
