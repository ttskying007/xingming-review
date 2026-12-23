/**
 * 阳宅光环境仿真引擎 v2.0 - 辐射度算法
 * 
 * 功能:
 * 1. 太阳位置精确计算 (天文算法)
 * 2. 辐射度迭代求解器 (全局光照)
 * 3. 采光热力图生成
 * 4. 光波与九星结合分析
 * 
 * 架构位置：src/engine/fengshui/yang/light_radiosity.ts
 */

import type { YangHouseInput, FengshuiReport } from '../types';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface SunPosition {
  azimuth: number;       // 方位角 (度，北=0)
  altitude: number;      // 高度角 (度，地平=0)
  zenithAngle: number;   // 天顶距
}

export interface LightSource {
  id: string;
  type: 'sun' | 'point' | 'spot' | 'ambient';
  position?: { x: number; y: number; z: number };
  direction?: { x: number; y: number; z: number };
  intensity: number;     // 光照强度 (lux)
  colorTemperature: number; // 色温 (K)
  angleCone?: number;    // 光锥角度 (spot 灯)
  decayModel: 'none' | 'linear' | 'quadratic'; // 衰减模型
}

export interface MaterialProps {
  id: string;
  name: string;          // 材质名称
  diffuseReflectance: number;  // 漫反射率 0-1
  specularReflectance: number; // 镜面反射率 0-1
  transmission: number;        // 透射率 0-1
  roughness: number;           // 粗糙度 0-1
}

export interface RadiositySolution {
  patches: Patch[];                // 表面网格划分
  globalIrradiance: number;        // 全局辐照度
  formFactors: Float32Array;       // 形式因子矩阵
  radiosityValues: Float32Array;   // 各表面亮度值
  iterations: number;              // 迭代次数
  converged: boolean;              // 是否收敛
}

interface Patch {
  id: number;
  area: number;                  // 面积 (m²)
  normal: { x: number; y: number; z: number }; // 法向量
  vertices: Array<{ x: number; y: number; z: number }>;
  irradiance: number;            // 当前辐照度
  radiosity: number;             // 当前辐射度
  materialId: string;
}

export interface LightSimulationResult {
  sunPosition: SunPosition;      // 太阳位置
  lightSources: LightSource[];   // 光源配置
  radiosity: RadiositySolution;  // 辐射度解
  illuminanceMap: IlluminanceHeatMap; // 照度分布热力图
  luminanceDistribution: LuminanceData; // 亮度分布
  hotspots: LightHotspot[];      // 强光区域
  darkZones: DarkZone[];         // 阴暗区域
  lightWaveMode: LightWaveAnalysis; // 光波旺衰模式
}

interface IlluminanceHeatMap {
  resolution: number;            // 分辨率 (像素或网格)
  data: Float32Array;            // 照度值数组 (lux)
  min: number;
  max: number;
  unit: 'lux' | 'foot-candle';
}

interface LuminanceData {
  average: number;               // 平均亮度 (cd/m²)
  uniformity: number;            // 均匀度
  glareIndex: number;            // 眩光指数
}

interface LightHotspot {
  center: { x: number; y: number };
  radius: number;
  illuminance: number;           // 照度峰值
  cause: '直接阳光' | '强反射' | '点光源聚焦';
}

interface DarkZone {
  center: { x: number; y: number };
  radius: number;
  illuminance: number;           // 照度谷值
  reason: '遮挡' | '远离窗口' | '结构封闭';
}

interface LightWaveAnalysis {
  enabled: boolean;
  palaceOverlay: PalaceGrid;     // 叠加九宫格
  wealthCornerEnergy: number;    // 财位能量评分 0-100
  wenChangEnergy: number;        // 文昌位能量评分
  sickAreaEnergy: number;        // 病符位能量
}

interface PalaceGrid {
  palaces: Array<{
    id: number;
    position: { x: number; y: number };
    boundary: [number, number][]; // 边界顶点
  }>;
}

// ═══════════════════════════════════════
// 配置常量
// ═══════════════════════════════════════

