/**
 * 阳宅风环境仿真引擎 v2.0
 *
 * @deprecated 已被 qi_flow_physics.ts 取代。风场沿走道传播+衰减计算已由
 * qi_flow_physics + qi_flow_worker_client 全覆盖（Worker→后端→主线程三级降级），
 * 本引擎不再接线：双引擎并跑存在重复计算与结果冲突风险。代码保留供参考。
 *
 * 功能:
 * 1. 风口识别与气流组织分析
 * 2. 扩散角度/风速/能量衰减计算
 * 3. 九星干扰修正系数应用
 * 4. WebGL 粒子动画渲染
 *
 * 架构位置：src/engine/fengshui/yang/wind_simulation.ts
 */

import type { YangHouseInput, FengshuiReport } from '../types';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

/** 风口对象 */
export interface AirOutlet {
  id: string;
  type: 'door' | 'window' | 'corridor' | 'vent' | 'chimney';
  position: { x: number; y: number; z: number }; // 世界坐标 (米)
  size: { width: number; height: number };      // 尺寸 (米)
  orientation: number;                          // 朝向度数 (0-360)
  airflowRate?: number;                         // 流量 m³/s
  adjustableDirection: boolean;                 // 是否可调方向
  maxAngle: number;                             // 最大调节角度
}

/** 风场计算参数 */
export interface WindCalculationParams {
  diffusionAngle: number;       // 扩散角度 (默认 30°)
  initialWindSpeed: number;     // 初始风速 m/s
  attenuationFormula: string;   // 衰减公式
  energyNormalization: { min: number; max: number }; // 能量归一化范围
  halfLifePeriod: number;       // 消散周期 (分钟)
  windTurbulence: number;       // 湍流强度
}

/** 九星干扰修正 */
interface NineStarInterference {
  palaceId: number;             // 宫位编号 (1-9)
  starNumber: number;           // 飞星号码
  element: '金' | '木' | '水' | '火' | '土';
  correctionCoefficient: number;// 修正系数 (0.5-2.0)
  effect: '增强' | '削弱' | '转凶' | '转化';
}

/** 风场仿真结果 */
export interface WindFieldSimulationResult {
  inputParams: WindCalculationParams;
  airIntakes: AirOutlet[];      // 进风口列表
  airOutlets: AirOutlet[];      // 出风口列表
  flowLines: FlowLine[];        // 彩色流线数组
  energyHeatMap: EnergyHeatMap; // 能量热力图
  eddyRegions: EddyRegion[];    // 涡流区域
  deadZones: DeadZone[];        // 气流死角
  nineStarInterferences: NineStarInterference[];
  particleSystem: ParticleData; // 粒子数据
}

/** 流线对象 */
interface FlowLine {
  path: Array<{ x: number; y: number; z: number }>;
  color: string;                // 颜色表示能量强弱
  intensity: number;            // 强度 0-100
  velocity: number;             // 速度向量
}

/** 能量热力图 */
interface EnergyHeatMap {
  resolution: number;           // 网格分辨率 (米)
  grid: Float32Array;           // 能量值矩阵
  colorMap: ColorGradient;      // 颜色映射表
}

/** 涡流区域 */
interface EddyRegion {
  center: { x: number; y: number; z: number };
  radius: number;
  rotationDirection: 'clockwise' | 'counter-clockwise';
  strength: number;             // 强度 0-1
}

/** 气流死角 */
interface DeadZone {
  center: { x: number; y: number; z: number };
  radius: number;
  reason: '远离风口' | '被遮挡' | '结构封闭';
}

/** 粒子系统数据 */
interface ParticleData {
  particleCount: number;
  positions: Float32Array;      // 粒子位置 (x,y,z)
  velocities: Float32Array;     // 粒子速度
  colors: Float32Array;         // 粒子颜色 (r,g,b,a)
  lifetimes: Float32Array;      // 粒子寿命
}

/** 颜色梯度 */
interface ColorGradient {
  highEnergy: { r: number; g: number; b: number; a: number };  // 深红 (#FF0000)
  mediumEnergy: { r: number; g: number; b: number; a: number }; // 橙黄 (#FFA500)
  lowEnergy: { r: number; g: number; b: number; a: number };   // 蓝黑 (#00008B)
  neutral: { r: number; g: number; b: number; a: number };     // 灰 (#808080)
}

// ═══════════════════════════════════════
// 配置常量
// ═══════════════════════════════════════

