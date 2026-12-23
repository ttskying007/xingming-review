/**
 * 室内气场模拟 Worker 客户端（R2b）
 *
 * 封装持久 Worker 生命周期，供面板做交互式播放：
 *  - init(floorPlan, inlets, config)：初始化模拟
 *  - stepFrame(steps)：推进并取回一帧（Promise）
 *  - reset()：重置到初始态
 *  - dispose()：销毁 Worker
 *
 * 双级降级：Worker 不可用（或创建失败）时回退主线程同步 QiSimulation。
 * 与 qi_flow_worker_client 一致的稳健性风格（settled/超时/清理）。
 */

import type { FloorPlan } from '../yang/floorplan_models';
import type { QiInlet, QiSimConfig, QiSimFrame } from './types';
import { QiSimulation } from './qi_simulation';

export class QiSimClient {
  private worker: Worker | null = null;
  private mainSim: QiSimulation | null = null;
  private useWorker = false;
  private pending: {
    resolve: (f: QiSimFrame) => void;
    reject: (e: Error) => void;
  } | null = null;

  /** 初始化模拟。返回是否使用 Worker。 */
  async init(floorPlan: FloorPlan, inlets: QiInlet[], config: Partial<QiSimConfig> = {}): Promise<boolean> {
    this.dispose();
    if (typeof Worker !== 'undefined') {
      try {
        this.worker = new Worker(new URL('./qi_sim_worker.ts', import.meta.url), { type: 'module' });
        this.attachHandlers();
        this.useWorker = true;
        await this.waitReady(() =>
          this.worker!.postMessage({ type: 'init', floorPlan, inlets, config }),
        );
        return true;
      } catch (err) {
        console.warn('[qi_sim] Worker 初始化失败，回退主线程:', (err as Error)?.message);
        this.disposeWorker();
      }
    }
    // 降级主线程（R-A3：粒子数自动回落，Worker 4000 → 主线程 ≤2500）
    this.useWorker = false;
    this.mainSim = new QiSimulation(floorPlan, inlets, {
      ...config,
      particleCount: Math.min(config.particleCount ?? 4000, 2500),
    });
    return false;
  }

  private attachHandlers(): void {
    if (!this.worker) return;
    this.worker.onmessage = (e: MessageEvent) => {
      const { type } = e.data;
      if (type === 'ready') {
        this.settleReady();
        return;
      }
      if (type === 'frame') {
        this.pending?.resolve(e.data.frame as QiSimFrame);
        this.pending = null;
        return;
      }
      if (type === 'error') {
        const err = new Error(e.data.error);
        this.pending?.reject(err);
        this.pending = null;
        // init/reset 阶段出错也要 settle，否则 waitReady 永远挂起
        this.settleReady(err);
      }
    };
    this.worker.onerror = (err) => {
      const e = new Error(err.message || 'Worker 错误');
      this.pending?.reject(e);
      this.pending = null;
      this.settleReady(e);
    };
  }

  private readyResolve: (() => void) | null = null;
  private readyReject: ((e: Error) => void) | null = null;
  private settleReady(err?: Error): void {
    if (err) this.readyReject?.(err);
    else this.readyResolve?.();
    this.readyResolve = null;
    this.readyReject = null;
  }
  private waitReady(trigger: () => void, timeoutMs = 8000): Promise<void> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.settleReady(new Error('Worker 初始化超时'));
      }, timeoutMs);
      this.readyResolve = () => { clearTimeout(timer); resolve(); };
      this.readyReject = (e) => { clearTimeout(timer); reject(e); };
      trigger();
    });
  }

  /** 推进 steps 步并取回一帧 */
  stepFrame(steps = 1): Promise<QiSimFrame> {
    if (this.useWorker && this.worker) {
      return new Promise((resolve, reject) => {
        if (this.pending) {
          // 上一帧未完成，跳过本次请求（防积压）
          reject(new Error('SKIP'));
          return;
        }
        this.pending = { resolve, reject };
        this.worker!.postMessage({ type: 'step', steps });
      });
    }
    // 主线程
    if (!this.mainSim) return Promise.reject(new Error('模拟未初始化'));
    for (let i = 0; i < steps; i++) this.mainSim.step();
    return Promise.resolve(this.mainSim.getFrame());
  }

  /** 增量更新气口（调参/增删不重建场，保留已扩散状态） */
  async updateInlets(inlets: QiInlet[]): Promise<void> {
    if (this.useWorker && this.worker) {
      await this.waitReady(() => this.worker!.postMessage({ type: 'updateInlets', inlets }));
      return;
    }
    this.mainSim?.updateInlets(inlets);
  }

  /** 重置到初始态 */
  async reset(): Promise<void> {
    if (this.useWorker && this.worker) {
      await this.waitReady(() => this.worker!.postMessage({ type: 'reset' }));
      return;
    }
    // 主线程重置需外部重新 init
  }

  private disposeWorker(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.pending = null;
    this.readyResolve = null;
    this.readyReject = null;
  }

  dispose(): void {
    this.disposeWorker();
    this.mainSim = null;
  }
}