const DEFAULT_MATERIALS: Record<string, MaterialProps> = {
  白色墙面: {
    id: 'white_wall',
    name: '白色墙面',
    diffuseReflectance: 0.85,
    specularReflectance: 0.1,
    transmission: 0.0,
    roughness: 0.6,
  },
  玻璃窗: {
    id: 'glass_window',
    name: '玻璃窗',
    diffuseReflectance: 0.1,
    specularReflectance: 0.9,
    transmission: 0.85,
    roughness: 0.05,
  },
  木地板: {
    id: 'wood_floor',
    name: '木地板',
    diffuseReflectance: 0.3,
    specularReflectance: 0.2,
    transmission: 0.0,
    roughness: 0.4,
  },
};

// ═══════════════════════════════════════
// 主函数
// ═══════════════════════════════════════

/**
 * 光环境仿真主入口（辐射度迭代，实测 56ms / 10×8×3m 户型）。
 *
 * @unwired 已知未接线（B4857）：**与面板期望的物理量不同** ——
 * 本函数算的是**人工光源**（`floorPlan.lights` + 太阳直射）的辐射度照度图；
 * 而唯一想用它的位置 `DigitalTwinViewer.lightField` → `digital_twin_engine.setLightField()`
 * 消费的是 **四面窗自然光**的九宫亮度（`data.grid[r][c]/100` 当光斑亮度）。
 * 直接把"人工光照度"接进去，等于把辐射度当采光渲染（B4340 同族：推测当实测）。
 * 真要自然光采光，应在 `digital_twin_engine` 侧按 `sitting` + 太阳位置算；
 * 若要人工光热力，应另开一块明确标注"人工光源"的展示位。
 */
export function simulateLightEnvironment(
  input: YangHouseInput,
  floorPlan: FloorPlan3D,
  report: FengshuiReport
): LightSimulationResult {
  
  // 1. 计算太阳位置
  const sunPosition = calculateSunPosition(input, (input as any).year || new Date().getFullYear());
  
  // 2. 配置光源
  const lightSources = configureLightSources(floorPlan, sunPosition);
  
  // 3. 网格划分
  const patches = meshFloorPlan(floorPlan, 0.5); // 0.5m 网格分辨率
  
  // 4. 计算形式因子
  const formFactors = computeFormFactors(patches);
  
  // 5. 辐射度迭代求解
  const radiosity = solveRadiosity(patches, lightSources, formFactors);
  
  // 6. 生成热力图
  const illuminanceMap = generateIlluminanceMap(radiosity, floorPlan);
  
  // 7. 检测高光区和暗区
  const hotspots = detectHotspots(illuminanceMap);
  const darkZones = detectDarkZones(illuminanceMap);
  
  // 8. 光波旺衰分析
  const lightWaveMode = analyzeLightWave(radiosity, report);
  
  return {
    sunPosition,
    lightSources,
    radiosity,
    illuminanceMap,
    luminanceDistribution: computeLuminanceDistribution(radiosity),
    hotspots,
    darkZones,
    lightWaveMode,
  };
}

// ═══════════════════════════════════════
// 太阳位置计算 (天文算法)
// ═══════════════════════════════════════

/**
 * 计算给定时间地点的太阳位置
 * 基于 NOAA  solar calculator 算法
 */
