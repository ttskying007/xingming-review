/**
 * 室内气场模拟编排器（R2b）
 *
 * 串联三子系统：
 *  - FloorPlan → rasterizeFloorPlan 栅格 → Brinkman 阻尼场
 *  - QiInlet[] → 风场发射器 + 黏菌粒子发射源
 *  - 每步：注入风场源项 → 流体推进（不可压缩）→ 黏菌随速度场游走沉积
 *
 * 复用 qi_flow_physics.rasterizeFloorPlan（CellType 二维网格，cellSize=10px）。
 * 网格上限约 192²：超限时按比例下采样（这里 rasterize 天然 W/10、H/10，常见户型已在范围内）。
 */

import { rasterizeFloorPlan } from '../yang/qi_flow_physics';
import type { CellType } from '../yang/qi_flow_physics';
import type { FloorPlan } from '../yang/floorplan_models';
import { FluidSolver, meanAbsDivergence, idx } from './fluid_solver';
import { PhysarumField, DEFAULT_PHYSARUM_PARAMS } from './physarum_field';
import { applyWindEmitters } from './wind_field';
import type { WindEmitter } from './wind_field';
import { DEFAULT_QI_SIM_CONFIG } from './types';
import type { QiInlet, QiSimConfig, QiSimFrame, QiSimSummary, DampingField } from './types';

/** CellType → Brinkman 阻尼系数（0 自由 → 1 固壁） */
export function cellDamping(cell: CellType): number {
  switch (cell) {
    case 'wall': return 1.0;
    case 'water': return 0.7;   // 遇水则止：高阻尼令气流衰减
    case 'stairs': return 0.4;  // 拾阶而上：中阻尼
    case 'window': return 0.25; // 半通透
    case 'door': return 0.05;   // 基本贯通
    case 'empty':
    default: return 0.0;
  }
}

/** 由 FloorPlan 构建阻尼场与网格尺寸 */
export function buildDampingField(floorPlan: FloorPlan): {
  damping: DampingField;
  gridW: number;
  gridH: number;
  cellSize: number;
} {
  const { grid, gridW, gridH, cellSize } = rasterizeFloorPlan(floorPlan);
  const damping = new Float32Array(gridW * gridH);
  for (let y = 0; y < gridH; y++) {
    for (let x = 0; x < gridW; x++) {
      damping[idx(x, y, gridW)] = cellDamping(grid[y][x]);
    }
  }
  return { damping, gridW, gridH, cellSize };
}

/** QiInlet（像素坐标）→ 风场发射器（栅格坐标） */
export function inletToEmitter(inlet: QiInlet, cellSize: number, gridW: number, gridH: number): WindEmitter {
  const gx = Math.min(Math.max(Math.round(inlet.x / cellSize), 0), gridW - 1);
  const gy = Math.min(Math.max(Math.round(inlet.y / cellSize), 0), gridH - 1);
  // 扩散角映射为涡旋消散强度（张角越大越发散）
  const vortexDecay = Math.min(1, inlet.diffusionAngle / 90) * 0.6;
  // 体积流率：开口尺寸越大 → 发射越宽越强（门 90×210 vs 窗 120×120；用户要求门窗通风明显）
  const sizeFactor = inlet.sizePx
    ? Math.min(2.2, Math.max(0.6, (inlet.sizePx.width * inlet.sizePx.height) / 9000))
    : 1;
  // 发射宽度按能量强度 × 尺寸系数估算 2-16 格（大窗大开门→宽气流）
  const width = Math.round((2 + inlet.energy * 6) * sizeFactor);
  return {
    gx, gy,
    direction: inlet.direction,
    width,
    speed: Math.min(1.2, inlet.speed * (0.8 + sizeFactor * 0.5)),
    vortexDecay,
    isOutlet: inlet.isOutlet,
  };
}

/**
 * 从 FloorPlan 门窗自动预置气口：门=进气口（朝室内），窗=出气口。
 * 朝向按门窗 direction（north/south/east/west）映射地理角，缺省朝户型中心。
 */
