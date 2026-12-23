/**
 * 阴宅分析 Web Worker
 *
 * 在独立线程执行 analyzeYinHouse 全流程（坡度/汇水 O(n²) 计算、
 * 龙脉提取、点穴评分），避免大网格 DEM 分析阻塞主线程。
 *
 * 消息协议：
 * 入: { type: 'analyze', input: YinHouseInput, dem?: DEMGrid, customPassages?: FengshuiPassage[], prefetched?: PrefetchedSnapshot }
 * 出: { type: 'progress', percent, message }
 *     { type: 'result', report: FengshuiReport }
 *     { type: 'error', error: string }
 */

import { analyzeYinHouse, type PrefetchedSnapshot } from './index';

self.onmessage = async (e: MessageEvent) => {
  const { type } = e.data;
  if (type !== 'analyze') return;

  try {
    const { input, dem, customPassages, prefetched } = e.data;
    // R5 自定义条文注入透传：Worker 是独立模块图，主线程的 injectPassages
    // 对这里不可见，必须在分析前于 Worker 内重新注入一次
    if (Array.isArray(customPassages) && customPassages.length > 0) {
      const [{ allFengshuiPassages }, { injectPassages }] = await Promise.all([
        import('../passages/index'),
        import('../passages/passage_provider'),
      ]);
      injectPassages([...allFengshuiPassages, ...customPassages]);
    }
    const report = await analyzeYinHouse(input, dem, (percent: number, message: string) => {
      self.postMessage({ type: 'progress', percent, message });
    }, prefetched as any);
    self.postMessage({ type: 'result', report });
  } catch (err: any) {
    self.postMessage({ type: 'error', error: err?.message || '阴宅分析未知错误' });
  }
};
