/**
 * B4211 — OSM **部分失败**不许冒充「道路/水体全挂」
 *
 * 起点（真实请求暴露，2026-11-10 16.7s 那次）：
 *   `osmDegraded:true, osmDegradedDetail:'桥塔'`，而 `waterFeaturesList 17` / `osmRoads 12` **都在**
 *   报告却写「道路/水体数据获取失败…路冲/反弓等外煞未参与评分，降级为纯 DEM 分析。注意：本次综合分可能偏高」
 *   —— 主语错（只失败桥塔）、后果错（路冲确实参与了）、范围错（B4086 的「分偏高」是全失败口径）。
 *
 * 本锁保四件事：
 *  1. **部件解析**：`'桥塔'` / `'道路/桥塔'` / `'全部'` / `'补拉失败'` 各自的语义；
 *  2. **文案主语与范围**：部分失败时不许出现「道路/水体数据获取失败」「降级为纯 DEM 分析」，
 *     且必须点明「受影响的那一类」与「照常参与的那一类」；
 *  3. **全失败仍保留 B4086 的强警告**（修部分失败不许把全失败也放松）；
 *  4. **面板按部件判**：只失败桥塔时，水系/道路条目不许说「通道降级未抓到」。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import {
  describeOsmDegradation,
  parseOsmFailedParts,
} from '../../../src/engine/fengshui/yin/osm_degradation_notice.ts';
import { buildYinDataCompleteness } from '../../../src/components/panels/yin/yin_data_completeness.ts';

const ENGINE_SRC = readFileSync(new URL('../../../src/engine/fengshui/yin/index.ts', import.meta.url), 'utf8');
/**
 * 剥掉注释再断言（B3905/B3897/B4098 已踩三次：注释里记录旧写法会被自己的锁命中）。
 * 只用于「源码不许再出现某个旧模板」这类判据 —— 行为断言仍老老实实调函数。
 */
const stripComments = (s: string): string =>
  s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/[^\n]*/g, '$1');
const ENGINE_CODE = stripComments(ENGINE_SRC);

describe('B4211 锁1：部件解析', () => {
  it('单个 / 多个 / 全部', () => {
    expect(parseOsmFailedParts('桥塔').failedParts).toEqual(['桥塔']);
    expect(parseOsmFailedParts('道路/桥塔').failedParts).toEqual(['道路', '桥塔']);
    expect(parseOsmFailedParts('水体/道路/桥塔').failedParts).toEqual(['水体', '道路', '桥塔']);
    expect(parseOsmFailedParts('全部').failedParts).toEqual(['水体', '道路', '桥塔']);
  });

  it('未知词进 unresolved（不许当成"没有失败"）', () => {
    const r = parseOsmFailedParts('补拉失败');
    expect(r.failedParts).toEqual([]);
    expect(r.unresolvedReasons).toEqual(['补拉失败']);
    expect(parseOsmFailedParts('网络').unresolvedReasons).toEqual(['网络']);
    expect(parseOsmFailedParts('').unresolvedReasons).toEqual([]);
    expect(parseOsmFailedParts(undefined).failedParts).toEqual([]);
  });
});

describe('B4211 锁2：部分失败的主语与范围（真实场景）', () => {
  const notice = describeOsmDegradation('桥塔', true);

  it('只说桥塔失败，不许出现「道路/水体数据获取失败」', () => {
    expect(notice.note).toContain('桥塔');
    expect(notice.note).not.toContain('道路/水体数据获取失败');
    expect(notice.failedParts).toEqual(['桥塔']);
  });

  it('不许说「降级为纯 DEM 分析」（道路水体都还在）', () => {
    expect(notice.note).not.toContain('降级为纯 DEM 分析');
    expect(notice.allFailed).toBe(false);
  });

  it('必须点明「路类/水形类照常参与评分」——否则用户会怀疑一个已经扣过分的分数', () => {
    expect(notice.note).toContain('照常参与评分');
    expect(notice.unaffectedCriteria.join()).toContain('路冲');
    expect(notice.unaffectedCriteria.join()).toContain('水形');
    expect(notice.affectedCriteria.join()).toContain('桥煞');
    expect(notice.scoreMayBeInflated).toBe(true);
  });

  it('「分可能偏高」要限定到桥塔类，不许笼统说「形煞类」', () => {
    expect(notice.note).toContain('桥煞');
    expect(notice.note).not.toContain('形煞类扣分项未参与');
  });
});

