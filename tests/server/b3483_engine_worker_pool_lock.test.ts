import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * B3483 — 整盘计算不再阻塞主线程（台账 858）
 *
 * 实测缺陷（B3483 前，dist 生产产物）：分析进行中 `GET /api/health` **25,840ms 无响应**
 * （compileFullReport 20s+ 同步 CPU 占满事件循环）。多用户并发时排队叠加 → 反向代理 100s 超时 = 524
 * （用户实测 `https://xm365.top/` 首页打不开）。修复后同条件 health 实测 3–30ms。
 *
 * 本锁守：①两个重端点都走 worker 池（且 handler 为 async）②worker 入口随构建产出
 * ③worker 不可用时必须退回主线程（功能不丢）④dev 不误用 dist 旧产物。
 */

const root = resolve(__dirname, '../..');
const read = (p: string) => readFileSync(resolve(root, p), 'utf8');

describe('B3483 引擎计算 worker 池', () => {
  it('锁1：重端点 /api/analyze 与 /api/calculate 均使用 runFullReport，且 handler 为 async', () => {
    const src = read('server.ts');
    // 两个重端点必须走 worker 池
    expect(src).toMatch(/const report = await runFullReport\(\s*params\.birthDateTime/);
    expect(src).toMatch(/const report = await runFullReport\(birthDateTime/);
    // handler 必须 async（否则 await 无效 → 返回 Promise 而非报告）
    expect(src).toContain('app.post("/api/analyze", async (req, res) => {');
    expect(src).toContain('app.post("/api/calculate", async (req, res) => {');
    // 反证：这两个 handler 里不得残留未 await 的同步整盘计算
    const analyzeBody = src.slice(src.indexOf('app.post("/api/analyze", async'));
    expect(analyzeBody.slice(0, 4000)).not.toMatch(/const report = compileFullReport\(/);
  });

  it('锁2：构建产物必须包含 worker 入口（有效构建链）', () => {
    // B3608：`build` 改为 scripts/build_all.mjs（先建 dist_next 再切换），入口与 outfile 落在脚本里
    const pkg = JSON.parse(read('package.json'));
    const chain = [pkg.scripts.build, pkg.scripts['build:inplace'] ?? ''];
    const m = String(pkg.scripts.build).match(/node\s+(scripts\/[\w.-]+\.mjs)/);
    if (m) chain.push(read(m[1]));
    const all = chain.join(String.fromCharCode(10));
    expect(all).toContain('esbuild server/engine_worker.ts');
    expect(all).toMatch(/--outfile=(\$\{STAGE\}|dist)\/engine_worker\.cjs/);
  });

  it('锁3：worker 不可用时必须退回主线程（功能不丢，不得拒绝请求）', () => {
    const pool = read('server/engine_pool.ts');
    // 同步兜底调用存在
    expect(pool).toContain('compileFullReport(...(args as unknown as ReportArgs))');
    // 超时/崩溃/退出都要兜底而非直接 reject
    expect(pool).toContain('onWorkerDead');
    expect(pool).toContain('flushToMainThread');
    // 池大小可配，可关闭
    expect(pool).toContain('ENGINE_WORKERS');
    expect(pool).toContain('ENGINE_WORKER_TIMEOUT_MS');
  });

  it('锁4：dev（未打包）不得用 worker 计算，避免拿 dist 旧引擎产物算出旧结果', () => {
    const pool = read('server/engine_pool.ts');
    // B5642：`__filename` 在 ESM（tsx dev）里不存在 ⇒ 打包判定搬到 esm_paths（按入口后缀 .cjs）
    expect(pool).toContain("from './esm_paths.ts'");
    expect(pool).not.toContain('__filename');
    expect(pool).toContain('if (!IS_BUNDLED) return null;');
  });

  it('锁5：worker 回传用 JSON 字符串（报告含函数，structured clone 会抛 DataCloneError）', () => {
    const worker = read('server/engine_worker.ts');
    expect(worker).toContain('JSON.stringify(report)');
    expect(worker).toContain('postMessage');
    const pool = read('server/engine_pool.ts');
    expect(pool).toContain('JSON.parse(msg.json)');
  });
});
