/**
 * B3592 锁：整盘计算的**分段耗时必须从 worker 线程带回主线程**
 *
 * 发现过程：`calc_perf.jsonl`（>10s 慢推算落盘归因，B1138）里长期是 `segments: {}`。
 * 原因不是"没装埋点"——`src/engine/processor.ts` 里 `perfStart('[perf] runBazi')` 等 54 个埋点都在；
 * 而是 B3483 把计算搬进 worker 之后，`takePerfSegments()` 读的是**本线程**的模块级累加器，
 * 主线程调用永远是空对象。于是"这次为什么慢"这条证据链断了。
 *
 * 现在：worker 算完就 `takePerfSegments()` 并随消息回传；池子把它以**不可枚举属性**挂到报告上
 * （不可枚举 → 不会混进 `/api/calculate` 的响应 JSON），`server.ts` 用它写 `_perf.segments` 与 calc_perf 日志。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { takeWorkerSegments } from '../../server/engine_pool.ts';

const ROOT = process.cwd();
const read = (p: string) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const WORKER = read('server/engine_worker.ts');
const POOL = read('server/engine_pool.ts');
const SERVER = read('server.ts');

describe('B3592 worker 分段计时回传', () => {
  it('锁1：worker 在**本线程**取分段并随消息回传（这是此前 segments 恒空的根因）', () => {
    expect(WORKER).toContain("from '../src/engine/utils/perf_logger.ts'");
    expect(WORKER).toContain('takePerfSegments()');
    expect(WORKER).toMatch(/postMessage\(\{[^}]*segments/s);
    // 必须是"编译完 → 立刻取"，不能拖到别处
    const compileAt = WORKER.indexOf('compileFullReport(');
    const takeAt = WORKER.indexOf('takePerfSegments()');
    expect(compileAt).toBeGreaterThan(-1);
    expect(takeAt).toBeGreaterThan(compileAt);
  });

  it('锁2：分段挂在报告上但**不可枚举**（绝不能混进响应 JSON）', () => {
    expect(POOL).toContain('enumerable: false');
    const report: Record<string, unknown> = { baziChart: { ok: 1 } };
    Object.defineProperty(report, '__perfSegments', { value: { a: 1 }, enumerable: false, configurable: true });
    expect(takeWorkerSegments(report)).toEqual({ a: 1 });
    expect(JSON.stringify(report)).not.toContain('perfSegments');   // 不泄漏到响应体
    expect(JSON.stringify(report)).not.toContain('"a":1');
  });

  it('锁3：取不到时返回空对象而不是抛错（同步回退路径/老对象都要安全）', () => {
    expect(takeWorkerSegments(null)).toEqual({});
    expect(takeWorkerSegments({})).toEqual({});
    expect(takeWorkerSegments('str')).toEqual({});
  });

  it('锁4：server.ts 用 worker 分段写 _perf 与慢推算日志（主线程 takePerfSegments 只作补充）', () => {
    expect(SERVER).toContain('takeWorkerSegments');
    expect(SERVER).toMatch(/_perf:\s*\{\s*compileMs,\s*cache:\s*'miss',\s*segments:\s*takeWorkerSegments\(report\)/);
    // 慢推算落盘行必须包含 worker 分段（否则又是空对象）
    // 注意：`calc_perf.jsonl` 第一次出现是在**注释**里，按实际写盘语句定位
    /**
     * B4774 迁移：B4773 把落盘行抽成 `buildCalcPerfRecord({...})`（纯函数，便于逐字段断言），
     * 并把路径改成 `calcPerfFilePath()`（`CALC_PERF_FILE` 可覆盖）。判据按**能力**保留：
     * 段必须由 worker 自报、且必须进到落盘记录里。
     */
    const writeIdx = SERVER.indexOf('fs.appendFileSync(calcPerfFilePath()');
    expect(writeIdx).toBeGreaterThan(-1);
    const around = SERVER.slice(Math.max(0, writeIdx - 900), writeIdx);
    expect(around).toContain('takeWorkerSegments(report)');
    expect(around).toContain('buildCalcPerfRecord({');
    expect(around).toContain('segments,');
  });

  it('锁5：证据在库——真实 /api/calculate 的 segments 非空且含关键阶段', () => {
    const ev = path.join(ROOT, 'docs', 'evidence', '_tmp_b3592_calc_segments.json');
    expect(fs.existsSync(ev)).toBe(true);
    const j = JSON.parse(fs.readFileSync(ev, 'utf8'));
    expect(j.samples.length).toBeGreaterThanOrEqual(2);
    for (const s of j.samples) {
      expect(s.keys).toBeGreaterThan(30);                       // 54 个埋点都回来了
      const names = s.engines.map((e: { k: string }) => e.k);
      expect(names).toContain('runBazi');
      expect(names).toContain('inferAnnualEvents');
      expect(s.compileMs).toBeGreaterThan(0);
    }
  });
});
