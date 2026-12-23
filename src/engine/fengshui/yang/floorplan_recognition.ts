/**
 * 户型图 AI 识别引擎 v1.0
 *
 * 技术方案（纯 Canvas API + 简单 CV 算法）：
 * 1. 上传电子版户型图 → Canvas 绘制 → 灰度化/二值化/Canny 边缘检测
 * 2. 直线检测（Hough 变换）→ 墙体提取 → 矩形拟合矫正
 * 3. 门窗识别: 基于墙体间断特征 + 弧形特征检测门、矩形间断检测窗
 * 4. 输出可编辑 FloorPlan 对象（带墙体/门窗/房间划分）
 * 5. 手绘矫正: 将不规则线条 snap 到最近的正交/45度角
 *
 * 架构位置：src/engine/fengshui/yang/floorplan_recognition.ts
 */

import type { FloorPlan, FloorPlanRoom, DoorPosition } from './floorplan_models';
import type { WallSeg } from './floorplan_morphology';
import {
  otsuThreshold,
  morphologyClose,
  mergeCollinearWalls,
  filterIsolatedWalls,
  filterSmallRooms,
  stepConfidence,
} from './floorplan_morphology';

// ═══════════════════════════════════════
// 类型定义
// ═══════════════════════════════════════

export interface RecognitionResult {
  floorPlan: FloorPlan;
  confidence: number;        // 0-1 整体识别置信度
  walls: WallSegment[];
  /** R6-1：外墙（四边闭合墙体） */
  outerWalls: WallSegment[];
  /** R6-1：内墙（中间分隔墙体） */
  innerWalls: WallSegment[];
  /** R6-1：承重墙 */
  loadBearingWalls: WallSegment[];
  /** R6-1：各算法分步置信度 */
  wallConfidence: { algorithm: string; confidence: number; wallCount: number }[];
  doors: DetectedDoor[];
  windows: DetectedWindow[];
  rawEdges: ImageData | null;
  debugInfo: string[];
}

interface WallSegment {
  id: string;
  x1: number; y1: number;
  x2: number; y2: number;
  thickness: number;
  confidence: number;
  isLoadBearing?: boolean;
}

interface DetectedDoor {
  x: number; y: number;
  width: number;
  direction: 'north' | 'south' | 'east' | 'west';
  type: 'swing' | 'sliding';
}

interface DetectedWindow {
  x: number; y: number;
  width: number; height: number;
  wallSide: 'north' | 'south' | 'east' | 'west';
}

interface HoughLine {
  rho: number;
  theta: number;
  votes: number;
}

interface Point { x: number; y: number }

// ═══════════════════════════════════════
// 主函数
// ═══════════════════════════════════════

/**
 * 从户型图图片识别出 FloorPlan 结构（**主线程整体入口**，依赖 DOM）
 * @param imageSource - HTMLImageElement 或 Canvas 或 ImageData
 * @param options - 识别参数
 *
 * @unwired 已知未接线（B4857）：**主链走 `recognizeFloorPlanAsync()`**（`floorplan_worker_client.ts`），
 * 它是「AI 识别优先 → 失败降级 `recognizeFloorPlanLegacy()`」的混合入口；
 * 而 Worker 侧（`floorplan_worker.ts`）复用的是**底层函数**（`otsuThreshold`/`morphologyClose`/
 * `mergeCollinearWalls`…），不是这个整体入口。
 * 本函数还要求 `HTMLImageElement`/`Canvas`（**Worker 里不可用**），因此无法被新链路复用。
 * 若要做"纯浏览器端降级"，应调用 `recognizeFloorPlanLegacy()` 而不是本函数。
 */
