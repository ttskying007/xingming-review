/**
 * 阴宅分析 Worker 客户端
 *
 * 将 analyzeYinHouse 全流程放入 Web Worker 执行（坡度/汇水/龙脉/点穴
 * 均为 CPU 密集计算），支持超时、取消与进度回调；
 * Worker 不可用或失败时自动降级为主线程直接计算。
 */

import type { YinHouseInput, FengshuiReport, XuePoint } from '../types.ts';
import type { PrefetchedSnapshot } from './index';
import type { DEMGrid } from './terrain.ts';
import type { FengshuiPassage } from '../passages/types';

export interface YinAnalysisOptions {
  /** 超时时间（毫秒），默认120000（大网格DEM分析耗时较长） */
  timeout?: number;
  /** 进度回调 */
  onProgress?: (percent: number, message: string) => void;
  /** AbortSignal 用于取消 */
  signal?: AbortSignal;
  /**
   * R5 自定义条文（透传进 Worker 注入）。Worker 是独立模块图，
   * 主线程 injectPassages 对其不可见，须由调用方（UI 层）显式传入。
   */
  customPassages?: FengshuiPassage[];
}

/** Worker 内执行阴宅分析 */
function analyzeInWorker(
  input: YinHouseInput,
  dem: DEMGrid | undefined,
  options: YinAnalysisOptions,
  prefetched?: PrefetchedSnapshot,
): Promise<FengshuiReport> {
  const { timeout = 120000, onProgress, signal } = options;

  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error('阴宅分析已取消'));
      return;
    }

    const worker = new Worker(
      new URL('./yin_analysis_worker.ts', import.meta.url),
      { type: 'module' }
    );

    let settled = false;

    const timeoutId = setTimeout(() => {
      if (settled) return;
      settled = true;
      worker.terminate();
      reject(new Error(`阴宅分析超时（${timeout / 1000}秒），请缩小范围或降低分辨率`));
    }, timeout);

    const abortHandler = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      worker.terminate();
      reject(new Error('阴宅分析已取消'));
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
        onProgress?.(e.data.percent, e.data.message);
        return;
      }
      if (type === 'result') {
        if (settled) return;
        settled = true;
        cleanup();
        resolve(e.data.report as FengshuiReport);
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
      type: 'analyze',
      input,
      dem,
      customPassages: options.customPassages?.length ? options.customPassages : undefined,
      prefetched,
    });
  });
}

/**
 * 异步阴宅分析（Worker 优先，失败降级主线程）
 */
export async function analyzeYinHouseAsync(
  input: YinHouseInput,
  dem: DEMGrid | undefined,
  options: YinAnalysisOptions = {},
  /** 两段式复用：Pass 2 透传 Pass 1 已获取的 OSM/NDWI */
  prefetched?: PrefetchedSnapshot,
): Promise<FengshuiReport> {
  if (typeof Worker !== 'undefined') {
    try {
      return await analyzeInWorker(input, dem, options, prefetched);
    } catch (err: any) {
      if (err?.message?.includes('取消')) throw err;
      console.warn('[yin_analysis] Worker 计算失败，降级主线程:', err?.message);
    }
  }

  // 降级：主线程直接计算（让出一帧渲染进度提示）
  options.onProgress?.(0, '降级到主线程计算...');
  await new Promise(r => setTimeout(r, 50));
  const { analyzeYinHouse } = await import('./index');
  return analyzeYinHouse(input, dem, options.onProgress, prefetched as any);
}

// ═══════════════════════════════════════════════════════════════════
// B1 候选点评估并行池（worker-in-worker 或主线程池）
//
// evaluateCandidatesParallel 把候选点按 CPU 核数分片，交给 point_evaluation_worker
// 并行评估，返回合并结果。任何一步失败（嵌套 worker 不支持 / 打包问题 /
// 传输错误）自动回退串行（调用方串行 map），绝不阻塞主流程。
// ═══════════════════════════════════════════════════════════════════

export interface EvaluateCandidatesContext {
  candidates: [number, number][];
  dem: DEMGrid;
  dragonVeins?: import('../types.ts').DragonVein[];
  waterFeatures?: import('../types.ts').WaterFeature[];
  slope: Float32Array;
  flowAcc: Float32Array;
  osm?: {
    roads?: import('../dem_client.ts').OSMRoad[];
    waterBodies?: import('../dem_client.ts').OSMWaterBody[];
    bridges?: import('../dem_client.ts').OSMBridge[];
    towers?: import('../dem_client.ts').OSTower[];
    railways?: Array<{ name: string; railType: string; coordinates: [number, number][]; distance: number }>;
  };
  satelliteCtx?: import('./satellite_index').SatelliteIndexResult | null;
  inputFacing?: number | null;
  defaultFacing: number;
  // B1205（15-4）：开帐真形态上下文（穴在帐中评分）
  curtain?: import('../types.ts').CurtainSpreadInfo | null;
  // B1212：用户指定寻龙范围圆掩码透传（B1198 修复漏网点——并行主路径此前丢失圆边界罚分）
  circleMask?: { centerLat: number; centerLng: number; radiusKm: number };
}

/**
 * 并行评估候选点：分片 → Worker 池 → 合并。
 * 候选点少于 MIN_PARALLEL 或环境不支持 Worker 时直接返回 null（调用方走串行）。
 */
