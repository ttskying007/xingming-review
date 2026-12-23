/**
 * 半拉格朗日不可压缩流体求解器（R2b 气场模拟核心）
 *
 * 数值方案（Stam《Stable Fluids》稳定流体范式 + Brinkman 多孔介质墙体）：
 *  1. addForce  —— 外力/风场源项注入速度场
 *  2. advect    —— 半拉格朗日回溯 + 双线性插值（无条件稳定）
 *  3. brinkman  —— 墙体作为高阻尼多孔介质：v *= (1 - damping)，墙=软边界而非硬反射
 *  4. project   —— Jacobi 迭代求解压力泊松方程，投影到无散度场（不可压缩约束）
 *
 * 网格：collocated（速度/压力同点），行主序 Float32Array，idx = x + y*W。
 * 边界：四周固壁（法向速度置 0）。
 *
 * 纯函数（bilerp / divergenceField / maxAbsDivergence）导出供 vitest 数值断言。
 */

import type { DampingField, QiSimConfig } from './types';

/** 行主序索引 */
export function idx(x: number, y: number, w: number): number {
  return x + y * w;
}

/**
 * 双线性插值采样标量/分量场（越界钳制到网格内）
 */
export function bilerp(field: Float32Array, w: number, h: number, x: number, y: number): number {
  // 钳制到 [0.5, dim-1.5] 内部（半格偏移，避免边界外插）
  const cx = Math.min(Math.max(x, 0), w - 1.001);
  const cy = Math.min(Math.max(y, 0), h - 1.001);
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const x1 = x0 + 1;
  const y1 = y0 + 1;
  const sx = cx - x0;
  const sy = cy - y0;
  const v00 = field[idx(x0, y0, w)];
  const v10 = field[idx(x1, y0, w)];
  const v01 = field[idx(x0, y1, w)];
  const v11 = field[idx(x1, y1, w)];
  const top = v00 * (1 - sx) + v10 * sx;
  const bot = v01 * (1 - sx) + v11 * sx;
  return top * (1 - sy) + bot * sy;
}

/**
 * 计算速度场散度（∇·u）。用于不可压缩约束诊断：投影后应 ≈ 0。
 * 返回与网格同大小的散度场。
 */
export function divergenceField(u: Float32Array, v: Float32Array, w: number, h: number): Float32Array {
  const div = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const dudx = (u[idx(x + 1, y, w)] - u[idx(x - 1, y, w)]) * 0.5;
      const dvdy = (v[idx(x, y + 1, w)] - v[idx(x, y - 1, w)]) * 0.5;
      div[idx(x, y, w)] = dudx + dvdy;
    }
  }
  return div;
}

/**
 * 内部区域（排除固壁与墙体）平均散度绝对值。
 * @param damping 阻尼场，>0.5 视为墙体不计入
 */
export function meanAbsDivergence(
  u: Float32Array,
  v: Float32Array,
  w: number,
  h: number,
  damping?: DampingField,
): number {
  const div = divergenceField(u, v, w, h);
  let sum = 0;
  let count = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = idx(x, y, w);
      if (damping && damping[i] > 0.5) continue;
      sum += Math.abs(div[i]);
      count++;
    }
  }
  return count > 0 ? sum / count : 0;
}

/**
 * 流体求解器实例。持有速度/压力场与配置，逐步推进。
 */
export class FluidSolver {
  readonly w: number;
  readonly h: number;
  readonly config: QiSimConfig;
  /** 速度 x 分量 */
  u: Float32Array;
  /** 速度 y 分量 */
  v: Float32Array;
  private u0: Float32Array;
  private v0: Float32Array;
  private pressure: Float32Array;
  private pressureTmp: Float32Array;
  private div: Float32Array;
  /** 墙体阻尼场（0 自由 → 1 固壁） */
  damping: DampingField;

  constructor(config: QiSimConfig, damping?: DampingField) {
    this.w = config.gridW;
    this.h = config.gridH;
    this.config = config;
    const n = this.w * this.h;
    this.u = new Float32Array(n);
    this.v = new Float32Array(n);
    this.u0 = new Float32Array(n);
    this.v0 = new Float32Array(n);
    this.pressure = new Float32Array(n);
    this.pressureTmp = new Float32Array(n);
    this.div = new Float32Array(n);
    this.damping = damping ?? new Float32Array(n);
  }