export async function recognizeFloorPlan(
  imageSource: HTMLImageElement | HTMLCanvasElement | ImageData,
  options: {
    cannyLow?: number;
    cannyHigh?: number;
    houghThreshold?: number;
    minWallLength?: number;
    snapAngle?: number;
    resolution?: number; // R2-4: 像素/米，用于折算最小房间面积
  } = {}
): Promise<RecognitionResult> {
  const {
    houghThreshold = 80,
    minWallLength = 30,
    snapAngle = 5,
  } = options;

  const debugInfo: string[] = [];

  // Step 1: 获取图像数据
  const { imageData, width, height } = getImageData(imageSource);
  debugInfo.push(`图像尺寸: ${width}x${height}`);

  // Step 2: 灰度化
  const gray = toGrayscale(imageData);
  debugInfo.push('灰度化完成');

  // Step 3: 高斯模糊降噪
  const blurred = gaussianBlur(gray, width, height, 2);
  debugInfo.push('高斯模糊完成');

  // Step 3b: Otsu 自适应阈值（caller 未显式指定时派生 Canny 双阈值）
  const otsu = otsuThreshold(blurred);
  const cannyHigh = options.cannyHigh ?? Math.max(60, Math.min(200, Math.round(otsu)));
  const cannyLow = options.cannyLow ?? Math.round(cannyHigh * 0.4);
  debugInfo.push(`Otsu 阈值 ${otsu}，Canny 派生 ${cannyLow}-${cannyHigh}`);

  // Step 4: Canny 边缘检测
  let edges = cannyEdgeDetection(blurred, width, height, cannyLow, cannyHigh);
  debugInfo.push(`Canny 边缘检测完成，阈值: ${cannyLow}-${cannyHigh}`);

  // Step 4b: 形态学闭运算连接断墙（膨胀+腐蚀）
  edges = morphologyClose(edges, width, height, 1);
  debugInfo.push('形态学闭运算完成（连接断墙）');

  // Step 5: Hough 变换检测直线
  // R2-4: 自适应 Hough 阈值——按边缘像素总量动态设阈，避免高分图误检
  const edgePixelCount = edges.reduce((sum, v) => sum + (v === 255 ? 1 : 0), 0);
  const adaptiveHoughThreshold = options.houghThreshold ?? Math.max(120, Math.round(edgePixelCount * 0.005));
  const lines = houghLineDetection(edges, width, height, adaptiveHoughThreshold);
  debugInfo.push(`Hough 变换检测到 ${lines.length} 条直线（自适应阈值 ${adaptiveHoughThreshold}，边缘像素 ${edgePixelCount}）`);

  // Step 6: 直线聚类与合并
  // R2-4: 合并容差按墙厚自适应——双线墙（内外边缘 12-20px）容差放宽到墙厚上限
  const wallThicknessEstimate = 12; // 默认墙厚估计（像素）
  const rhoTolerance = Math.max(10, wallThicknessEstimate * 1.5); // 放宽到墙厚上限
  const mergedLines = mergeCloseLines(lines, rhoTolerance, 5);
  debugInfo.push(`合并后 ${mergedLines.length} 条墙体线段（rho容差 ${rhoTolerance.toFixed(0)}）`);

  // Step 7: 从直线中提取墙体——R2-4 PPHT 分段提取（不再全画幅裁剪）
  const walls = extractWallsPPHT(mergedLines, edges, width, height, minWallLength);
  debugInfo.push(`提取 ${walls.length} 段墙体（PPHT 分段提取，边缘覆盖率过滤）`);

  // Step 8: 矫正 - snap 到正交/45度角
  const snappedWalls = snapWallsToGrid(walls, snapAngle);
  debugInfo.push(`角度矫正完成（snap ${snapAngle}°）`);

  // Step 8b: 共线墙段合并（角度差<5° 且间距<墙厚）+ 剔除孤立短墙
  const mergedWalls = mergeCollinearWalls(snappedWalls, 5, 8);
  debugInfo.push(`共线合并后 ${mergedWalls.length} 段墙体`);
  const cleanWalls = filterIsolatedWalls(mergedWalls, minWallLength, 12);
  debugInfo.push(`剔除孤立短墙后 ${cleanWalls.length} 段墙体`);

  // Step 9: 检测门窗（墙体间断处）
  const doors = detectDoors(cleanWalls, edges, width, height);
  const windows = detectWindows(cleanWalls, edges, width, height);
  debugInfo.push(`检测到 ${doors.length} 扇门, ${windows.length} 个窗`);

  // Step 10: 划分房间区域
  // R2-4: 最小房间面积按比例尺折算（≥2㎡），避免高分辨率图漏判小房间
  const resolution = options.resolution ?? 50; // 默认 50px/m
  const minRoomArea = Math.max(500, Math.round(2 * resolution * resolution));
  const rawRooms = segmentRooms(cleanWalls, width, height, minRoomArea);
  // Step 10b: 过滤面积过小与走廊误判（狭长比≥6）
  const rooms = filterSmallRooms(rawRooms, minRoomArea, 6);
  debugInfo.push(`划分 ${rawRooms.length} 个区域，过滤后 ${rooms.length} 个房间（minArea=${minRoomArea}px²）`);

  // Step 11: 构建 FloorPlan 对象
  const floorPlan = buildFloorPlan(rooms, doors, width, height);

  // R6-1: 多算法并行
  // 算法B：形态学+连通域（在灰度图上运行）
  const wallsB = algorithmBMorphology(blurred, width, height);
  debugInfo.push(`算法B（形态学）检测到 ${wallsB.length} 段墙体`);

  // 算法C：色彩聚类区域分割（在原始图像上运行）
  const wallsC = algorithmCRegion(imageData, width, height);
  debugInfo.push(`算法C（区域分割）检测到 ${wallsC.length} 段墙体`);

  // 投票融合：算法A(cleanWalls) + 算法B + 算法C
  const { fused: fusedWalls, wallConfidence } = voteFuseWalls(
    cleanWalls, wallsB, wallsC, width, height,
  );
  debugInfo.push(`投票融合后 ${fusedWalls.length} 段墙体`);

  // 算法D：结构先验正交化与承重墙标注
  const finalWalls = algorithmDStructural(fusedWalls, width, height);
  debugInfo.push(`结构验证后 ${finalWalls.length} 段墙体`);

  // 计算置信度——R2-4: 分步加权聚合，每步输出到 debugInfo
  const wallConf = finalWalls.length > 0
    ? finalWalls.reduce((s, w) => s + w.confidence, 0) / finalWalls.length
    : 0;
  const stepValues = [
    { name: '墙体提取', value: Math.min(1, finalWalls.length / 8), weight: 0.3 },
    { name: '墙体置信', value: wallConf, weight: 0.2 },
    { name: '房间分割', value: Math.min(1, rooms.length / 3), weight: 0.3 },
    { name: '门窗识别', value: Math.min(1, (doors.length + windows.length) / 2), weight: 0.2 },
  ];
  const confidence = stepConfidence(stepValues);
  for (const s of stepValues) {
    debugInfo.push(`  置信度·${s.name}: ${(s.value * 100).toFixed(1)}% (权重 ${s.weight})`);
  }
  debugInfo.push(`整体置信度: ${(confidence * 100).toFixed(1)}%`);

  // 构建边缘调试图
  const rawEdges = buildEdgeImageData(edges, width, height);

  // R6-1：将 finalWalls 分类为外墙/内墙，并识别承重墙
  const wallsWithId: WallSegment[] = finalWalls.map((w, i) => ({
    id: `wall_${i}`,
    x1: w.x1, y1: w.y1,
    x2: w.x2, y2: w.y2,
    thickness: w.thickness,
    confidence: w.confidence,
    isLoadBearing: (w as any).isLoadBearing,
  }));
  const { outerWalls, innerWalls } = classifyWalls(wallsWithId, width, height);
  const loadBearingWalls = detectLoadBearingWalls(wallsWithId, outerWalls, width, height);

  return {
    floorPlan,
    confidence,
    walls: wallsWithId,
    outerWalls,
    innerWalls,
    loadBearingWalls,
    wallConfidence,
    doors,
    windows,
    rawEdges,
    debugInfo,
  };
}

/**
 * 手绘矫正：将不规则线条 snap 到最近的正交/45度角
 *
 * @unwired 已知未接线（B4857）：**无调用方，也无 UI 入口**。
 * 注意与面板里的"手绘风（hand-drawn）"**不是同一件事** —— 那是形峦线稿的**渲染风格**
 * （`useYinDerived` 的 `sketchStyle`），与本函数（把歪掉的户型线条拉直）无关。
 * 若将来要做"手绘户型图录入"，应在 `FengshuiHomeLayoutPanel` 的上传流程里，
 * 对 `recognizeFloorPlanLegacy()` 的 `rawEdges` 后处理时调用本函数。
 */
export function rectifyHandDrawn(
  points: Point[],
  snapDegrees: number = 5
): Point[] {
  if (points.length < 2) return points;
  const result: Point[] = [points[0]];

  for (let i = 1; i < points.length; i++) {
    const prev = result[result.length - 1];
    const curr = points[i];
    const dx = curr.x - prev.x;
    const dy = curr.y - prev.y;
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;

    // Snap 到最近的 0/45/90/135/180 度
    const snapAngles = [0, 45, 90, 135, 180, -45, -90, -135, -180];
    let bestAngle = angle;
    let minDiff = Infinity;
    for (const sa of snapAngles) {
      const diff = Math.abs(angle - sa);
      if (diff < minDiff && diff <= snapDegrees * 3) {
        minDiff = diff;
        bestAngle = sa;
      }
    }

    const length = Math.sqrt(dx * dx + dy * dy);
    const radians = bestAngle * Math.PI / 180;
    result.push({
      x: prev.x + length * Math.cos(radians),
      y: prev.y + length * Math.sin(radians),
    });
  }

  return result;
}

// ═══════════════════════════════════════
// 图像处理算法
// ═══════════════════════════════════════

function getImageData(source: HTMLImageElement | HTMLCanvasElement | ImageData): {
  imageData: Uint8ClampedArray; width: number; height: number;
} {
  if (source instanceof ImageData) {
    return { imageData: source.data, width: source.width, height: source.height };
  }
  
  const canvas = document.createElement('canvas');
  const width = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const height = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  canvas.width = width;
  canvas.height = height;
  
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(source, 0, 0);
  const data = ctx.getImageData(0, 0, width, height);
  return { imageData: data.data, width, height };
}

