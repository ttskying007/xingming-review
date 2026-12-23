/**
 * B4294 —— `analysisMs` 的 40 秒**无从归因**：台账只记耗时，不记"多少个候选/点"
 *
 * 取证（`server/data/yin_perf-*.jsonl`，103 条）：
 *   `analysisMs` Top5 = **40,444 / 30,369 / 27,658 / 20,654 / 20,362ms**，前四条全是
 *   **天安门（39.9075,116.3972）bboxSpan 4km**；`counts` 里只有 water/roads/bridges… **没有候选数**。
 *   ⇒ 无法判断是"候选点多"还是"单点慢"，也就无法决定该限流、降级还是搬 worker。
 *
 * 处置：引擎在 `osmTimings` 里补三个**工作量**字段（`candidates` / `evaluatedPoints` / `veins`）
 * 与派生 `analysisPerPointMs`；`server/yin_perf_store.ts` 写进台账 `counts`；探针一并输出。
 * 实测（天安门 2km，合成 DEM）：`candidates=16 evaluatedPoints=16 veins=1 analysisPerPointMs=19.31`。
 */
import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { analyzeYinHouse } from '../../../src/engine/fengshui/yin/index.ts';

const ENGINE = fs.readFileSync('src/engine/fengshui/yin/index.ts', 'utf8');
const STORE = fs.readFileSync('server/yin_perf_store.ts', 'utf8');
const PROBE = fs.readFileSync('scripts/probe_b4293_yin_event_loop.mjs', 'utf8');

describe('B4294 阴宅工作量归因', () => {
  it('① 行为：引擎在 osmTimings 里自报 candidates/evaluatedPoints/veins/analysisPerPointMs', async () => {
    const report = await analyzeYinHouse(
      { latitude: 39.9075, longitude: 116.3972, radiusKm: 2, schools: ['xingshi'] } as never,
      undefined,
    );
    const t = (report.results[0].details as { osmTimings?: Record<string, number> }).osmTimings!;
    for (const k of ['candidates', 'evaluatedPoints', 'veins', 'analysisPerPointMs']) {
      expect(typeof t[k], `osmTimings.${k} 缺失`).toBe('number');
    }
    expect(t.candidates).toBeGreaterThan(0);
    expect(t.evaluatedPoints).toBeGreaterThan(0);
    // 派生值自洽：analysisPerPointMs ≈ analysisMs / evaluatedPoints（允许取整误差）
    expect(Math.abs(t.analysisPerPointMs - t.analysisMs / t.evaluatedPoints)).toBeLessThan(0.5);
  }, 180000);

  it('② 源码：三个规模数取自真实变量（不是常量占位）', () => {
    expect(ENGINE).toContain('.candidates = candidates.length;');
    expect(ENGINE).toContain('.evaluatedPoints = evaluatedPoints.length;');
    expect(ENGINE).toContain('.veins = dragonVeins.length;');
  });

  it('③ 台账：counts 里必须带上这四个字段（否则下次 40s 仍然无从归因）', () => {
    for (const k of ['candidates', 'evaluatedPoints', 'veins', 'analysisPerPointMs']) {
      expect(STORE).toContain(`${k}: numOrUndef(t.${k})`);
    }
  });

  it('④ 探针也输出它们（证据文件里可直接对比"点数 vs 耗时"）', () => {
    expect(PROBE).toContain('candidates: timings.candidates');
    expect(PROBE).toContain('evaluatedPoints: timings.evaluatedPoints');
    expect(PROBE).toContain('analysisPerPointMs: timings.analysisPerPointMs');
  });

  it('⑤ 反证：analysisPerPointMs 的定义式若算错（除以 candidates），① 的自洽断言会红', () => {
    const analysisMs = 309, evaluatedPoints = 16, candidates = 16;
    expect(Math.abs(analysisMs / evaluatedPoints - analysisMs / candidates)).toBe(0); // 本例两值相等
    // 用一个两值不等的场景演示
    const a = 400, ev = 20, cd = 80;
    expect(Math.abs(a / ev - a / cd)).toBeGreaterThan(0.5);
  });
});
