/**
 * 气流物理模拟 Worker 客户端 — 三级降级策略
 *
 * 1. Web Worker（首选）：独立线程计算，30秒超时保护
 * 2. 后端 API（次选）：POST /api/fengshui/qi-flow，Worker 失败/超时时自动切换
 * 3. 主线程延迟执行（兜底）：setTimeout 让出一帧后计算，保证功能可用
 *
 * 与 floorplan_worker_client.ts 保持一致的接口风格（超时/进度/取消）。
 */

import type { FloorPlan } from './floorplan_models';
import type { QiFlowConfig, QiFlowResult } from './qi_flow_physics';

export interface QiFlowWorkerOptions {
  waterFeatures?: Array<{ x: number; y: number; radius: number }>;
  stairsPositions?: Array<{ x: number; y: number; width: number; height: number }>;
  config?: Partial<QiFlowConfig>;
  /** 超时时间（毫秒），默认30000 */
  timeout?: number;
  /** 进度回调 */
  onProgress?: (step: number, total: number, msg: string) => void;
  /** AbortSignal 用于取消 */
  signal?: AbortSignal;
}

/** 第一级：Web Worker 计算 */
function simulateInWorker(
  floorPlan: FloorPlan,
  sitting: string,
  facing: string,
  options: QiFlowWorkerOptions
): Promise<QiFlowResult> {
  const { timeout = 30000, onProgress, signal } = options;

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('气流模拟已取消'));
      return;
    }

    const worker = new Worker(
      new URL('./qi_flow_worker.ts', import.meta.url),
      { type: 'module' }
    );

    let settled = false;

    const timeoutId = setTimeout(() => {
      if (settled) return;
      settled = true;
      worker.terminate();
      reject(new Error(`气流模拟超时（${timeout / 1000}秒）`));
    }, timeout);

    const abortHandler = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      worker.terminate();
      reject(new Error('气流模拟已取消'));
    };
    signal?.addEventListener('abort', abortHandler);

    const cleanup = () => {
      clearTimeout(timeoutId);
      signal?.removeEventListener('abort', abortHandler);
      worker.terminate();
    };

    worker.onmessage = (e: MessageEvent) => {
      const { type } = e.data;
      if (type === 'progress') {
        onProgress?.(e.data.step, e.data.total, e.data.msg);
        return;
      }
      if (type === 'result') {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(e.data.result as QiFlowResult);
        return;
      }
      if (type === 'error') {
        if (settled) return;
        settled = true;
        cleanup();
        reject(new Error(e.data.error));
      }
    };

    worker.onerror = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(`Worker 错误: ${err.message || '未知错误'}`));
    };

    worker.postMessage({
      type: 'simulate',
      floorPlan,
      sitting,
      facing,
      waterFeatures: options.waterFeatures || [],
      stairsPositions: options.stairsPositions || [],
      config: options.config || {},
    });
  });
}

/** 第二级：后端 API 计算 */
async function simulateOnServer(
  floorPlan: FloorPlan,
  sitting: string,
  facing: string,
  options: QiFlowWorkerOptions
): Promise<QiFlowResult> {
  const { timeout = 30000, signal } = options;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);
  const abortHandler = () => controller.abort();
  signal?.addEventListener('abort', abortHandler);

  try {
    const resp = await fetch('/api/fengshui/qi-flow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        floorPlan,
        sitting,
        facing,
        waterFeatures: options.waterFeatures || [],
        stairsPositions: options.stairsPositions || [],
        config: options.config || {},
      }),
      signal: controller.signal,
    });
    if (!resp.ok) {
      throw new Error(`后端气流计算失败: HTTP ${resp.status}`);
    }
    const data = await resp.json();
    if (data.error) throw new Error(data.error);
    return data.result as QiFlowResult;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', abortHandler);
  }
}

/** 第三级：主线程延迟执行（让出一帧渲染进度提示后计算） */
async function simulateOnMainThread(
  floorPlan: FloorPlan,
  sitting: string,
  facing: string,
  options: QiFlowWorkerOptions
): Promise<QiFlowResult> {
  options.onProgress?.(1, 3, '降级到主线程计算...');
  await new Promise(r => setTimeout(r, 50)); // 让UI先渲染进度提示
  const { simulateQiFlow } = await import('./qi_flow_physics');
  return simulateQiFlow(
    floorPlan,
    sitting,
    facing,
    options.waterFeatures || [],
    options.stairsPositions || [],
    options.config || {}
  );
}

/**
 * 异步气流模拟（三级降级：Worker → 后端 → 主线程）
 * 不阻塞主线程，支持超时和取消
 */
export async function simulateQiFlowAsync(
  floorPlan: FloorPlan,
  sitting: string,
  facing: string,
  options: QiFlowWorkerOptions = {}
): Promise<QiFlowResult> {
  // 第一级：Web Worker
  if (typeof Worker !== 'undefined') {
    try {
      return await simulateInWorker(floorPlan, sitting, facing, options);
    } catch (err: any) {
      if (err?.message?.includes('取消')) throw err;
      console.warn('[qi_flow] Worker 计算失败，尝试后端:', err?.message);
    }
  }

  // 第二级：后端 API
  try {
    options.onProgress?.(2, 3, '切换到后端计算...');
    return await simulateOnServer(floorPlan, sitting, facing, options);
  } catch (err: any) {
    if (options.signal?.aborted) throw new Error('气流模拟已取消');
    console.warn('[qi_flow] 后端计算失败，降级主线程:', err?.message);
  }

  // 第三级：主线程兜底
  return simulateOnMainThread(floorPlan, sitting, facing, options);
}