function toGrayscale(data: Uint8ClampedArray): Uint8Array {
  const gray = new Uint8Array(data.length / 4);
  for (let i = 0; i < gray.length; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return gray;
}

function gaussianBlur(gray: Uint8Array, w: number, h: number, sigma: number): Uint8Array {
  const result = new Uint8Array(gray.length);
  const size = Math.ceil(sigma * 3) * 2 + 1;
  const half = Math.floor(size / 2);
  
  // 生成高斯核
  const kernel: number[] = [];
  let sum = 0;
  for (let i = 0; i < size; i++) {
    const x = i - half;
    const val = Math.exp(-(x * x) / (2 * sigma * sigma));
    kernel.push(val);
    sum += val;
  }
  for (let i = 0; i < size; i++) kernel[i] /= sum;
  
  // 水平方向卷积
  const temp = new Uint8Array(gray.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let val = 0;
      for (let k = 0; k < size; k++) {
        const px = Math.min(w - 1, Math.max(0, x + k - half));
        val += gray[y * w + px] * kernel[k];
      }
      temp[y * w + x] = Math.round(val);
    }
  }
  
  // 垂直方向卷积
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let val = 0;
      for (let k = 0; k < size; k++) {
        const py = Math.min(h - 1, Math.max(0, y + k - half));
        val += temp[py * w + x] * kernel[k];
      }
      result[y * w + x] = Math.round(val);
    }
  }
  
  return result;
}

function cannyEdgeDetection(
  gray: Uint8Array, w: number, h: number,
  lowThreshold: number, highThreshold: number
): Uint8Array {
  const edges = new Uint8Array(w * h);
  
  // Sobel 梯度
  const gx = new Float32Array(w * h);
  const gy = new Float32Array(w * h);
  const magnitude = new Float32Array(w * h);
  const direction = new Float32Array(w * h);
  
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      gx[idx] = (
        -gray[(y-1)*w + x-1] + gray[(y-1)*w + x+1]
        -2*gray[y*w + x-1] + 2*gray[y*w + x+1]
        -gray[(y+1)*w + x-1] + gray[(y+1)*w + x+1]
      );
      gy[idx] = (
        -gray[(y-1)*w + x-1] - 2*gray[(y-1)*w + x] - gray[(y-1)*w + x+1]
        +gray[(y+1)*w + x-1] + 2*gray[(y+1)*w + x] + gray[(y+1)*w + x+1]
      );
      magnitude[idx] = Math.sqrt(gx[idx] * gx[idx] + gy[idx] * gy[idx]);
      direction[idx] = Math.atan2(gy[idx], gx[idx]);
    }
  }
  
  // 非极大值抑制
  const nms = new Float32Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const angle = ((direction[idx] * 180 / Math.PI) + 180) % 180;
      let n1 = 0, n2 = 0;
      
      if (angle < 22.5 || angle >= 157.5) {
        n1 = magnitude[y * w + x - 1];
        n2 = magnitude[y * w + x + 1];
      } else if (angle < 67.5) {
        n1 = magnitude[(y-1) * w + x + 1];
        n2 = magnitude[(y+1) * w + x - 1];
      } else if (angle < 112.5) {
        n1 = magnitude[(y-1) * w + x];
        n2 = magnitude[(y+1) * w + x];
      } else {
        n1 = magnitude[(y-1) * w + x - 1];
        n2 = magnitude[(y+1) * w + x + 1];
      }
      
      nms[idx] = (magnitude[idx] >= n1 && magnitude[idx] >= n2) ? magnitude[idx] : 0;
    }
  }
  
  // 双阈值与滞后连接
  for (let i = 0; i < w * h; i++) {
    if (nms[i] >= highThreshold) edges[i] = 255;
    else if (nms[i] >= lowThreshold) edges[i] = 128; // 弱边缘
  }
  
  // 连接弱边缘
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (edges[y * w + x] === 128) {
        let hasStrong = false;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (edges[(y+dy) * w + x + dx] === 255) hasStrong = true;
          }
        }
        edges[y * w + x] = hasStrong ? 255 : 0;
      }
    }
  }
  
  return edges;
}

function houghLineDetection(
  edges: Uint8Array, w: number, h: number, threshold: number
): HoughLine[] {
  const maxRho = Math.ceil(Math.sqrt(w * w + h * h));
  const thetaSteps = 180;
  const accumulator = new Int32Array(2 * maxRho * thetaSteps);
  
  // 投票
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (edges[y * w + x] !== 255) continue;
      for (let t = 0; t < thetaSteps; t++) {
        const theta = (t * Math.PI) / thetaSteps;
        const rho = Math.round(x * Math.cos(theta) + y * Math.sin(theta));
        accumulator[(rho + maxRho) * thetaSteps + t]++;
      }
    }
  }
  
  // 提取峰值
  const lines: HoughLine[] = [];
  for (let r = 0; r < 2 * maxRho; r++) {
    for (let t = 0; t < thetaSteps; t++) {
      const votes = accumulator[r * thetaSteps + t];
      if (votes >= threshold) {
        lines.push({
          rho: r - maxRho,
          theta: (t * Math.PI) / thetaSteps,
          votes,
        });
      }
    }
  }
  
  return lines.sort((a, b) => b.votes - a.votes).slice(0, 100);
}

function mergeCloseLines(lines: HoughLine[], rhoTolerance: number, thetaTolerance: number): HoughLine[] {
  const merged: HoughLine[] = [];
  const used = new Set<number>();
  
  for (let i = 0; i < lines.length; i++) {
    if (used.has(i)) continue;
    let avgRho = lines[i].rho;
    let avgTheta = lines[i].theta;
    let count = 1;
    let maxVotes = lines[i].votes;
    
    for (let j = i + 1; j < lines.length; j++) {
      if (used.has(j)) continue;
      const dRho = Math.abs(lines[j].rho - lines[i].rho);
      const dTheta = Math.abs(lines[j].theta - lines[i].theta);
      if (dRho < rhoTolerance && dTheta < (thetaTolerance * Math.PI / 180)) {
        avgRho += lines[j].rho;
        avgTheta += lines[j].theta;
        count++;
        maxVotes = Math.max(maxVotes, lines[j].votes);
        used.add(j);
      }
    }
    
    merged.push({ rho: avgRho / count, theta: avgTheta / count, votes: maxVotes });
    used.add(i);
  }
  
  return merged;
}

function extractWalls(lines: HoughLine[], w: number, h: number, minLength: number): WallSegment[] {
  const walls: WallSegment[] = [];
  
  for (const line of lines) {
    const cosT = Math.cos(line.theta);
    const sinT = Math.sin(line.theta);
    
    let x1: number, y1: number, x2: number, y2: number;
    
    if (Math.abs(sinT) < 0.01) {
      // 近似竖线
      x1 = x2 = Math.round(line.rho / cosT);
      y1 = 0; y2 = h;
    } else if (Math.abs(cosT) < 0.01) {
      // 近似横线
      y1 = y2 = Math.round(line.rho / sinT);
      x1 = 0; x2 = w;
    } else {
      x1 = 0; y1 = Math.round(line.rho / sinT);
      x2 = w; y2 = Math.round((line.rho - w * cosT) / sinT);
    }
    
    // 裁剪到图像范围
    x1 = Math.max(0, Math.min(w, x1));
    y1 = Math.max(0, Math.min(h, y1));
    x2 = Math.max(0, Math.min(w, x2));
    y2 = Math.max(0, Math.min(h, y2));
    
    const length = Math.sqrt((x2-x1)**2 + (y2-y1)**2);
    if (length >= minLength) {
      walls.push({ id: `wall_${walls.length}`, x1, y1, x2, y2, thickness: 8, confidence: Math.min(1, line.votes / 150) });
    }
  }
  
  return walls;
}

