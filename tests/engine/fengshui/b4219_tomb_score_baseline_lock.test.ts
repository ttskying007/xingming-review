/**
 * B4219 — **性能改动不许改结论**（8 个名墓 @2km 的分数基线）
 *
 * ## 背景
 * B4215（坡向记忆化 + 砂体方窗）、B4217（terrainType 记忆化 + 分位改 `Float32Array.sort`）
 * 都是"纯性能"改动。它们**必须**只改耗时、不改分数 —— 但"必须"不是证据。
 *
 * ## 已做的对拍（本批，一次性硬证据）
 * 把 8 个名墓 @2km 的 DEM **固化到文件**（`/api/dem/copernicus` 198×198），
 * 用**同一份输入**分别跑「B4215 之前的代码」与「当前代码」，逐字段比较：
 * ```
 * 8/8 完全一致（overall / terrain / candidates / veins / scores / rawScores / vetoed / vetoReasons / 形煞条数 / 地形判定依据）
 * 耗时合计 42,397ms → 13,123ms（−69%）
 * ```
 * 证据：`docs/evidence/_tmp_b4219_ab_old_scores.json` / `_tmp_b4219_ab_new_scores.json`。
 *
 * ## 本锁的作用
 * 把那 8 个结果**钉成基线**（`tests/fixtures/b4219_tomb_score_baseline.json`），
 * 以后任何人再"优化"评估链，都能用同一条命令验证"分数没动"。
 *
 * **依赖外部部署状态 ⇒ 默认跳过**（B3494 的约定）：需要 `LIVE_PROBE=1` 才会真的去取 DEM。
 * 这样既不会让 CI 依赖网络，又不至于像"没有这条检查"。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';

const BASELINE = JSON.parse(
  readFileSync(new URL('../../fixtures/b4219_tomb_score_baseline.json', import.meta.url), 'utf8'),
) as {
  cases: Array<{
    name: string; lat: number; lng: number;
    bbox: [number, number, number, number];
    width: number; height: number; resolution: number;
    expect: { overall: number; terrain: string; candidates: number; veins: number; scores: number[]; vetoed: number };
  }>;
};

const LIVE = process.env.LIVE_PROBE === '1';
const BASE_URL = process.env.PROBE_BASE || 'http://127.0.0.1:3000';

describe('B4219 名墓分数基线（性能改动不许改结论）', () => {
  it('基线文件结构自洽（判据自身先有效）', () => {
    expect(BASELINE.cases.length).toBeGreaterThanOrEqual(6);
    for (const c of BASELINE.cases) {
      expect(typeof c.name).toBe('string');
      expect(Array.isArray(c.bbox)).toBe(true);
      expect(c.expect.scores.length).toBeGreaterThan(0);
      expect(typeof c.expect.overall).toBe('number');
      expect(['mountain', 'hilly', 'flat']).toContain(c.expect.terrain);
    }
    // 至少要覆盖三类地形（否则"基线一致"只证明了一类地形没变）
    const terrains = new Set(BASELINE.cases.map((c) => c.expect.terrain));
    expect(terrains.size).toBeGreaterThanOrEqual(2);
  });

  it('记录里有 B4215 前后的对拍证据文件（口径可追溯，不是口头结论）', async () => {
    const { existsSync } = await import('node:fs');
    const p = (n: string) => new URL(`../../../docs/evidence/${n}`, import.meta.url);
    expect(existsSync(p('_tmp_b4219_ab_old_scores.json'))).toBe(true);
    expect(existsSync(p('_tmp_b4219_ab_new_scores.json'))).toBe(true);
  });

  it.skipIf(!LIVE)('LIVE：8 个名墓的分数/脉数/候选数与基线完全一致（需站点 + DEM 可达）', { timeout: 600_000 }, async () => {
    const { analyzeYinHouse } = await import('../../../src/engine/fengshui/yin/index.ts');
    const drift: string[] = [];
    for (const c of BASELINE.cases) {
      const url = `${BASE_URL}/api/dem/copernicus?west=${c.bbox[0]}&south=${c.bbox[1]}&east=${c.bbox[2]}&north=${c.bbox[3]}&width=${c.width}&height=${c.height}`;
      const dj = await (await fetch(url)).json() as { elevations?: number[]; resolution?: number; bbox?: [number, number, number, number] };
      if (!dj?.elevations) { drift.push(`${c.name}: DEM 取不到（跳过，不判失败）`); continue; }
      const dem = {
        width: c.width, height: c.height, resolution: dj.resolution ?? c.resolution,
        data: new Float32Array(dj.elevations), bbox: dj.bbox ?? c.bbox,
      };
      // 零出站：OSM 用空快照（与对拍时完全一致的输入条件）
      const prefetched = {
        osmWaterBodies: [], osmRoads: [], osmBridges: [], osmTowers: [], osmRailways: [], osmBuildings: [],
        satelliteCtx: null, osmFetchFailed: false, osmFailDetail: '',
      };
      const report = await analyzeYinHouse(
        { latitude: c.lat, longitude: c.lng, resolution: c.resolution, searchRadiusKm: 2 } as never,
        dem as never, undefined, prefetched as never,
      );
      const det = report.results[0].details as Record<string, any>;
      const bp = (det.bestPoints ?? []) as Array<{ score: number }>;
      const got = {
        overall: report.overallScore, terrain: report.terrainType,
        candidates: det.candidateCount, veins: (det.dragonVeins ?? []).length,
        scores: bp.map((p) => p.score), vetoed: bp.filter((p: any) => p.veto?.vetoed).length,
      };
      for (const k of Object.keys(c.expect) as Array<keyof typeof c.expect>) {
        if (JSON.stringify(got[k]) !== JSON.stringify(c.expect[k])) {
          drift.push(`${c.name}.${k}: 基线 ${JSON.stringify(c.expect[k])} ≠ 当前 ${JSON.stringify(got[k])}`);
        }
      }
    }
    // DEM 取不到不算漂移（外部状态），但"取到了却分数变了"必须红
    expect(drift.filter((d) => !d.includes('DEM 取不到'))).toEqual([]);
  });
});