export async function evaluateCandidatesParallel(
  ctx: EvaluateCandidatesContext,
  opts: { workerCount?: number } = {},
): Promise<XuePoint[] | null> {
  const { candidates } = ctx;
  if (candidates.length < 25) return null; // 点少串行更划算（Worker 冷启动：模块图加载 50-200ms + DEM 克隆）
  if (typeof Worker === 'undefined' || typeof navigator === 'undefined') return null;
  const cores = (navigator.hardwareConcurrency || 2);
  const workerCount = Math.min(cores, opts.workerCount ?? 4, candidates.length);
  if (workerCount <= 1) return null;

  // 分片
  const chunkSize = Math.ceil(candidates.length / workerCount);
  const chunks: [number, [number, number][]][] = [];
  for (let i = 0; i < candidates.length; i += chunkSize) {
    chunks.push([chunks.length, candidates.slice(i, i + chunkSize)]);
  }

  // 预计算 facing（避免每个 chunk 重复调 computePointFacing）
  const { computePointFacing } = await import('./point_selection');
  const facing: number[] = ctx.candidates.map(coord =>
    ctx.inputFacing != null
      ? ctx.inputFacing
      : (computePointFacing(coord, ctx.dragonVeins ?? [], ctx.dem) ?? ctx.defaultFacing),
  );

  const results: (XuePoint[] | null)[] = new Array(chunks.length).fill(null);
  let alive = 0;
  const errors: string[] = [];

  const runChunk = (chunkId: number, chunkCands: [number, number][]) => new Promise<void>((resolveRun) => {
    let worker: Worker | null = null;
    try {
      worker = new Worker(new URL('./point_evaluation_worker.ts', import.meta.url), { type: 'module' });
    } catch (err: any) {
      errors.push(`Worker 创建失败: ${err?.message}`);
      resolveRun();
      return;
    }
    if (!worker) { resolveRun(); return; }
    alive++;
    const timeout = setTimeout(() => {
      try { worker?.terminate(); } catch { /* 已销毁 */ }
      errors.push(`chunk${chunkId} 超时`);
      alive--;
      resolveRun();
    }, 30000);

    worker.onmessage = (e: MessageEvent) => {
      const d = e.data;
      if (d.type === 'chunkResult' && d.chunkId === chunkId) {
        clearTimeout(timeout);
        results[chunkId] = d.evaluatedPoints as XuePoint[];
        alive--;
        try { worker?.terminate(); } catch { /* 已销毁 */ }
        resolveRun();
      } else if (d.type === 'chunkError') {
        clearTimeout(timeout);
        errors.push(`chunk${chunkId}: ${d.error}`);
        alive--;
        try { worker?.terminate(); } catch { /* 已销毁 */ }
        resolveRun();
      }
    };
    worker.onerror = (err) => {
      clearTimeout(timeout);
      errors.push(`chunk${chunkId} Worker 错误: ${err?.message}`);
      alive--;
      try { worker?.terminate(); } catch { /* 已销毁 */ }
      resolveRun();
    };

    // 分片坐标 + 该片 facing 子集
    const chunkFacing = facing.slice(chunkId * chunkSize, chunkId * chunkSize + chunkCands.length);
    try {
      worker.postMessage({
        type: 'evaluate',
        chunkId,
        candidates: chunkCands,
        dem: ctx.dem,
        dragonVeins: ctx.dragonVeins,
        waterFeatures: ctx.waterFeatures,
        facing: chunkFacing,
        slope: ctx.slope,
        flowAcc: ctx.flowAcc,
        osm: ctx.osm,
        satelliteCtx: ctx.satelliteCtx,
        curtain: ctx.curtain,
        circleMask: ctx.circleMask,
        inputFacing: ctx.inputFacing ?? null,
        defaultFacing: ctx.defaultFacing,
      });
    } catch (err: any) {
      clearTimeout(timeout);
      errors.push(`chunk${chunkId} 传输失败: ${err?.message}`);
      alive--;
      try { worker?.terminate(); } catch { /* 已销毁 */ }
      resolveRun();
    }
  });

  await Promise.all(chunks.map(([id, cands]) => runChunk(id, cands)));

  // 合并（保持原始候选顺序；缺失 chunk 用串行补齐）
  const merged: XuePoint[] = [];
  for (let i = 0; i < chunks.length; i++) {
    const chunkResult = results[i];
    if (chunkResult && chunkResult.length > 0) {
      merged.push(...chunkResult);
    } else {
      // 该片失败：串行补齐（保持正确性）
      const { evaluateXuePoint } = await import('./point_selection');
      const { runXingjiaQuantify } = await import('./xingjia_runner');
      for (const coord of chunks[i][1]) {
        const pointFacing = ctx.inputFacing != null
          ? ctx.inputFacing
          : (computePointFacing(coord, ctx.dragonVeins ?? [], ctx.dem) ?? ctx.defaultFacing);
        const xj = runXingjiaQuantify({ dem: ctx.dem, coord: { lat: coord[0], lng: coord[1] }, facing: pointFacing, dragonVeins: ctx.dragonVeins });
        merged.push(evaluateXuePoint(ctx.dem, coord, ctx.dragonVeins, ctx.waterFeatures, pointFacing, ctx.slope, ctx.flowAcc, '综合', ctx.osm, ctx.circleMask, xj.peakCtx, xj.sandCtx, ctx.satelliteCtx, ctx.curtain));
      }
    }
  }
  if (errors.length > 0) {
    console.warn(`[yin_analysis] 候选点并行评估 ${errors.length} 个 chunk 降级串行: ${errors[0]}`);
  }
  return merged;
}