/**
 * R2-4: PPHT（概率霍夫）分段线段提取
 *
 * 沿每条 Hough 候选直线扫描连续边缘像素 run，仅保留实际有边缘覆盖的墙段。
 * 起止点为真实端点（不再全画幅裁剪），并记录"边缘覆盖率"，低于阈值的丢弃。
 *
 * 核心改进：
 * - 消除全画幅线段把短墙拉成跨图长线的问题
 * - 消除装饰线/家具线假墙（边缘覆盖率低的丢弃）
 * - 端点变为真实端点，使 mergeCollinearWalls 可正常合并
 */
function extractWallsPPHT(
  lines: HoughLine[],
  edges: Uint8Array,
  w: number,
  h: number,
  minLength: number,
): WallSegment[] {
  const walls: WallSegment[] = [];
  const minCoverage = 0.35; // 边缘覆盖率阈值：低于 35% 的线段丢弃
  const gapTolerance = 3; // 连续边缘允许的间隔（像素）

  for (const line of lines) {
    const cosT = Math.cos(line.theta);
    const sinT = Math.sin(line.theta);

    // 沿直线参数化采样：从直线的一端到另一端
    // 计算直线与图像边界的交点（全画幅端点）
    let xStart: number, yStart: number, xEnd: number, yEnd: number;

    if (Math.abs(sinT) < 0.01) {
      xStart = xEnd = Math.round(line.rho / cosT);
      yStart = 0; yEnd = h;
    } else if (Math.abs(cosT) < 0.01) {
      yStart = yEnd = Math.round(line.rho / sinT);
      xStart = 0; xEnd = w;
    } else {
      xStart = 0; yStart = Math.round(line.rho / sinT);
      xEnd = w; yEnd = Math.round((line.rho - w * cosT) / sinT);
    }

    // 裁剪到图像范围
    xStart = Math.max(0, Math.min(w, xStart));
    yStart = Math.max(0, Math.min(h, yStart));
    xEnd = Math.max(0, Math.min(w, xEnd));
    yEnd = Math.max(0, Math.min(h, yEnd));

    const totalLen = Math.sqrt((xEnd - xStart) ** 2 + (yEnd - yStart) ** 2);
    if (totalLen < minLength) continue;

    // 沿直线逐像素扫描，检测边缘覆盖 run
    const steps = Math.ceil(totalLen);
    const dx = (xEnd - xStart) / steps;
    const dy = (yEnd - yStart) / steps;

    // 收集边缘像素覆盖情况
    const edgeHits: boolean[] = [];
    for (let s = 0; s <= steps; s++) {
      const px = Math.round(xStart + dx * s);
      const py = Math.round(yStart + dy * s);
      // 检查该位置是否有边缘像素（含垂直方向 ±2 像素的容差）
      let hit = false;
      for (let off = -2; off <= 2 && !hit; off++) {
        // 沿垂直于直线的方向搜索
        const perpX = Math.round(px + off * (-sinT));
        const perpY = Math.round(py + off * cosT);
        if (perpX >= 0 && perpX < w && perpY >= 0 && perpY < h) {
          if (edges[perpY * w + perpX] === 255) hit = true;
        }
      }
      edgeHits.push(hit);
    }

    // 分段：找连续的边缘 run（允许 gapTolerance 间隔）
    let runStart = -1;
    let gapCount = 0;

    for (let s = 0; s < edgeHits.length; s++) {
      if (edgeHits[s]) {
        if (runStart === -1) runStart = s;
        gapCount = 0;
      } else {
        if (runStart !== -1) {
          gapCount++;
          if (gapCount > gapTolerance) {
            // run 结束，检查是否为有效墙段
            const runEnd = s - gapCount;
            const runLen = (runEnd - runStart) / steps * totalLen;
            if (runLen >= minLength) {
              const t1 = runStart / steps;
              const t2 = runEnd / steps;
              const sx = Math.round(xStart + dx * t1 * steps);
              const sy = Math.round(yStart + dy * t1 * steps);
              const ex = Math.round(xStart + dx * t2 * steps);
              const ey = Math.round(yStart + dy * t2 * steps);
              // 边缘覆盖率
              const coverage = edgeHits.slice(runStart, runEnd + 1).filter(Boolean).length / (runEnd - runStart + 1);
              if (coverage >= minCoverage) {
                walls.push({
                  id: `wall_${walls.length}`, x1: sx, y1: sy, x2: ex, y2: ey,
                  thickness: 8,
                  confidence: Math.min(1, coverage * line.votes / 150),
                });
              }
            }
            runStart = -1;
            gapCount = 0;
          }
        }
      }
    }
    // 处理末尾 run
    if (runStart !== -1) {
      const runEnd = edgeHits.length - 1 - gapCount;
      const runLen = (runEnd - runStart) / steps * totalLen;
      if (runLen >= minLength) {
        const t1 = runStart / steps;
        const t2 = runEnd / steps;
        const sx = Math.round(xStart + dx * t1 * steps);
        const sy = Math.round(yStart + dy * t1 * steps);
        const ex = Math.round(xStart + dx * t2 * steps);
        const ey = Math.round(yStart + dy * t2 * steps);
        const coverage = edgeHits.slice(runStart, runEnd + 1).filter(Boolean).length / (runEnd - runStart + 1);
        if (coverage >= minCoverage) {
          walls.push({
            id: `wall_${walls.length}`, x1: sx, y1: sy, x2: ex, y2: ey,
            thickness: 8,
            confidence: Math.min(1, coverage * line.votes / 150),
          });
        }
      }
    }
  }

  return walls;
}

function snapWallsToGrid(walls: WallSegment[], snapDegrees: number): WallSegment[] {
  return walls.map(wall => {
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const angle = Math.atan2(dy, dx) * 180 / Math.PI;
    
    // Snap 到最近的 0/90/45/135
    const targets = [0, 90, -90, 180, -180, 45, -45, 135, -135];
    let bestTarget = angle;
    let minDiff = Infinity;
    for (const t of targets) {
      const diff = Math.abs(angle - t);
      if (diff < minDiff) {
        minDiff = diff;
        bestTarget = t;
      }
    }
    
    if (minDiff <= snapDegrees) {
      const length = Math.sqrt(dx * dx + dy * dy);
      const rad = bestTarget * Math.PI / 180;
      return {
        ...wall,
        x2: wall.x1 + length * Math.cos(rad),
        y2: wall.y1 + length * Math.sin(rad),
      };
    }
    return wall;
  });
}

function detectDoors(walls: WallSeg[], edges: Uint8Array, w: number, h: number): DetectedDoor[] {
  const doors: DetectedDoor[] = [];
  
  // 检测墙体间断（弧形特征=开门弧）
  for (const wall of walls) {
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const isHorizontal = Math.abs(dy) < Math.abs(dx);
    const length = Math.sqrt(dx * dx + dy * dy);
    
    // 沿墙体检测间断
    const steps = Math.floor(length / 10);
    let gapStart = -1;
    
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const px = Math.round(wall.x1 + dx * t);
      const py = Math.round(wall.y1 + dy * t);
      
      if (px >= 0 && px < w && py >= 0 && py < h) {
        const isEdge = edges[py * w + px] === 255;
        if (!isEdge && gapStart === -1) {
          gapStart = s;
        } else if (isEdge && gapStart !== -1) {
          const gapSize = (s - gapStart) * 10;
          if (gapSize >= 60 && gapSize <= 120) {
            // 门宽度通常60-120像素
            const doorT = (gapStart + s) / 2 / steps;
            doors.push({
              x: Math.round(wall.x1 + dx * doorT),
              y: Math.round(wall.y1 + dy * doorT),
              width: gapSize,
              direction: isHorizontal ? 'south' : 'east',
              type: 'swing',
            });
          }
          gapStart = -1;
        }
      }
    }
  }
  
  return doors;
}