  /** 在给定格点注入速度（风场源项调用） */
  addVelocity(x: number, y: number, ax: number, ay: number): void {
    if (x < 0 || x >= this.w || y < 0 || y >= this.h) return;
    const i = idx(x, y, this.w);
    this.u[i] += ax;
    this.v[i] += ay;
  }

  /** 半拉格朗日平流一个分量场 */
  private advectField(dst: Float32Array, src: Float32Array, dt: number): void {
    const { w, h, u, v } = this;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = idx(x, y, w);
        // 回溯：从当前格点沿速度反向找到上游位置
        const px = x - dt * u[i];
        const py = y - dt * v[i];
        dst[i] = bilerp(src, w, h, px, py);
      }
    }
  }

  /** Brinkman 多孔介质墙体阻尼：墙体格点速度按阻尼系数衰减（软边界） */
  private applyBrinkman(): void {
    const { w, h, damping, config } = this;
    const n = w * h;
    for (let i = 0; i < n; i++) {
      const d = damping[i];
      if (d > 0) {
        const factor = 1 - d * config.wallDamping;
        this.u[i] *= factor;
        this.v[i] *= factor;
      }
    }
  }

  /** 固壁边界：四周法向速度置 0 */
  private setBounds(): void {
    const { w, h, u, v } = this;
    for (let x = 0; x < w; x++) {
      u[idx(x, 0, w)] = 0; v[idx(x, 0, w)] = 0;
      u[idx(x, h - 1, w)] = 0; v[idx(x, h - 1, w)] = 0;
    }
    for (let y = 0; y < h; y++) {
      u[idx(0, y, w)] = 0; v[idx(0, y, w)] = 0;
      u[idx(w - 1, y, w)] = 0; v[idx(w - 1, y, w)] = 0;
    }
  }

  /**
   * Jacobi 迭代压力投影：求解 ∇²p = ∇·u，再 u -= ∇p，得到无散度场。
   * 墙体格点视为压力 Neumann 边界（跳过求解，压力沿用邻居）。
   */
  private project(): void {
    const { w, h, u, v, div, pressure, pressureTmp, config, damping } = this;
    // 计算散度
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = idx(x, y, w);
        div[i] = (u[idx(x + 1, y, w)] - u[idx(x - 1, y, w)] +
                  v[idx(x, y + 1, w)] - v[idx(x, y - 1, w)]) * 0.5;
        pressure[i] = 0;
      }
    }
    // Jacobi 迭代求解泊松方程
    let src = pressure;
    let dst = pressureTmp;
    for (let k = 0; k < config.pressureIterations; k++) {
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = idx(x, y, w);
          if (damping[i] > 0.8) { dst[i] = src[i]; continue; }
          const pL = src[idx(x - 1, y, w)];
          const pR = src[idx(x + 1, y, w)];
          const pB = src[idx(x, y - 1, w)];
          const pT = src[idx(x, y + 1, w)];
          dst[i] = (pL + pR + pB + pT - div[i]) * 0.25;
        }
      }
      const t = src; src = dst; dst = t;
    }
    const p = src;
    // 速度减去压力梯度
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = idx(x, y, w);
        u[i] -= (p[idx(x + 1, y, w)] - p[idx(x - 1, y, w)]) * 0.5;
        v[i] -= (p[idx(x, y + 1, w)] - p[idx(x, y - 1, w)]) * 0.5;
      }
    }
    this.setBounds();
  }

  /**
   * 推进一步：Brinkman → 平流 → 投影 → 全局衰减。
   */
  step(): void {
    const { config } = this;
    const dt = config.dt;

    // 1. 墙体阻尼（源项已由外部 addVelocity 注入）
    this.applyBrinkman();

    // 2. 半拉格朗日平流（速度自平流）
    this.u0.set(this.u);
    this.v0.set(this.v);
    this.advectField(this.u, this.u0, dt);
    this.advectField(this.v, this.v0, dt);
    this.setBounds();

    // 3. 压力投影（不可压缩）
    this.project();

    // 4. 数值耗散
    const decay = config.velocityDecay;
    const n = this.w * this.h;
    for (let i = 0; i < n; i++) {
      this.u[i] *= decay;
      this.v[i] *= decay;
    }
  }

  /** 速度模长场（未归一化） */
  speedField(): Float32Array {
    const n = this.w * this.h;
    const s = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      s[i] = Math.hypot(this.u[i], this.v[i]);
    }
    return s;
  }
}
