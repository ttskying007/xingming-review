/**
 * CFD Overlay — 流体力学热力图叠加渲染
 *
 * 支持两种模式：
 * - wind: 风场流线动画（连续线条 + 速度颜色编码）
 * - light: 光场照度热力图（双线性插值 + 冷暖色带）
 * - combined: 两者叠加
 */

import type { FloorPlan } from '../../engine/fengshui/yang/floorplan_models';
import type { QiFlowResult } from '../../engine/fengshui/yang/qi_flow_physics';
import { inferInteriorOpenings } from '../../engine/fengshui/yang/qi_flow_physics';

// ═══════════════════════════════════════
// 数据类型
// ═══════════════════════════════════════

export interface WindStreamline {
  points: { x: number; y: number }[];
  velocity: number; // 0-1 归一化速度
}

export interface LightCell {
  row: number;
  col: number;
  lux: number; // 照度值 0-2000
}

export interface CFDData {
  wind?: {
    streamlines: WindStreamline[];
    /** 归一化基准（恒 1，色标/图例分母；B3321 保留向后兼容） */
    maxVelocity: number;
    /** B3321：实际最大流线速度（=max(streamlines.velocity)，供 UI 诚实展示峰值） */
    actualMaxVelocity: number;
    direction: number; // 角度
  };
  light?: {
    cells: LightCell[];
    gridRows: number;
    gridCols: number;
    maxLux: number;
  };
}

// ═══════════════════════════════════════
// 颜色映射
// ═══════════════════════════════════════

/** 风速颜色：蓝(低) → 绿 → 黄 → 红(高) */
function windColor(velocity: number, alpha: number = 0.7): string {
  const v = Math.max(0, Math.min(1, velocity));
  let r: number, g: number, b: number;
  if (v < 0.25) {
    const t = v / 0.25;
    r = 0; g = Math.round(100 * t); b = Math.round(200 + 55 * t);
  } else if (v < 0.5) {
    const t = (v - 0.25) / 0.25;
    r = 0; g = Math.round(100 + 155 * t); b = Math.round(255 - 155 * t);
  } else if (v < 0.75) {
    const t = (v - 0.5) / 0.25;
    r = Math.round(255 * t); g = 255; b = 0;
  } else {
    const t = (v - 0.75) / 0.25;
    r = 255; g = Math.round(255 - 200 * t); b = 0;
  }
  return `rgba(${r},${g},${b},${alpha})`;
}

/** 照度颜色：深蓝(暗) → 青 → 绿 → 黄 → 白(亮) */
function lightColor(lux: number, maxLux: number, alpha: number = 0.4): string {
  const v = Math.max(0, Math.min(1, lux / maxLux));
  let r: number, g: number, b: number;
  if (v < 0.2) {
    const t = v / 0.2;
    r = 0; g = 0; b = Math.round(80 + 80 * t);
  } else if (v < 0.4) {
    const t = (v - 0.2) / 0.2;
    r = 0; g = Math.round(120 * t); b = Math.round(160 - 60 * t);
  } else if (v < 0.6) {
    const t = (v - 0.4) / 0.2;
    r = 0; g = Math.round(120 + 100 * t); b = Math.round(100 - 100 * t);
  } else if (v < 0.8) {
    const t = (v - 0.6) / 0.2;
    r = Math.round(255 * t); g = Math.round(220 + 35 * t); b = 0;
  } else {
    const t = (v - 0.8) / 0.2;
    r = 255; g = 255; b = Math.round(200 * t);
  }
  return `rgba(${r},${g},${b},${alpha})`;
}

// ═══════════════════════════════════════
// CFD 数据生成（基于户型和风水参数）
// ═══════════════════════════════════════