function detectWindows(walls: WallSeg[], edges: Uint8Array, w: number, h: number): DetectedWindow[] {
  const windows: DetectedWindow[] = [];
  
  // 窗户特征：墙体上的双线间断（较短间断+内侧有平行线）
  for (const wall of walls) {
    const isOuter = wall.x1 <= 5 || wall.y1 <= 5 || wall.x2 >= w - 5 || wall.y2 >= h - 5;
    if (!isOuter) continue;
    
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const isHorizontal = Math.abs(dy) < Math.abs(dx);
    const length = Math.sqrt(dx * dx + dy * dy);
    const steps = Math.floor(length / 8);
    let gapStart = -1;
    
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const px = Math.round(wall.x1 + dx * t);
      const py = Math.round(wall.y1 + dy * t);
      
      if (px >= 0 && px < w && py >= 0 && py < h) {
        const isEdge = edges[py * w + px] === 255;
        if (!isEdge && gapStart === -1) gapStart = s;
        else if (isEdge && gapStart !== -1) {
          const gapSize = (s - gapStart) * 8;
          if (gapSize >= 40 && gapSize <= 200) {
            const winT = (gapStart + s) / 2 / steps;
            windows.push({
              x: Math.round(wall.x1 + dx * winT),
              y: Math.round(wall.y1 + dy * winT),
              width: gapSize,
              height: 15,
              wallSide: isHorizontal ? (wall.y1 < 10 ? 'north' : 'south') : (wall.x1 < 10 ? 'west' : 'east'),
            });
          }
          gapStart = -1;
        }
      }
    }
  }
  
  return windows;
}

function segmentRooms(walls: WallSeg[], w: number, h: number, minArea: number = 500): FloorPlanRoom[] {
  // 简化版房间分割：使用flood fill在墙体围合区域内
  const grid = new Uint8Array(w * h);
  
  // 标记墙体像素
  for (const wall of walls) {
    rasterizeLine(grid, w, wall.x1, wall.y1, wall.x2, wall.y2, wall.thickness);
  }
  
  // Flood fill 找连通区域
  const rooms: FloorPlanRoom[] = [];
  const visited = new Uint8Array(w * h);
  let roomIndex = 0;
  
  for (let y = 0; y < h; y += 20) {
    for (let x = 0; x < w; x += 20) {
      if (grid[y * w + x] !== 0 || visited[y * w + x] !== 0) continue;
      
      // Flood fill 此连通区域
      const region = floodFill(grid, visited, w, h, x, y);
      if (region.area > minArea) { // R2-4: 最小房间面积按比例尺折算
        roomIndex++;
        const roomType = guessRoomType(region, roomIndex);
        rooms.push({
          id: `room_${roomIndex}`,
          name: roomType.name,
          type: roomType.type,
          x: region.minX,
          y: region.minY,
          width: region.maxX - region.minX,
          height: region.maxY - region.minY,
        });
      }
    }
  }
  
  return rooms;
}

function rasterizeLine(grid: Uint8Array, w: number, x1: number, y1: number, x2: number, y2: number, thickness: number): void {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
  if (steps === 0) return;
  const dx = (x2 - x1) / steps;
  const dy = (y2 - y1) / steps;
  const half = Math.floor(thickness / 2);
  
  for (let s = 0; s <= steps; s++) {
    const cx = Math.round(x1 + dx * s);
    const cy = Math.round(y1 + dy * s);
    for (let t = -half; t <= half; t++) {
      const px = cx + (Math.abs(dy) > Math.abs(dx) ? t : 0);
      const py = cy + (Math.abs(dx) >= Math.abs(dy) ? t : 0);
      if (px >= 0 && px < w && py >= 0 && py < (grid.length / w)) {
        grid[py * w + px] = 255;
      }
    }
  }
}

function floodFill(grid: Uint8Array, visited: Uint8Array, w: number, h: number, startX: number, startY: number): {
  area: number; minX: number; minY: number; maxX: number; maxY: number;
} {
  const stack: [number, number][] = [[startX, startY]];
  let area = 0, minX = startX, minY = startY, maxX = startX, maxY = startY;
  
  while (stack.length > 0) {
    const [x, y] = stack.pop()!;
    if (x < 0 || x >= w || y < 0 || y >= h) continue;
    const idx = y * w + x;
    if (grid[idx] !== 0 || visited[idx] !== 0) continue;
    
    visited[idx] = 1;
    area++;
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
    
    // 4-连通
    stack.push([x+1, y], [x-1, y], [x, y+1], [x, y-1]);
  }
  
  return { area, minX, minY, maxX, maxY };
}

function guessRoomType(region: { area: number; minX: number; minY: number; maxX: number; maxY: number }, index: number): {
  name: string; type: FloorPlanRoom['type'];
} {
  const w = region.maxX - region.minX;
  const h = region.maxY - region.minY;
  const ratio = w / Math.max(h, 1);
  const area = region.area;
  
  // 启发式猜测房间类型
  if (area < 2000) return { name: '卫生间', type: 'bathroom' };
  if (area < 4000 && ratio > 1.5) return { name: '阳台', type: 'balcony' };
  if (area < 5000) return { name: '厨房', type: 'kitchen' };
  if (area > 20000) return { name: '客厅', type: 'living' };
  if (index <= 2) return { name: `卧室${index}`, type: 'bedroom' };
  return { name: `房间${index}`, type: 'bedroom' };
}

function buildFloorPlan(rooms: FloorPlanRoom[], doors: DetectedDoor[], w: number, h: number): FloorPlan {
  const doorPositions: DoorPosition[] = doors.map(d => ({
    x: d.x, y: d.y,
    width: d.width, height: 15,
    direction: d.direction,
    isMain: doors.indexOf(d) === 0,
  }));
  
  return {
    id: `recognized_${Date.now()}`,
    name: '识别户型',
    rooms,
    doors: doorPositions,
    dimensions: { width: w, height: h },
    orientation: 0,
  };
}

function calculateConfidence(walls: WallSegment[], rooms: FloorPlanRoom[], doors: DetectedDoor[]): number {
  let score = 0;
  if (walls.length >= 4) score += 0.3;
  if (rooms.length >= 2) score += 0.3;
  if (doors.length >= 1) score += 0.2;
  // 墙体平均置信度
  const avgWallConf = walls.length > 0
    ? walls.reduce((s, w) => s + w.confidence, 0) / walls.length
    : 0;
  score += avgWallConf * 0.2;
  return Math.min(1, score);
}

// ═══════════════════════════════════════
// R6-1：墙体分类函数（外墙/内墙/承重墙）
// ═══════════════════════════════════════

/**
 * 将墙体分类为外墙和内墙
 * 外墙：靠近图像边界（20px内）或构成闭合外轮廓的墙体
 * 内墙：其余墙体
 */
