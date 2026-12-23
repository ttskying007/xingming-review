/**
 * 气流物理模拟 Web Worker
 *
 * 在独立线程中执行 simulateQiFlow（简化LBM迭代 + 路径追踪 + 太极场计算），
 * 避免主线程长任务导致页面卡死（RESULT_CODE_HUNG）。
 *
 * 消息协议：
 * 入: { type: 'simulate', floorPlan, sitting, facing, waterFeatures?, stairsPositions?, config? }
 * 出: { type: 'progress', step, total, msg }
 *     { type: 'result', result: QiFlowResult }
 *     { type: 'error', error: string }
 */

import { simulateQiFlow } from './qi_flow_physics';

self.onmessage = (e: MessageEvent) => {
  const { type } = e.data;
  if (type !== 'simulate') return;

  try {
    const { floorPlan, sitting, facing, waterFeatures, stairsPositions, config } = e.data;
    self.postMessage({ type: 'progress', step: 1, total: 3, msg: '构建障碍物网格...' });

    const result = simulateQiFlow(
      floorPlan,
      sitting,
      facing,
      waterFeatures || [],
      stairsPositions || [],
      config || {}
    );

    self.postMessage({ type: 'progress', step: 3, total: 3, msg: '模拟完成' });
    self.postMessage({ type: 'result', result });
  } catch (err: any) {
    self.postMessage({ type: 'error', error: err?.message || '气流模拟未知错误' });
  }
};