/** 根据户型和坐向生成 CFD 仿真数据 */
export function generateCFDData(
  floorPlan: FloorPlan,
  sitting: string,
  facing: string,
  latitude: number = 30
): CFDData {
  const { dimensions } = floorPlan;
  const W = dimensions.width;
  const H = dimensions.height;

  // ─── 数据归一化适配层 ───
  // 兼容嵌套坐标格式（door.position / room.polygon），统一转为扁平 x/y/width/height，
  // 避免自动店面等来源产生 NaN 光源坐标导致光场/风场失效
  type FlatRoom = { x: number; y: number; width: number; height: number; type?: string };
  type FlatDoor = { x: number; y: number; width: number; height: number; isMain?: boolean };
  const rooms: FlatRoom[] = (floorPlan.rooms ?? [])
    .map((r) => {
      const raw = r as unknown as FlatRoom & { polygon?: { x: number; y: number }[] };
      if (typeof raw.x !== 'number' && Array.isArray(raw.polygon) && raw.polygon.length > 0) {
        const xs = raw.polygon.map(p => p.x);
        const ys = raw.polygon.map(p => p.y);
        const minX = Math.min(...xs), minY = Math.min(...ys);
        return { ...raw, x: minX, y: minY, width: Math.max(...xs) - minX, height: Math.max(...ys) - minY };
      }
      return raw;
    })
    .filter(r => Number.isFinite(r.x) && Number.isFinite(r.width));
  const doors: FlatDoor[] = (floorPlan.doors ?? [])
    .map((d) => {
      const raw = d as unknown as FlatDoor & { position?: { x: number; y: number } };
      const dx = typeof raw.x === 'number' ? raw.x : raw.position?.x;
      const dy = typeof raw.y === 'number' ? raw.y : raw.position?.y;
      return { ...raw, x: dx ?? NaN, y: dy ?? NaN, width: raw.width ?? 1, height: raw.height ?? 0.3 };
    })
    .filter(d => Number.isFinite(d.x) && Number.isFinite(d.y));

  // ─── 风场生成 ───
  // 基于坐向确定主风向
  const dirMap: Record<string, number> = {
    '子': 180, '午': 0, '卯': 270, '酉': 90,
    '丑': 210, '寅': 240, '辰': 300, '巳': 330,
    '未': 30, '申': 60, '戌': 120, '亥': 150,
    '壬': 175, '癸': 185, '甲': 265, '乙': 275,
    '丙': 355, '丁': 5, '庚': 85, '辛': 95,
  };
  const windAngle = (dirMap[facing] ?? 0) * Math.PI / 180;

  // 生成流线（与 qi_flow_physics 引擎行为一致的静态退化版）：
  // 从 doors/windows 气口注入，沿 BFS 可达域传播到各房间，速度随 BFS 步数距离衰减。
  // 取代原随机撒点流线（qiFlowResult 缺失时的兜底视觉也正确：气从气口入、沿通道行）
  const streamlines: WindStreamline[] = [];
  {
    // 1) 粗粒度栅格：房间边界推断内墙，门/窗格打通为气口（兼容米制/像素制尺度）
    const cellSz = Math.max(Math.min(W, H) / 48, 1e-6);
    const gW = Math.max(8, Math.ceil(W / cellSz));
    const gH = Math.max(8, Math.ceil(H / cellSz));
    const wallGrid: boolean[] = new Array(gW * gH).fill(false);
    const gi = (x: number, y: number) => y * gW + x;
    const clampX = (v: number) => Math.min(gW - 1, Math.max(0, v));
    const clampY = (v: number) => Math.min(gH - 1, Math.max(0, v));
    // 外墙
    for (let x = 0; x < gW; x++) { wallGrid[gi(x, 0)] = true; wallGrid[gi(x, gH - 1)] = true; }
    for (let y = 0; y < gH; y++) { wallGrid[gi(0, y)] = true; wallGrid[gi(gW - 1, y)] = true; }
    // 内墙：房间边界
    for (const room of rooms) {
      const rx1 = clampX(Math.floor(room.x / cellSz)), ry1 = clampY(Math.floor(room.y / cellSz));
      const rx2 = clampX(Math.floor((room.x + room.width) / cellSz)), ry2 = clampY(Math.floor((room.y + room.height) / cellSz));
      for (let x = rx1; x <= rx2; x++) { wallGrid[gi(x, ry1)] = true; wallGrid[gi(x, ry2)] = true; }
      for (let y = ry1; y <= ry2; y++) { wallGrid[gi(rx1, y)] = true; wallGrid[gi(rx2, y)] = true; }
    }
    // 气口：门/窗格及其 3×3 邻域打通（门洞是通道不是墙）
    const inletCells: Array<{ x: number; y: number }> = [];
    const punchOpen = (px: number, py: number, registerInlet = true) => {
      const cx = clampX(Math.floor(px / cellSz)), cy = clampY(Math.floor(py / cellSz));
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = cx + dx, ny = cy + dy;
        if (nx > 0 && nx < gW - 1 && ny > 0 && ny < gH - 1) wallGrid[gi(nx, ny)] = false;
      }
      if (registerInlet) inletCells.push({ x: clampX(Math.max(1, Math.min(gW - 2, cx))), y: clampY(Math.max(1, Math.min(gH - 2, cy))) });
    };
    for (const door of doors) punchOpen(door.x + door.width / 2, door.y + door.height / 2);
    for (const win of floorPlan.windows ?? []) punchOpen(win.x + win.width / 2, win.y + win.height / 2);
    if (inletCells.length === 0) punchOpen(W / 2, 0); // 无门窗兜底：北墙中点虚拟气口
    // 推断内部门洞（与 qi_flow_physics 降级栅格同源）：只打通不注册进气，
    // 封闭房间 dist 不再为 -1，房间中心目标 + 远点采样自然覆盖全屋
    if (!floorPlan.walls || floorPlan.walls.length === 0) {
      for (const op of inferInteriorOpenings(rooms, doors, { width: W, height: H })) {
        punchOpen(op.x, op.y, false);
      }
    }

    // 2) 多源 BFS 可达域：dist = 到最近气口的步数，parent 供回溯成流线
    const dist = new Int32Array(gW * gH).fill(-1);
    const parent = new Int32Array(gW * gH).fill(-1);
    const queue: number[] = [];
    for (const c of inletCells) {
      const id = gi(c.x, c.y);
      if (dist[id] === -1 && !wallGrid[id]) { dist[id] = 0; queue.push(id); }
    }
    let qh = 0;
    const dirs4 = [1, -1, gW, -gW];
    while (qh < queue.length) {
      const cur = queue[qh++];
      const cx = cur % gW;
      for (const d of dirs4) {
        const nxt = cur + d;
        if (nxt < 0 || nxt >= gW * gH) continue;
        // 行环绕保护（左右移动不得跨行）
        if ((d === 1 && cx === gW - 1) || (d === -1 && cx === 0)) continue;
        if (dist[nxt] !== -1 || wallGrid[nxt]) continue;
        dist[nxt] = dist[cur] + 1;
        parent[nxt] = cur;
        queue.push(nxt);
      }
    }

    // 3) 流线 = 气口→目标格的 BFS 路径回溯；目标取各房间中心 + 可达域里的远点采样
    const targets: number[] = [];
    for (const room of rooms) {
      const cx = clampX(Math.floor((room.x + room.width / 2) / cellSz));
      const cy = clampY(Math.floor((room.y + room.height / 2) / cellSz));
      let id = gi(cx, cy);
      if (dist[id] === -1) { // 中心落墙时就近找可达格
        outer: for (let r = 1; r <= 3; r++) {
          for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
            const nx = clampX(cx + dx), ny = clampY(cy + dy);
            if (dist[gi(nx, ny)] !== -1) { id = gi(nx, ny); break outer; }
          }
        }
      }
      if (dist[id] !== -1 && dist[id] > 1) targets.push(id);
    }
    // 远点补采：可达域均匀抽样，保证走廊/拐角也有流线（上限 30 条）
    for (let id = 0; id < gW * gH && targets.length < 30; id += 37) {
      if (dist[id] > 6) targets.push(id);
    }

    for (const target of targets) {
      const cellPathRev: number[] = [];
      let cur = target;
      while (cur !== -1 && cellPathRev.length < gW * gH) {
        cellPathRev.push(cur);
        cur = parent[cur];
      }
      if (cellPathRev.length < 3) continue;
      cellPathRev.reverse(); // 气口→目标
      const points = cellPathRev.map(id2 => ({
        x: (id2 % gW) * cellSz + cellSz / 2,
        y: Math.floor(id2 / gW) * cellSz + cellSz / 2,
      }));
      // 距离衰减：越深入的房间风速越低（与引擎 decayFactor 语义一致）
      const velocity = Math.max(0.15, Math.pow(0.96, dist[target]));
      streamlines.push({ points, velocity });
    }
  }

  // ─── 光场生成（光源仅取气口：窗/阳台/门；沿气口朝内方向余弦衰减 + 墙体遮挡）───
  const gridRows = 12;
  const gridCols = Math.max(4, Math.round(gridRows * (W / H)));
  const cellW = W / gridCols;
  const cellH = H / gridRows;
  const cells: LightCell[] = [];
  let maxLux = 0;

  // 光源集合：窗户最强，阳台次之，门为弱光源（主门 > 次门）
  type LightSource = { x: number; y: number; strength: number };
  const sources: LightSource[] = [];
  for (const win of floorPlan.windows ?? []) {
    sources.push({ x: win.x + win.width / 2, y: win.y + win.height / 2, strength: 1000 });
  }
  const balconies = rooms.filter(r => r.type === 'balcony');
  for (const b of balconies) {
    sources.push({ x: b.x + b.width / 2, y: b.y + b.height / 2, strength: 700 });
  }
  for (const door of doors) {
    sources.push({ x: door.x + door.width / 2, y: door.y + door.height / 2, strength: door.isMain ? 600 : 300 });
  }
  // 无窗户型兜底：按外墙中点合成虚拟窗光源，保证光场必有产出（不再只有门口一点点）
  if ((floorPlan.windows ?? []).length === 0) {
    sources.push({ x: W / 2, y: 0, strength: 800 });
    sources.push({ x: 0, y: H / 2, strength: 800 });
    sources.push({ x: W, y: H / 2, strength: 800 });
  }

  // 遮挡墙段（真实墙体优先，缺省房间边界推断）
  type OccSeg = { x1: number; y1: number; x2: number; y2: number };
  let occWalls: OccSeg[];
  if (floorPlan.walls && floorPlan.walls.length > 0) {
    // 兼容 {start,end} 嵌套线段格式
    occWalls = floorPlan.walls.map(w => {
      const raw = w as unknown as OccSeg & { start?: { x: number; y: number }; end?: { x: number; y: number } };
      return {
        x1: raw.x1 ?? raw.start?.x ?? 0, y1: raw.y1 ?? raw.start?.y ?? 0,
        x2: raw.x2 ?? raw.end?.x ?? 0, y2: raw.y2 ?? raw.end?.y ?? 0,
      };
    });
  } else {
    occWalls = [];
    for (const r of rooms) {
      occWalls.push({ x1: r.x, y1: r.y, x2: r.x + r.width, y2: r.y });
      occWalls.push({ x1: r.x + r.width, y1: r.y, x2: r.x + r.width, y2: r.y + r.height });
      occWalls.push({ x1: r.x + r.width, y1: r.y + r.height, x2: r.x, y2: r.y + r.height });
      occWalls.push({ x1: r.x, y1: r.y + r.height, x2: r.x, y2: r.y });
    }
  }

  /** 线段穿越检测：t 参数避开两端（光源/网格中心贴墙不算遮挡） */
  const segmentsCross = (
    ax: number, ay: number, bx: number, by: number,
    cx: number, cy: number, dx: number, dy: number,
  ): boolean => {
    const d1x = bx - ax, d1y = by - ay, d2x = dx - cx, d2y = dy - cy;
    const denom = d1x * d2y - d1y * d2x;
    if (Math.abs(denom) < 1e-9) return false;
    const t = ((cx - ax) * d2y - (cy - ay) * d2x) / denom;
    const u = ((cx - ax) * d1y - (cy - ay) * d1x) / denom;
    return t > 0.04 && t < 0.96 && u >= 0 && u <= 1;
  };

  const cx0 = W / 2, cy0 = H / 2;
  for (let row = 0; row < gridRows; row++) {
    for (let col = 0; col < gridCols; col++) {
      const px = (col + 0.5) * cellW;
      const py = (row + 0.5) * cellH;

      let lux = 120; // 基础环境光

      for (const src of sources) {
        const ddx = px - src.x, ddy = py - src.y;
        const dist = Math.hypot(ddx, ddy);
        const falloff = Math.max(0, 1 - dist / (Math.max(W, H) * 0.85));
        if (falloff <= 0) continue;
        // 余弦衰减：气口朝内方向（指向户型中心）为主光轴
        let cos = 1;
        if (dist > 1) {
          const inx = cx0 - src.x, iny = cy0 - src.y;
          const inLen = Math.hypot(inx, iny) || 1;
          cos = Math.max(0.15, (ddx * inx + ddy * iny) / (dist * inLen));
        }
        let contrib = src.strength * falloff * cos;
        // 墙体遮挡：光源→网格中心连线穿墙 ×0.15
        let blocked = false;
        for (const wSeg of occWalls) {
          if (segmentsCross(src.x, src.y, px, py, wSeg.x1, wSeg.y1, wSeg.x2, wSeg.y2)) { blocked = true; break; }
        }
        if (blocked) contrib *= 0.15;
        // 穿阳台仅 ×0.7 透光衰减（光源自身在阳台内不计）
        for (const b of balconies) {
          if (src.x >= b.x && src.x <= b.x + b.width && src.y >= b.y && src.y <= b.y + b.height) continue;
          const mx = (src.x + px) / 2, my = (src.y + py) / 2;
          if (mx > b.x && mx < b.x + b.width && my > b.y && my < b.y + b.height) { contrib *= 0.7; break; }
        }
        lux += contrib;
      }

      // 卫生间/仓库照度降低（功能语义）
      for (const room of rooms) {
        if ((room.type === 'bathroom' || room.type === 'storage') &&
          px > room.x && px < room.x + room.width &&
          py > room.y && py < room.y + room.height) {
          lux *= 0.4;
        }
      }

      lux = Math.max(50, Math.min(1800, lux));
      maxLux = Math.max(maxLux, lux);
      cells.push({ row, col, lux });
    }
  }

  return {
    wind: {
      streamlines,
      maxVelocity: 1,
      // B3321：实测峰值（0.96^d 的最大值）——图例可如实展示，不再把归一化基准当峰值
      actualMaxVelocity: Math.round(Math.max(0, ...streamlines.map((x) => x.velocity)) * 1000) / 1000,
      direction: windAngle * 180 / Math.PI,
    },
    light: { cells, gridRows, gridCols, maxLux },
  };
}

