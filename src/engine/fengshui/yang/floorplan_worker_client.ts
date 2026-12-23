/**
 * 户型图识别 Worker 客户端
 * 
 * 封装 Web Worker 通信，提供与原 recognizeFloorPlan 兼容的异步接口。
 * 关键改进：
 * 1. 所有CPU密集计算在Worker线程执行，不阻塞UI
 * 2. 30秒超时保护，超时自动终止Worker
 * 3. 支持进度回调和取消操作
 * 4. 大图(>2000px)自动缩放以防止内存溢出
 */

import type { RecognitionResult } from './floorplan_recognition';
import { recognizeFloorPlanAI, AIUnavailableError } from './floorplan_ai_client';
import { diagnoseImage } from './floorplan_image_probe';

/** AI 通道不可用时提示词（保留给回退日志） */
const AI_FALLBACK_MSG = 'AI 模型不可用，已回退传统识别';

/** 质量闸门：CubiCasa5k 训练分布为真实渲染户型图；无任何主要房型则判定风格不匹配 */
const AI_PRIMARY_ROOM_TYPES = new Set(['bedroom', 'kitchen', 'living', 'bathroom']);

export interface WorkerRecognitionOptions {
  cannyLow?: number;
  cannyHigh?: number;
  houghThreshold?: number;
  minWallLength?: number;
  snapAngle?: number;
  /** 超时时间（毫秒），默认30000 */
  timeout?: number;
  /** 进度回调 */
  onProgress?: (step: number, total: number, msg: string) => void;
  /** AbortSignal 用于取消 */
  signal?: AbortSignal;
  /** 是否禁用 AI 通道（强制传统识别），默认 false */
  disableAI?: boolean;
}

/** 最大处理分辨率（超过则自动缩放） */
const MAX_DIMENSION = 2000;

/** RGBA ImageData → RGB（诊断采样用） */
function imageDataToRgb(data: Uint8ClampedArray, w: number, h: number): Uint8Array {
  const rgb = new Uint8Array(w * h * 3);
  for (let i = 0, j = 0; i < data.length; i += 4, j += 3) {
    rgb[j] = data[i];
    rgb[j + 1] = data[i + 1];
    rgb[j + 2] = data[i + 2];
  }
  return rgb;
}

/**
 * 户型图识别入口：AI 深度识别优先（服务端 CubiCasa5k），不可用时回退传统 CV Worker。
 * 返回结构与原 recognizeFloorPlan 兼容，坐标统一还原到传入 ImageData 的坐标系。
 */
export async function recognizeFloorPlanAsync(
  imageData: ImageData,
  options: WorkerRecognitionOptions = {}
): Promise<RecognitionResult> {
  const { onProgress, signal, disableAI = false, timeout = 30000 } = options;
  if (signal?.aborted) throw new Error('识别已取消');

  if (!disableAI) {
    try {
      const aiResult = await recognizeFloorPlanAI(imageData, {
        timeout: Math.min(timeout, 30000),
        signal,
        onProgress,
      });
      // 质量闸门：AI 未识别出任何主要房型（卧室/客厅/厨房/卫生间）时，
      // 说明图像风格与模型训练分布不匹配（如 CAD 线稿图），回退传统 CV
      if (!aiResult.floorPlan.rooms.some((r) => AI_PRIMARY_ROOM_TYPES.has(r.type))) {
        onProgress?.(0, 10, 'AI 识别风格不匹配，已回退传统识别');
        console.warn('[floorplan] AI 未识别出主要房型，回退传统 CV');
        return recognizeFloorPlanLegacy(imageData, options);
      }
      return aiResult;
    } catch (err) {
      if (err instanceof AIUnavailableError) {
        if (err.fallback === false) {
          // 非平面图/用户取消：携带完整诊断提示，不回退
          throw err;
        }
        if (signal?.aborted) {
          throw new Error('识别已取消');
        }
        // 回退前诊断：效果图/照片/深色截图即使模型不可用也应直接提示，
        // 避免传统 CV 对非平面图输出碎片化"混乱"结果
        const diag = diagnoseImage(
          imageDataToRgb(imageData.data, imageData.width, imageData.height),
          imageData.width, imageData.height,
        );
        if (diag.verdict === 'dark' || diag.verdict === 'render' || diag.verdict === 'photo') {
          throw new AIUnavailableError(diag.reason, false, 'unrecognizable');
        }
        onProgress?.(0, 10, AI_FALLBACK_MSG);
        // B5653：日志带上原因代号，区分"503 模型未就绪"与"超时/网络"
        console.warn('[floorplan]', AI_FALLBACK_MSG, '-', err.message, `code=${err.code} retryable=${err.retryable}`);
      } else {
        // 非预期错误：不吞掉，直接抛出
        throw err;
      }
    }
  }

  return recognizeFloorPlanLegacy(imageData, options);
}

/**
 * 传统 CV 识别（Web Worker），保留原实现
 */
