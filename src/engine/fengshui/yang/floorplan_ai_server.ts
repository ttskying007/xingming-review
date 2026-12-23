/**
 * 户型识别 AI 通道 - Node 服务端推理封装
 *
 * 模型: models/cubicasa_floorplan.onnx (CubiCasa5k hg_furukawa_original, 由
 * tools/convert_cubicasa_to_onnx.py 从官方权重转换)
 * 推理: onnxruntime-node (CPU)
 * 解码: pngjs (PNG) / jpeg-js (JPEG)
 *
 * 设计:
 * - session 懒加载单例, 模型文件缺失时抛出 ModelNotReadyError, 由路由回退传统 CV
 * - 纯 Node 端, 无 DOM 依赖; 预处理/后处理复用 floorplan_ai.ts 纯函数
 */

import { existsSync } from 'fs';
import path from 'path';
import { PNG } from 'pngjs';
import { decode as decodeJpeg } from 'jpeg-js';
// onnxruntime-node 为 CJS 包；此模块仅 Node 端使用，不进入前端 bundle
import * as ort from 'onnxruntime-node';
import { preprocessAI, postprocessAI, rot90CHW, AI_INPUT_SIZE, type AIResult } from './floorplan_ai';
import { diagnoseImage, normalizeImage, type ImageDiagnosis } from './floorplan_image_probe';

/** 模型缺失/未就绪错误（路由层捕获并返回 503 + fallback 标记） */
export class ModelNotReadyError extends Error {
  constructor(msg = 'AI 户型识别模型未就绪') {
    super(msg);
    this.name = 'ModelNotReadyError';
  }
}

/**
 * 无法识别的图片（非平面图：效果图/照片/深色截图等）。
 * 路由层捕获返回 422，客户端不回退传统 CV（避免输出碎片化"混乱"结果），
 * 直接展示 message（含类型诊断与上传建议）。
 */
export class UnrecognizableImageError extends Error {
  constructor(msg: string) {
    super(msg);
    this.name = 'UnrecognizableImageError';
  }
}

const MODEL_PATH = path.join(process.cwd(), 'models', 'cubicasa_floorplan.onnx');
/** 推理超时（CPU 上 512 输入约 1-5s，给足余量） */
const INFER_TIMEOUT_MS = 30_000;

// ─────────────────────────────────────────────
// ONNX Session 懒加载单例
// ─────────────────────────────────────────────

type OrtSession = Awaited<ReturnType<typeof loadOrtSession>>;
let sessionPromise: Promise<OrtSession> | null = null;

async function loadOrtSession(): Promise<{
  run: (feeds: Record<string, ort.Tensor>) => Promise<{ prediction: { data: Float32Array } }>;
}> {
  if (!existsSync(MODEL_PATH)) {
    throw new ModelNotReadyError(`模型文件不存在: ${MODEL_PATH}`);
  }
  const session = await ort.InferenceSession.create(MODEL_PATH, {
    executionProviders: ['cpu'],
    graphOptimizationLevel: 'all',
  });
  return {
    run: async (feeds: Record<string, ort.Tensor>) => {
      const results = await session.run(feeds);
      return { prediction: results.prediction as { data: Float32Array } };
    },
  };
}

function getSession(): Promise<OrtSession> {
  if (!sessionPromise) {
    sessionPromise = loadOrtSession().catch((err) => {
      sessionPromise = null; // 失败后允许下次重试
      throw err;
    });
  }
  return sessionPromise;
}

// ─────────────────────────────────────────────
// 图片解码（PNG/JPEG → RGB）
// ─────────────────────────────────────────────

export interface DecodedImage {
  rgb: Uint8Array; // w*h*3
  w: number;
  h: number;
}

function decodeBase64Image(base64: string): DecodedImage {
  const buf = Buffer.from(base64, 'base64');
  // 魔数探测: PNG 89 50 4E 47 / JPEG FF D8 FF
  if (buf.length >= 8 && buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    const png = PNG.sync.read(buf);
    const rgb = new Uint8Array(png.width * png.height * 3);
    for (let i = 0, j = 0; i < png.data.length; i += 4, j += 3) {
      rgb[j] = png.data[i];
      rgb[j + 1] = png.data[i + 1];
      rgb[j + 2] = png.data[i + 2];
    }
    return { rgb, w: png.width, h: png.height };
  }
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    const jpg = decodeJpeg(buf, { useTArray: true, maxMemoryUsageInMB: 512 });
    const rgb = new Uint8Array(jpg.width * jpg.height * 3);
    for (let i = 0, j = 0; i < jpg.data.length; i += 4, j += 3) {
      rgb[j] = jpg.data[i];
      rgb[j + 1] = jpg.data[i + 1];
      rgb[j + 2] = jpg.data[i + 2];
    }
    return { rgb, w: jpg.width, h: jpg.height };
  }
  throw new Error('不支持的图片格式（仅支持 PNG/JPEG）');
}

