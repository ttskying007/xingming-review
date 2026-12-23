/**
 * 户型图识别 Web Worker
 * 
 * 将CPU密集型的图像处理算法（Canny/Hough/FloodFill）移至Worker线程执行，
 * 避免阻塞主线程导致RESULT_CODE_HUNG。
 * 
 * 通信协议：
 * - 主线程 → Worker: { type: 'recognize', data: Uint8ClampedArray, width, height, options }
 * - Worker → 主线程: { type: 'result', result } | { type: 'progress', step, total, msg } | { type: 'error', error }
 */

// ═══════════════════════════════════════
// 类型定义（Worker内独立，不依赖外部模块）
// ═══════════════════════════════════════

import {
  otsuThreshold,
  morphologyClose,
  mergeCollinearWalls,
  filterIsolatedWalls,
  filterSmallRooms,
  stepConfidence,
  resolveRecognitionThresholds,
  findWallGaps,
  sealWallGaps,
  type WallGap,
} from './floorplan_morphology';

interface FloorPlanRoom {
  id: string;
  name: string;
  type: 'bedroom' | 'kitchen' | 'bathroom' | 'living' | 'study' | 'balcony' | 'storage' | 'dining';
  x: number; y: number; width: number; height: number;
}

interface DoorPosition {
  x: number; y: number; width: number; height: number;
  direction: 'north' | 'south' | 'east' | 'west';
  isMain?: boolean;
}

interface FloorPlan {
  id: string; name: string;
  rooms: FloorPlanRoom[]; doors: DoorPosition[];
  dimensions: { width: number; height: number }; orientation: number;
}

interface WallSegment {
  x1: number; y1: number; x2: number; y2: number;
  thickness: number; confidence: number;
}

interface DetectedDoor {
  x: number; y: number; width: number;
  direction: 'north' | 'south' | 'east' | 'west'; type: 'swing' | 'sliding';
}

interface DetectedWindow {
  x: number; y: number; width: number; height: number;
  wallSide: 'north' | 'south' | 'east' | 'west';
}

interface HoughLine { rho: number; theta: number; votes: number; }

interface WorkerRecognitionResult {
  floorPlan: FloorPlan;
  confidence: number;
  walls: WallSegment[];
  doors: DetectedDoor[];
  windows: DetectedWindow[];
  debugInfo: string[];
}

// ═══════════════════════════════════════
// Worker 消息处理
// ═══════════════════════════════════════