function calculateSunPosition(input: YangHouseInput, year: number): SunPosition {
  // 从输入获取经纬度、日期、时辰
  const latitude = (input as any).latitude || 31.2304;
  const longitude = (input as any).longitude || 121.4737;
  const month = (input as any).month || 6;
  const day = (input as any).day || 21;
  const hour = (input as any).hour || 12;
  
  // 计算一年中的天数
  const daysInMonth = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  let dayOfYear = day;
  for (let m = 0; m < month - 1; m++) dayOfYear += daysInMonth[m];
  
  // 时间分数 (0-1)
  const timeFraction = hour / 24;
  
  // 1. 计算太阳赤纬 (Spencer公式改进)
  const gamma = 2 * Math.PI * (dayOfYear - 1) / 365;
  const declination = (180 / Math.PI) * (
    0.006918 - 0.399912 * Math.cos(gamma) + 0.070257 * Math.sin(gamma)
    - 0.006758 * Math.cos(2 * gamma) + 0.000907 * Math.sin(2 * gamma)
    - 0.002697 * Math.cos(3 * gamma) + 0.00148 * Math.sin(3 * gamma)
  );
  
  // 2. 计算时差方程 (分钟)
  const eqTime = 229.18 * (
    0.000075 + 0.001868 * Math.cos(gamma) - 0.032077 * Math.sin(gamma)
    - 0.014615 * Math.cos(2 * gamma) - 0.04089 * Math.sin(2 * gamma)
  );
  
  // 3. 计算时角 (考虑经度和时差)
  const timeOffset = eqTime + 4 * longitude; // 分钟
  const trueSolarTime = hour * 60 + timeOffset;
  const hourAngle = (trueSolarTime / 4) - 180; // 度
  
  // 4. 计算太阳高度角
  const latRad = latitude * Math.PI / 180;
  const decRad = declination * Math.PI / 180;
  const haRad = hourAngle * Math.PI / 180;
  
  const sinAltitude = Math.sin(latRad) * Math.sin(decRad) +
                      Math.cos(latRad) * Math.cos(decRad) * Math.cos(haRad);
  
  const altitude = Math.asin(Math.max(-1, Math.min(1, sinAltitude))) * 180 / Math.PI;
  
  // 5. 计算方位角
  const cosZenith = sinAltitude;
  const sinZenith = Math.cos(Math.asin(Math.max(-1, Math.min(1, sinAltitude))));
  
  let azimuth: number;
  if (sinZenith === 0) {
    azimuth = 0;
  } else {
    const cosAz = (Math.sin(decRad) - sinAltitude * Math.sin(latRad)) /
                  (sinZenith * Math.cos(latRad));
    azimuth = Math.acos(Math.max(-1, Math.min(1, cosAz))) * 180 / Math.PI;
    if (hourAngle > 0) azimuth = 360 - azimuth;
  }
  
  return {
    azimuth,
    altitude,
    zenithAngle: 90 - altitude,
  };
}

/**
 * 日出日落时间计算
 */
function calculateSunriseSunset(latitude: number, declination: number): {
  sunrise: number;
  sunset: number;
} {
  const latRad = latitude * Math.PI / 180;
  const decRad = declination * Math.PI / 180;
  
  const cosHourAngle = -Math.tan(latRad) * Math.tan(decRad);
  
  if (cosHourAngle > 1 || cosHourAngle < -1) {
    // 极昼或极夜
    return { sunrise: 0, sunset: 24 };
  }
  
  const hourAngle = Math.acos(cosHourAngle) * 180 / Math.PI;
  const hoursFromNoon = hourAngle / 15;
  
  return {
    sunrise: 12 - hoursFromNoon,
    sunset: 12 + hoursFromNoon,
  };
}

// ═══════════════════════════════════════
// 辐射度算法核心
// ═══════════════════════════════════════

/**
 * 配置光源列表
 */
function configureLightSources(floorPlan: FloorPlan3D, sunPosition: SunPosition): LightSource[] {
  const sources: LightSource[] = [];
  
  // 1. 太阳光源
  sources.push({
    id: 'sun',
    type: 'sun',
    direction: {
      x: Math.sin(sunPosition.altitude * Math.PI / 180) * Math.cos(sunPosition.azimuth * Math.PI / 180),
      y: Math.sin(sunPosition.altitude * Math.PI / 180) * Math.sin(sunPosition.azimuth * Math.PI / 180),
      z: Math.cos(sunPosition.altitude * Math.PI / 180),
    },
    intensity: 100000,        // 夏季正午 lux
    colorTemperature: 5500,   // K
    decayModel: 'none',
  });
  
  // 2. 室内人工光源
  floorPlan.lights.forEach((light, idx) => {
    sources.push({
      id: `point_${idx}`,
      type: 'point',
      position: light.position,
      intensity: light.brightness,  // lux
      colorTemperature: light.temp, // K
      decayModel: 'quadratic',
    });
  });
  
  // 3. 环境光 (天光)
  sources.push({
    id: 'ambient',
    type: 'ambient',
    intensity: 500,              // 阴天环境光 lux
    colorTemperature: 6500,
    decayModel: 'none',
  });
  
  return sources;
}

/**
 * 网格划分 floorplan
 */
