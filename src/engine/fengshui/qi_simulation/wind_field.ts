/**
 * 风场发射器（R2b）——将气口注入为流体源项
 *
 * 每个发射器四参数（对应 UI 四滑杆）：
 *  - width      发射宽度（气口开口的横向覆盖格数）
 *  - speed      风速（注入速度幅值）
 *  - direction  风向（度，0=北，顺时针；指向室内）
 *  - vortexDecay 涡旋消散（0-1）：>0 时在发射方向两侧引入切向涡量，模拟卷吸；越大衰减越快
 *
 * 作用方式：每步在气口沿开口宽度的若干格点向 FluidSolver.addVelocity 注入动量。
 */

import type { FluidSolver } from './fluid_solver';

export interface WindEmitter {
  /** 格点坐标 */
  gx: number;
  gy: number;
  /** 风向（度，0=北，顺时针） */
  direction: number;
  /** 发射宽度（格） */
  width: number;
  /** 风速（速度幅值） */
  speed: number;
  /** 涡旋消散（0-1） */
  vortexDecay: number;
  /** 是否为出气口（汇：反向抽吸） */
  isOutlet?: boolean;
}

/**
 * 地理角度（0=北,顺时针）→ 栅格速度向量（y 轴向下）。
 * 北→(0,-1)，东→(1,0)，南→(0,1)，西→(-1,0)。纯函数供测试。
 */
export function directionToVector(directionDeg: number): { vx: number; vy: number } {
  const rad = (directionDeg * Math.PI) / 180;
  return {
    vx: Math.sin(rad),
    vy: -Math.cos(rad),
  };
}

/**
 * 将一批风场发射器作为源项注入流体速度场。每步调用一次。
 */
export function applyWindEmitters(solver: FluidSolver, emitters: WindEmitter[]): void {
  for (const e of emitters) {
    const { vx, vy } = directionToVector(e.direction);
    const sign = e.isOutlet ? -1 : 1;
    const half = Math.max(0, Math.floor(e.width / 2));
    // 开口沿垂直于风向的方向铺开
    const px = -vy; // 垂直方向
    const py = vx;
    for (let t = -half; t <= half; t++) {
      const cx = Math.round(e.gx + px * t);
      const cy = Math.round(e.gy + py * t);
      // 边缘略微衰减，中心最强
      const falloff = half > 0 ? 1 - (Math.abs(t) / (half + 1)) * 0.5 : 1;
      const mag = e.speed * falloff * sign;
      solver.addVelocity(cx, cy, vx * mag, vy * mag);

      // 涡旋消散：在开口两端注入切向分量，模拟卷吸涡，越靠边越强、随 vortexDecay 缩减
      if (e.vortexDecay > 0 && half > 0) {
        const swirl = e.speed * e.vortexDecay * (t / (half + 1));
        solver.addVelocity(cx, cy, px * swirl, py * swirl);
      }
    }
  }
}