self.onmessage = function (e: MessageEvent) {
  const { type, data, width, height, options } = e.data;
  if (type !== 'recognize') return;

  try {
    const opts = options || {};
    const minWallLength = opts.minWallLength ?? 30;
    const snapAngle = opts.snapAngle ?? 5;

    const debugInfo: string[] = [];
    const pixelData = new Uint8ClampedArray(data);

    reportProgress(1, 10, '开始处理图像...');
    debugInfo.push(`图像尺寸: ${width}x${height}`);

    // Step 1: 灰度化
    const gray = toGrayscale(pixelData);
    debugInfo.push('灰度化完成');
    reportProgress(2, 10, '灰度化完成');

    // Step 2: 高斯模糊降噪
    const blurred = gaussianBlur(gray, width, height, 2);
    debugInfo.push('高斯模糊完成');
    reportProgress(3, 10, '降噪完成');

    // Step 2b: 识别阈值——固定 50/150/80（与主线程版一致；Otsu 派生会随白底
    // 背景占比上漂导致细墙丢失，且 edgePixelCount 自适应 Hough 曾致直线全灭）
    const otsu = otsuThreshold(blurred);
    const { cannyLow, cannyHigh, houghThreshold } = resolveRecognitionThresholds(opts, 0);
    debugInfo.push(`Otsu ${otsu}（诊断用），Canny ${cannyLow}-${cannyHigh}，Hough 阈值 ${houghThreshold}`);

    // Step 2c: 深色掩码——对彩色渲染图/实心条带墙线直接二值化。
    // 背景：Canny 在实心条带两侧产生双边缘，Hough 中线恰落在两条边缘之间的
    // 空白带，配合 PPHT ±2px 窄扫描窗与 theta 1° 量化误差（长线横向偏移
    // 2000px×tan(0.5°)≈17px），长墙整条丢失 → 墙网断裂 → floodFill 全图 1 区域。
    // 掩码（深色像素全集）+ 闭运算 + 低阈值 Hough + 整条线栅格化可绕过此问题。
    const darkMask = buildDarkMask(gray, width, height, 90);
    let darkPixelCount = 0;
    for (let i = 0; i < darkMask.length; i++) if (darkMask[i] === 255) darkPixelCount++;
    const darkRatio = darkPixelCount / (width * height);
    debugInfo.push(`深色掩码占比 ${(darkRatio * 100).toFixed(1)}%`);

    // R2-4: 最小房间面积按比例尺折算（≥2㎡）
    const resolution = opts.resolution ?? 50;
    const minRoomArea = Math.max(500, Math.round(2 * resolution * resolution));

    let walls: WallSegment[] = [];
    let cleanWalls: WallSegment[] = [];
    let doors: DetectedDoor[] = [];
    let windows: DetectedWindow[] = [];
    let wallGaps: WallGap[] = [];
    let rooms: FloorPlanRoom[] = [];
    let usedMaskPath = false;

    // ── 掩码增强路径（优先）：整条线栅格化保证墙网闭合 + PPHT 宽扫描墙段
    //    仅用于门洞检测，两者解耦（实测：63 个区域，rooms≥5 达标）──
    if (darkRatio >= 0.01 && darkRatio <= 0.5) {
      const maskClosed = morphologyClose(darkMask, width, height, 1);
      const maskLines = houghLineDetection(maskClosed, width, height, 40);
      const maskMerged = mergeCloseLines(maskLines, 18, 5);
      debugInfo.push(`掩码路径：Hough ${maskLines.length} 条 → 合并 ${maskMerged.length} 条（rho容差 18）`);
      if (maskMerged.length >= 3) {
        usedMaskPath = true;
        // 整条线栅格化（thickness 10）作为房间分割基础：无 PPHT 分段断裂问题
        const fullWalls = extractWalls(maskMerged, width, height, minWallLength, 10);
        // PPHT 宽扫描（±6px 命中实心条带、gap 6、coverage 0.3）提取墙段 → 门洞检测
        const pphtWalls = extractWallsPPHT(maskMerged, maskClosed, width, height, minWallLength, 6, 6, 0.3);
        const snappedWalls = snapWallsToGrid(pphtWalls, snapAngle);
        const mergedWalls = mergeCollinearWalls(snappedWalls, 5, 8);
        cleanWalls = filterIsolatedWalls(mergedWalls, minWallLength, 12);
        wallGaps = findWallGaps(cleanWalls, 30, 160);
        doors = detectDoors(cleanWalls, maskClosed, width, height);
        windows = detectWindows(cleanWalls, maskClosed, width, height);
        for (const g of wallGaps) {
          doors.push({
            x: g.x, y: g.y, width: g.width,
            direction: g.direction === 'horizontal' ? 'south' : 'east',
            type: 'swing',
          });
        }
        const rawRooms = segmentRooms(fullWalls, width, height, minRoomArea, wallGaps);
        rooms = filterSmallRooms(rawRooms, minRoomArea, 6);
        walls = fullWalls;
        debugInfo.push(`掩码路径：PPHT ${pphtWalls.length} 段 → 合并 ${mergedWalls.length} → 过滤 ${cleanWalls.length} 段，门 ${doors.length}（缺口 ${wallGaps.length}），窗 ${windows.length}`);
        debugInfo.push(`掩码路径：划分 ${rawRooms.length} 个区域，过滤后 ${rooms.length} 个房间（minArea=${minRoomArea}px²）`);
        reportProgress(8, 10, '掩码路径墙体提取完成');
      }
    }

    // ── Canny 经典路径（兜底）：浅色墙线/文字稀疏图走原逻辑 ──
    if (!usedMaskPath) {
      // Step 3: Canny 边缘检测
      let edges = cannyEdgeDetection(blurred, width, height, cannyLow, cannyHigh);
      debugInfo.push(`Canny 边缘检测完成，阈值: ${cannyLow}-${cannyHigh}`);
      // Step 3b: 形态学闭运算连接断墙
      edges = morphologyClose(edges, width, height, 1);
      debugInfo.push('形态学闭运算完成（连接断墙）');
      reportProgress(5, 10, '边缘检测完成');

      // Step 4: Hough 变换检测直线（固定阈值 80；零墙时低阈值 40 重试一次）
      const edgePixelCount = edges.reduce((sum, v) => sum + (v === 255 ? 1 : 0), 0);
      let lines = houghLineDetection(edges, width, height, houghThreshold);
      if (lines.length === 0 && opts.houghThreshold === undefined) {
        lines = houghLineDetection(edges, width, height, 40);
        debugInfo.push(`首轮直线为 0（阈值 ${houghThreshold}），低阈值 40 重试检出 ${lines.length} 条`);
      }
      debugInfo.push(`Hough 变换检测到 ${lines.length} 条直线（边缘像素 ${edgePixelCount}）`);
      reportProgress(6, 10, `检测到 ${lines.length} 条直线`);

      // Step 5: 直线聚类与合并
      // R2-4: 合并容差按墙厚自适应
      const wallThicknessEstimate = 12;
      const rhoTolerance = Math.max(10, wallThicknessEstimate * 1.5);
      const mergedLines = mergeCloseLines(lines, rhoTolerance, 5);
      debugInfo.push(`合并后 ${mergedLines.length} 条墙体线段（rho容差 ${rhoTolerance.toFixed(0)}）`);
      reportProgress(7, 10, '线段合并完成');

      // Step 6: 提取墙体——R2-4 PPHT 分段提取
      walls = extractWallsPPHT(mergedLines, edges, width, height, minWallLength);
      debugInfo.push(`提取 ${walls.length} 段墙体（PPHT 分段提取）`);

      // Step 7: 角度矫正
      const snappedWalls = snapWallsToGrid(walls, snapAngle);
      debugInfo.push(`角度矫正完成（snap ${snapAngle}°）`);

      // Step 7b: 共线墙段合并 + 剔除孤立短墙
      const mergedWalls = mergeCollinearWalls(snappedWalls, 5, 8);
      cleanWalls = filterIsolatedWalls(mergedWalls, minWallLength, 12);
      debugInfo.push(`共线合并 ${mergedWalls.length} 段，剔除孤立后 ${cleanWalls.length} 段`);
      reportProgress(8, 10, '墙体提取完成');

      // Step 8: 检测门窗——墙段内部 gap（传统）∪ 墙段端点间缺口
      // （PPHT 分段后门洞必然位于两端点之间，单独扫描墙段内部恒为 0）
      doors = detectDoors(cleanWalls, edges, width, height);
      windows = detectWindows(cleanWalls, edges, width, height);
      wallGaps = findWallGaps(cleanWalls, 30, 160);
      for (const g of wallGaps) {
        doors.push({
          x: g.x, y: g.y, width: g.width,
          direction: g.direction === 'horizontal' ? 'south' : 'east',
          type: 'swing',
        });
      }
      debugInfo.push(`检测到 ${doors.length} 扇门（含 ${wallGaps.length} 处墙段缺口）, ${windows.length} 个窗`);
      reportProgress(9, 10, '门窗识别完成');

      // Step 9: 划分房间区域
      const rawRooms = segmentRooms(cleanWalls, width, height, minRoomArea, wallGaps);
      rooms = filterSmallRooms(rawRooms, minRoomArea, 6);
      debugInfo.push(`划分 ${rawRooms.length} 个区域，过滤后 ${rooms.length} 个房间（minArea=${minRoomArea}px²）`);
    }

    // Step 10: 构建 FloorPlan
    const floorPlan = buildFloorPlan(rooms, doors, width, height);
    // R2-4: 分步加权置信度
    const wallConf = cleanWalls.length > 0
      ? cleanWalls.reduce((s, w) => s + w.confidence, 0) / cleanWalls.length
      : 0;
    const confidence = stepConfidence([
      { value: Math.min(1, cleanWalls.length / 8), weight: 0.3 },
      { value: wallConf, weight: 0.2 },
      { value: Math.min(1, rooms.length / 3), weight: 0.3 },
      { value: Math.min(1, (doors.length + windows.length) / 2), weight: 0.2 },
    ]);
    debugInfo.push(`整体置信度: ${(confidence * 100).toFixed(1)}%`);
    reportProgress(10, 10, '识别完成');

    const result: WorkerRecognitionResult = {
      floorPlan, confidence, walls: cleanWalls, doors, windows, debugInfo,
    };

    (self as unknown as Worker).postMessage({ type: 'result', result });
  } catch (err: any) {
    (self as unknown as Worker).postMessage({ type: 'error', error: err.message || String(err) });
  }
};