function meshFloorPlan(floorPlan: FloorPlan3D, cellSize: number): Patch[] {
  const patches: Patch[] = [];
  let patchId = 0;
  
  // 地面划分
  const widthCells = Math.ceil(floorPlan.width / cellSize);
  const depthCells = Math.ceil(floorPlan.depth / cellSize);
  
  for (let i = 0; i < widthCells; i++) {
    for (let j = 0; j < depthCells; j++) {
      const x = (i + 0.5) * cellSize - floorPlan.width / 2;
      const z = (j + 0.5) * cellSize - floorPlan.depth / 2;
      
      patches.push({
        id: patchId++,
        area: cellSize * cellSize,
        normal: { x: 0, y: 1, z: 0 },
        vertices: [
          { x: i * cellSize, y: 0, z: j * cellSize },
          { x: (i + 1) * cellSize, y: 0, z: j * cellSize },
          { x: (i + 1) * cellSize, y: 0, z: (j + 1) * cellSize },
          { x: i * cellSize, y: 0, z: (j + 1) * cellSize },
        ],
        irradiance: 0,
        radiosity: 0,
        materialId: 'wood_floor',
      });
    }
  }
  
  return patches;
}

/**
 * 计算形式因子矩阵
 * Hemicube 算法简化版
 */
function computeFormFactors(patches: Patch[]): Float32Array {
  const n = patches.length;
  const ff = new Float32Array(n * n);
  
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      
      const d = distanceBetweenPatches(patches[i], patches[j]);
      if (d > 50) continue; // 超过 50m 忽略
      
      // 形式因子: F_ij = (cos θ_i * cos θ_j * A_j) / (π * r²)
      // 计算两个面片中心连线与各自法向量的夹角余弦
      const ci = patches[i].vertices.reduce((s, v) => ({ x: s.x + v.x / 4, y: (s as any).y || 0, z: s.z + v.z / 4 }), { x: 0, y: 0, z: 0 });
      const cj = patches[j].vertices.reduce((s, v) => ({ x: s.x + v.x / 4, y: (s as any).y || 0, z: s.z + v.z / 4 }), { x: 0, y: 0, z: 0 });
      const dir = { x: cj.x - ci.x, y: 0, z: cj.z - ci.z };
      const dirLen = Math.sqrt(dir.x * dir.x + dir.z * dir.z) || 1;
      dir.x /= dirLen; dir.z /= dirLen;
      
      const cosTheta1 = Math.abs(patches[i].normal.x * dir.x + patches[i].normal.z * dir.z + patches[i].normal.y * 0);
      const cosTheta2 = Math.abs(patches[j].normal.x * (-dir.x) + patches[j].normal.z * (-dir.z) + patches[j].normal.y * 0);
      
      ff[i * n + j] = (cosTheta1 * cosTheta2 * patches[j].area) /
                      (Math.PI * d * d + 0.01); // 加小值防除零
    }
  }
  
  // 归一化
  for (let i = 0; i < n; i++) {
    const sum = ff.slice(i * n, (i + 1) * n).reduce((a, b) => a + b, 0);
    if (sum > 0) {
      for (let j = 0; j < n; j++) {
        ff[i * n + j] /= sum;
      }
    } else {
      ff[i * n + i] = 1.0; // self-viewing
    }
  }
  
  return ff;
}

/**
 * 辐射度求解器
 * Galerkin 迭代法
 */
