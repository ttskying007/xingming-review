/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * B3286 锁：阴宅人工地物接入补全（用户需求②——「路、风塔、高建筑等没识别到，其实有」）
 *
 * 实测结论（尽调）：
 *  - 道路/水体/桥/塔/铁路 已在 evaluateXuePoint 消费（scoreRoadSha+穿心煞、modern_sha 桥/塔/铁路）；
 *  - **高建筑完全未取未用**（阴宅 OSM 链无 building 查询，modern_sha 无建筑判据）；
 *  - 桥/塔/铁路/建筑 无「是否抓到」的完整性标注与前端清单 → 用户在地图上「看不到即以为没识别」。
 * 本批：①桥塔查询并入 building[height|building:levels] → OSMBuilding（零额外请求）；
 *      ②modern_sha 增 evalBuildingShas（高 ≥30m 近 <120m 坐山/龙虎侧=逼压；高 ≥60m <200m 朝向 ±20°=尖射；
 *        高度缺失按 15m 保守估值且置信 0.5 并标注 developer_note）；
 *      ③阴宅 details 透出 osmBuildings + 面板「人工地物（OSM）」清单 + 完整性标注四项。
 * 红线：建筑形体判据沿用塔类「形法类比」口径（classic_analogy），高度未知不冒充已知。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { evaluateModernSha } from '../../src/engine/fengshui/yin/modern_sha.ts';
import { buildYinDataCompleteness } from '../../src/components/panels/yin/yin_data_completeness.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';

const XUE: [number, number] = [40.0, 116.0];
const kLng = 111320 * Math.cos(40 * Math.PI / 180);
const off = (n: number, e: number): [number, number] => [40.0 + n / 110540, 116.0 + e / kLng];

/** 最小可用 DEM（modern_sha 需要 dem 字段但建筑判定不依赖高程） */
function makeDem(): DEMGrid {
  const W = 40, H = 40, RES = 30;
  const bbox: [number, number, number, number] = [
    116.0 - (W / 2) * RES / kLng, 40.0 - (H / 2) * RES / 110540,
    116.0 + (W / 2) * RES / kLng, 40.0 + (H / 2) * RES / 110540,
  ];
  const data = new Float32Array(W * H).fill(100);
  return { width: W, height: H, data, bbox, resolution: RES };
}

