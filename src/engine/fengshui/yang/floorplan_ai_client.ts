/**
 * 户型识别 AI 通道 - 浏览器客户端
 *
 * 职责:
 * 1. 把 ImageData 压缩绘制为 PNG base64（最大边 1024，控制传输体积）
 * 2. POST /api/fengshui/floorplan/ai-recognize 调用服务端 ONNX 推理
 * 3. 返回结构与 recognizeFloorPlanAsync 兼容的 RecognitionResult（含坐标还原）
 *
 * 失败语义: 模型缺失(503)/网络错误/超时 → 抛出 AIUnavailableError，
 * 由 floorplan_worker_client 捕获后回退传统 CV Worker。
 */

import type { RecognitionResult } from './floorplan_recognition';
import type { AIResult } from './floorplan_ai';
import type { FloorPlanRoom, DoorPosition } from './floorplan_models';

/**
 * B5653（审计「错误定义与降级」）—— AI 通道不可用的**原因代号**。
 *
 * 审计原文：`AIUnavailableError` 的 `fallback` 布尔**同时承载多种原因**（取消/非平面图/超时/503），
 * 调用方只能靠 `fallback === false` 猜。这里补 `code` + `retryable`，**不改回退语义**：
 *  - `fallback` 仍决定"要不要回退传统 CV"（保持零行为变化）；
 *  - `code` 供日志/诊断区分"用户取消"（不计错误）与"服务不可用"（可重试）；
 *  - `retryable` 只描述"重试是否有意义"，不驱动自动重试（避免请求风暴）。
 */
export type AIUnavailableCode =
  | 'aborted'            // 用户取消（不是错误）
  | 'canvas-unavailable' // 浏览器 canvas 不可用（环境问题）
  | 'model-not-ready'    // 服务端 503：模型未加载
  | 'unrecognizable'     // 服务端 422：非平面图
  | 'http-error'         // 其它非 2xx
  | 'timeout'            // 客户端超时
  | 'network';           // 网络/未知异常

export class AIUnavailableError extends Error {
  fallback: boolean;
  code: AIUnavailableCode;
  retryable: boolean;
  constructor(msg: string, fallback = true, code: AIUnavailableCode = 'network', retryable?: boolean) {
    super(msg);
    this.name = 'AIUnavailableError';
    this.fallback = fallback;
    this.code = code;
    // 默认：能回退的通常可重试；取消/不可识别/环境问题不可重试
    this.retryable = retryable ?? (code !== 'aborted' && code !== 'unrecognizable' && code !== 'canvas-unavailable');
  }
}

export interface FloorPlanAIOptions {
  /** 请求超时（毫秒），默认 30000（服务端推理 + 传输） */
  timeout?: number;
  /** 上传图最大边长，默认 1024 */
  maxDimension?: number;
  /** 进度回调 (step, total, msg) */
  onProgress?: (step: number, total: number, msg: string) => void;
  /** 取消信号 */
  signal?: AbortSignal;
}

/** 服务端返回的 AI 结果（含推理耗时） */
export interface AIRecognizeResponse {
  result: AIResult & { inferenceMs?: number };
  model: string;
}

// ─────────────────────────────────────────────
// ImageData → PNG base64（canvas 压缩）
// ─────────────────────────────────────────────