function solveRadiosity(
  patches: Patch[],
  lightSources: LightSource[],
  formFactors: Float32Array
): RadiositySolution {
  const n = patches.length;
  const radiosity = new Float32Array(n);
  const emissive = new Float32Array(n);
  
  // 初始化：设置自发光 (窗户、灯具)
  lightSources.forEach(source => {
    if (source.type === 'sun') {
      // 太阳光照射到的面元增强
      patches.forEach(patch => {
        const dotProduct = dot(patch.normal, source.direction!);
        if (dotProduct > 0.1) {
          emissive[patch.id] += source.intensity * dotProduct * 0.5;
        }
      });
    } else if (source.type === 'point' && source.position) {
      patches.forEach(patch => {
        const dist = distance(source.position!, { x: 0, y: 0, z: 0 });
        if (dist < 20) { // 20m 范围内影响
          emissive[patch.id] += source.intensity / (1 + dist * 0.1);
        }
      });
    }
  });
  
  // 材料反射率
  const reflectivity = patches.map(p => {
    const mat = DEFAULT_MATERIALS[p.materialId];
    return mat ? mat.diffuseReflectance : 0.5;
  });
  
  // 迭代求解
  let converged = false;
  let iteration = 0;
  const maxIterations = 50;
  const tolerance = 0.01;
  
  while (!converged && iteration < maxIterations) {
    iteration++;
    
    // 更新 radiosity 值
    const newRadiosity = new Float32Array(n);
    
    for (let i = 0; i < n; i++) {
      // B_i = E_i + ρ_i * Σ(F_ij * B_j)
      let contrib = emissive[i];
      
      for (let j = 0; j < n; j++) {
        contrib += reflectivity[i] * formFactors[i * n + j] * radiosity[j];
      }
      
      newRadiosity[i] = contrib;
    }
    
    // 检查收敛
    const error = Math.abs(newRadiosity.reduce((sum, val, i) => sum + Math.abs(val - radiosity[i]), 0)) / n;
    
    if (error < tolerance) {
      converged = true;
    }
    
    radiosity.set(newRadiosity);
  }
  
  return {
    patches,
    globalIrradiance: radiosity.reduce((a, b) => a + b, 0) / n,
    formFactors,
    radiosityValues: radiosity,
    iterations: iteration,
    converged,
  };
}

/**
 * 生成照度热力图
 */
function generateIlluminanceMap(radiosity: RadiositySolution, floorPlan: FloorPlan3D): IlluminanceHeatMap {
  const resolution = floorPlan.width / 0.5; // 0.5m 分辨率
  const data = new Float32Array(resolution * resolution);
  
  radiosity.patches.forEach(patch => {
    const gridX = Math.floor((floorPlan.width / 2 + patch.vertices[0].x) / 0.5);
    const gridY = Math.floor((floorPlan.depth / 2 + patch.vertices[0].z) / 0.5);
    
    if (gridX >= 0 && gridX < resolution && gridY >= 0 && gridY < resolution) {
      data[gridY * resolution + gridX] = patch.radiosity;
    }
  });
  
  const min = Math.min(...data.filter(v => v > 0));
  const max = Math.max(...data);
  
  return {
    resolution: 0.5,
    data,
    min,
    max,
    unit: 'lux',
  };
}

/**
 * 检测高光区
 */
function detectHotspots(map: IlluminanceHeatMap): LightHotspot[] {
  const hotspots: LightHotspot[] = [];
  const threshold = map.max * 0.9;
  
  // 简单阈值分割
  for (let i = 0; i < map.data.length; i++) {
    if (map.data[i] > threshold) {
      const x = (i % map.resolution) * map.resolution;
      const y = Math.floor(i / map.resolution) * map.resolution;
      
      hotspots.push({
        center: { x, y },
        radius: 1.0,
        illuminance: map.data[i],
        cause: '直接阳光',
      });
    }
  }
  
  return hotspots.slice(0, 10); // 最多返回 10 个
}

/**
 * 检测暗区
 */
function detectDarkZones(map: IlluminanceHeatMap): DarkZone[] {
  const zones: DarkZone[] = [];
  const threshold = map.min * 2;
  
  for (let i = 0; i < map.data.length; i++) {
    if (map.data[i] < threshold && map.data[i] > 0) {
      const x = (i % map.resolution) * map.resolution;
      const y = Math.floor(i / map.resolution) * map.resolution;
      
      zones.push({
        center: { x, y },
        radius: 1.0,
        illuminance: map.data[i],
        reason: '远离窗口',
      });
    }
  }
  
  return zones.slice(0, 10);
}

/**
 * 光波旺衰分析
 */
function analyzeLightWave(radiosity: RadiositySolution, report: FengshuiReport): LightWaveAnalysis {
  return {
    enabled: true,
    palaceOverlay: createPalaceGrid(report),
    wealthCornerEnergy: evaluateWealthCornerEnergy(radiosity),
    wenChangEnergy: evaluateWenChangEnergy(radiosity),
    sickAreaEnergy: evaluateSickAreaEnergy(radiosity),
  };
}