// ═══════════════════════════════════════
// 渲染函数
// ═══════════════════════════════════════

export function renderCFDOverlay(
  ctx: CanvasRenderingContext2D,
  data: CFDData,
  floorPlan: FloorPlan,
  project: (x: number, y: number, z?: number) => [number, number],
  scale: number,
  canvasW: number,
  canvasH: number,
  mode: 'wind' | 'light' | 'combined' = 'combined',
  timeMs = 0,
) {
  ctx.clearRect(0, 0, canvasW, canvasH);

  // 光场热力图（底层）
  if ((mode === 'light' || mode === 'combined') && data.light) {
    renderLightField(ctx, data.light, floorPlan, project, scale);
  }

  // 风场流线（顶层，timeMs 驱动全部流线的流动动画）
  if ((mode === 'wind' || mode === 'combined') && data.wind) {
    renderWindField(ctx, data.wind, project, scale, timeMs);
  }
}

function renderLightField(
  ctx: CanvasRenderingContext2D,
  light: NonNullable<CFDData['light']>,
  floorPlan: FloorPlan,
  project: (x: number, y: number, z?: number) => [number, number],
  scale: number
) {
  const { cells, gridRows, gridCols, maxLux } = light;
  const W = floorPlan.dimensions.width;
  const H = floorPlan.dimensions.height;
  const cellW = W / gridCols;
  const cellH = H / gridRows;

  for (const cell of cells) {
    const worldX = cell.col * cellW;
    const worldY = cell.row * cellH;

    // 获取等轴测下的四个角点
    const [p1x, p1y] = project(worldX, worldY);
    const [p2x, p2y] = project(worldX + cellW, worldY);
    const [p3x, p3y] = project(worldX + cellW, worldY + cellH);
    const [p4x, p4y] = project(worldX, worldY + cellH);

    ctx.beginPath();
    ctx.moveTo(p1x, p1y);
    ctx.lineTo(p2x, p2y);
    ctx.lineTo(p3x, p3y);
    ctx.lineTo(p4x, p4y);
    ctx.closePath();

    ctx.fillStyle = lightColor(cell.lux, maxLux, 0.3);
    ctx.fill();
  }
}

