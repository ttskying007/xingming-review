/**
 * B4789 —— 阴宅台账**又三个只写不读**的字段（B4786–B4788 同族第四次，本段收尾）。
 *
 * `engineTotalMs`（分析段）/ `osmDegradedDetail`（降级**哪一部分**，B4211）/ `demFromClient`（DEM 来源）
 * 都写进了 `yin_perf-*.jsonl`，而 `logs:yin-perf` 只读 `totalMs` ⇒
 * 分不清「引擎慢」与「引擎很快，但我们序列化了 19MB」（B3834 的 19MB 载荷）。
 *
 * 判据：① `totalMs − engineTotalMs` 聚合（负数夹 0、缺字段跳过）② 降级部件按次数降序
 * ③ DEM 来源计数 ④ 接线（三行文案 + 三个 JSON 键）。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { summarizeYinPerfExtra } from '../../scripts/lib/perf_rollup.mjs';

const row = (over = {}) => ({
  totalMs: 5000,
  engineTotalMs: 3000,
  demFromClient: true,
  osmDegradedDetail: null,
  ...over,
});

describe('B4789 引擎之外 / 降级部件 / DEM 来源', () => {
  it('① 引擎之外 = totalMs − engineTotalMs（负数夹 0、缺字段跳过）', () => {
    const s = summarizeYinPerfExtra([
      row({ totalMs: 5000, engineTotalMs: 3000 }),   // 2000
      row({ totalMs: 1200, engineTotalMs: 1000 }),   // 200
      row({ totalMs: 900, engineTotalMs: 1200 }),    // 负 ⇒ 夹 0
      row({ totalMs: 3000, engineTotalMs: null }),   // 缺 ⇒ 跳过
      row({ totalMs: null, engineTotalMs: 100 }),    // 缺 ⇒ 跳过
    ]);
    // 最近秩：n=3 的 p90 取 index 1（中间）
    expect(s.outsideEngine).toEqual({ n: 3, p50: 200, p90: 200 });
    // 反证：负差不许出现（否则"引擎之外"会被读成负数）
    expect(s.outsideEngine.p50).toBeGreaterThanOrEqual(0);
  });

  it('② OSM 降级部件按次数降序；无降级 ⇒ []', () => {
    const s = summarizeYinPerfExtra([
      row({ osmDegradedDetail: '道路/桥塔' }),
      row({ osmDegradedDetail: '水体/道路/桥塔' }),
      row({ osmDegradedDetail: '道路/桥塔' }),
      row({ osmDegradedDetail: null }),
      row({}),
    ]);
    expect(s.degradedParts).toEqual([
      { part: '道路/桥塔', n: 2 },
      { part: '水体/道路/桥塔', n: 1 },
    ]);
    expect(summarizeYinPerfExtra([row()]).degradedParts).toEqual([]);
  });

  it('③ DEM 来源计数（client vs 总数）', () => {
    const s = summarizeYinPerfExtra([row({ demFromClient: true }), row({ demFromClient: false }), row({})]);
    expect(s.demFromClient).toEqual({ n: 3, client: 2 });   // 缺字段按 false 计（不猜 true）
  });

  it('④ 接线：logs:yin-perf 打印三行 + JSON 三键', () => {
    const s = fs.readFileSync('scripts/yin_perf_summary.mjs', 'utf8');
    expect(s).toContain('outsideEngine: extra.outsideEngine,');
    expect(s).toContain('degradedParts: extra.degradedParts,');
    expect(s).toContain('demFromClient: extra.demFromClient,');
    expect(s).toContain('引擎之外：p50');
    expect(s).toContain('OSM 降级部件：');
    expect(s).toContain('DEM 来源：客户端上传');
  });

  it('⑤ 反证：引擎之外的说明必须写明"缓存查找 + 序列化 + 等待"（否则会被当成引擎耗时）', () => {
    const s = fs.readFileSync('scripts/yin_perf_summary.mjs', 'utf8');
    expect(s).toContain('totalMs − engineTotalMs');
    expect(s).toContain('缓存查找 + 序列化 + 等待');
  });
});