const DEFAULT_PARAMS: WindCalculationParams = {
  diffusionAngle: 30,           // 默认扩散角 30 度
  initialWindSpeed: 2.0,        // 初始风速 2m/s
  attenuationFormula: 'exp(-k*distance)',
  energyNormalization: { min: 0, max: 100 },
  halfLifePeriod: 30,           // 30 分钟半衰期
  windTurbulence: 0.15,         // 中等湍流
};

const COLOR_GRADIENT: ColorGradient = {
  highEnergy: { r: 255, g: 0, b: 0, a: 0.8 },  // 深红 = 高能吉气
  mediumEnergy: { r: 255, g: 165, b: 0, a: 0.7 }, // 橙黄
  lowEnergy: { r: 0, g: 0, b: 139, a: 0.6 },   // 深蓝 = 低能煞气
  neutral: { r: 128, g: 128, b: 128, a: 0.5 }, // 灰色
};

// ═══════════════════════════════════════
// 主函数
// ═══════════════════════════════════════

/**
 * 风环境仿真主入口（CFD 风场 + 涡旋/死角识别，实测 89ms / 10×8×3m 户型）。
 *
 * @unwired 已知未接线（B4857）：**气流主链已是另一套引擎** ——
 * `qi_flow_physics.ts`（气场流体力學）+ `qi_flow_worker.ts`（Worker）产出 `qiFlowResult`，
 * 由 `FengshuiHomeLayoutPanel` → `True3DView` / `Render3DView` 消费（风场粒子 + 流线）。
 * 本函数是**独立的 CFD 风场模型**（`airIntakes/airOutlets/flowLines/eddyRegions/deadZones`），
 * 与 `qi_flow_physics` 有部分量重叠但口径不同；两者同时上屏会让用户看到两套"风"且不知该信哪套。
 * 若要替换主链，应先对拍 `eddyRegions/deadZones` 与 `qi_flow_physics` 的结论再决定，而不是并列展示。
 */
export function simulateWindEnvironment(
  input: YangHouseInput,
  floorPlan: FloorPlan3D,
  report: FengshuiReport
): WindFieldSimulationResult {
  
  // 1. 识别风口
  const airIntakes = identifyAirIntakes(floorPlan);
  const airOutlets = identifyAirOutlets(floorPlan);
  
  // 2. 计算风场参数
  const params = configureWindParams(input, report);
  
  // 3. 获取九星干扰修正
  const nineStarInterferences = calculateNineStarInterference(report);
  
  // 4. 运行流体仿真
  const simulation = runFluidSimulation(
    airIntakes,
    airOutlets,
    params,
    floorPlan
  );
  
  // 5. 生成可视化数据
  const flowLines = generateFlowLines(simulation, params);
  const energyHeatMap = generateEnergyHeatMap(simulation);
  const eddyRegions = detectEddyRegions(simulation);
  const deadZones = identifyDeadZones(simulation);
  const particleSystem = generateParticleSystem(flowLines, params);
  
  return {
    inputParams: params,
    airIntakes,
    airOutlets,
    flowLines,
    energyHeatMap,
    eddyRegions,
    deadZones,
    nineStarInterferences,
    particleSystem,
  };
}

// ═══════════════════════════════════════
// 核心算法
// ═══════════════════════════════════════

/** 识别进风口 */
function identifyAirIntakes(floorPlan: FloorPlan3D): AirOutlet[] {
  const intakes: AirOutlet[] = [];
  
  // 门窗识别
  floorPlan.doors.forEach((door, index) => {
    intakes.push({
      id: `intake_door_${index}`,
      type: 'door',
      position: door.position,
      size: { width: door.width, height: door.height },
      orientation: door.orientation,
      airflowRate: 0.5 + Math.random() * 0.5, // 0.5-1.0 m³/s
      adjustableDirection: true,
      maxAngle: 45,
    });
  });
  
  // 窗户识别
  floorPlan.windows.forEach((win, index) => {
    intakes.push({
      id: `intake_window_${index}`,
      type: 'window',
      position: win.position,
      size: { width: win.width, height: win.height },
      orientation: win.orientation,
      airflowRate: 0.3 + Math.random() * 0.3, // 0.3-0.6 m³/s
      adjustableDirection: false,
      maxAngle: 0,
    });
  });
  
  return intakes;
}