function renderWindField(
  ctx: CanvasRenderingContext2D,
  wind: NonNullable<CFDData['wind']>,
  project: (x: number, y: number, z?: number) => [number, number],
  scale: number,
  timeMs = 0,
) {
  for (const streamline of wind.streamlines) {
    if (streamline.points.length < 2) continue;

    const color = windColor(streamline.velocity, 0.55);

    // 构建平滑路径（一次构建，底线+动画层各描一次）
    ctx.beginPath();
    const [sx, sy] = project(streamline.points[0].x, streamline.points[0].y);
    ctx.moveTo(sx, sy);

    // 使用贝塞尔曲线使流线更平滑
    for (let i = 1; i < streamline.points.length - 1; i++) {
      const [cx, cy] = project(streamline.points[i].x, streamline.points[i].y);
      const [nx, ny] = project(streamline.points[i + 1].x, streamline.points[i + 1].y);
      const midX = (cx + nx) / 2;
      const midY = (cy + ny) / 2;
      ctx.quadraticCurveTo(cx, cy, midX, midY);
    }

    // 最后一段
    const last = streamline.points[streamline.points.length - 1];
    const [lx, ly] = project(last.x, last.y);
    ctx.lineTo(lx, ly);

    // 底线（半透明常显，保证静止帧也能看清路径）
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.5 + streamline.velocity * 2;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 动画层：亮色虚线 dashOffset 随时间沿风向流动（风速越大流速越快）
    ctx.setLineDash([7, 9]);
    ctx.lineDashOffset = -((timeMs * (0.025 + streamline.velocity * 0.05)) % 16);
    ctx.strokeStyle = windColor(streamline.velocity, 0.95);
    ctx.lineWidth = 1 + streamline.velocity * 1.5;
    ctx.stroke();
    ctx.setLineDash([]);

    // 绘制箭头（流线末端，标明风向）
    if (streamline.points.length >= 2) {
      const p2 = streamline.points[streamline.points.length - 2];
      const [px, py] = project(p2.x, p2.y);
      const angle = Math.atan2(ly - py, lx - px);
      const arrowSize = 5 + streamline.velocity * 4;

      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(
        lx - arrowSize * Math.cos(angle - 0.4),
        ly - arrowSize * Math.sin(angle - 0.4)
      );
      ctx.moveTo(lx, ly);
      ctx.lineTo(
        lx - arrowSize * Math.cos(angle + 0.4),
        ly - arrowSize * Math.sin(angle + 0.4)
      );
      ctx.strokeStyle = windColor(streamline.velocity, 0.9);
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 沿流线前进的风粒子（每条流线 2 颗，直观展示风的运动方向）
    const n = streamline.points.length;
    for (let k = 0; k < 2; k++) {
      const t = (timeMs * (0.00025 + streamline.velocity * 0.0004) + k / 2) % 1;
      const p = streamline.points[Math.min(n - 1, Math.floor(t * n))];
      const [wx, wy] = project(p.x, p.y);
      ctx.beginPath();
      ctx.arc(wx, wy, 2 + streamline.velocity * 1.5, 0, Math.PI * 2);
      ctx.fillStyle = windColor(streamline.velocity, 0.9);
      ctx.fill();
    }
  }
}

// ═══════════════════════════════════
// QiFlowPath 流线动画（气场物理引擎结果取代随机风场流线）
// ═══════════════════════════════════

const QI_PATH_COLORS: Record<string, string> = {
  main: 'rgba(45,212,191,0.85)',   // 主脉青绿
  branch: 'rgba(96,165,250,0.75)', // 分支淡蓝（提亮，避免看似静止）
  eddy: 'rgba(192,132,252,0.6)',   // 涡流紫
  dead: 'rgba(148,163,184,0.35)',  // 死气灰
};

/**
 * 渲染气流路径流线动画 + 太极场呼吸环（每帧调用，timeMs 驱动 dashOffset/粒子/呼吸）
 */
export function renderQiFlowOverlay(
  ctx: CanvasRenderingContext2D,
  qiFlow: QiFlowResult,
  project: (x: number, y: number, z?: number) => [number, number],
  timeMs: number,
) {
  // ── 太极场：同心呼吸环（先画，位于流线下层） ──
  for (const field of qiFlow.taijiFields) {
    const breath = 1 + Math.sin(timeMs * 0.0018 + field.center.x * 0.01) * 0.08;
    const isDivision = field.separationType === 'division';
    for (const ring of field.rings) {
      const r = ring.radius * breath;
      const alpha = (0.08 + (ring.energy / 100) * 0.22) * (0.85 + Math.sin(timeMs * 0.0018) * 0.15);
      ctx.beginPath();
      for (let a = 0; a <= 24; a++) {
        const ang = (a / 24) * Math.PI * 2;
        const [px, py] = project(
          field.center.x + Math.cos(ang) * r,
          field.center.y + Math.sin(ang) * r,
        );
        if (a === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = isDivision
        ? `rgba(251,191,36,${alpha})`   // 分割太极：金
        : `rgba(125,211,252,${alpha})`; // 分隔/普通：天蓝
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }

  // ── 气流路径：虚线 dashOffset 流动 + 沿路径前进的粒子 ──
  for (const path of qiFlow.paths) {
    if (path.points.length < 2) continue;
    const color = QI_PATH_COLORS[path.type] || QI_PATH_COLORS.branch;

    ctx.beginPath();
    const [sx, sy] = project(path.points[0].x, path.points[0].y, path.points[0].z);
    ctx.moveTo(sx, sy);
    for (let i = 1; i < path.points.length - 1; i++) {
      const [cx, cy] = project(path.points[i].x, path.points[i].y, path.points[i].z);
      const [nx, ny] = project(path.points[i + 1].x, path.points[i + 1].y, path.points[i + 1].z);
      ctx.quadraticCurveTo(cx, cy, (cx + nx) / 2, (cy + ny) / 2);
    }
    const last = path.points[path.points.length - 1];
    const [lx, ly] = project(last.x, last.y, last.z);
    ctx.lineTo(lx, ly);
    ctx.strokeStyle = color;
    ctx.lineWidth = path.type === 'main' ? 2.2 : 1.7;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = -((timeMs * (path.type === 'main' ? 0.05 : 0.08)) % 18);
    ctx.stroke();
    ctx.setLineDash([]);

    // 末端风向箭头（死气路径除外：气尽于此无需指向）
    if (path.type !== 'dead' && path.points.length >= 2) {
      const prev = path.points[path.points.length - 2];
      const [ppx, ppy] = project(prev.x, prev.y, prev.z);
      const ang = Math.atan2(ly - ppy, lx - ppx);
      const asz = path.type === 'main' ? 8 : 6;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - asz * Math.cos(ang - 0.42), ly - asz * Math.sin(ang - 0.42));
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx - asz * Math.cos(ang + 0.42), ly - asz * Math.sin(ang + 0.42));
      ctx.strokeStyle = color;
      ctx.lineWidth = path.type === 'main' ? 2.2 : 1.7;
      ctx.stroke();
    }

    // 流动粒子：主脉 3 颗、分支/涡流 2 颗、死气 1 颗，沿点序列循环前进（遇水/出窗即尽）
    const n = path.points.length;
    const particleCount = path.type === 'main' ? 3 : path.type === 'dead' ? 1 : 2;
    const speed = path.type === 'main' ? 0.00035 : 0.0005;
    for (let k = 0; k < particleCount; k++) {
      const t = (timeMs * speed + k / particleCount) % 1;
      const idx = Math.min(n - 1, Math.floor(t * n));
      const p = path.points[idx];
      const [px, py] = project(p.x, p.y, p.z);
      const radius = path.type === 'main' ? 3 : 2.6;
      const fade = path.type === 'dead' ? 1 - t * 0.8 : 1; // 遇水止路径末端消散
      ctx.beginPath();
      ctx.arc(px, py, radius, 0, Math.PI * 2);
      ctx.fillStyle = color.replace(/[\d.]+\)$/, `${0.9 * fade})`);
      ctx.fill();
    }
  }

  // ── 涡流区：紫色脉动圆标记气滞 ──
  for (const eddy of qiFlow.eddyZones) {
    const pulse = 1 + Math.sin(timeMs * 0.003) * 0.15;
    const [ex, ey] = project(eddy.x, eddy.y);
    const [rx] = project(eddy.x + eddy.radius * pulse, eddy.y);
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(4, Math.abs(rx - ex)), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(192,132,252,${0.3 + Math.sin(timeMs * 0.003) * 0.15})`;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
