/**
 * B4310 —— 阴宅分析搬进 Node worker（主线程不再被逐点评分阻塞）
 *
 * 现场：`/api/fengshui/yin` 的逐候选评分是同步 CPU，一直跑在**主线程**；
 * 浏览器侧 `yin_analysis_client.ts` 用的是 **Web Worker**，在 Node 里构造必然失败 ⇒ 一直串行回退。
 * B3483 早把 `/api/analyze` 搬进 worker，阴宅漏了。
 *
 * 实测（同机、两次真机请求、期间 25–40 次 `/api/health` 探测）：
 * | 路径 | yin 总时长 | health max | health p95 |
 * |---|---|---|---|
 * | worker（3000） | 5.46s | **229ms** | **8ms** |
 * | 主线程（3107, YIN_WORKER_TIMEOUT_MS=0） | 6.96s | **422ms** | **138ms** |
 *
 * 诚实边界：本机小框下主线程阻塞只有 ~0.4s（48s 那种极端值来自**同机争用** B4304），
 * 所以本批的价值是"把阻塞量级从『分析时长』降到 0"，在争用/大框场景才显著。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';

const WORKER = fs.readFileSync('server/engine_worker.ts', 'utf8');
const CLIENT = fs.readFileSync('server/yin_worker_client.ts', 'utf8');
const SERVER = fs.readFileSync('server.ts', 'utf8');

describe('B4310 阴宅 off-thread', () => {
  it('① worker 有 yin 分支：动态加载引擎 + 自定义条文注入后**必须还原**', () => {
    expect(WORKER).toContain("if (msg?.type === 'yin') {");
    expect(WORKER).toContain("await import('../src/engine/fengshui/yin/index.ts')");
    // B4313：注入口径改为与主线程一致（内置全量 + custom），能力不变、写法变了 ⇒ 锁能力不锁字面量
    expect(WORKER).toContain('injectPassages([...allFengshuiPassages, ...(custom as never[])] as never)');
    // 还原（不还原会把上一个请求的自定义条文带给下一个用户）
    expect(WORKER).toContain('resetInjectedPassages()');
  });

  it('② 客户端：不可用/超时/崩溃一律 resolve(null)（调用方才能回退），且有可观测计数', () => {
    expect(CLIENT).toContain('return Promise.resolve(null)');
    expect(CLIENT).toContain('killWorker(`超时');
    expect(CLIENT).toContain('stats.timeouts += 1');
    expect(CLIENT).toContain('export function yinWorkerStats()');
    // dev（非 .cjs）也必须回退，不许在 dev 里假装可用
    // B5642 起：`__filename` 在 ESM 下不存在 ⇒ 统一从 esm_paths 取 IS_BUNDLED（B5648 同步本锁）
    expect(CLIENT).toContain("from './esm_paths.ts'");
    expect(CLIENT).toContain('IS_BUNDLED');
    // B5642/B5648：判定下沉到 `server/esm_paths.ts`（`process.argv[1]` 是否 .cjs），
    // 这里锁"引用它"而不是锁旧的 `__filename` 正则（ESM 下那行根本不存在）
    expect(CLIENT).not.toContain('__filename');
    const ESM = fs.readFileSync('server/esm_paths.ts', 'utf8');
    expect(ESM).toContain('.cjs$/i.test(entry)');
  });

  it('③ 两个入口都走同一 helper，且都保留主线程回退', () => {
    // 两处调用（`input,` 与 `input: yinInput,`）+ 一处定义（`args: {`）⇒ 用调用形态计数
    const callSites = SERVER.split('await runYinAnalysisViaWorker({').length - 1;
    expect(callSites).toBe(2);
    const fallbacks = SERVER.split('?? await analyzeYinHouse').length - 1;
    expect(fallbacks).toBe(2);                     // /api/fengshui/yin 与 /api/fengshui/yin/correct
  });

  it('④ 行为：非 bundled（vitest/dev）下 runYinAnalysisInWorker 直接返回 null ⇒ 回退生效', async () => {
    const { runYinAnalysisInWorker } = await import('../../server/yin_worker_client.ts');
    const r = await runYinAnalysisInWorker({ input: {}, dem: undefined });
    expect(r).toBeNull();
  });

  it('⑤ geotiff 不许是静态 import（web-worker 在 worker 线程加载即崩 ⇒ worker exit 1）', () => {
    for (const f of ['src/engine/fengshui/yin/satellite_index.ts', 'src/engine/fengshui/yin/ortho_texture.ts']) {
      const src = fs.readFileSync(f, 'utf8');
      const staticImport = /^\s*import\s+\{[^}]*\}\s+from\s+'geotiff'/m.test(src);
      expect(staticImport, `${f} 仍静态 import geotiff`).toBe(false);
      expect(src).toContain("await import('geotiff')");
    }
  });
});