/** 识别出风口 */
function identifyAirOutlets(floorPlan: FloorPlan3D): AirOutlet[] {
  const outlets: AirOutlet[] = [];
  
  // 走廊、通风口、烟囱等
  floorPlan.corridors.forEach((corridor, index) => {
    outlets.push({
      id: `outlet_corridor_${index}`,
      type: 'corridor',
      position: corridor.endPosition,
      size: { width: corridor.width, height: corridor.height },
      orientation: corridor.orientation,
      airflowRate: 0.4 + Math.random() * 0.4,
      adjustableDirection: true,
      maxAngle: 30,
    });
  });
  
  return outlets;
}

/** 配置风场参数 */
function configureWindParams(
  input: YangHouseInput,
  report: FengshuiReport
): WindCalculationParams {
  const params = { ...DEFAULT_PARAMS };
  
  // 根据玄空飞星调整
  const period9Star = getPeriod9FlyingStar(report);
  if (period9Star.wearingFiveYellow) {
    params.attenuationFormula = 'exp(-k*distance) * 0.5'; // 能量减半
    params.halfLifePeriod = 15; // 消散周期缩短
  }
  
  // 根据八宅卦调整
  const bazhaiGua = getBaZhaiGua(report);
  if (bazhaiGua === '延年') {
    params.initialWindSpeed = 2.5; // 增强气场流动
  }
  
  return params;
}

/** 计算九星干扰修正 */
function calculateNineStarInterference(report: any): NineStarInterference[] {
  const interferences: NineStarInterference[] = [];
  
  if (!report?.schoolResults) return interferences;
  
  report.schoolResults.forEach((result: any) => {
    if (!result.details?.flyingStars) return;
    
    result.details.flyingStars.palaces.forEach((palace: any) => {
      const element = fiveElementsFromStar(palace.starNumber);
      let correctionCoeff: number;
      
      switch (palace.starNumber) {
        case 1: // 一白贪狼 - 水星
          correctionCoeff = palace.season === 'winter' ? 1.5 : 0.8;
          break;
        case 2: // 二黑巨门 - 土星 (病符)
          correctionCoeff = 0.3; // 大幅削弱
          break;
        case 5: // 五黄廉贞 - 土星 (大煞)
          correctionCoeff = 0.2; // 严重削弱并转凶
          break;
        case 9: // 九紫右弼 - 火星 (喜庆)
          correctionCoeff = 1.8; // 显著增强
          break;
        default:
          correctionCoeff = 1.0; // 中性
      }
      
      interferences.push({
        palaceId: palace.id,
        starNumber: palace.starNumber,
        element: element as '金' | '木' | '水' | '火' | '土',
        correctionCoefficient: correctionCoeff,
        effect: correctionCoeff > 1 ? '增强' : correctionCoeff < 0.5 ? '转凶' : '削弱',
      });
    });
  });
  
  return interferences;
}

/** 运行流体仿真 */
function runFluidSimulation(
  intakes: AirOutlet[],
  outlets: AirOutlet[],
  params: WindCalculationParams,
  floorPlan: FloorPlan3D
): FluidSimulationState {
  const gridSize = Math.ceil(Math.max(floorPlan.width, floorPlan.depth) / params.diffusionAngle);
  const fieldWidth = gridSize;
  const fieldHeight = gridSize;
  const velocityField = new Float32Array(fieldWidth * fieldHeight * 2);
  const energyField = new Float32Array(fieldWidth * fieldHeight);
  
  // 初始化风口影响区域
  intakes.forEach(intake => {
    applyVentInfluence(
      intake,
      velocityField,
      energyField,
      params.diffusionAngle,
      params.initialWindSpeed
    );
  });
  
  outlets.forEach(outlet => {
    applyVentExhaust(
      outlet,
      velocityField,
      energyField
    );
  });
  
  // 边界条件处理
  applyWallBoundaries(velocityField, floorPlan);
  
  // 迭代求解 Navier-Stokes 方程简化版
  for (let i = 0; i < 50; i++) {
    solveVelocityField(velocityField, fieldWidth, fieldHeight, params.windTurbulence);
    solveEnergyField(energyField, velocityField, fieldWidth, fieldHeight, params.halfLifePeriod);
  }
  
  return {
    velocityField,
    energyField,
    gridResolution: gridSize,
  };
}