function recognizeFloorPlanLegacy(
  imageData: ImageData,
  options: WorkerRecognitionOptions = {}
): Promise<RecognitionResult> {
  const { timeout = 30000, onProgress, signal } = options;

  return new Promise((resolve, reject) => {
    // 检查是否已取消
    if (signal?.aborted) {
      reject(new Error('识别已取消'));
      return;
    }

    // 大图缩放处理
    let processData = imageData.data;
    let processWidth = imageData.width;
    let processHeight = imageData.height;
    let scaleFactor = 1;

    // 深色图反色（CAD 深底 → 白底；Otsu/Canny 阈值恢复正常，避免深色背景产生海量假边缘）
    // 只反 RGB 不动 alpha，防止 putImageData 后透明
    const diag = diagnoseImage(
      imageDataToRgb(imageData.data, imageData.width, imageData.height),
      imageData.width, imageData.height,
    );
    if (diag.verdict === 'dark') {
      const inv = new Uint8ClampedArray(imageData.data.length);
      for (let i = 0; i < imageData.data.length; i++) {
        inv[i] = i % 4 === 3 ? imageData.data[i] : 255 - imageData.data[i];
      }
      processData = inv;
      onProgress?.(0, 10, '检测到深色背景，已反色为白底后识别');
    }

    if (imageData.width > MAX_DIMENSION || imageData.height > MAX_DIMENSION) {
      scaleFactor = Math.min(MAX_DIMENSION / imageData.width, MAX_DIMENSION / imageData.height);
      const newW = Math.round(imageData.width * scaleFactor);
      const newH = Math.round(imageData.height * scaleFactor);

      // 使用 OffscreenCanvas 或 Canvas 进行缩放
      const canvas = document.createElement('canvas');
      canvas.width = newW;
      canvas.height = newH;
      const ctx = canvas.getContext('2d')!;

      // 先还原 ImageData 到原始 canvas
      const srcCanvas = document.createElement('canvas');
      srcCanvas.width = imageData.width;
      srcCanvas.height = imageData.height;
      const srcCtx = srcCanvas.getContext('2d')!;
      srcCtx.putImageData(imageData, 0, 0);

      // 缩放绘制
      ctx.drawImage(srcCanvas, 0, 0, newW, newH);
      const scaled = ctx.getImageData(0, 0, newW, newH);
      processData = scaled.data;
      processWidth = newW;
      processHeight = newH;

      onProgress?.(0, 10, `图像已缩放: ${imageData.width}x${imageData.height} → ${newW}x${newH}`);
    }

    // 创建 Worker（Vite 原生支持）
    const worker = new Worker(
      new URL('./floorplan_worker.ts', import.meta.url),
      { type: 'module' }
    );

    let settled = false;

    // 超时保护
    const timeoutId = setTimeout(() => {
      if (settled) return;
      settled = true;
      worker.terminate();
      reject(new Error(`户型图识别超时（${timeout / 1000}秒），请尝试更小的图片或使用预设户型`));
    }, timeout);

    // 取消支持
    const abortHandler = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      worker.terminate();
      reject(new Error('识别已取消'));
    };
    signal?.addEventListener('abort', abortHandler);

    // 监听 Worker 消息
    worker.onmessage = (e: MessageEvent) => {
      const { type } = e.data;

      if (type === 'progress') {
        onProgress?.(e.data.step, e.data.total, e.data.msg);
        return;
      }

      if (type === 'result') {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        signal?.removeEventListener('abort', abortHandler);
        worker.terminate();

        const workerResult = e.data.result;

        // 如果进行了缩放，需要反向还原坐标
        if (scaleFactor !== 1) {
          const inv = 1 / scaleFactor;
          workerResult.floorPlan.dimensions.width = Math.round(workerResult.floorPlan.dimensions.width * inv);
          workerResult.floorPlan.dimensions.height = Math.round(workerResult.floorPlan.dimensions.height * inv);
          for (const room of workerResult.floorPlan.rooms) {
            room.x = Math.round(room.x * inv);
            room.y = Math.round(room.y * inv);
            room.width = Math.round(room.width * inv);
            room.height = Math.round(room.height * inv);
          }
          for (const door of workerResult.floorPlan.doors) {
            door.x = Math.round(door.x * inv);
            door.y = Math.round(door.y * inv);
            door.width = Math.round(door.width * inv);
            door.height = Math.round(door.height * inv);
          }
          for (const wall of workerResult.walls) {
            wall.x1 = Math.round(wall.x1 * inv);
            wall.y1 = Math.round(wall.y1 * inv);
            wall.x2 = Math.round(wall.x2 * inv);
            wall.y2 = Math.round(wall.y2 * inv);
          }
        }

        // 构造兼容的 RecognitionResult（rawEdges 在 Worker 中不传回以节省内存）
        const result: RecognitionResult = {
          ...workerResult,
          rawEdges: null,
        };

        resolve(result);
        return;
      }

      if (type === 'error') {
        if (settled) return;
        settled = true;
        clearTimeout(timeoutId);
        signal?.removeEventListener('abort', abortHandler);
        worker.terminate();
        reject(new Error(e.data.error));
        return;
      }
    };

    worker.onerror = (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      signal?.removeEventListener('abort', abortHandler);
      worker.terminate();
      reject(new Error(`Worker 错误: ${err.message || '未知错误'}`));
    };

    // 发送数据到 Worker（使用 Transferable 避免拷贝）
    const buffer = processData.buffer.slice(0);
    worker.postMessage(
      {
        type: 'recognize',
        data: buffer,
        width: processWidth,
        height: processHeight,
        options: {
          cannyLow: options.cannyLow,
          cannyHigh: options.cannyHigh,
          houghThreshold: options.houghThreshold,
          minWallLength: options.minWallLength,
          snapAngle: options.snapAngle,
        },
      },
      [buffer]  // Transferable
    );
  });
}
