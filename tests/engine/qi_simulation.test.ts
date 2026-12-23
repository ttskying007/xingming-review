/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * R2b 室内气场模拟引擎测试：
 *  - 流体不可压缩约束（投影后散度 ≈ 0）
 *  - 信息素半衰期指数衰减曲线
 *  - 墙体阻挡（墙后信息素浓度 < 墙前 10%）
 *  - 风向向量 / 双线性插值 / 阻尼映射 纯函数断言
 */

import { describe, it, expect } from "vitest";
import {
  FluidSolver, bilerp, meanAbsDivergence, idx,
} from "../../src/engine/fengshui/qi_simulation/fluid_solver.ts";
import {
  PhysarumField, halfLifeDecay, DEFAULT_PHYSARUM_PARAMS,
} from "../../src/engine/fengshui/qi_simulation/physarum_field.ts";
import { directionToVector } from "../../src/engine/fengshui/qi_simulation/wind_field.ts";
import { cellDamping, QiSimulation } from "../../src/engine/fengshui/qi_simulation/qi_simulation.ts";
import { DEFAULT_QI_SIM_CONFIG, type QiSimConfig, type QiInlet } from "../../src/engine/fengshui/qi_simulation/types.ts";
import type { FloorPlan } from "../../src/engine/fengshui/yang/floorplan_models.ts";

function cfg(gridW: number, gridH: number, over: Partial<QiSimConfig> = {}): QiSimConfig {
  return { ...DEFAULT_QI_SIM_CONFIG, gridW, gridH, cellSize: 10, ...over };
}

describe("wind_field: directionToVector", () => {
  it("北(0)→(0,-1)、东(90)→(1,0)、南(180)→(0,1)、西(270)→(-1,0)", () => {
    const n = directionToVector(0);
    expect(n.vx).toBeCloseTo(0, 5); expect(n.vy).toBeCloseTo(-1, 5);
    const e = directionToVector(90);
    expect(e.vx).toBeCloseTo(1, 5); expect(e.vy).toBeCloseTo(0, 5);
    const s = directionToVector(180);
    expect(s.vx).toBeCloseTo(0, 5); expect(s.vy).toBeCloseTo(1, 5);
    const w = directionToVector(270);
    expect(w.vx).toBeCloseTo(-1, 5); expect(w.vy).toBeCloseTo(0, 5);
  });
});

describe("fluid_solver: bilerp 双线性插值", () => {
  it("格点精确采样与线性中点", () => {
    const w = 4, h = 4;
    const f = new Float32Array(w * h);
    f[idx(1, 1, w)] = 10;
    f[idx(2, 1, w)] = 20;
    expect(bilerp(f, w, h, 1, 1)).toBeCloseTo(10, 5);
    expect(bilerp(f, w, h, 2, 1)).toBeCloseTo(20, 5);
    expect(bilerp(f, w, h, 1.5, 1)).toBeCloseTo(15, 5);
  });
});

describe("fluid_solver: 不可压缩约束（质量守恒）", () => {
  it("注入速度后经投影，内部平均散度趋近 0", () => {
    const config = cfg(48, 48, { pressureIterations: 40 });
    const solver = new FluidSolver(config);
    // 注入一团发散速度
    for (let y = 20; y < 28; y++) {
      for (let x = 20; x < 28; x++) {
        solver.addVelocity(x, y, 2, 1.5);
      }
    }
    const before = meanAbsDivergence(solver.u, solver.v, config.gridW, config.gridH);
    for (let s = 0; s < 10; s++) solver.step();
    const after = meanAbsDivergence(solver.u, solver.v, config.gridW, config.gridH);
    // 投影后散度显著下降且接近 0
    expect(after).toBeLessThan(before);
    expect(after).toBeLessThan(0.05);
  });
});

describe("physarum_field: 半衰期指数衰减", () => {
  it("halfLifeDecay：经过 halfLife 后浓度恰减半", () => {
    const dt = 0.1, halfLife = 4;
    const per = halfLifeDecay(dt, halfLife);
    const stepsToHalf = halfLife / dt; // 40 步
    const total = Math.pow(per, stepsToHalf);
    expect(total).toBeCloseTo(0.5, 6);
  });

  it("信息素场无补充时按半衰期单调衰减", () => {
    const params = { ...DEFAULT_PHYSARUM_PARAMS, gridW: 16, gridH: 16, halfLife: 2, dt: 0.1 };
    const field = new PhysarumField(params);
    // 手动铺一块信息素
    for (let y = 4; y < 12; y++) for (let x = 4; x < 12; x++) field.pheromone[idx(x, y, 16)] = 1;
    const sum0 = field.pheromone.reduce((a, b) => a + b, 0);
    // 不发射粒子，仅挥发扩散
    for (let s = 0; s < 20; s++) field.step();
    const sum1 = field.pheromone.reduce((a, b) => a + b, 0);
    expect(sum1).toBeLessThan(sum0);
    // 20 步 = 2 秒 = 1 个半衰期，总量应约减半（扩散不改变总量，仅挥发）
    expect(sum1).toBeLessThan(sum0 * 0.6);
  });
});

describe("qi_simulation: cellDamping 映射", () => {
  it("墙=1、水高阻尼、门低阻尼、空=0", () => {
    expect(cellDamping("wall")).toBe(1);
    expect(cellDamping("empty")).toBe(0);
    expect(cellDamping("water")).toBeGreaterThan(0.5);
    expect(cellDamping("door")).toBeLessThan(0.2);
  });
});

// ── 构造带中央隔墙的简单户型 ──
function wallFloorPlan(): FloorPlan {
  return {
    id: "test", name: "隔墙测试",
    dimensions: { width: 480, height: 240 },
    orientation: 0,
    rooms: [],
    doors: [],
    // 竖直隔墙位于 x=240，从上贯穿到下（无门洞），厚度 20px
    walls: [
      { id: "w1", x1: 240, y1: 0, x2: 240, y2: 240, thickness: 20 },
    ],
  };
}

describe("qi_simulation: 墙体阻挡", () => {
  it("无门洞隔墙后侧信息素浓度 < 墙前侧 10%", () => {
    const fp = wallFloorPlan();
    // 气口贴左墙内侧，向右（东，90°）吹
    const inlets: QiInlet[] = [
      {
        id: "in1", x: 40, y: 120, direction: 90,
        diffusionAngle: 30, speed: 1, energy: 1, halfLife: 5,
        source: "manual", enabled: true,
      },
    ];
    const sim = new QiSimulation(fp, inlets, { particleCount: 1500 });
    sim.runSummary(80);
    const { gridW } = sim.config;
    const pher = sim.physarum.pheromone;
    const damp = sim.fluid.damping;

    // 墙在 x≈24 格（240/10）。统计墙前（x<20）与墙后（x>28）非墙格的平均信息素
    let frontSum = 0, frontN = 0, backSum = 0, backN = 0;
    for (let y = 2; y < sim.config.gridH - 2; y++) {
      for (let x = 2; x < gridW - 2; x++) {
        const i = idx(x, y, gridW);
        if (damp[i] > 0.5) continue;
        if (x < 20) { frontSum += pher[i]; frontN++; }
        else if (x > 28) { backSum += pher[i]; backN++; }
      }
    }
    const front = frontN > 0 ? frontSum / frontN : 0;
    const back = backN > 0 ? backSum / backN : 0;
    expect(front).toBeGreaterThan(0);
    expect(back).toBeLessThan(front * 0.1);
  });
});