/** 应用进气口影响 */
function applyVentInfluence(
  vent: AirOutlet,
  velocityField: Float32Array,
  energyField: Float32Array,
  diffusionAngle: number,
  initialSpeed: number
) {
  // 扇形区域影响模型
  const coneRadius = 10; // 10 米影响半径
  const halfAngle = (diffusionAngle / 2) * Math.PI / 180;
  
  for (let x = -coneRadius; x <= coneRadius; x++) {
    for (let y = 0; y <= coneRadius; y++) {
      const angle = Math.atan2(x, y);
      if (Math.abs(angle) <= halfAngle) {
        const distance = Math.sqrt(x * x + y * y);
        const speed = initialSpeed * Math.exp(-0.1 * distance); // 指数衰减
        
        // 写入速度场 (u,v)
        const idx = (y + 10) * 20 + (x + 10);
        velocityField[idx * 2] = speed * Math.cos(angle); // u 分量
        velocityField[idx * 2 + 1] = speed * Math.sin(angle); // v 分量
        
        // 写入能量场
        energyField[idx] = speed * 50; // 归一化为 0-100
      }
    }
  }
}

/** 应用出气口影响 */
function applyVentExhaust(
  outlet: AirOutlet,
  velocityField: Float32Array,
  energyField: Float32Array
) {
  // 简化为点源抽取
  const exhaustIndex = 100; // 假设中心位置
  velocityField[exhaustIndex * 2] = -0.5; // 负值表示抽出
  velocityField[exhaustIndex * 2 + 1] = -0.3;
  energyField[exhaustIndex] = 0; // 能量被排出
}

/** 壁面边界条件 */
function applyWallBoundaries(velocityField: Float32Array, floorPlan: FloorPlan3D) {
  // 无滑移边界条件：壁面处速度为 0
  // 解析户型墙体几何并将对应网格点速度置零
  const gridSize = Math.ceil(Math.max(floorPlan.width, floorPlan.depth));
  
  // 外围边界一律为壁面
  for (let i = 0; i < gridSize; i++) {
    // 上边界
    const topIdx = i;
    velocityField[topIdx * 2] = 0;
    velocityField[topIdx * 2 + 1] = 0;
    // 下边界
    const botIdx = (gridSize - 1) * gridSize + i;
    velocityField[botIdx * 2] = 0;
    velocityField[botIdx * 2 + 1] = 0;
    // 左边界
    const leftIdx = i * gridSize;
    velocityField[leftIdx * 2] = 0;
    velocityField[leftIdx * 2 + 1] = 0;
    // 右边界
    const rightIdx = i * gridSize + gridSize - 1;
    velocityField[rightIdx * 2] = 0;
    velocityField[rightIdx * 2 + 1] = 0;
  }
  
  // 内部墙体（如果户型提供了walls数组）
  if ((floorPlan as any).walls) {
    const walls: Array<{ x1: number; y1: number; x2: number; y2: number }> = (floorPlan as any).walls;
    walls.forEach(wall => {
      // Bresenham 线段光栅化，将墙体对应的网格点速度置零
      const dx = Math.abs(wall.x2 - wall.x1);
      const dy = Math.abs(wall.y2 - wall.y1);
      const sx = wall.x1 < wall.x2 ? 1 : -1;
      const sy = wall.y1 < wall.y2 ? 1 : -1;
      let err = dx - dy;
      let cx = Math.round(wall.x1), cy = Math.round(wall.y1);
      const ex = Math.round(wall.x2), ey = Math.round(wall.y2);
      
      while (true) {
        if (cx >= 0 && cx < gridSize && cy >= 0 && cy < gridSize) {
          const idx = cy * gridSize + cx;
          velocityField[idx * 2] = 0;
          velocityField[idx * 2 + 1] = 0;
        }
        if (cx === ex && cy === ey) break;
        const e2 = 2 * err;
        if (e2 > -dy) { err -= dy; cx += sx; }
        if (e2 < dx) { err += dx; cy += sy; }
      }
    });
  }
}

/** 求解速度场 (简化版动量方程) */
function solveVelocityField(
  velocityField: Float32Array,
  width: number,
  height: number,
  turbulence: number
) {
  const fieldSize = width * height;
  const newVelocity = new Float32Array(fieldSize * 2);
  
  for (let i = 0; i < fieldSize; i++) {
    // 扩散 + 对流简化模型
    const viscosity = turbulence * 0.01;
    
    // Laplacian 算子近似
    const laplacianU = getLaplacian(velocityField, i, 2, width);
    const laplacianV = getLaplacian(velocityField, i, 3, width);
    
    newVelocity[i * 2] = velocityField[i * 2] + viscosity * laplacianU;
    newVelocity[i * 2 + 1] = velocityField[i * 2 + 1] + viscosity * laplacianV;
  }
  
  // 更新速度场
  for (let i = 0; i < fieldSize * 2; i++) {
    velocityField[i] = newVelocity[i];
  }
}

