/**
 * 室内气场模拟 Web Worker（R2b）
 *
 * 在独立线程持有 QiSimulation 实例，逐帧步进，避免主线程长任务卡死。
 *
 * 消息协议：
 *  入: { type: 'init', floorPlan, inlets, config? }
 *      { type: 'step', steps? }           —— 推进 steps 步（默认1），回传一帧
 *      { type: 'summary', steps }         —— 静态跑批，回传诊断汇总
 *      { type: 'reset' }
 *  出: { type: 'ready' }
 *      { type: 'frame', frame }           —— QiSimFrame（Float32Array 转移）
 *      { type: 'summary', summary }
 *      { type: 'error', error }
 */

import { QiSimulation } from './qi_simulation';
import type { QiSimFrame } from './types';

let sim: QiSimulation | null = null;
let lastInit: { floorPlan: any; inlets: any; config: any } | null = null;

function postFrame(frame: QiSimFrame): void {
  // 转移 Float32Array buffer 降低拷贝开销
  const transfer = [frame.u.buffer, frame.v.buffer, frame.speed.buffer, frame.pheromone.buffer];
  (self as unknown as Worker).postMessage({ type: 'frame', frame }, transfer);
}

self.onmessage = (e: MessageEvent) => {
  const { type } = e.data;
  try {
    if (type === 'init') {
      const { floorPlan, inlets, config } = e.data;
      lastInit = { floorPlan, inlets, config };
      sim = new QiSimulation(floorPlan, inlets || [], config || {});
      self.postMessage({ type: 'ready' });
      return;
    }
    if (type === 'reset') {
      if (lastInit) {
        sim = new QiSimulation(lastInit.floorPlan, lastInit.inlets || [], lastInit.config || {});
      }
      self.postMessage({ type: 'ready' });
      return;
    }
    if (type === 'updateInlets') {
      // 增量更新气口：调参不重建场，保留已扩散状态
      if (sim) sim.updateInlets(e.data.inlets || []);
      if (lastInit) lastInit.inlets = e.data.inlets || [];
      self.postMessage({ type: 'ready' });
      return;
    }
    if (type === 'step') {
      if (!sim) throw new Error('模拟未初始化');
      const steps = e.data.steps || 1;
      for (let i = 0; i < steps; i++) sim.step();
      postFrame(sim.getFrame());
      return;
    }
    if (type === 'summary') {
      if (!sim) throw new Error('模拟未初始化');
      const summary = sim.runSummary(e.data.steps || 60);
      self.postMessage({ type: 'summary', summary });
      return;
    }
  } catch (err: any) {
    self.postMessage({ type: 'error', error: err?.message || '气场模拟未知错误' });
  }
};