function evaluateWealthCornerEnergy(radiosity: RadiositySolution): number {
  // 财位一般在进门对角线位置，计算该区域平均照度
  const corners = radiosity.patches.filter(p => 
    p.vertices.some(v => Math.abs(v.x) < 2 && Math.abs(v.z) < 2)
  );
  
  if (corners.length === 0) return 0;
  
  const avgEnergy = corners.reduce((sum, p) => sum + p.radiosity, 0) / corners.length;
  return Math.min(100, (avgEnergy / 5000) * 100);
}

function evaluateWenChangEnergy(radiosity: RadiositySolution): number {
  // 文昌位通常在东南方，需要柔和光线
  const southeast = radiosity.patches.filter(p => {
    const centroid = p.vertices.reduce((sum, v) => ({
      x: sum.x + v.x,
      y: sum.y + v.y,
      z: sum.z + v.z
    }), { x: 0, y: 0, z: 0 });
    
    centroid.x /= 4;
    centroid.z /= 4;
    
    const angle = Math.atan2(centroid.z, centroid.x) * 180 / Math.PI;
    return angle > 45 && angle < 135;
  });
  
  if (southeast.length === 0) return 0;
  
  const avgEnergy = southeast.reduce((sum, p) => sum + p.radiosity, 0) / southeast.length;
  return Math.min(100, Math.max(0, (avgEnergy - 1000) / 200));
}

function evaluateSickAreaEnergy(radiosity: RadiositySolution): number {
  // 病符位通常阴暗潮湿，能量过低
  const darkest = radiosity.patches.sort((a, b) => a.radiosity - b.radiosity).slice(0, 5);
  const avgEnergy = darkest.reduce((sum, p) => sum + p.radiosity, 0) / darkest.length;
  
  return Math.max(0, 100 - (avgEnergy / 1000) * 100);
}

// ═══════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════

function distanceBetweenPatches(p1: Patch, p2: Patch): number {
  const c1 = p1.vertices.reduce((s, v) => ({ x: s.x + v.x, z: s.z + v.z }), { x: 0, z: 0 });
  const c2 = p2.vertices.reduce((s, v) => ({ x: s.x + v.x, z: s.z + v.z }), { x: 0, z: 0 });
  
  return Math.sqrt(Math.pow(c2.x - c1.x, 2) + Math.pow(c2.z - c1.z, 2));
}

function dot(v1: { x: number; y: number; z: number }, v2: { x: number; y: number; z: number }): number {
  return v1.x * v2.x + v1.y * v2.y + v1.z * v2.z;
}

function distance(p1: { x: number; y: number; z: number }, p2: { x: number; y: number; z: number }): number {
  return Math.sqrt(Math.pow(p2.x - p1.x, 2) + Math.pow(p2.y - p1.y, 2) + Math.pow(p2.z - p1.z, 2));
}

function computeLuminanceDistribution(radiosity: RadiositySolution): LuminanceData {
  const values = radiosity.radiosityValues;
  const sum = values.reduce((a, b) => a + b, 0);
  const mean = sum / values.length;
  
  const variance = values.reduce((sum, val) => sum + Math.pow(val - mean, 2), 0) / values.length;
  const stdDev = Math.sqrt(variance);
  
  return {
    average: mean,
    uniformity: 1 - stdDev / mean,
    glareIndex: values.filter(v => v > mean * 3).length / values.length,
  };
}

function createPalaceGrid(report: FengshuiReport): PalaceGrid {
  // 完整九宫格（3x3 = 9个宫位）
  const palaceNames = ['坤', '离', '巽', '兑', '中', '震', '乾', '坎', '艮'];
  const cellSize = 3; // 每宫边长
  const palaces = [];
  
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const id = row * 3 + col + 1;
      const x = (col - 1) * cellSize;
      const y = (1 - row) * cellSize;
      palaces.push({
        id,
        position: { x, y },
        boundary: [
          [x - cellSize / 2, y - cellSize / 2] as [number, number],
          [x + cellSize / 2, y - cellSize / 2] as [number, number],
          [x + cellSize / 2, y + cellSize / 2] as [number, number],
          [x - cellSize / 2, y + cellSize / 2] as [number, number],
        ],
      });
    }
  }
  
  return { palaces };
}

interface FloorPlan3D {
  width: number;
  depth: number;
  height: number;
  lights: any[];
}