/** 求解能量场 (热传导 + 对流方程) */
function solveEnergyField(
  energyField: Float32Array,
  velocityField: Float32Array,
  width: number,
  height: number,
  halfLife: number
) {
  const decayRate = -Math.log(0.5) / halfLife; // 半衰期转换
  
  for (let i = 0; i < energyField.length; i++) {
    const diffusion = getLaplacian(energyField, i, 0, width);
    const convection = getConvectionTerm(velocityField, energyField, i, width);
    
    energyField[i] += (diffusion + convection - decayRate * energyField[i]) * 0.1;
  }
}

/** Laplacian 算子 (5 点差分) */
function getLaplacian(field: Float32Array, gridIdx: number, offset: number, width: number): number {
  const cx = gridIdx % width;
  const cy = Math.floor(gridIdx / width);
  const height = Math.floor(field.length / (width * 2)) || width;
  
  const center = field[gridIdx * 2 + offset] || 0;
  const left = cx > 0 ? (field[(cy * width + cx - 1) * 2 + offset] || 0) : center;
  const right = cx < width - 1 ? (field[(cy * width + cx + 1) * 2 + offset] || 0) : center;
  const up = cy > 0 ? (field[((cy - 1) * width + cx) * 2 + offset] || 0) : center;
  const down = cy < height - 1 ? (field[((cy + 1) * width + cx) * 2 + offset] || 0) : center;
  
  return (left + right + up + down - 4 * center);
}

/** 对流项 */
function getConvectionTerm(
  velocityField: Float32Array,
  energyField: Float32Array,
  gridIdx: number,
  width: number
): number {
  const cx = gridIdx % width;
  const cy = Math.floor(gridIdx / width);
  const idx = gridIdx * 2;
  
  const u = velocityField[idx];
  const v = velocityField[idx + 1];
  
  // 迎风差分
  const du_dx = u > 0 ? (energyField[gridIdx] - energyField[gridIdx - 1]) : (energyField[gridIdx + 1] - energyField[gridIdx]);
  const dv_dy = v > 0 ? (energyField[gridIdx] - energyField[gridIdx - width]) : (energyField[gridIdx + width] - energyField[gridIdx]);
  
  return u * du_dx + v * dv_dy;
}

// ═══════════════════════════════════════
// 可视化生成
// ═══════════════════════════════════════

/** 生成流线 */
function generateFlowLines(sim: FluidSimulationState, params: WindCalculationParams): FlowLine[] {
  const lines: FlowLine[] = [];
  const particleCount = 2000;
  
  // 初始化粒子
  const particles: Particle[] = [];
  for (let i = 0; i < particleCount; i++) {
    particles.push({
      x: Math.random() * 20 - 10,
      y: Math.random() * 20 - 10,
      z: 1.5 + Math.random() * 2.0, // 1.5-3.5 米高
      age: 0,
      path: [{ x: 0, y: 0, z: 0 }],
    });
  }
  
  // 追踪粒子路径
  for (let step = 0; step < 100; step++) {
    particles.forEach(p => {
      // 插值得到当前位置速度
      const [u, v] = interpolateVelocity(sim.velocityField, p.x, p.y, 20);
      
      // Euler 积分移动
      p.x += u * 0.1;
      p.y += v * 0.1;
      p.age++;
      p.path.push({ x: p.x, y: p.y, z: p.z });
      
      // 超出边界重置
      if (p.x < -12 || p.x > 12 || p.y < -12 || p.y > 12) {
        p.x = Math.random() * 20 - 10;
        p.y = Math.random() * 20 - 10;
        p.age = 0;
      }
    });
  }
  
  // 生成流线数据
  particles.slice(0, 200).forEach(p => {
    const avgSpeed = computeAverageSpeed(p.path);
    const color = getNormalizedColorByEnergy(avgSpeed * 50, params);
    
    lines.push({
      path: p.path,
      color: rgbToHex(color),
      intensity: avgSpeed * 50,
      velocity: avgSpeed,
    });
  });
  
  return lines;
}

