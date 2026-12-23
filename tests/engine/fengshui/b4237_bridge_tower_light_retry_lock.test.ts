/**
 * B4237 — 桥塔查询失败时**不要连带丢掉桥/塔/铁路**（只舍建筑的重试）
 *
 * ## 现场
 * 密集城区（关林 @2km）实测：`roads 984` 但 `bridges null` ⇒
 * **桥煞/塔煞/铁路割脚/高建筑四项同时变 0**，报告只写 `degraded detail 桥塔`。
 * 根因：桥/塔/风机/铁路与 `way["building"]["height"]` 挤在**同一条** Overpass ql 里，
 * 城区里建筑子查询最重，一旦整条失败就把主判据一起带走。
 *
 * ## 处置
 * 失败路径上**再用"不含建筑"的轻量 ql 重试一次**：
 * - 桥/塔/铁路仍能拿到（形煞主判据保住）；
 * - 结果带 `buildingsSkipped: true`；引擎把它记成**独立部件 `建筑`**（不是"桥塔全挂"）；
 * - 这种结果**不进 24h OSM 缓存**（缺的正是建筑，缓存会让"下次能拿到"变成永远拿不到）。
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { describeOsmDegradation, parseOsmFailedParts } from '../../../src/engine/fengshui/yin/osm_degradation_notice.ts';
import { buildYinDataCompleteness } from '../../../src/components/panels/yin/yin_data_completeness.ts';

const DEM = readFileSync(new URL('../../../src/engine/fengshui/dem_client.ts', import.meta.url), 'utf8');
const YIN = readFileSync(new URL('../../../src/engine/fengshui/yin/index.ts', import.meta.url), 'utf8');

describe('B4237 锁1：dem_client 的轻量重试', () => {
  it('存在"不含建筑"的 lightQuery，且只在失败路径使用', () => {
    expect(DEM).toContain('const lightQuery = `');
    const lightAt = DEM.indexOf('const lightQuery = `');
    const lightBody = DEM.slice(lightAt, DEM.indexOf('`;', lightAt));
    expect(lightBody).toContain('way["highway"]["bridge"]');
    expect(lightBody).not.toContain('way["building"]');
    // 失败分支里才重试
    expect(DEM).toContain('用"不含建筑"的轻量查询重试一次（B4237）');
    expect(DEM).toContain('json = await postOverpassQuery(lightQuery, c2.signal);');
  });

  it('结果带 buildingsSkipped，且该结果**不写 24h 缓存**', () => {
    expect(DEM).toContain('buildingsSkipped?: boolean;');
    expect(DEM).toContain('...(buildingsSkipped ? { buildingsSkipped: true } : {})');
    expect(DEM).toContain('if (!allEmpty && !buildingsSkipped) setOsmCache(ck, result);');
  });
});

describe('B4237 锁2：只缺建筑 ≠ 桥塔全挂（主语/后果必须对）', () => {
  it('引擎把 buildingsSkipped 记成独立部件 `建筑`', () => {
    expect(YIN).toContain(".buildingsSkipped === true ? ['建筑'] : []");
  });

  it('解析接受 `建筑`，但 `全部` 仍只展开三类（否则全失败强警告会失效）', () => {
    expect(parseOsmFailedParts('建筑').failedParts).toEqual(['建筑']);
    expect(parseOsmFailedParts('桥塔/建筑').failedParts).toEqual(['桥塔', '建筑']);
    expect(parseOsmFailedParts('全部').failedParts).toEqual(['水体', '道路', '桥塔']);
  });

  it('只缺建筑时的文案：点明建筑没参与，且**桥/塔/铁路照常参与**', () => {
    const n = describeOsmDegradation('建筑', true);
    expect(n.allFailed).toBe(false);
    expect(n.note).toContain('建筑');
    expect(n.note).toContain('高建筑逼压/尖射');
    expect(n.note).toContain('照常参与评分');
    expect(n.note).not.toContain('降级为纯 DEM 分析');
    // 受影响 = 只有建筑类；桥/塔/铁路在**未受影响**一侧（这是本批的要点）
    expect(n.affectedCriteria.join()).toContain('高建筑');
    expect(n.affectedCriteria.join()).not.toContain('桥煞');
    expect(n.unaffectedCriteria.join()).toContain('桥煞');
    expect(n.unaffectedCriteria.join()).toContain('铁路');
  });

  it('全失败时建筑**必然也算失败**（桥塔那条 ql 里带着 building 子查询）', () => {
    const n = describeOsmDegradation('水体/道路/桥塔', true);
    expect(n.allFailed).toBe(true);
    expect(n.failedParts).toEqual(['水体', '道路', '桥塔', '建筑']);
    expect(n.note).toContain('本次综合分可能偏高');
  });

  it('面板：旧报告只写 `桥塔` 时，高建筑那条也要说"通道降级"（不能说"确实无"）', () => {
    const base = {
      osmDegraded: true, osmFailedParts: ['桥塔'], osmBuildingsData: [], osmWaterData: [1], osmRoadData: [1],
      dragonVeins: [1], waterFeatureCount: 1, fourSymbolsData: {}, mingTangData: {},
      ancientCriteria: { dragon: { references: [1] }, sand: { references: [1] }, water: { references: [1] }, xue: { references: [1] }, facing: { references: [1] } },
      dragonClassificationData: {},
    };
    const row = buildYinDataCompleteness(base).find((s) => s.startsWith('OSM 高建筑'));
    expect(row).toContain('通道降级');
    // 反证：只失败道路时，高建筑仍应说"确实无"
    const row2 = buildYinDataCompleteness({ ...base, osmFailedParts: ['道路'] }).find((s) => s.startsWith('OSM 高建筑'));
    expect(row2).toContain('确实无');
  });
});