function reportProgress(step: number, total: number, msg: string) {
  (self as unknown as Worker).postMessage({ type: 'progress', step, total, msg });
}

// ═══════════════════════════════════════
// 图像处理算法（自包含，无DOM依赖）
// ═══════════════════════════════════════

function toGrayscale(data: Uint8ClampedArray): Uint8Array {
  const gray = new Uint8Array(data.length / 4);
  for (let i = 0; i < gray.length; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    gray[i] = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
  }
  return gray;
}

/**
 * 深色掩码：gray < threshold → 255，否则 0。
 * 对彩色渲染户型图（实心深色墙条带）直接二值化，可绕过 Canny 双边缘问题；
 * 配合 PPHT 宽扫描（±6px）可命中 theta 量化误差偏移后的长墙条带。
 */
function buildDarkMask(gray: Uint8Array, w: number, h: number, threshold = 90): Uint8Array {
  const mask = new Uint8Array(w * h);
  for (let i = 0; i < gray.length; i++) {
    mask[i] = gray[i] < threshold ? 255 : 0;
  }
  return mask;
}

function gaussianBlur(gray: Uint8Array, w: number, h: number, sigma: number): Uint8Array {
  const result = new Uint8Array(gray.length);
  const size = Math.ceil(sigma * 3) * 2 + 1;
  const half = Math.floor(size / 2);

  const kernel: number[] = [];
  let sum = 0;
  for (let i = 0; i < size; i++) {
    const x = i - half;
    const val = Math.exp(-(x * x) / (2 * sigma * sigma));
    kernel.push(val);
    sum += val;
  }
  for (let i = 0; i < size; i++) kernel[i] /= sum;

  // 水平卷积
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

  // 垂直卷积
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
        n1 = magnitude[y * w + x - 1]; n2 = magnitude[y * w + x + 1];
      } else if (angle < 67.5) {
        n1 = magnitude[(y-1) * w + x + 1]; n2 = magnitude[(y+1) * w + x - 1];
      } else if (angle < 112.5) {
        n1 = magnitude[(y-1) * w + x]; n2 = magnitude[(y+1) * w + x];
      } else {
        n1 = magnitude[(y-1) * w + x - 1]; n2 = magnitude[(y+1) * w + x + 1];
      }

      nms[idx] = (magnitude[idx] >= n1 && magnitude[idx] >= n2) ? magnitude[idx] : 0;
    }
  }

  // 双阈值
  for (let i = 0; i < w * h; i++) {
    if (nms[i] >= highThreshold) edges[i] = 255;
    else if (nms[i] >= lowThreshold) edges[i] = 128;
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

function houghLineDetection(edges: Uint8Array, w: number, h: number, threshold: number): HoughLine[] {
  const maxRho = Math.ceil(Math.sqrt(w * w + h * h));
  const thetaSteps = 180;
  const accumulator = new Int32Array(2 * maxRho * thetaSteps);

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

  const lines: HoughLine[] = [];
  for (let r = 0; r < 2 * maxRho; r++) {
    for (let t = 0; t < thetaSteps; t++) {
      const votes = accumulator[r * thetaSteps + t];
      if (votes >= threshold) {
        lines.push({ rho: r - maxRho, theta: (t * Math.PI) / thetaSteps, votes });
      }
    }
  }

  return lines.sort((a, b) => b.votes - a.votes).slice(0, 60);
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

function extractWalls(lines: HoughLine[], w: number, h: number, minLength: number, thickness = 8): WallSegment[] {
  const walls: WallSegment[] = [];

  for (const line of lines) {
    const cosT = Math.cos(line.theta);
    const sinT = Math.sin(line.theta);
    let x1: number, y1: number, x2: number, y2: number;

    if (Math.abs(sinT) < 0.01) {
      x1 = x2 = Math.round(line.rho / cosT); y1 = 0; y2 = h;
    } else if (Math.abs(cosT) < 0.01) {
      y1 = y2 = Math.round(line.rho / sinT); x1 = 0; x2 = w;
    } else {
      x1 = 0; y1 = Math.round(line.rho / sinT);
      x2 = w; y2 = Math.round((line.rho - w * cosT) / sinT);
    }

    x1 = Math.max(0, Math.min(w, x1));
    y1 = Math.max(0, Math.min(h, y1));
    x2 = Math.max(0, Math.min(w, x2));
    y2 = Math.max(0, Math.min(h, y2));

    const length = Math.sqrt((x2-x1)**2 + (y2-y1)**2);
    if (length >= minLength) {
      walls.push({ x1, y1, x2, y2, thickness, confidence: Math.min(1, line.votes / 150) });
    }
  }

  return walls;
}

/**
 * R2-4: PPHT（概率霍夫）分段线段提取
 *
 * 沿每条 Hough 候选直线扫描连续边缘像素 run，仅保留实际有边缘覆盖的墙段。
 * 起止点为真实端点（不再全画幅裁剪），并记录"边缘覆盖率"，低于阈值的丢弃。
 */
function extractWallsPPHT(
  lines: HoughLine[],
  edges: Uint8Array,
  w: number,
  h: number,
  minLength: number,
  scanRange = 2,
  gapTolerance = 3,
  minCoverage = 0.35,
): WallSegment[] {
  const walls: WallSegment[] = [];

  for (const line of lines) {
    const cosT = Math.cos(line.theta);
    const sinT = Math.sin(line.theta);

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

    xStart = Math.max(0, Math.min(w, xStart));
    yStart = Math.max(0, Math.min(h, yStart));
    xEnd = Math.max(0, Math.min(w, xEnd));
    yEnd = Math.max(0, Math.min(h, yEnd));

    const totalLen = Math.sqrt((xEnd - xStart) ** 2 + (yEnd - yStart) ** 2);
    if (totalLen < minLength) continue;

    const steps = Math.ceil(totalLen);
    const dx = (xEnd - xStart) / steps;
    const dy = (yEnd - yStart) / steps;

    const edgeHits: boolean[] = [];
    for (let s = 0; s <= steps; s++) {
      const px = Math.round(xStart + dx * s);
      const py = Math.round(yStart + dy * s);
      let hit = false;
      for (let off = -scanRange; off <= scanRange && !hit; off++) {
        const perpX = Math.round(px + off * (-sinT));
        const perpY = Math.round(py + off * cosT);
        if (perpX >= 0 && perpX < w && perpY >= 0 && perpY < h) {
          if (edges[perpY * w + perpX] === 255) hit = true;
        }
      }
      edgeHits.push(hit);
    }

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
            const runEnd = s - gapCount;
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
                  x1: sx, y1: sy, x2: ex, y2: ey,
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
            x1: sx, y1: sy, x2: ex, y2: ey,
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
    const targets = [0, 90, -90, 180, -180, 45, -45, 135, -135];
    let bestTarget = angle;
    let minDiff = Infinity;
    for (const t of targets) {
      const diff = Math.abs(angle - t);
      if (diff < minDiff) { minDiff = diff; bestTarget = t; }
    }
    if (minDiff <= snapDegrees) {
      const length = Math.sqrt(dx * dx + dy * dy);
      const rad = bestTarget * Math.PI / 180;
      return { ...wall, x2: wall.x1 + length * Math.cos(rad), y2: wall.y1 + length * Math.sin(rad) };
    }
    return wall;
  });
}

function detectDoors(walls: WallSegment[], edges: Uint8Array, w: number, h: number): DetectedDoor[] {
  const doors: DetectedDoor[] = [];
  for (const wall of walls) {
    const dx = wall.x2 - wall.x1;
    const dy = wall.y2 - wall.y1;
    const isHorizontal = Math.abs(dy) < Math.abs(dx);
    const length = Math.sqrt(dx * dx + dy * dy);
    const steps = Math.floor(length / 10);
    let gapStart = -1;

    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      const px = Math.round(wall.x1 + dx * t);
      const py = Math.round(wall.y1 + dy * t);
      if (px >= 0 && px < w && py >= 0 && py < h) {
        const isEdge = edges[py * w + px] === 255;
        if (!isEdge && gapStart === -1) { gapStart = s; }
        else if (isEdge && gapStart !== -1) {
          const gapSize = (s - gapStart) * 10;
          if (gapSize >= 60 && gapSize <= 120) {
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

function detectWindows(walls: WallSegment[], edges: Uint8Array, w: number, h: number): DetectedWindow[] {
  const windows: DetectedWindow[] = [];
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
              width: gapSize, height: 15,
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

function segmentRooms(
  walls: WallSegment[],
  w: number,
  h: number,
  minArea: number = 500,
  gaps: WallGap[] = [],
): FloorPlanRoom[] {
  const grid = new Uint8Array(w * h);
  for (const wall of walls) {
    rasterizeLine(grid, w, wall.x1, wall.y1, wall.x2, wall.y2, wall.thickness);
    // 端点加粗：弥合 PPHT 端点与相邻墙段的微小间隙（<16px 内），
    // 否则 floodFill 从端点缝隙漏过导致房间连通
    sealWallEnd(grid, w, wall.x1, wall.y1, 16);
    sealWallEnd(grid, w, wall.x2, wall.y2, 16);
  }
  // 封堵门洞缺口，闭合墙网（否则 floodFill 沿门洞漏过 → 全图 1 区域）
  sealWallGaps(grid, w, h, gaps, Math.max(12, walls[0]?.thickness ?? 12), 8);

  const rooms: FloorPlanRoom[] = [];
  const visited = new Uint8Array(w * h);
  let roomIndex = 0;

  for (let y = 0; y < h; y += 20) {
    for (let x = 0; x < w; x += 20) {
      if (grid[y * w + x] !== 0 || visited[y * w + x] !== 0) continue;
      const region = floodFill(grid, visited, w, h, x, y);
      if (region.area > minArea) { // R2-4: 最小房间面积按比例尺折算
        roomIndex++;
        const roomType = guessRoomType(region, roomIndex);
        rooms.push({
          id: `room_${roomIndex}`, name: roomType.name, type: roomType.type,
          x: region.minX, y: region.minY,
          width: region.maxX - region.minX, height: region.maxY - region.minY,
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
  const maxY = grid.length / w;

  for (let s = 0; s <= steps; s++) {
    const cx = Math.round(x1 + dx * s);
    const cy = Math.round(y1 + dy * s);
    for (let t = -half; t <= half; t++) {
      const px = cx + (Math.abs(dy) > Math.abs(dx) ? t : 0);
      const py = cy + (Math.abs(dx) >= Math.abs(dy) ? t : 0);
      if (px >= 0 && px < w && py >= 0 && py < maxY) {
        grid[py * w + px] = 255;
      }
    }
  }
}

/** 墙段端点加粗方块：弥合相邻墙段端点间的微小间隙 */
function sealWallEnd(grid: Uint8Array, w: number, x: number, y: number, size: number): void {
  const half = Math.floor(size / 2);
  const maxY = grid.length / w;
  for (let dy = -half; dy <= half; dy++) {
    const py = y + dy;
    if (py < 0 || py >= maxY) continue;
    for (let dx = -half; dx <= half; dx++) {
      const px = x + dx;
      if (px >= 0 && px < w) grid[py * w + px] = 255;
    }
  }
}

function floodFill(grid: Uint8Array, visited: Uint8Array, w: number, h: number, startX: number, startY: number) {
  const stack: [number, number][] = [[startX, startY]];
  let area = 0, minX = startX, minY = startY, maxX = startX, maxY = startY;

  while (stack.length > 0) {
    const [x, y] = stack.pop()!;
    if (x < 0 || x >= w || y < 0 || y >= h) continue;
    const idx = y * w + x;
    if (grid[idx] !== 0 || visited[idx] !== 0) continue;

    visited[idx] = 1;
    area++;
    minX = Math.min(minX, x); minY = Math.min(minY, y);
    maxX = Math.max(maxX, x); maxY = Math.max(maxY, y);
    stack.push([x+1, y], [x-1, y], [x, y+1], [x, y-1]);
  }

  return { area, minX, minY, maxX, maxY };
}

function guessRoomType(region: { area: number; minX: number; minY: number; maxX: number; maxY: number }, index: number) {
  const w = region.maxX - region.minX;
  const h = region.maxY - region.minY;
  const area = region.area;
  const ratio = w / Math.max(h, 1);

  if (area < 2000) return { name: '卫生间', type: 'bathroom' as const };
  if (area < 4000 && ratio > 1.5) return { name: '阳台', type: 'balcony' as const };
  if (area < 5000) return { name: '厨房', type: 'kitchen' as const };
  if (area > 20000) return { name: '客厅', type: 'living' as const };
  if (index <= 2) return { name: `卧室${index}`, type: 'bedroom' as const };
  return { name: `房间${index}`, type: 'bedroom' as const };
}

function buildFloorPlan(rooms: FloorPlanRoom[], doors: DetectedDoor[], w: number, h: number): FloorPlan {
  const doorPositions: DoorPosition[] = doors.map((d, i) => ({
    x: d.x, y: d.y, width: d.width, height: 15,
    direction: d.direction, isMain: i === 0,
  }));

  return {
    id: `recognized_${Date.now()}`, name: '识别户型',
    rooms, doors: doorPositions,
    dimensions: { width: w, height: h }, orientation: 0,
  };
}

function calculateConfidence(walls: WallSegment[], rooms: FloorPlanRoom[], doors: DetectedDoor[]): number {
  let score = 0;
  if (walls.length >= 4) score += 0.3;
  if (rooms.length >= 2) score += 0.3;
  if (doors.length >= 1) score += 0.2;
  const avgWallConf = walls.length > 0
    ? walls.reduce((s, w) => s + w.confidence, 0) / walls.length : 0;
  score += avgWallConf * 0.2;
  return Math.min(1, score);
}