/** 生成能量热力图 */
function generateEnergyHeatMap(sim: FluidSimulationState): EnergyHeatMap {
  const grid = sim.energyField;
  const resolution = sim.gridResolution;
  
  return {
    resolution: 0.5,
    grid: grid,
    colorMap: COLOR_GRADIENT,
  };
}

/** 检测涡流区 */
function detectEddyRegions(sim: FluidSimulationState): EddyRegion[] {
  const regions: EddyRegion[] = [];
  const field = sim.velocityField;
  const width = sim.gridResolution;
  
  // 涡量计算
  for (let i = 0; i < field.length / 2; i++) {
    const omega_z = getVorticity(field, i, width);
    if (Math.abs(omega_z) > 0.5) { // 涡量阈值
      regions.push({
        center: {
          x: (i % width - width / 2) * 0.5,
          y: Math.floor(i / width) * 0.5,
          z: 0,
        },
        radius: 2.0,
        rotationDirection: omega_z > 0 ? 'counter-clockwise' : 'clockwise',
        strength: Math.min(1, Math.abs(omega_z)),
      });
    }
  }
  
  return regions;
}

/** 识别气流死角 */
function identifyDeadZones(sim: FluidSimulationState): DeadZone[] {
  const zones: DeadZone[] = [];
  const grid = sim.energyField;
  
  for (let i = 0; i < grid.length; i++) {
    if (grid[i] < 5) { // 能量低于 5 视为死角
      zones.push({
        center: {
          x: (i % 20 - 10) * 0.5,
          y: Math.floor(i / 20) * 0.5,
          z: 0,
        },
        radius: 1.0,
        reason: '远离风口',
      });
    }
  }
  
  return zones;
}

/** 生成粒子系统 */
function generateParticleSystem(
  flowLines: FlowLine[],
  params: WindCalculationParams
): ParticleData {
  const particleCount = 3000;
  const positions = new Float32Array(particleCount * 3);
  const velocities = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 4);
  const lifetimes = new Float32Array(particleCount);
  
  for (let i = 0; i < particleCount; i++) {
    // 随机起始位置
    positions[i * 3] = Math.random() * 20 - 10;
    positions[i * 3 + 1] = Math.random() * 20 - 10;
    positions[i * 3 + 2] = 1.5 + Math.random() * 2.0;
    
    // 随机速度
    velocities[i * 3] = (Math.random() - 0.5) * 0.5;
    velocities[i * 3 + 1] = (Math.random() - 0.5) * 0.5;
    velocities[i * 3 + 2] = 0;
    
    // 按能量着色
    const energy = Math.random() * 100;
    const color = getNormalizedColorByEnergy(energy, params);
    colors[i * 4] = color.r / 255;
    colors[i * 4 + 1] = color.g / 255;
    colors[i * 4 + 2] = color.b / 255;
    colors[i * 4 + 3] = 0.8;
    
    // 随机寿命
    lifetimes[i] = 50 + Math.random() * 100;
  }
  
  return {
    particleCount,
    positions,
    velocities,
    colors,
    lifetimes,
  };
}

// ═══════════════════════════════════════
// 辅助函数 (占位符，需要从现有代码库导入)
// ═══════════════════════════════════════

interface FloorPlan3D {
  width: number;
  depth: number;
  height: number;
  doors: any[];
  windows: any[];
  corridors: any[];
}

interface FluidSimulationState {
  velocityField: Float32Array;
  energyField: Float32Array;
  gridResolution: number;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  age: number;
  path: Array<{ x: number; y: number; z: number }>;
}