describe('B4211 锁3：全失败保留 B4086 的强警告（不许把强警告一起放松）', () => {
  for (const detail of ['全部', '水体/道路/桥塔']) {
    it(`${detail} → 纯 DEM 分析 + 综合分可能偏高`, () => {
      const n = describeOsmDegradation(detail, true);
      expect(n.allFailed).toBe(true);
      expect(n.note).toContain('降级为纯 DEM 分析');
      expect(n.note).toContain('本次综合分可能偏高');
      expect(n.note).toContain('检查服务端出站通道');
      expect(n.unaffectedCriteria).toEqual([]);
    });
  }

  it('补拉失败（不知道哪一类干净）按最保守处理：三类都算受影响', () => {
    const n = describeOsmDegradation('补拉失败', true);
    expect(n.allFailed).toBe(true);
    expect(n.note).toContain('本次综合分可能偏高');
  });

  it('degraded 非 true 时不产出任何警告（含 undefined = 旧报告，不臆断）', () => {
    for (const v of [false, undefined, null] as const) {
      const n = describeOsmDegradation('桥塔', v);
      expect(n.note).toBe('');
      expect(n.scoreMayBeInflated).toBe(false);
      expect(n.failedParts).toEqual([]);
    }
  });
});

describe('B4211 锁4：引擎与面板都用同一口径（修一处漏一处会红）', () => {
  it('引擎 recommendation 由纯函数生成（源码里不再有旧模板）', () => {
    expect(ENGINE_CODE).toContain('describeOsmDegradation(osmFailDetail, true).note');
    // 旧模板的判据：那段「道路/水体…」必须消失（剥注释后才有意义）
    expect(ENGINE_CODE).not.toContain('道路/水体数据获取失败');
    // coverage.reasons 也不再写死所有三类
    expect(ENGINE_CODE).not.toContain('道路/水体/桥塔形煞评估可能不完整');
    expect(ENGINE_CODE).toContain('describeOsmDegradation(osmFailDetail, true).affectedCriteria');
  });

  it('details 透出结构化 osmFailedParts', () => {
    expect(ENGINE_SRC).toContain('osmFailedParts: osmFetchFailed ? describeOsmDegradation(osmFailDetail, true).failedParts : []');
  });

  it('面板：只失败桥塔时，水系/道路条目说「确实无」而不是「通道降级未抓到」', () => {
    const list = buildYinDataCompleteness({
      osmDegraded: true,
      osmFailedParts: ['桥塔'],
      osmWaterData: [],
      osmRoadData: [],
      osmBridgesData: [],
      osmRailwaysData: [],
      dragonVeins: [1], waterFeatureCount: 1, fourSymbolsData: {}, mingTangData: {},
      ancientCriteria: { dragon: { references: [1] }, sand: { references: [1] }, water: { references: [1] }, xue: { references: [1] }, facing: { references: [1] } },
      dragonClassificationData: {},
    });
    const water = list.find((s) => s.startsWith('OSM 水系图层'))!;
    const road = list.find((s) => s.startsWith('OSM 道路图层'))!;
    const bridge = list.find((s) => s.startsWith('OSM 桥梁'))!;
    expect(water).toContain('该范围确实无');
    expect(water).not.toContain('通道降级');
    expect(road).toContain('该范围确实无');
    expect(bridge).toContain('通道降级');
  });

  it('面板：旧报告（只有布尔值、没有部件）仍按从严处理', () => {
    const list = buildYinDataCompleteness({
      osmDegraded: true,
      osmWaterData: [],
      dragonVeins: [1], waterFeatureCount: 1, fourSymbolsData: {}, mingTangData: {},
      ancientCriteria: { dragon: { references: [1] }, sand: { references: [1] }, water: { references: [1] }, xue: { references: [1] }, facing: { references: [1] } },
      dragonClassificationData: {},
    });
    expect(list.find((s) => s.startsWith('OSM 水系图层'))).toContain('通道降级');
  });

  it('反证：全失败时面板每一条都是「通道降级」', () => {
    const list = buildYinDataCompleteness({
      osmDegraded: true,
      osmFailedParts: ['水体', '道路', '桥塔'],
      osmWaterData: [], osmRoadData: [], osmRailwaysData: [],
      dragonVeins: [1], waterFeatureCount: 1, fourSymbolsData: {}, mingTangData: {},
      ancientCriteria: { dragon: { references: [1] }, sand: { references: [1] }, water: { references: [1] }, xue: { references: [1] }, facing: { references: [1] } },
      dragonClassificationData: {},
    });
    const osmItems = list.filter((s) => s.startsWith('OSM '));
    expect(osmItems.length).toBeGreaterThanOrEqual(4);
    for (const s of osmItems) expect(s).toContain('通道降级');
  });
});