/** 从 data URL（data:image/png;base64,xxx）或裸 base64 提取 */
export function extractBase64(input: string): string {
  const m = /^data:image\/[a-z+]+;base64,([A-Za-z0-9+/=]+)$/.exec(input.trim());
  return m ? m[1] : input.trim();
}

// ─────────────────────────────────────────────
// 主入口
// ─────────────────────────────────────────────

export interface AIRecognizeOptions {
  /** 推理输入边长（默认 512） */
  inputSize?: number;
}

/** 诊断结论随结果返回（前端可展示提示） */
export interface AIRecognizeDiagnosis {
  verdict: ImageDiagnosis['verdict'];
  reason: string;
  inverted: boolean;
  cropped: boolean;
}

/**
 * base64 户型图 → AI 识别结果
 * @throws ModelNotReadyError 模型未就绪（调用方回退传统 CV）
 * @throws UnrecognizableImageError 非平面图（调用方直接提示用户，不回退）
 */
export async function recognizeFloorplanImage(
  base64: string,
  options: AIRecognizeOptions = {},
): Promise<AIResult & { inferenceMs: number; diagnosis: AIRecognizeDiagnosis }> {
  const { inputSize = AI_INPUT_SIZE } = options;
  const { rgb, w, h } = decodeBase64Image(extractBase64(base64));

  // 0. 图像诊断 + 规范化（深色图反色 → 白底；白边/图签裁剪 → 内容占比提升）
  const diag = diagnoseImage(rgb, w, h);
  const norm = normalizeImage(rgb, w, h);

  // 1. 预处理（[-1,1] 归一化 + 居中 padding，与官方 svg_loader.transform 一致）
  const pre = preprocessAI(norm.rgb, norm.w, norm.h, inputSize);

  // 2. 推理（官方 TTA：4 方向旋转平均，提升分割精度）
  const session = await getSession();
  const t0 = Date.now();
  const total = inputSize * inputSize;
  const acc = new Float32Array(44 * total);
  for (let k = 0; k < 4; k++) {
    const rotIn = k === 0 ? pre.tensor : rot90CHW(pre.tensor, 3, inputSize, inputSize, k);
    const tensor = new ort.Tensor('float32', rotIn, [1, 3, inputSize, inputSize]);
    const runPromise = session.run({ image: tensor });
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('AI 推理超时')), INFER_TIMEOUT_MS),
    );
    const outputs = await Promise.race([runPromise, timeoutPromise]);

    // 输出 [1,44,H,W] 连续 data → [44,H*W]，通道 c 偏移 c*total
    const pred = outputs.prediction.data;
    const pred2d = new Float32Array(44 * total);
    for (let c = 0; c < 44; c++) {
      pred2d.set(pred.subarray(c * total, (c + 1) * total), c * total);
    }

    // 逆旋转 k 次后累加（输出为正方形，旋转不改变维度）
    const unrot = k === 0 ? pred2d : rot90CHW(pred2d, 44, inputSize, inputSize, (4 - k) % 4);
    for (let i = 0; i < acc.length; i++) acc[i] += unrot[i];
  }
  for (let i = 0; i < acc.length; i++) acc[i] /= 4;
  const inferenceMs = Date.now() - t0;

  // 3. 后处理（坐标基于规范化后图像坐标系）
  const result = postprocessAI({
    pred: acc,
    size: inputSize,
    origW: norm.w,
    origH: norm.h,
    preprocess: pre,
  });

  // 4. 裁剪坐标补偿（还原到原图坐标系）+ 尺寸还原
  if (norm.cropped) {
    const ox = norm.offsetX, oy = norm.offsetY;
    for (const r of result.floorPlan.rooms) { r.x += ox; r.y += oy; }
    for (const d of result.doors) { d.x += ox; d.y += oy; }
    for (const win of result.windows) { win.x += ox; win.y += oy; }
    for (const wall of result.walls) {
      wall.x1 += ox; wall.y1 += oy; wall.x2 += ox; wall.y2 += oy;
    }
  }
  result.floorPlan.dimensions = { width: w, height: h };

  // 5. 非平面图拒绝：深色/效果图/照片且 AI 未识别出任何主要房型 →
  //    明确提示（不回退传统 CV 输出碎片，避免"识别混乱"）
  const primaryCount = result.floorPlan.rooms.filter((r) =>
    ['bedroom', 'kitchen', 'living', 'bathroom'].includes(r.type),
  ).length;
  if (primaryCount === 0 && ['dark', 'render', 'photo'].includes(diag.verdict)) {
    throw new UnrecognizableImageError(diag.reason);
  }

  result.debugInfo.unshift(
    `图像诊断: ${diag.verdict}${norm.inverted ? '（已反色）' : ''}${norm.cropped ? '（已裁剪）' : ''} | ${diag.reason}`,
  );

  return {
    ...result,
    inferenceMs,
    diagnosis: { verdict: diag.verdict, reason: diag.reason, inverted: norm.inverted, cropped: norm.cropped },
  };
}

/** 模型文件是否就绪（供状态查询/前端提示） */
export function isModelReady(): boolean {
  return existsSync(MODEL_PATH);
}