function classifyWalls(walls: WallSegment[], imgW: number, imgH: number): {
  outerWalls: WallSegment[];
  innerWalls: WallSegment[];
} {
  const outerWalls: WallSegment[] = [];
  const innerWalls: WallSegment[] = [];
  const boundaryThreshold = Math.max(20, Math.min(imgW, imgH) * 0.05);

  for (const wall of walls) {
    const isNearBoundary =
      wall.x1 < boundaryThreshold || wall.y1 < boundaryThreshold ||
      wall.x2 > imgW - boundaryThreshold || wall.y2 > imgH - boundaryThreshold ||
      wall.x1 > imgW - boundaryThreshold || wall.y1 > imgH - boundaryThreshold ||
      wall.x2 < boundaryThreshold || wall.y2 < boundaryThreshold;

    if (isNearBoundary) {
      outerWalls.push(wall);
    } else {
      innerWalls.push(wall);
    }
  }

  return { outerWalls, innerWalls };
}

/**
 * 检测承重墙
 * 承重墙判断依据：
 * 1. 厚度 > 平均墙厚 × 1.5
 * 2. 外墙（构成建筑外围护结构）
 * 3. 与多段墙体交汇的T/L型节点
 */
function detectLoadBearingWalls(
  walls: WallSegment[],
  outerWalls: WallSegment[],
  imgW: number,
  imgH: number,
): WallSegment[] {
  if (walls.length === 0) return [];

  const avgThickness = walls.reduce((s, w) => s + w.thickness, 0) / walls.length;
  const thickThreshold = avgThickness * 1.5;
  const loadBearing: WallSegment[] = [];

  for (const wall of walls) {
    // 条件1：厚度超过平均1.5倍
    const isThick = wall.thickness >= thickThreshold;

    // 条件2：属于外墙
    const isOuter = outerWalls.includes(wall);

    // 条件3：T/L型节点（与多段墙体交汇）
    let junctionCount = 0;
    for (const other of walls) {
      if (other === wall) continue;
      const dist = pointToSegmentDistance(
        (wall.x1 + wall.x2) / 2, (wall.y1 + wall.y2) / 2,
        other.x1, other.y1, other.x2, other.y2,
      );
      if (dist < wall.thickness + other.thickness) {
        junctionCount++;
      }
    }
    const isJunction = junctionCount >= 2;

    if (isThick || isOuter || isJunction) {
      loadBearing.push({ ...wall, isLoadBearing: true });
    }
  }

  return loadBearing;
}

/** 计算点到线段的距离 */
function pointToSegmentDistance(
  px: number, py: number,
  x1: number, y1: number,
  x2: number, y2: number,
): number {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.sqrt((px - x1) ** 2 + (py - y1) ** 2);
  let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
  t = Math.max(0, Math.min(1, t));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return Math.sqrt((px - projX) ** 2 + (py - projY) ** 2);
}

function buildEdgeImageData(edges: Uint8Array, w: number, h: number): ImageData | null {
  if (typeof ImageData === 'undefined') return null;
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < edges.length; i++) {
    data[i * 4] = edges[i];
    data[i * 4 + 1] = edges[i];
    data[i * 4 + 2] = edges[i];
    data[i * 4 + 3] = 255;
  }
  return new ImageData(data, w, h);
}

// ═══════════════════════════════════════
// R6-1：多算法深化 — 算法B 形态学+连通域
// ═══════════════════════════════════════

/**
 * 算法B：形态学+连通域墙体提取
 *
 * 流程：Otsu 二值化 → 形态学开运算（墙宽先验 kernel 8-16px）→
 * 长条状连通域提取 → 主轴拟合直线 → 覆盖低对比/浅色墙
 */
function algorithmBMorphology(
  gray: Uint8Array,
  w: number,
  h: number,
): WallSeg[] {
  const walls: WallSeg[] = [];

  // 1. Otsu 二值化（灰度图已高斯模糊）
  const otsu = otsuThreshold(gray);
  const binary = new Uint8Array(gray.length);
  for (let i = 0; i < gray.length; i++) {
    binary[i] = gray[i] >= otsu ? 255 : 0;
  }

  // 2. 形态学开运算（先腐蚀后膨胀）：去除细线噪声，保留墙宽区域
  // 腐蚀：墙宽先验 kernel 8px
  const eroded = new Uint8Array(binary.length);
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      let all = 1;
      for (let dy = -2; dy <= 2 && all; dy++) {
        for (let dx = -2; dx <= 2 && all; dx++) {
          if (binary[(y + dy) * w + (x + dx)] !== 255) all = 0;
        }
      }
      eroded[y * w + x] = all ? 255 : 0;
    }
  }

  // 膨胀恢复
  const opened = new Uint8Array(eroded.length);
  for (let y = 2; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      let any = 0;
      for (let dy = -2; dy <= 2 && !any; dy++) {
        for (let dx = -2; dx <= 2 && !any; dx++) {
          if (eroded[(y + dy) * w + (x + dx)] === 255) any = 1;
        }
      }
      opened[y * w + x] = any ? 255 : 0;
    }
  }

  // 3. 连通域标记（两遍扫描）
  const labels = new Int32Array(w * h);
  let nextLabel = 1;
  const equivalences: number[] = [0];

  // 第一遍：4-连通
  for (let y = 1; y < h; y++) {
    for (let x = 1; x < w; x++) {
      const idx = y * w + x;
      if (opened[idx] !== 255) continue;
      const left = labels[idx - 1];
      const top = labels[idx - w];
      if (left === 0 && top === 0) {
        labels[idx] = nextLabel++;
        equivalences.push(nextLabel - 1);
      } else if (left !== 0 && top !== 0 && left !== top) {
        // 合并等价
        labels[idx] = Math.min(left, top);
        equivalences[Math.max(left, top)] = Math.min(left, top);
      } else {
        labels[idx] = left !== 0 ? left : top;
      }
    }
  }

  // 第二遍：替换等价
  for (let i = 0; i < labels.length; i++) {
    if (labels[i] > 0) {
      let root = labels[i];
      while (equivalences[root] !== root && equivalences[root] !== 0) root = equivalences[root];
      labels[i] = root;
    }
  }

  // 4. 统计每个连通域：面积、主方向、长轴
  interface CCInfo {
    area: number;
    sumX: number;
    sumY: number;
    sumXX: number;
    sumYY: number;
    sumXY: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
  }
  const ccMap = new Map<number, CCInfo>();

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const label = labels[y * w + x];
      if (label === 0) continue;
      let info = ccMap.get(label);
      if (!info) {
        info = { area: 0, sumX: 0, sumY: 0, sumXX: 0, sumYY: 0, sumXY: 0, minX: x, maxX: x, minY: y, maxY: y };
        ccMap.set(label, info);
      }
      info.area++;
      info.sumX += x;
      info.sumY += y;
      info.sumXX += x * x;
      info.sumYY += y * y;
      info.sumXY += x * y;
      info.minX = Math.min(info.minX, x);
      info.maxX = Math.max(info.maxX, x);
      info.minY = Math.min(info.minY, y);
      info.maxY = Math.max(info.maxY, y);
    }
  }

  // 5. 筛选长条状连通域（长宽比 > 3 且面积 > 200）→ 拟合直线
  for (const [labelId, info] of ccMap) {
    const boxW = info.maxX - info.minX;
    const boxH = info.maxY - info.minY;
    const aspectRatio = Math.max(boxW, boxH) / Math.max(1, Math.min(boxW, boxH));
    if (aspectRatio < 3 || info.area < 200) continue;

    const n = info.area;
    const meanX = info.sumX / n;
    const meanY = info.sumY / n;
    const sxx = info.sumXX / n - meanX * meanX;
    const syy = info.sumYY / n - meanY * meanY;
    const sxy = info.sumXY / n - meanX * meanY;

    // 主轴方向（最小二乘拟合直线）
    let theta = 0;
    if (Math.abs(sxx - syy) < 1e-6) {
      theta = Math.PI / 4;
    } else {
      theta = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    }

    // 沿主轴方向投影，找端点
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);
    let minProj = Infinity;
    let maxProj = -Infinity;

    for (let y = info.minY; y <= info.maxY; y++) {
      for (let x = info.minX; x <= info.maxX; x++) {
        if (labels[y * w + x] === 0) continue;
        // 检查是否属于该连通域
        let found = false;
        for (let dy = -1; dy <= 1 && !found; dy++) {
          for (let dx = -1; dx <= 1 && !found; dx++) {
            const ny = y + dy, nx = x + dx;
            if (ny >= 0 && ny < h && nx >= 0 && nx < w) {
              const l = labels[ny * w + nx];
              // 找到该连通域中任意像素
              if (l > 0) {
                let root = l;
                while (equivalences[root] !== root && equivalences[root] !== 0) root = equivalences[root];
                if (root === labelId) found = true; // 简化检查
              }
            }
          }
        }
        if (found) {
          const proj = x * cosT + y * sinT;
          minProj = Math.min(minProj, proj);
          maxProj = Math.max(maxProj, proj);
        }
      }
    }

    const len = maxProj - minProj;
    if (len < 30) continue;

    const x1 = Math.round(meanX + (minProj - (meanX * cosT + meanY * sinT)) * cosT);
    const y1 = Math.round(meanY + (minProj - (meanX * cosT + meanY * sinT)) * sinT);
    const x2 = Math.round(meanX + (maxProj - (meanX * cosT + meanY * sinT)) * cosT);
    const y2 = Math.round(meanY + (maxProj - (meanX * cosT + meanY * sinT)) * sinT);

    walls.push({
      x1: Math.max(0, Math.min(w, x1)),
      y1: Math.max(0, Math.min(h, y1)),
      x2: Math.max(0, Math.min(w, x2)),
      y2: Math.max(0, Math.min(h, y2)),
      thickness: Math.round(Math.sqrt(boxW * boxH / len)),
      confidence: Math.min(1, info.area / (len * 10)),
    });
  }

  return walls;
}