export function presetInletsFromFloorPlan(floorPlan: FloorPlan): QiInlet[] {
  const inlets: QiInlet[] = [];
  const cx = floorPlan.dimensions.width / 2;
  const cy = floorPlan.dimensions.height / 2;
  const dirToDeg: Record<string, number> = { north: 180, south: 0, east: 270, west: 90 };
  (floorPlan.doors || []).forEach((d, k) => {
    // 门朝向室内：door.direction 指开口所在墙的外法向，进气方向取其反向（指向中心）
    const px = d.x + (d.width || 0) / 2;
    const py = d.y + (d.height || 0) / 2;
    const toCenter = (Math.atan2(-(cy - py), cx - px) * 180) / Math.PI; // 地理角
    const dir = Number.isFinite(dirToDeg[d.direction]) ? dirToDeg[d.direction] : (90 - toCenter + 360) % 360;
    inlets.push({
      id: `door-${k}`, x: px, y: py, direction: dir,
      diffusionAngle: 35, speed: d.isMain ? 1 : 0.7, energy: d.isMain ? 1 : 0.6, halfLife: 5,
      isOutlet: false, source: 'door', enabled: true,
      sizePx: { width: d.width || 90, height: d.height || 210 },
    });
  });
  (floorPlan.windows || []).forEach((w, k) => {
    const px = w.x + (w.width || 0) / 2;
    const py = w.y + (w.height || 0) / 2;
    const toCenter = (90 - (Math.atan2(-(cy - py), cx - px) * 180) / Math.PI + 360) % 360;
    inlets.push({
      id: `win-${k}`, x: px, y: py, direction: toCenter,
      diffusionAngle: 25, speed: 0.4, energy: 0.3, halfLife: 3,
      isOutlet: true, source: 'window', enabled: true,
      sizePx: { width: w.width || 120, height: w.height || 120 },
    });
  });
  return inlets;
}

/**
 * 房间气候源推导（外煞补全配套：灶/卫生间接入气场模拟）
 *
 * - 厨房（kitchen）房间中心 → 热源标记（isOutlet=false、低能量上升气流，
 *   direction 固定 0 表"向上对流"，仅作可视化与弱扰动源）
 * - 卫生间（bathroom/toilet）房间中心 → 污浊出气口（isOutlet=true，弱下沉场）
 * - 灶台家具（stove）与鱼缸（aquarium）已由 rasterizeFloorPlan 处理
 *   （aquarium→water 格、高柜→wall），此处不重复。
 *
 * 纯函数可单测；返回 source:'manual' 的 QiInlet 列表，由视图层并入预设气口。
 */
export function deriveRoomClimateInlets(floorPlan: FloorPlan): QiInlet[] {
  const out: QiInlet[] = [];
  for (const r of floorPlan.rooms || []) {
    if (r.type === 'kitchen') {
      out.push({
        id: `climate-kitchen-${r.id}`,
        x: r.x + r.width / 2, y: r.y + r.height / 2,
        direction: 0, diffusionAngle: 30, speed: 0.35, energy: 0.4, halfLife: 2,
        isOutlet: false, source: 'manual', enabled: true,
      });
    } else if (r.type === 'bathroom' || r.type === 'toilet') {
      out.push({
        id: `climate-wet-${r.id}`,
        x: r.x + r.width / 2, y: r.y + r.height / 2,
        direction: 0, diffusionAngle: 25, speed: 0.3, energy: 0.3, halfLife: 2,
        isOutlet: true, source: 'manual', enabled: true,
      });
    }
  }
  return out;
}

/** 房间类型是否为湿污区（供可视化着色） */
export function isWetRoom(type: string): boolean {
  return type === 'bathroom' || type === 'toilet';
}

/** 房间类型是否为热源区（厨房/灶） */
export function isHeatRoom(type: string): boolean {
  return type === 'kitchen';
}

/**
 * 气场模拟实例：持有流体+黏菌两子系统，逐帧推进。
 */
export class QiSimulation {
  readonly config: QiSimConfig;
  readonly fluid: FluidSolver;
  readonly physarum: PhysarumField;
  private emitters: WindEmitter[];
  private inlets: QiInlet[];
  private cellSize: number;
  private stepCount = 0;

  constructor(floorPlan: FloorPlan, inlets: QiInlet[], overrides: Partial<QiSimConfig> = {}) {
    const { damping, gridW, gridH, cellSize } = buildDampingField(floorPlan);
    this.cellSize = cellSize;
    this.config = {
      ...DEFAULT_QI_SIM_CONFIG,
      gridW, gridH, cellSize,
      ...overrides,
    };
    this.inlets = inlets.filter(i => i.enabled !== false);
    this.fluid = new FluidSolver(this.config, damping);
    this.physarum = new PhysarumField(
      { ...DEFAULT_PHYSARUM_PARAMS, gridW, gridH, dt: this.config.dt, diffusion: this.config.pheromoneDiffusion },
      damping,
    );
    this.emitters = this.inlets.map(i => inletToEmitter(i, cellSize, gridW, gridH));
  }

