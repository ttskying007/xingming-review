/**
 * 室内气场模拟 — 共享类型定义（R2b）
 *
 * 模拟三大子系统协同：
 * 1. 半拉格朗日不可压缩流体（fluid_solver）——速度场
 * 2. 黏菌信息素场（physarum_field）——能量粒子聚散/绕行/驻留
 * 3. 风场发射器（wind_field）——气口作为流体源项
 *
 * 坐标系：栅格坐标（gridW × gridH），由 FloorPlan 像素坐标经 rasterizeFloorPlan 换算。
 * 所有数值场用 Float32Array 行主序存储：idx = x + y * gridW。
 */

/** 气口（进/出气源）——门窗自动预置或用户手动放置 */
export interface QiInlet {
  id: string;
  /** 像素坐标（FloorPlan 坐标系） */
  x: number;
  y: number;
  /** 气流朝向（度，0=北，顺时针；指向室内的进气方向） */
  direction: number;
  /** 扩散角度（度）：气流锥形张角，越大越发散 */
  diffusionAngle: number;
  /** 气速（0-1 归一化） */
  speed: number;
  /** 能量强度（0-1）：信息素粒子发射密度 */
  energy: number;
  /** 消散周期（秒）：信息素半衰期，越大驻留越久 */
  halfLife: number;
  /** 是否为出气口（true=抽气/汇，false=进气/源） */
  isOutlet?: boolean;
  /** 来源标注：'door'|'window'|'manual' */
  source?: 'door' | 'window' | 'manual';
  /** 是否启用 */
  enabled?: boolean;
  /** 通风尺寸（像素宽 × 高）——门/窗实际开口大小，决定体积流率（大窗=强气流） */
  sizePx?: { width: number; height: number };
}

/** 模拟配置 */
export interface QiSimConfig {
  /** 网格宽（格），默认由栅格化决定，上限约 192 */
  gridW: number;
  /** 网格高（格） */
  gridH: number;
  /** 每格物理尺寸（像素） */
  cellSize: number;
  /** 时间步长（秒），默认 0.1 */
  dt: number;
  /** Jacobi 压力投影迭代次数（20-40），默认 30 */
  pressureIterations: number;
  /** 墙体 Brinkman 阻尼系数（0-1，越大越接近硬边界），默认 0.92 */
  wallDamping: number;
  /** 全局速度衰减（数值耗散），默认 0.9985（A3 放缓，扩散更远） */
  velocityDecay: number;
  /** 黏菌粒子数，默认 4000（A3；主线程降级时回落 2500） */
  particleCount: number;
  /** 信息素扩散率（0-1），默认 0.18（A3，驻留热点更醒目） */
  pheromoneDiffusion: number;
}

export const DEFAULT_QI_SIM_CONFIG: Omit<QiSimConfig, 'gridW' | 'gridH' | 'cellSize'> = {
  dt: 0.1,
  pressureIterations: 30,
  // B1245：0.92→0.985（用户对标参考图1「红线沿走廊流动，不能穿墙」——Brinkman 软边界 0.92
  // 残速 8% 仍会缓慢渗透墙格；0.985 残速 1.5% 视觉止于墙面。信息素场本就硬约束（damping>0.5
  // 不沉积/不进入），此处收紧速度场与速度粒子侧的视觉穿墙）
  wallDamping: 0.985,
  velocityDecay: 0.9985,
  particleCount: 4000,
  pheromoneDiffusion: 0.18,
};

/** 障碍/阻尼场：0=自由流动，1=完全阻挡（墙心）；门窗为中间值 */
export type DampingField = Float32Array;

/** 一帧模拟输出（用于渲染） */
export interface QiSimFrame {
  gridW: number;
  gridH: number;
  cellSize: number;
  /** 速度 x 分量场 */
  u: Float32Array;
  /** 速度 y 分量场 */
  v: Float32Array;
  /** 速度模长场（0-1，供热力图） */
  speed: Float32Array;
  /** 信息素浓度场（0-1 归一化） */
  pheromone: Float32Array;
  /** 当前步序 */
  step: number;
}

/** 模拟诊断汇总（一次静态跑批的聚合结果，供分析/测试） */
export interface QiSimSummary {
  /** 平均散度绝对值（衡量不可压缩约束满足度，越小越好） */
  meanDivergence: number;
  /** 最大信息素浓度 */
  maxPheromone: number;
  /** 驻留热点（信息素峰值坐标） */
  hotspots: Array<{ x: number; y: number; value: number }>;
  /** 气流死角（速度接近 0 的连通区占比 0-1） */
  deadZoneRatio: number;
}