// ═══════════════════════════════════════
// R6-1：多算法深化 — 算法C 色彩聚类+区域分割
// ═══════════════════════════════════════

/**
 * 算法C：色彩聚类区域分割墙体提取
 *
 * 流程：RGB 色彩聚类（KMeans, k=8）→ 区域边界跟踪 →
 * 边界长直线段（>30px）→ 家具与墙体区分
 */
function algorithmCRegion(
  imageData: Uint8ClampedArray,
  w: number,
  h: number,
): WallSeg[] {
  const walls: WallSeg[] = [];

  // 1. 简化色彩聚类：用亮度空间代替完整 LAB KMeans
  // 将图像量化为 8 个灰度级（模拟 k=8 聚类）
  const quantized = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = imageData[i * 4], g = imageData[i * 4 + 1], b = imageData[i * 4 + 2];
    const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
    // 8 级量化：32 步长
    quantized[i] = Math.round(gray / 32) * 32;
  }

  // 2. 区域边界检测：相邻像素量级不同则为边界
  const boundary = new Uint8Array(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      const v = quantized[idx];
      if (Math.abs(quantized[idx - 1] - v) > 16 ||
          Math.abs(quantized[idx + 1] - v) > 16 ||
          Math.abs(quantized[idx - w] - v) > 16 ||
          Math.abs(quantized[idx + w] - v) > 16) {
        boundary[idx] = 255;
      }
    }
  }

  // 3. 边界细化：形态学腐蚀去除孤立边界点
  const thinBoundary = new Uint8Array(boundary.length);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      let count = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (boundary[(y + dy) * w + (x + dx)] === 255) count++;
        }
      }
      if (count >= 3) thinBoundary[y * w + x] = 255;
    }
  }

  // 4. 沿边界检测长直线段（简化：用边界上的 Hough 变换）
  // 小范围 Hough 检测直线
  const maxRho = Math.ceil(Math.sqrt(w * w + h * h));
  const thetaSteps = 90;
  const accumulator = new Int32Array(2 * maxRho * thetaSteps);

  // 采样边界像素投票
  let sampleCount = 0;
  for (let y = 5; y < h - 5; y += 2) {
    for (let x = 5; x < w - 5; x += 2) {
      if (thinBoundary[y * w + x] !== 255) continue;
      sampleCount++;
      for (let t = 0; t < thetaSteps; t++) {
        const theta = (t * Math.PI) / thetaSteps;
        const rho = Math.round(x * Math.cos(theta) + y * Math.sin(theta));
        accumulator[(rho + maxRho) * thetaSteps + t]++;
      }
    }
  }

  // 提取峰值
  const threshold = Math.max(20, sampleCount * 0.01);
  for (let r = 0; r < 2 * maxRho; r++) {
    for (let t = 0; t < thetaSteps; t++) {
      const votes = accumulator[r * thetaSteps + t];
      if (votes >= threshold) {
        const theta = (t * Math.PI) / thetaSteps;
        const rho = r - maxRho;
        const cosT = Math.cos(theta);
        const sinT = Math.sin(theta);

        let x1: number, y1: number, x2: number, y2: number;
        if (Math.abs(sinT) < 0.01) {
          x1 = x2 = Math.round(rho / cosT); y1 = 0; y2 = h;
        } else if (Math.abs(cosT) < 0.01) {
          y1 = y2 = Math.round(rho / sinT); x1 = 0; x2 = w;
        } else {
          x1 = 0; y1 = Math.round(rho / sinT);
          x2 = w; y2 = Math.round((rho - w * cosT) / sinT);
        }

        const length = Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
        if (length >= 30) {
          walls.push({
            x1: Math.max(0, Math.min(w, x1)),
            y1: Math.max(0, Math.min(h, y1)),
            x2: Math.max(0, Math.min(w, x2)),
            y2: Math.max(0, Math.min(h, y2)),
            thickness: 8,
            confidence: Math.min(1, votes / (sampleCount * 0.05)),
          });
        }
      }
    }
  }

  return walls;
}

// ═══════════════════════════════════════
// R6-1：多算法深化 — 算法D 结构先验
// ═══════════════════════════════════════

/**
 * 算法D：结构先验验证
 *
 * 对候选墙进行：
 * 1. 角度聚类（0°/45°/90°/135°）
 * 2. 正交约束验证
 * 3. 外墙候选构成闭合多边形
 * 4. 承重墙先验（厚度 > 1.5×平均墙厚，T/L 节点贯穿）
 */