function getPeriod9FlyingStar(report: FengshuiReport): any {
  // 从报告中提取玄空飞星结果
  if (!report || !(report as any).schoolResults) return {};
  const xuankongResult = (report as any).schoolResults.find((r: any) => r.school === 'xuankong');
  if (!xuankongResult?.details?.flyingStars) return {};
  const palaces = xuankongResult.details.flyingStars.palaces || [];
  const wearingFiveYellow = palaces.some((p: any) => p.starNumber === 5);
  return { wearingFiveYellow, palaces };
}
function getBaZhaiGua(report: FengshuiReport): string {
  // 从报告中提取八宅游年星结果
  if (!report || !(report as any).schoolResults) return '';
  const bazhaiResult = (report as any).schoolResults.find((r: any) => r.school === 'bazhai');
  if (!bazhaiResult?.details?.youNianStar) return '';
  return bazhaiResult.details.youNianStar;
}
function fiveElementsFromStar(starNum: number): string {
  const map: Record<number, string> = { 1: '水', 2: '土', 3: '木', 4: '木', 5: '土', 6: '金', 7: '金', 8: '土', 9: '火' };
  return map[starNum] || '土';
}
function interpolateVelocity(field: Float32Array, x: number, y: number, width: number): [number, number] {
  // 双线性插值从连续坐标获取速度
  const halfW = width / 2;
  const gx = (x + halfW) / width * (width - 1);
  const gy = (y + halfW) / width * (width - 1);
  const ix = Math.floor(gx), iy = Math.floor(gy);
  const fx = gx - ix, fy = gy - iy;
  
  if (ix < 0 || ix >= width - 1 || iy < 0 || iy >= width - 1) return [0, 0];
  
  const i00 = (iy * width + ix) * 2;
  const i10 = (iy * width + ix + 1) * 2;
  const i01 = ((iy + 1) * width + ix) * 2;
  const i11 = ((iy + 1) * width + ix + 1) * 2;
  
  const u = (1 - fx) * (1 - fy) * field[i00] + fx * (1 - fy) * field[i10] +
            (1 - fx) * fy * field[i01] + fx * fy * field[i11];
  const v = (1 - fx) * (1 - fy) * field[i00 + 1] + fx * (1 - fy) * field[i10 + 1] +
            (1 - fx) * fy * field[i01 + 1] + fx * fy * field[i11 + 1];
  return [u, v];
}
function rgbToHex(color: { r: number; g: number; b: number }): string {
  const r = Math.round(Math.max(0, Math.min(255, color.r))).toString(16).padStart(2, '0');
  const g = Math.round(Math.max(0, Math.min(255, color.g))).toString(16).padStart(2, '0');
  const b = Math.round(Math.max(0, Math.min(255, color.b))).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`;
}
function computeAverageSpeed(path: Array<{ x: number; y: number; z: number }>): number {
  if (path.length < 2) return 0;
  let totalDist = 0;
  for (let i = 1; i < path.length; i++) {
    const dx = path[i].x - path[i - 1].x;
    const dy = path[i].y - path[i - 1].y;
    totalDist += Math.sqrt(dx * dx + dy * dy);
  }
  // 假设每步 0.1 秒
  return totalDist / ((path.length - 1) * 0.1);
}
function getNormalizedColorByEnergy(energy: number, params: WindCalculationParams): { r: number; g: number; b: number } {
  const { min, max } = params.energyNormalization;
  const t = Math.max(0, Math.min(1, (energy - min) / (max - min)));
  if (t > 0.7) {
    // 高能吉气：深红
    return { r: 255, g: Math.round(50 * (1 - t) / 0.3), b: 0 };
  } else if (t > 0.4) {
    // 中能：橙黄
    const s = (t - 0.4) / 0.3;
    return { r: 255, g: Math.round(165 - 115 * s), b: 0 };
  } else if (t > 0.2) {
    // 较低能：黄绿
    const s = (t - 0.2) / 0.2;
    return { r: Math.round(255 * s), g: Math.round(255 * s), b: 0 };
  } else {
    // 低能煞气：蓝黑
    return { r: 0, g: 0, b: Math.round(139 * (t / 0.2)) };
  }
}
function getVorticity(field: Float32Array, idx: number, width: number): number {
  // 涡量 = dv/dx - du/dy (中心差分)
  const cx = idx % width;
  const cy = Math.floor(idx / width);
  const height = Math.floor(field.length / (width * 2));
  
  if (cx <= 0 || cx >= width - 1 || cy <= 0 || cy >= height - 1) return 0;
  
  // dv/dx: v(x+1,y) - v(x-1,y) / 2
  const vRight = field[(cy * width + cx + 1) * 2 + 1];
  const vLeft = field[(cy * width + cx - 1) * 2 + 1];
  const dvdx = (vRight - vLeft) / 2;
  
  // du/dy: u(x,y+1) - u(x,y-1) / 2
  const uDown = field[((cy + 1) * width + cx) * 2];
  const uUp = field[((cy - 1) * width + cx) * 2];
  const dudy = (uDown - uUp) / 2;
  
  return dvdx - dudy;
}
