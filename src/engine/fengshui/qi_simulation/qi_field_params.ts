/**
 * 气场模拟参数纯函数（G52 需求 5.2）
 *
 * - calcParticleCount：粒子数按户型面积缩放（2000-6000 动态，替代固定 4000）
 * - FRAME_INTERVAL_30FPS：渲染帧间隔（30fps 上限，播放节流避免掉帧卡顿）
 * 纯逻辑无环境依赖：node（vitest）与浏览器均可安全 import。
 */

/** 30fps 渲染帧间隔（ms）：播放时 RAF 节流上限，避免低端机掉帧卡顿 */
export const FRAME_INTERVAL_30FPS = 1000 / 30;

/** 粒子数下限（小户型也保证可观的扩散密度） */
export const PARTICLE_MIN = 2000;
/** 粒子数上限（大户型防 Worker 负载过高） */
export const PARTICLE_MAX = 6000;
/** 面积 → 粒子数换算系数（约 40px²/粒：300×250 户型 ≈ 2000 粒） */
const AREA_PER_PARTICLE = 40;

/**
 * 粒子数按户型面积缩放：clamp(round(面积 / 40), 2000, 6000)。
 * 300×250 → 2000；400×300 → 3000；600×450 → 6000。
 */
export function calcParticleCount(planW: number, planH: number): number {
  const area = Math.max(1, planW * planH);
  return Math.max(PARTICLE_MIN, Math.min(PARTICLE_MAX, Math.round(area / AREA_PER_PARTICLE)));
}