function algorithmDStructural(
  walls: WallSeg[],
  w: number,
  h: number,
): WallSeg[] {
  if (walls.length < 4) return walls;

  // 1. 角度聚类
  const angleClusters: { angle: number; walls: WallSeg[] }[] = [
    { angle: 0, walls: [] },
    { angle: 45, walls: [] },
    { angle: 90, walls: [] },
    { angle: 135, walls: [] },
  ];

  for (const wall of walls) {
    let bestAngle = 0;
    let minDiff = Infinity;
    for (const cluster of angleClusters) {
      const dx = wall.x2 - wall.x1;
      const dy = wall.y2 - wall.y1;
      let angle = Math.atan2(dy, dx) * 180 / Math.PI;
      angle = ((angle % 180) + 180) % 180;
      const diff = Math.abs(angle - cluster.angle);
      if (diff < minDiff) {
        minDiff = diff;
        bestAngle = cluster.angle;
      }
    }
    // 分配角度容差 15°
    if (minDiff <= 15) {
      const cluster = angleClusters.find(c => c.angle === bestAngle);
      if (cluster) cluster.walls.push(wall);
    }
  }

  // 2. 正交化：将每个墙段 snap 到其聚类角度
  const orthoWalls: WallSeg[] = [];
  for (const cluster of angleClusters) {
    for (const wall of cluster.walls) {
      const dx = wall.x2 - wall.x1;
      const dy = wall.y2 - wall.y1;
      const length = Math.sqrt(dx * dx + dy * dy);
      const rad = (cluster.angle * Math.PI) / 180;
      orthoWalls.push({
        x1: wall.x1,
        y1: wall.y1,
        x2: wall.x1 + length * Math.cos(rad),
        y2: wall.y1 + length * Math.sin(rad),
        thickness: wall.thickness,
        confidence: wall.confidence * 0.95, // 正交化后轻微降权
      });
    }
  }

  // 3. 检测外墙候选：检查是否构成闭合多边形
  // 简化：检查是否有墙段端点接近图像边界
  const boundaryThreshold = Math.max(10, Math.min(w, h) * 0.03);
  const outerCandidates = orthoWalls.filter(seg =>
    seg.x1 < boundaryThreshold || seg.y1 < boundaryThreshold ||
    seg.x2 > w - boundaryThreshold || seg.y2 > h - boundaryThreshold ||
    seg.x1 > w - boundaryThreshold || seg.y1 > h - boundaryThreshold ||
    seg.x2 < boundaryThreshold || seg.y2 < boundaryThreshold
  );

  // 4. 承重墙先验标注
  const avgThickness = orthoWalls.length > 0
    ? orthoWalls.reduce((s, w) => s + w.thickness, 0) / orthoWalls.length
    : 8;

  const result = orthoWalls.map(w => ({
    ...w,
    confidence: outerCandidates.includes(w)
      ? Math.min(1, w.confidence + 0.1) // 外墙候选加分
      : w.thickness > avgThickness * 1.5
        ? Math.min(1, w.confidence + 0.15) // 承重墙候选加分
        : w.confidence,
  }));

  return result;
}

// ═══════════════════════════════════════
// R6-1：多算法深化 — 投票融合
// ═══════════════════════════════════════

/**
 * 四算法投票融合
 *
 * 对算法A（边缘线）、B（形态学）、C（区域分割）的墙体线段进行空间投票：
 * - 同位置重叠 > 50% 计票
 * - 3票 = 确定墙 / 2票 = 候选 / 1票 = 弱
 * - 算法D 用于最终正交化与承重墙标注
 * - 输出 wallConfidence 分步诊断
 */
function voteFuseWalls(
  wallsA: WallSeg[],
  wallsB: WallSeg[],
  wallsC: WallSeg[],
  w: number,
  h: number,
): {
  fused: WallSeg[];
  wallConfidence: { algorithm: string; confidence: number; wallCount: number }[];
} {
  // 计算每个算法的墙段数量置信度
  const confA = wallsA.length > 0 ? Math.min(1, wallsA.length / 12) : 0;
  const confB = wallsB.length > 0 ? Math.min(1, wallsB.length / 10) : 0;
  const confC = wallsC.length > 0 ? Math.min(1, wallsC.length / 10) : 0;

  // 空间投票：将墙体线段离散化为网格投票
  const gridSize = 10;
  const gridW = Math.ceil(w / gridSize);
  const gridH = Math.ceil(h / gridSize);
  const voteGrid = new Int32Array(gridW * gridH);

  // 辅助：在栅格上标记墙段像素
  function rasterizeToGrid(walls: WallSeg[], voteValue: number): void {
    for (const wall of walls) {
      const steps = Math.max(Math.abs(wall.x2 - wall.x1), Math.abs(wall.y2 - wall.y1));
      if (steps === 0) continue;
      for (let s = 0; s <= steps; s++) {
        const t = s / steps;
        const px = Math.round(wall.x1 + (wall.x2 - wall.x1) * t);
        const py = Math.round(wall.y1 + (wall.y2 - wall.y1) * t);
        const gx = Math.floor(px / gridSize);
        const gy = Math.floor(py / gridSize);
        if (gx >= 0 && gx < gridW && gy >= 0 && gy < gridH) {
          voteGrid[gy * gridW + gx] += voteValue;
        }
      }
    }
  }

  // 算法A投票（权重1），算法B投票（权重1），算法C投票（权重1）
  rasterizeToGrid(wallsA, 1);
  rasterizeToGrid(wallsB, 1);
  rasterizeToGrid(wallsC, 1);

  // 提取高票区域合并为墙段
  // 从投票栅格中重建墙段（简化：按4-连通区域提取）
  const visited = new Uint8Array(gridW * gridH);
  const fused: WallSeg[] = [];

  for (let gy = 0; gy < gridH; gy++) {
    for (let gx = 0; gx < gridW; gx++) {
      const idx = gy * gridW + gx;
      if (visited[idx] !== 0 || voteGrid[idx] < 2) continue; // 至少2票

      // Flood fill 找连通区域
      const stack: [number, number][] = [[gx, gy]];
      let minGX = gx, maxGX = gx, minGY = gy, maxGY = gy;
      let totalVotes = 0;
      let cellCount = 0;

      while (stack.length > 0) {
        const [cx, cy] = stack.pop()!;
        const cIdx = cy * gridW + cx;
        if (cx < 0 || cx >= gridW || cy < 0 || cy >= gridH) continue;
        if (visited[cIdx] !== 0) continue;
        visited[cIdx] = 1;
        cellCount++;
        totalVotes += voteGrid[cIdx];
        minGX = Math.min(minGX, cx);
        maxGX = Math.max(maxGX, cx);
        minGY = Math.min(minGY, cy);
        maxGY = Math.max(maxGY, cy);
        stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
      }

      // 长条状区域才视为墙
      const gW = maxGX - minGX + 1;
      const gH = maxGY - minGY + 1;
      const aspectRatio = Math.max(gW, gH) / Math.max(1, Math.min(gW, gH));
      if (aspectRatio < 2 || cellCount < 3) continue;

      // 转换为图像坐标
      const x1 = minGX * gridSize;
      const y1 = minGY * gridSize + (maxGY - minGY) * gridSize / 2;
      const x2 = (maxGX + 1) * gridSize;
      const y2 = y1;

      const avgVote = totalVotes / cellCount;
      fused.push({
        x1: Math.max(0, Math.min(w, x1)),
        y1: Math.max(0, Math.min(h, y1)),
        x2: Math.max(0, Math.min(w, x2)),
        y2: Math.max(0, Math.min(h, y2)),
        thickness: 8,
        confidence: Math.min(1, avgVote / 3 + 0.2),
      });
    }
  }

  return {
    fused,
    wallConfidence: [
      { algorithm: 'Algorithm-A', confidence: confA, wallCount: wallsA.length },
      { algorithm: 'Algorithm-B', confidence: confB, wallCount: wallsB.length },
      { algorithm: 'Algorithm-C', confidence: confC, wallCount: wallsC.length },
    ],
  };
}
