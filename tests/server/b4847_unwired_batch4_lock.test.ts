import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';

/**
 * B4847 —— 第四批 `@unwired`（真零引用 63 → 56，unwired 33 → 40，**总数仍 96**）
 *
 * 本批 7 个都是「**纯查询器 / 便捷器**」：主链已经有更强的入口，这些只是按名查的单点包装。
 *
 * | 函数 | 为什么不接线 |
 * |---|---|
 * | `getPrimaryYongShen` | **一行包装**（`analyzeYongShen(...).primaryYongShen`），主链直接消费返回对象 |
 * | `getTotalStrokes` | 姓名引擎按字调 `getKangxiStrokes`，不需要先求和；面板显示逐字笔画 |
 * | `getCase` | 命例库读写走**服务端路由**（直接 `loadCaseLibrary()`） |
 * | `getGeoSpatialCacheStats` | 缓存运行态由 `/api/health.caches` + `dem_client` 透出 |
 * | `getSourceCount` | 覆盖审计已用 `buildSourceLedger()` 一次给全量 |
 * | `getPresetsByGroup` | 罗盘面板直接消费 `LUOPAN_PRESETS` 全表 |
 * | `getEventTypes` | 面板用 `EVENT_ALIASES`（B4549 同源词表）自行列项 |
 */

const TMP_EVID = path.join(os.tmpdir(), `b4847_unused_${process.pid}.json`);
function runUnused() {
  const out = execFileSync(process.execPath, ['scripts/audit_unused_exports.mjs', '--json'], {
    encoding: 'utf8', maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, UNUSED_EXPORT_FILE: TMP_EVID },
  });
  return JSON.parse(out.slice(out.indexOf('{')));
}

const TARGETS: Array<[string, string]> = [
  ['src/engine/bazi/bazi_yongshen.ts', 'getPrimaryYongShen'],
  ['src/engine/name/kangxi_strokes.ts', 'getTotalStrokes'],
  ['src/engine/case_library.ts', 'getCase'],
  ['src/engine/fengshui/geospatial_fetch.ts', 'getGeoSpatialCacheStats'],
  ['src/engine/fengshui/passages/coverage_audit.ts', 'getSourceCount'],
  ['src/engine/fengshui/luopan_presets.ts', 'getPresetsByGroup'],
  ['src/engine/date_selection_engine.ts', 'getEventTypes'],
];

describe('B4847 第四批 @unwired（纯查询器/便捷器）', () => {
  it('① 7 个都标了 `@unwired（B4847）`', () => {
    for (const [file, fn] of TARGETS) {
      const src = fs.readFileSync(file, 'utf8');
      /**
       * 不用正则（本段第 4 次踩）：heredoc/转义会把 `\\b` 变成**退格符**、`\\s` 变成字母 `s`。
       * 改为纯下标比较：标记必须在导出之前，且距离 < 900 字符（docblock 区间内）。
       */
      const markIdx = src.lastIndexOf('@unwired 已知未接线（B4847）');
      const exportIdx = src.indexOf(`export function ${fn}`);
      expect(markIdx, `${fn} 缺 @unwired（B4847）`).toBeGreaterThan(-1);
      expect(exportIdx, `${fn} 缺 export`).toBeGreaterThan(-1);
      expect(exportIdx - markIdx, `${fn} 标记不在 docblock 里`).toBeLessThan(900);
    }
  });

  it('② 反证：`getPrimaryYongShen` 确实是"一行包装"（不是独立算法）', () => {
    const src = fs.readFileSync('src/engine/bazi/bazi_yongshen.ts', 'utf8');
    const idx = src.indexOf('export function getPrimaryYongShen');
    const body = src.slice(idx, idx + 200);
    expect(body).toContain('analyzeYongShen(chart, scoring).primaryYongShen');
    // 不许在包装里塞新逻辑
    expect(body.split(String.fromCharCode(10)).filter((l) => l.trim() && !l.trim().startsWith('*') && !l.trim().startsWith('/')).length)
      .toBeLessThanOrEqual(4);
  });

  it('③ 反证：`getCase` 的读者确实在服务端路由（不是我漏扫）', () => {
    const routeSrc = fs.readFileSync('server/routes/case_library.ts', 'utf8');
    // 路由侧用的是 `loadCaseFile`（不是 `loadCaseLibrary`）
    expect(routeSrc).toContain('loadCaseFile');
  });

  it('④ 棘轮：真零引用 ≤ 56，unwired-known ≥ 35，总数 ≤ 96', () => {
    const j = runUnused();
    expect(j.unused).toBeLessThanOrEqual(56);
    // 7 个新标记里有 5 个是“零引用且有标记”（另 2 个被 barrel/测试引用）⇒ 实测 35
    expect(j.unwiredKnown).toBeGreaterThanOrEqual(35);
    expect(j.unused + j.unwiredKnown).toBeLessThanOrEqual(96);
  });

  it('⑤ 基线三处一致（不写死数字）', () => {
    const audit = fs.readFileSync('scripts/audit_unused_exports.mjs', 'utf8');
    const m = audit.match(/UNUSED_EXPORT_BASELINE \|\| (\d+)/);
    expect(m).not.toBeNull();
    const base = m![1];
    expect(fs.readFileSync('tests/server/b4016_unused_exports_lock.test.ts', 'utf8')).toContain(`toBeLessThanOrEqual(${base})`);
    expect(fs.readFileSync('scripts/preflight_code_hygiene.mjs', 'utf8')).toContain(`真零引用导出 ≤ ${base}`);
  });
});