function imageDataToPngBase64(imageData: ImageData, maxDimension: number): { base64: string; scale: number } {
  const { width, height } = imageData;
  const scale = Math.min(1, maxDimension / Math.max(width, height));
  const w = Math.max(1, Math.round(width * scale));
  const h = Math.max(1, Math.round(height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new AIUnavailableError('Canvas 不可用', true, 'canvas-unavailable');
  // ImageData 无法直接作为 drawImage 源，经中间 canvas 写入后再缩放绘制
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = width;
  srcCanvas.height = height;
  const srcCtx = srcCanvas.getContext('2d');
  if (!srcCtx) throw new AIUnavailableError('Canvas 不可用', true, 'canvas-unavailable');
  srcCtx.putImageData(imageData, 0, 0);
  ctx.drawImage(srcCanvas, 0, 0, width, height, 0, 0, w, h);
  return { base64: canvas.toDataURL('image/png').split(',')[1], scale };
}

// ─────────────────────────────────────────────
// 坐标换算：AI 结果（上传图坐标系）→ RecognitionResult（原 ImageData 坐标系）
// ─────────────────────────────────────────────

interface WallSegLike {
  x1: number; y1: number; x2: number; y2: number;
  thickness: number; confidence: number;
}

function scaleResult(result: AIResult, scale: number): AIResult {
  if (scale === 1) return result;
  const s = (v: number) => Math.round(v / scale);
  const rooms: FloorPlanRoom[] = result.floorPlan.rooms.map((r) => ({
    ...r,
    x: s(r.x), y: s(r.y),
    width: Math.max(1, s(r.width)), height: Math.max(1, s(r.height)),
  }));
  const doors: DoorPosition[] = result.floorPlan.doors.map((d) => ({
    ...d,
    x: s(d.x), y: s(d.y),
    width: Math.max(1, s(d.width)), height: Math.max(1, s(d.height)),
  }));
  const walls = result.walls.map((w) => ({
    ...w,
    x1: s(w.x1), y1: s(w.y1), x2: s(w.x2), y2: s(w.y2),
    thickness: Math.max(1, s(w.thickness)),
  }));
  const windows = result.windows.map((wd) => ({
    ...wd,
    x: s(wd.x), y: s(wd.y),
    width: Math.max(1, s(wd.width)), height: Math.max(1, s(wd.height)),
  }));
  return {
    ...result,
    floorPlan: {
      ...result.floorPlan,
      rooms, doors,
      dimensions: {
        width: Math.round(result.floorPlan.dimensions.width / scale),
        height: Math.round(result.floorPlan.dimensions.height / scale),
      },
    },
    walls, windows,
  };
}

/** AIResult → RecognitionResult（填充传统识别缺省字段） */
function toRecognitionResult(ai: AIResult): RecognitionResult {
  const { floorPlan } = ai;
  const wallSegs: RecognitionResult['walls'] = ai.walls.map((w, i) => ({
    id: `ai_wall_${i}`,
    x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2,
    thickness: w.thickness, confidence: w.confidence,
  }));
  // 外墙 ≈ 贴图边缘的墙段，其余为内墙
  const { width: dw, height: dh } = floorPlan.dimensions;
  const outerWalls = wallSegs.filter((w) =>
    (w.x1 <= 2 || w.y1 <= 2 || w.x2 >= dw - 2 || w.y2 >= dh - 2) &&
    (Math.min(w.x1, w.x2) <= 2 || Math.min(w.y1, w.y2) <= 2 ||
      Math.max(w.x1, w.x2) >= dw - 2 || Math.max(w.y1, w.y2) >= dh - 2));
  const outerIds = new Set(outerWalls.map((w) => w.id));
  const innerWalls = wallSegs.filter((w) => !outerIds.has(w.id));

  return {
    floorPlan,
    confidence: ai.confidence,
    walls: wallSegs,
    outerWalls,
    innerWalls,
    loadBearingWalls: [],
    wallConfidence: [{ algorithm: 'cubicasa5k-ai', confidence: ai.confidence, wallCount: ai.walls.length }],
    doors: ai.doors.map((d, i) => ({
      id: `ai_door_${i}`,
      x: d.x, y: d.y, width: d.width,
      direction: d.direction,
      type: 'swing' as const,
    })),
    windows: ai.windows.map((wd, i) => ({
      id: `ai_win_${i}`,
      x: wd.x, y: wd.y, width: wd.width, height: wd.height,
      wallSide: wd.wallSide as 'north' | 'south' | 'east' | 'west',
    })),
    rawEdges: null,
    debugInfo: [...ai.debugInfo, `AI 模型: cubicasa5k, 推理耗时: ${(ai as { inferenceMs?: number }).inferenceMs ?? '?'}ms`],
  };
}

// ─────────────────────────────────────────────
// 主入口
// ─────────────────────────────────────────────

/**
 * AI 识别户型图（服务端 ONNX 推理）
 * @throws AIUnavailableError 需要回退传统 CV 时
 */
export async function recognizeFloorPlanAI(
  imageData: ImageData,
  options: FloorPlanAIOptions = {},
): Promise<RecognitionResult> {
  const { timeout = 30000, maxDimension = 1024, onProgress, signal } = options;
  if (signal?.aborted) throw new AIUnavailableError('已取消', false, 'aborted');

  onProgress?.(1, 10, '压缩图片并上传...');
  const { base64, scale } = imageDataToPngBase64(imageData, maxDimension);

  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort);
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  try {
    onProgress?.(3, 10, 'AI 深度识别中（CubiCasa5k 模型）...');
    const resp = await fetch('/api/fengshui/floorplan/ai-recognize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: base64 }),
      signal: controller.signal,
    });
    if (!resp.ok) {
      const body = await resp.json().catch(() => null);
      if (resp.status === 503) {
        throw new AIUnavailableError(body?.error ?? 'AI 模型未就绪，已回退传统识别', true, 'model-not-ready');
      }
      if (resp.status === 422) {
        // 非平面图（效果图/照片/深色截图）：直接提示，不回退传统 CV（避免碎片化结果）
        throw new AIUnavailableError(body?.error ?? '图片无法识别，请上传白底清晰的户型平面图', false, 'unrecognizable');
      }
      throw new AIUnavailableError(`AI 服务异常(${resp.status}): ${body?.error ?? resp.statusText}`, true, 'http-error');
    }
    const data = (await resp.json()) as AIRecognizeResponse;
    onProgress?.(8, 10, 'AI 识别完成，正在整理结果...');
    const ai = scaleResult(data.result, scale);
    return toRecognitionResult(ai);
  } catch (err) {
    if (err instanceof AIUnavailableError) throw err;
    if (signal?.aborted) throw new AIUnavailableError('已取消', false, 'aborted');
    // B5653：`AbortError` 只可能来自**超时**（用户取消已在上面判过）
    const isAbort = err instanceof Error && (err.name === 'AbortError' || /abort/i.test(err.message));
    if (isAbort && !signal?.aborted) {
      throw new AIUnavailableError(`AI 识别超时（${timeout}ms）`, true, 'timeout');
    }
    throw new AIUnavailableError(`AI 识别失败: ${err instanceof Error ? err.message : String(err)}`, true, 'network');
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onAbort);
  }
}
