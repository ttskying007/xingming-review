/**
 * 黏菌信息素场（Physarum）——能量粒子聚散/绕行/驻留模拟（R2b）
 *
 * 参考 Jones 2010《Characteristics of pattern formation in Physarum》：
 *  - 能量粒子（agent）从气口发射，携带朝向
 *  - sense：在前方三个传感器（左/中/右）采样信息素浓度
 *  - rotate：转向浓度最高的方向（趋化）
 *  - move：沿朝向前进，受流体速度场平流叠加
 *  - deposit：沿途沉积信息素
 *  - evaporate：信息素按半衰期指数挥发 + 扩散平滑
 *
 * 半衰期衰减：每步 decay = 0.5^(dt/halfLife)，即经过 halfLife 秒浓度减半。
 * 墙体格点信息素强制清零（气不入墙）。
 */

import { idx, bilerp } from './fluid_solver';
import type { DampingField } from './types';

/**
 * 指数半衰期衰减因子：给定步长 dt 与半衰期 halfLife，返回每步乘法衰减系数。
 * 经过 halfLife 秒后浓度恰好减半。纯函数，供测试半衰期曲线断言。
 */
export function halfLifeDecay(dt: number, halfLife: number): number {
  if (halfLife <= 0) return 0;
  return Math.pow(0.5, dt / halfLife);
}

interface Agent {
  x: number;
  y: number;
  /** 朝向弧度 */
  heading: number;
  /** 半衰期（秒），决定该粒子沉积信息素的挥发速度分组 */
  halfLife: number;
}

export interface PhysarumParams {
  gridW: number;
  gridH: number;
  /** 传感器距离（格） */
  sensorDistance: number;
  /** 传感器张角（弧度） */
  sensorAngle: number;
  /** 每步转向角（弧度） */
  turnAngle: number;
  /** 每步移动步长（格） */
  stepSize: number;
  /** 沉积量 */
  depositAmount: number;
  /** 扩散率（0-1） */
  diffusion: number;
  /** 时间步长（秒） */
  dt: number;
  /** 默认半衰期（秒） */
  halfLife: number;
}

export const DEFAULT_PHYSARUM_PARAMS: Omit<PhysarumParams, 'gridW' | 'gridH'> = {
  sensorDistance: 3,
  sensorAngle: Math.PI / 4,
  turnAngle: Math.PI / 6,
  stepSize: 1,
  depositAmount: 0.15,
  diffusion: 0.12,
  dt: 0.1,
  halfLife: 4,
};

/**
 * 黏菌信息素场。粒子群沿信息素梯度游走并沉积，形成聚散/绕行/驻留热力图。
 */
export class PhysarumField {
  readonly w: number;
  readonly h: number;
  readonly params: PhysarumParams;
  /** 信息素浓度场 */
  pheromone: Float32Array;
  private tmp: Float32Array;
  private agents: Agent[] = [];
  private damping: DampingField;

  constructor(params: PhysarumParams, damping?: DampingField) {
    this.w = params.gridW;
    this.h = params.gridH;
    this.params = params;
    const n = this.w * this.h;
    this.pheromone = new Float32Array(n);
    this.tmp = new Float32Array(n);
    this.damping = damping ?? new Float32Array(n);
  }

  /** 在气口处发射 count 个粒子，朝向 direction（弧度）± 扩散锥 */
  emit(gx: number, gy: number, direction: number, spread: number, count: number, halfLife: number): void {
    for (let k = 0; k < count; k++) {
      const jitter = (Math.random() - 0.5) * spread;
      this.agents.push({
        x: gx,
        y: gy,
        heading: direction + jitter,
        halfLife,
      });
    }
  }

  /** 当前活跃粒子数 */
  get agentCount(): number {
    return this.agents.length;
  }

  /** 采样信息素（含墙体避让） */
  private sense(x: number, y: number, heading: number): number {
    const sx = x + Math.cos(heading) * this.params.sensorDistance;
    const sy = y + Math.sin(heading) * this.params.sensorDistance;
    if (sx < 0 || sx >= this.w || sy < 0 || sy >= this.h) return -1;
    const i = idx(Math.floor(sx), Math.floor(sy), this.w);
    // 墙体给强负值，驱使粒子绕行
    if (this.damping[i] > 0.5) return -1;
    return bilerp(this.pheromone, this.w, this.h, sx, sy);
  }

  /**
   * 推进一步。可选传入流体速度场（u,v）叠加平流，令粒子随气流漂移。
   */
  step(u?: Float32Array, v?: Float32Array): void {
    const p = this.params;
    const alive: Agent[] = [];
    for (const a of this.agents) {
      // sense-rotate：趋向浓度最高方向
      const fwd = this.sense(a.x, a.y, a.heading);
      const left = this.sense(a.x, a.y, a.heading - p.sensorAngle);
      const right = this.sense(a.x, a.y, a.heading + p.sensorAngle);
      if (fwd >= left && fwd >= right) {
        // 保持
      } else if (left > right) {
        a.heading -= p.turnAngle;
      } else if (right > left) {
        a.heading += p.turnAngle;
      } else {
        a.heading += (Math.random() - 0.5) * p.turnAngle * 2;
      }

      // move：朝向前进 + 流体平流
      let nx = a.x + Math.cos(a.heading) * p.stepSize;
      let ny = a.y + Math.sin(a.heading) * p.stepSize;
      if (u && v) {
        nx += bilerp(u, this.w, this.h, a.x, a.y);
        ny += bilerp(v, this.w, this.h, a.x, a.y);
      }

      // 碰墙/出界：反向散射，粒子存活但转向
      const gi = (nx >= 0 && nx < this.w && ny >= 0 && ny < this.h)
        ? idx(Math.floor(nx), Math.floor(ny), this.w) : -1;
      if (gi < 0 || this.damping[gi] > 0.5) {
        a.heading += Math.PI * (0.5 + Math.random() * 0.5);
        alive.push(a);
        continue;
      }
      a.x = nx;
      a.y = ny;

      // deposit：沉积信息素
      this.pheromone[gi] += p.depositAmount;
      alive.push(a);
    }
    this.agents = alive;

    this.diffuseAndEvaporate();
  }

  /** 扩散平滑 + 半衰期指数挥发 + 墙体清零 */
  private diffuseAndEvaporate(): void {
    const { w, h, params, pheromone, tmp, damping } = this;
    const diff = params.diffusion;
    const decay = halfLifeDecay(params.dt, params.halfLife);
    // 3x3 均值扩散
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = idx(x, y, w);
        const avg = (
          pheromone[idx(x - 1, y, w)] + pheromone[idx(x + 1, y, w)] +
          pheromone[idx(x, y - 1, w)] + pheromone[idx(x, y + 1, w)] +
          pheromone[i] * 4
        ) / 8;
        tmp[i] = (pheromone[i] * (1 - diff) + avg * diff) * decay;
      }
    }
    for (let i = 0; i < w * h; i++) {
      pheromone[i] = damping[i] > 0.5 ? 0 : tmp[i];
    }
  }

  /** 归一化信息素场（0-1）用于渲染 */
  normalized(): Float32Array {
    const n = this.w * this.h;
    let max = 1e-6;
    for (let i = 0; i < n; i++) if (this.pheromone[i] > max) max = this.pheromone[i];
    const out = new Float32Array(n);
    for (let i = 0; i < n; i++) out[i] = this.pheromone[i] / max;
    return out;
  }
}
