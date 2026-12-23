/**
 * B4313 —— 阴宅 worker 的**条文口径必须与主线程一致**，且 yin 任务必须串行
 *
 * 缺陷（B4310 引入，本批修复）：
 *  ① worker 里只注入 `customPassages` ⇒ 只要请求带自定义条文，**内置 6,900+ 条全部丢失**。
 *     实测（2026-11-11，带 1 条 customPassages 的请求）：`passageEvidence` **105 → 0**，报告照常 200。
 *  ② handler 是 async，主线程可连续 postMessage ⇒ 两个 `analyzeYinHouse` 并发交错；
 *     而条文注入是**模块级全局状态** ⇒ A 的后半段会用上 B 的条文，B 结束还会把 A 的注入清掉。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const WORKER = fs.readFileSync('server/engine_worker.ts', 'utf8');
const CLIENT = fs.readFileSync('server/yin_worker_client.ts', 'utf8');
const SERVER = fs.readFileSync('server.ts', 'utf8');

describe('B4313 阴宅 worker 条文口径 + 串行', () => {
  it('① 注入必须合并内置全量（与主线程 `[...allFengshuiPassages, ...custom]` 同口径）', () => {
    expect(WORKER).toContain('const { allFengshuiPassages } = await import(');
    expect(WORKER).toContain('injectPassages([...allFengshuiPassages, ...(custom as never[])] as never)');
    // 主线程口径（对照）
    expect(SERVER).toContain('injectPassages([...allFengshuiPassages, ...customPassages!])');
  });

  it('② 注入后必须还原（不还原会把上一个用户的条文带给下一个）', () => {
    expect(WORKER).toContain('if (custom.length > 0) resetInjectedPassages();');
  });

  it('③ worker 侧串行：yin 走 promise 链，不在 handler 里直接 await 分析', () => {
    expect(WORKER).toContain('let yinChain: Promise<void> = Promise.resolve();');
    expect(WORKER).toContain('yinChain = yinChain.then(() => handleYinJob(y))');
    // 反证：handler 里不直接调用 analyzeYinHouse（否则又变回并发）
    const handler = WORKER.slice(WORKER.indexOf("parentPort?.on('message'"), WORKER.indexOf('try {\n    const report = compileFullReport('));
    expect(handler).not.toContain('analyzeYinHouse(');
  });

  it('④ 客户端也串行（双保险 + 控内存峰值）', () => {
    expect(CLIENT).toContain('let queue: Promise<unknown> = Promise.resolve();');
    expect(CLIENT).toContain('const task = queue.then(run, run);');
  });

  it('⑤ 行为：非 bundled 下仍返回 null（回退语义未被串行化破坏）', async () => {
    const { runYinAnalysisInWorker } = await import('../../server/yin_worker_client.ts');
    const [a, b] = await Promise.all([
      runYinAnalysisInWorker({ input: {} }),
      runYinAnalysisInWorker({ input: {} }),
    ]);
    expect(a).toBeNull();
    expect(b).toBeNull();
  });
});