// ─────────────────────────────────────────────────────────────
// B4211 锁5：**真实引擎**端到端（零出站，走 B3765 两段式复用分支）
//
// 单测证明纯函数对；这里证明**报告里真的这么写**（B3856 教训：不踩到端到端就等于没修好）。
// 场景复刻 2026-11-10 的真实请求：water 17 / roads 12 都拿到了，只有「桥塔」失败。
// ─────────────────────────────────────────────────────────────
import type { DEMGrid } from '../../../src/engine/fengshui/yin/terrain';
import { gridToCoord } from '../../../src/engine/fengshui/yin/terrain';
import { analyzeYinHouse } from '../../../src/engine/fengshui/yin/index';

function mountainDEM(): DEMGrid {
  const width = 91, height = 91, res = 50;
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      const along = c - 5;
      const across = r - 45;
      const ridge = along >= 0 ? Math.max(100, 340 - 2.65 * along) : 340 + 8 * along;
      const lateral = Math.exp(-(across * across) / 50);
      data[r * width + c] = 100 + (ridge - 100) * lateral;
    }
  }
  return {
    width, height, data,
    bbox: [116.0, 39.0, 116.0 + width * res / 111320, 39.0 + height * res / 110540],
    resolution: res,
  } as DEMGrid;
}

describe('B4211 锁5：真实引擎端到端（只失败桥塔）', () => {
  it('推荐语说「部分要素」并点明桥塔，且不再声称降级为纯 DEM 分析', { timeout: 120_000 }, async () => {
    const dem = mountainDEM();
    const [lat, lng] = gridToCoord(dem, 15, 15);
    // 模拟"水体/道路已取到、桥塔失败"：给足 OSM 快照，标记降级部件 = 桥塔
    const prefetched = {
      osmWaterBodies: [{ id: 'w1' }, { id: 'w2' }] as never[],
      osmRoads: [{ id: 'r1' }] as never[],
      osmBridges: [], osmTowers: [], osmRailways: [], osmBuildings: [],
      satelliteCtx: null,
      osmFetchFailed: true,
      osmFailDetail: '桥塔',
    };
    const report = await analyzeYinHouse({ latitude: lat, longitude: lng, resolution: 50 }, dem, undefined, prefetched as never);
    const det = report.results[0].details as Record<string, unknown>;
    const recs = (report.results[0].recommendations ?? []) as string[];
    const osmRec = recs.find((s) => s.includes('OSM')) ?? '';

    // 结构化字段
    expect(det.osmFailedParts).toEqual(['桥塔']);
    expect(det.osmDegraded).toBe(true);
    // 文案：主语对、后果对
    expect(osmRec).toContain('OSM 部分要素获取失败');
    expect(osmRec).toContain('桥塔');
    expect(osmRec).not.toContain('道路/水体数据获取失败');
    expect(osmRec).not.toContain('降级为纯 DEM 分析');
    expect(osmRec).toContain('照常参与评分');
    /**
     * v2 契约里的 reasons 也要跟着说对。
     * **字段在哪一层**：`coverage` 在 `details.veinStandard` 里（不是 `details` 顶层）——
     * 这个坑本仓已踩多次（B4095），所以这里两个位置都试，但断言必须命中。
     */
    type Cov = { degraded?: boolean; reasons?: string[] };
    const vs = det.veinStandard as { coverage?: Cov; meta?: { coverage?: Cov } } | null | undefined;
    const cov = vs?.meta?.coverage ?? vs?.coverage ?? (det.coverage as Cov | undefined);
    expect(cov, 'coverage 未出现在 details.veinStandard 或 details 顶层').toBeTruthy();
    expect(cov?.degraded).toBe(true);
    expect((cov?.reasons ?? []).join('|')).not.toContain('道路/水体/桥塔');
  });
});