  /** 增量更新气口（调参/增删不重建场，保留已扩散的气流与信息素） */
  updateInlets(inlets: QiInlet[]): void {
    this.inlets = inlets.filter(i => i.enabled !== false);
    this.emitters = this.inlets.map(i => inletToEmitter(i, this.cellSize, this.config.gridW, this.config.gridH));
  }

  /** 推进一步 */
  step(): void {
    // 1. 风场源项注入
    applyWindEmitters(this.fluid, this.emitters);
    // 2. 流体推进
    this.fluid.step();
    // 3. 黏菌粒子发射（进气口，按能量强度控制发射数）
    const perInletBudget = Math.max(1, Math.floor(this.config.particleCount / 60));
    for (const inlet of this.inlets) {
      if (inlet.isOutlet) continue;
      const emitter = inletToEmitter(inlet, this.cellSize, this.config.gridW, this.config.gridH);
      const count = Math.max(1, Math.round(perInletBudget * inlet.energy));
      const headingRad = ((inlet.direction * Math.PI) / 180);
      // 地理角→栅格朝向：北(0,-1) => atan2(-cos, sin)
      const dir = Math.atan2(-Math.cos(headingRad), Math.sin(headingRad));
      const spread = (inlet.diffusionAngle * Math.PI) / 180;
      // 限制总粒子数
      if (this.physarum.agentCount < this.config.particleCount) {
        this.physarum.emit(emitter.gx, emitter.gy, dir, spread, count, inlet.halfLife);
      }
    }
    // 4. 黏菌随速度场游走
    this.physarum.step(this.fluid.u, this.fluid.v);
    this.stepCount++;
  }

  /** 当前帧（供渲染） */
  getFrame(): QiSimFrame {
    const speedRaw = this.fluid.speedField();
    // 归一化速度
    let smax = 1e-6;
    for (let i = 0; i < speedRaw.length; i++) if (speedRaw[i] > smax) smax = speedRaw[i];
    const speed = new Float32Array(speedRaw.length);
    for (let i = 0; i < speedRaw.length; i++) speed[i] = speedRaw[i] / smax;
    return {
      gridW: this.config.gridW,
      gridH: this.config.gridH,
      cellSize: this.config.cellSize,
      // 必须拷贝：帧对象会被 Worker postMessage transfer，若直接引用内部数组，
      // buffer 被 detach 后求解器将从第二帧起静默冻结（速度场全 NaN/0）
      u: this.fluid.u.slice(),
      v: this.fluid.v.slice(),
      speed,
      pheromone: this.physarum.normalized(),
      step: this.stepCount,
    };
  }

  /** 静态跑批 steps 步后输出诊断汇总（供分析/测试，不产帧动画） */
  runSummary(steps: number): QiSimSummary {
    for (let s = 0; s < steps; s++) this.step();
    const { gridW, gridH } = this.config;
    const meanDiv = meanAbsDivergence(this.fluid.u, this.fluid.v, gridW, gridH, this.fluid.damping);
    const pher = this.physarum.pheromone;
    let maxP = 0;
    const hotspots: Array<{ x: number; y: number; value: number }> = [];
    const speed = this.fluid.speedField();
    let dead = 0, total = 0;
    for (let y = 1; y < gridH - 1; y++) {
      for (let x = 1; x < gridW - 1; x++) {
        const i = idx(x, y, gridW);
        if (this.fluid.damping[i] > 0.5) continue;
        total++;
        if (speed[i] < 0.01) dead++;
        if (pher[i] > maxP) maxP = pher[i];
      }
    }
    // 取信息素前若干峰值
    const flat: Array<{ x: number; y: number; value: number }> = [];
    for (let y = 1; y < gridH - 1; y++) {
      for (let x = 1; x < gridW - 1; x++) {
        const v = pher[idx(x, y, gridW)];
        if (v > maxP * 0.6) flat.push({ x, y, value: v });
      }
    }
    flat.sort((a, b) => b.value - a.value);
    hotspots.push(...flat.slice(0, 8));
    return {
      meanDivergence: meanDiv,
      maxPheromone: maxP,
      hotspots,
      deadZoneRatio: total > 0 ? dead / total : 0,
    };
  }
}