describe('B3286 阴宅人工地物接入', () => {
  it('锁1：高建筑逼压——坐山侧（朝向反方 ±90°）、高 ≥30m、距 <120m', () => {
    const r = evaluateModernSha({
      dem: makeDem(), coord: XUE, facing: 180, // 朝向 180=南 → 坐山 0=北
      buildings: [{ name: '北侧高楼', height: 60, distance: 60, center: off(60, 0) }],
    });
    const biya = r.shas.find(s => s.name === '高楼逼压');
    expect(biya).toBeDefined();
    expect(biya!.basisKind).toBe('classic_analogy');
    expect(r.sandPenalty).toBeLessThan(0); // 并入砂体维
  });

  it('锁2：高楼尖射——朝向 ±20° 窗口、高 ≥60m、距 <200m', () => {
    const r = evaluateModernSha({
      dem: makeDem(), coord: XUE, facing: 0, // 朝向 0=北（明堂在北）
      buildings: [{ name: '正前超高层', height: 90, distance: 90, center: off(90, 0) }],
    });
    const js = r.shas.find(s => s.name === '高楼尖射');
    expect(js).toBeDefined();
    expect(js!.basis).toContain('撼龙经');
  });

  it('锁3：高度缺失 → 按 15m 保守估值且置信 0.5（不冒充已知高度）', () => {
    const r = evaluateModernSha({
      dem: makeDem(), coord: XUE, facing: 0,
      buildings: [{ name: '未知高度楼', height: null, distance: 80, center: off(80, 0) }],
    });
    // 高 15m < 30m 且 < 60m → 不构成逼压/尖射（保守不误报）
    expect(r.shas.length).toBe(0);
  });

  it('锁4：低矮建筑与远距建筑不触发（防泛化误报）', () => {
    const r = evaluateModernSha({
      dem: makeDem(), coord: XUE, facing: 0,
      buildings: [
        { name: '矮楼', height: 12, distance: 50, center: off(50, 0) },
        { name: '远处高楼', height: 120, distance: 500, center: off(500, 0) },
      ],
    });
    expect(r.shas.filter(s => s.name.includes('高楼')).length).toBe(0);
  });

  it('锁5：桥塔查询并入建筑（零额外请求）+ 高度解析链', () => {
    const dc = readFileSync(join(__dirname, '../../src/engine/fengshui/dem_client.ts'), 'utf-8');
    expect(dc).toContain('B3286：建筑要素（阴宅人工地物——高建筑逼压/尖射判定源）');
    /**
     * B4050：building 子查询从"全幅 bb"改为**小半径 bbBld（radius/3 ≈330m）** ——
     * 城区 1km 的 building 上万条会把整条合并查询拖超时（实测导致 bridgetower 通道冷却 120s）。
     * 「并入同一查询、零额外请求」这个**能力**不变，只是落点缩到近穴范围（高建筑压迫本就只关心近穴）。
     */
    expect(dc).toContain('way["building"]["height"]${bbBld};');
    expect(dc).toContain('way["building"]["building:levels"]${bbBld};');
    expect(dc).toContain('const bD = metersToDegrees(Math.max(150, Math.round(radius / 3)), lat);');
    expect(dc).toContain("buildings?: OSMBuilding[];");
    // B3289 演进：高度解析链外包给 height_fusion（height → 专用标签 → 别名 → levels×3 → 类型基准估值），
    //   语义只增不减（原 height 优先/levels×3 兜底仍在，且新增来源诚实分级）
    expect(dc).toContain("const rh = resolveStructureHeight(tags as Record<string, unknown>, 'building');");
  });

  it('锁6：接线锚——point_selection 传 buildings + index 取数透出', () => {
    const ps = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/point_selection.ts'), 'utf-8');
    expect(ps).toContain('B3286：高建筑（逼压/尖射——人工地物补全）');
    expect(ps).toContain('|| (osm?.buildings?.length ?? 0) > 0');
    expect(ps).toContain('...(osm?.buildings ? { buildings: osm.buildings } : {})');
    const idx = readFileSync(join(__dirname, '../../src/engine/fengshui/yin/index.ts'), 'utf-8');
    expect(idx).toContain('osmBuildings = bridgeTower?.buildings ?? []; // B3286：高建筑（人工地物）');
    expect(idx).toContain('osmBuildings, // B3286：高建筑（人工地物——逼压/尖射判定源与前端清单）');
  });

  it('锁7：前端锚——人工地物清单 + 完整性标注四项', () => {
    const ui = readFileSync(join(__dirname, '../../src/components/panels/yin/YinResultsPanel.tsx'), 'utf-8');
    expect(ui).toContain('人工地物（OSM）');
    expect(ui).toContain("row('🗼', '塔类'");
    expect(ui).toContain("row('🚄', '铁路'");
    expect(ui).toContain("row('🏢', '高建筑'");
    // B3415：B3322 起完整性文案抽到 yin_data_completeness.ts（面板只接线），锚点改指模块
    /**
     * B4211 迁移（**锁能力不锁字面量**）：B4211 把这条文案改成三态 `osmCause(...)` 生成
     * （"通道降级未抓到" / "确实无" / "无…或未抓取"），原字面量已不存在。
     * 这里改为**行为断言**：三态各自真能产出对应措辞，且高建筑条目仍在清单里。
     */
    const base = {
      osmWaterData: [], osmRoadData: [], osmBridgesData: [], osmTowersData: [], osmRailwaysData: [], osmBuildingsData: [],
      dragonVeins: [1], waterFeatureCount: 1, fourSymbolsData: {}, mingTangData: {},
      ancientCriteria: { dragon: { references: [1] }, sand: { references: [1] }, water: { references: [1] }, xue: { references: [1] }, facing: { references: [1] } },
      dragonClassificationData: {},
    };
    const pick = (degraded: boolean | undefined, parts?: string[]) =>
      (buildYinDataCompleteness({ ...base, osmDegraded: degraded, osmFailedParts: parts })
        .find((x: string) => x.startsWith('OSM 高建筑')) ?? '');
    expect(pick(undefined)).toContain('或未抓取');        // 旧报告：保持模糊
    expect(pick(false)).toContain('确实无');               // 抓到了：确实没有
    expect(pick(true, ['桥塔'])).toContain('通道降级');      // 桥塔真失败
    expect(pick(true, ['道路'])).toContain('确实无');      // 只失败道路 ⇒ 高建筑不受影响
    const derived = readFileSync(join(__dirname, '../../src/components/panels/yin/useYinDerived.ts'), 'utf-8');
    expect(derived).toContain('osmBuildingsData:');
    expect(derived).toContain('osmTowersData:');
  });
});
