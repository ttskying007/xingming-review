/**
 * road_sha_analysis 路冲/反弓几何判定测试
 *
 * 验收标准（对应实施计划 Task 2.2）：
 * 1. 直线道路正对店铺 → 标记为路冲（角度误差 ≤22.5°）
 * 2. 反弓形道路且距离 <100m → 标记为反弓煞
 * 3. 距离 ≥300m 时不触发任何处罚
 */

import { describe, it, expect } from 'vitest';
import {
  detectRushingRoad,
  detectBowSha,
  analyzeExternalShas,
  roadsToLocationContext,
  bearingBetween,
  detectSkyCutShas,
  detectBuildingEdgeShas,
  detectPylonShas,
} from '../../src/engine/fengshui/road_sha_analysis';
import type { RoadFeature, BuildingFeature, TowerFeature } from '../../src/engine/fengshui/osm_types';
import { detectArcShape } from '../../src/engine/fengshui/yin/water_method';

// 上海人民广场附近作为基准点
const TARGET: [number, number] = [31.2304, 121.4737];
const LAT_M = 1 / 110540;             // 1 米对应纬度增量
const LNG_M = 1 / (111320 * Math.cos(TARGET[0] * Math.PI / 180)); // 1 米对应经度增量

/** 构造从店铺正北 startM 米处、沿正南方向冲向店铺的直线道路（终点距店铺 endM 米） */
function straightRushPath(startM: number, endM: number, points = 8): [number, number][] {
  const path: [number, number][] = [];
  for (let i = 0; i < points; i++) {
    const d = startM + (endM - startM) * (i / (points - 1));
    path.push([TARGET[0] + d * LAT_M, TARGET[1]]);
  }
  return path;
}

/**
 * 构造弧形道路（与 detectArcShape 的 mid/edge 距离比约定一致）：
 * - 反弓：店铺位于弓弦一侧，两端较近、中段弓背较远（yMid > yEnd）
 * - 环抱：中段贴近店铺、两端张开较远（yMid < yEnd）
 * @param yEndM 两端到店铺的纵向距离（米）
 * @param yMidM 中段到店铺的纵向距离（米）
 */
function arcPath(yEndM: number, yMidM: number, points = 11): [number, number][] {
  const path: [number, number][] = [];
  const halfSpan = 80; // 东西向展开 ±80m
  for (let i = 0; i < points; i++) {
    const t = i / (points - 1);           // 0~1
    const x = -halfSpan + 2 * halfSpan * t; // 东西偏移（米）
    const y = yEndM + (yMidM - yEndM) * Math.sin(t * Math.PI);
    path.push([TARGET[0] + y * LAT_M, TARGET[1] + x * LNG_M]);
  }
  return path;
}

function mkRoad(id: string, coordinates: [number, number][], distance: number, highway = 'residential'): RoadFeature {
  return {
    id, name: `测试路${id}`, highway,
    coordinates, distance,
    boundingBox: [0, 0, 0, 0],
  };
}

describe('detectRushingRoad', () => {
  it('直线道路正对店铺（端点 50m）→ 路冲', () => {
    const path = straightRushPath(400, 50);
    const r = detectRushingRoad(path, TARGET);
    expect(r.isRushing).toBe(true);
    expect(r.angleDiff).toBeLessThan(Math.PI / 8);
  });

  it('道路横向经过（垂直方向）→ 非路冲', () => {
    // 东西向道路，在店铺北侧 50m 横穿
    const path: [number, number][] = [];
    for (let i = 0; i <= 8; i++) {
      const x = -200 + 50 * i;
      path.push([TARGET[0] + 50 * LAT_M, TARGET[1] + x * LNG_M]);
    }
    const r = detectRushingRoad(path, TARGET);
    expect(r.isRushing).toBe(false);
  });

  it('端点距离 ≥200m → 冲力已散，非路冲', () => {
    const path = straightRushPath(600, 250);
    const r = detectRushingRoad(path, TARGET);
    expect(r.isRushing).toBe(false);
  });

  it('空/单点路径安全返回', () => {
    expect(detectRushingRoad([], TARGET).isRushing).toBe(false);
    expect(detectRushingRoad([TARGET], TARGET).isRushing).toBe(false);
  });
});

describe('detectBowSha', () => {
  it('反弓形道路且最近距离 <100m → 反弓煞', () => {
    // 两端约 89m（含横向偏移），弓背中段 140m → mid/edge ≥ 1.15 = reverse
    const path = arcPath(40, 140);
    const r = detectBowSha(path, TARGET);
    expect(r.shaType).toBe('fangong');
    expect(r.minDistance).toBeLessThan(100);
    expect(r.scorePenalty).toBeGreaterThan(0);
  });

  it('环抱形道路（中段贴近店铺）→ 无煞', () => {
    const path = arcPath(140, 40); // 中段更近=embrace
    const r = detectBowSha(path, TARGET);
    expect(r.shaType).toBe('none');
    expect(r.shape).toBe('bow_in');
  });

  it('反弓但距离 ≥100m → 不触发反弓煞', () => {
    const path = arcPath(150, 260); // 最近约 170m
    const r = detectBowSha(path, TARGET);
    expect(r.shaType).toBe('none');
  });
});

describe('analyzeExternalShas', () => {
  it('路冲 + 反弓混合场景正确汇总', () => {
    const roads = [
      mkRoad('rush', straightRushPath(400, 40), 40, 'primary'),
      mkRoad('bow', arcPath(40, 140), 70),
      mkRoad('safe', arcPath(320, 420), 340), // 全程 ≥300m
    ];
    const a = analyzeExternalShas(roads, TARGET);
    const types = a.roadShaList.map(r => r.shaType);
    expect(types).toContain('luchong');
    expect(types).toContain('fangong');
    expect(a.roadShaList.find(r => r.roadId === 'safe')).toBeUndefined();
    expect(a.totalRiskScore).toBeGreaterThan(0);
    // 路冲罚分更重 → dominant
    expect(a.dominantShaType).toBe('luchong');
  });

  it('距离 ≥300m 的道路一律不罚', () => {
    const roads = [mkRoad('far', straightRushPath(800, 350), 350)];
    const a = analyzeExternalShas(roads, TARGET);
    expect(a.roadShaList).toHaveLength(0);
    expect(a.totalRiskScore).toBe(0);
    expect(a.dominantShaType).toBe('none');
  });

  it('空道路列表安全返回', () => {
    const a = analyzeExternalShas([], TARGET);
    expect(a.roadShaList).toEqual([]);
    expect(a.dominantShaType).toBe('none');
  });
});

describe('roadsToLocationContext', () => {
  it('几何确认的路冲进入 context.roads（angle=店铺朝向）', () => {
    const roads = [mkRoad('rush', straightRushPath(400, 40), 40, 'primary')];
    const ctx = roadsToLocationContext(roads, TARGET, 180);
    expect(ctx.roads).toHaveLength(1);
    expect(ctx.roads![0].type).toBe('straight');
    expect(ctx.roads![0].angle).toBe(180);
    // primary 道路且 <150m → 高车流
    expect(ctx.trafficFlow![0].volume).toBe('high');
  });

  it('无煞道路不进入 roads，只贡献车流', () => {
    const roads = [mkRoad('embrace', arcPath(140, 40), 80)];
    const ctx = roadsToLocationContext(roads, TARGET, 180);
    expect(ctx.roads).toHaveLength(0);
    expect(ctx.trafficFlow!.length).toBeGreaterThan(0);
  });
});

describe('bearingBetween', () => {
  it('正北=0°，正东=90°', () => {
    expect(Math.round(bearingBetween(TARGET, [TARGET[0] + 0.01, TARGET[1]]))).toBe(0);
    expect(Math.round(bearingBetween(TARGET, [TARGET[0], TARGET[1] + 0.01]))).toBe(90);
  });
});

describe('detectArcShape 边界加固（Task 3.4）', () => {
  it('空路径 → 安全默认值（minDistance=Infinity）', () => {
    const r = detectArcShape([], TARGET);
    expect(r.arc).toBe('straight');
    expect(r.minDistance).toBe(Infinity);
    expect(r.isRushing).toBe(false);
  });

  it('单点路径 → 仍计算最近距离，不判弧形', () => {
    const r = detectArcShape([[TARGET[0] + 100 * LAT_M, TARGET[1]]], TARGET);
    expect(r.arc).toBe('straight');
    expect(r.minDistance).toBeCloseTo(100, 0);
  });

  it('四点短路径（<5 点）→ 不抛错且保留 minDistance', () => {
    const path: [number, number][] = [40, 60, 80, 100].map(
      d => [TARGET[0] + d * LAT_M, TARGET[1]] as [number, number]);
    const r = detectArcShape(path, TARGET);
    expect(r.arc).toBe('straight');
    expect(r.minDistance).toBeCloseTo(40, 0);
  });

  it('null/undefined 路径 → 不抛错', () => {
    expect(() => detectArcShape(null as any, TARGET)).not.toThrow();
    expect(() => detectArcShape(undefined as any, TARGET)).not.toThrow();
  });
});

// ═══════════════════════════════════════════════════════════
// P4.1 建筑/塔类外煞检测（天斩/壁刀/尖角/高压线塔）
// ═══════════════════════════════════════════════════════════

/** 构造建筑：center 在店铺 bearingDeg 方向 distM 米处，可选多边形顶点 */
function mkBuilding(id: string, distM: number, bearingDeg: number, extra?: Partial<BuildingFeature>): BuildingFeature {
  const rad = bearingDeg * Math.PI / 180;
  const center: [number, number] = [
    TARGET[0] + distM * Math.cos(rad) * LAT_M,
    TARGET[1] + distM * Math.sin(rad) * LNG_M,
  ];
  return {
    id, name: `建筑${id}`, buildingType: 'building',
    center, coordinates: [center], distance: distM,
    ...extra,
  };
}

function mkTower(id: string, distM: number, bearingDeg: number, towerType: TowerFeature['towerType'] = 'pylon'): TowerFeature {
  const rad = bearingDeg * Math.PI / 180;
  return {
    id, name: `塔${id}`, towerType,
    position: [
      TARGET[0] + distM * Math.cos(rad) * LAT_M,
      TARGET[1] + distM * Math.sin(rad) * LNG_M,
    ],
    distance: distM,
  };
}

describe('detectSkyCutShas（P4.1 天斩煞）', () => {
  it('两建筑方位角差 <14° 且距离 <65m → 天斩煞', () => {
    const buildings = [
      mkBuilding('a', 40, 0),
      mkBuilding('b', 45, 7),
    ];
    const r = detectSkyCutShas(buildings, TARGET);
    expect(r).toHaveLength(1);
    expect(r[0].shaType).toBe('sky_cut');
    expect(r[0].scorePenalty).toBeGreaterThan(0);
    expect(r[0].distance).toBe(43); // Math.round((40+45)/2)
    // center 为两建筑连线中点（接近正北 42.5m 处）
    expect(Math.round(r[0].bearing)).toBeLessThanOrEqual(5);
  });

  it('方位角差 ≥14° → 不判天斩', () => {
    const buildings = [
      mkBuilding('a', 40, 0),
      mkBuilding('b', 60, 25),
    ];
    expect(detectSkyCutShas(buildings, TARGET)).toHaveLength(0);
  });

  it('距离 ≥65m → 不判天斩', () => {
    const buildings = [
      mkBuilding('a', 90, 0),
      mkBuilding('b', 95, 6),
    ];
    expect(detectSkyCutShas(buildings, TARGET)).toHaveLength(0);
  });
});

describe('detectBuildingEdgeShas（P4.1 壁刀/尖角）', () => {
  it('三角形建筑一角朝向店铺（角点显著更近）→ 尖角煞', () => {
    // 顶点距 20m、底边距 40m，质心约 33m：突出角点 20m < 33-6
    const apex: [number, number] = [TARGET[0] + 20 * LAT_M, TARGET[1]];
    const baseL: [number, number] = [TARGET[0] + 40 * LAT_M, TARGET[1] - 15 * LNG_M];
    const baseR: [number, number] = [TARGET[0] + 40 * LAT_M, TARGET[1] + 15 * LNG_M];
    const bld: BuildingFeature = {
      id: 'tri', name: '尖角楼', buildingType: 'building',
      center: [(apex[0] + baseL[0] + baseR[0]) / 3, (apex[1] + baseL[1] + baseR[1]) / 3],
      coordinates: [apex, baseL, baseR],
      distance: 33, height: 20,
    };
    const r = detectBuildingEdgeShas([bld], TARGET);
    expect(r).toHaveLength(1);
    expect(r[0].shaType).toBe('sharp_corner');
    expect(r[0].center[0]).toBeCloseTo(apex[0], 8); // 落点=角点
  });

  it('矩形建筑侧墙正对（无突出角点）→ 壁刀煞', () => {
    // 中心正北 25m，±5m 方形：最近角点距约 20.6m > 25-6
    const c = TARGET[0] + 25 * LAT_M;
    const bld: BuildingFeature = {
      id: 'sq', name: '方楼', buildingType: 'building',
      center: [c, TARGET[1]],
      coordinates: [
        [c + 5 * LAT_M, TARGET[1] - 5 * LNG_M],
        [c + 5 * LAT_M, TARGET[1] + 5 * LNG_M],
        [c - 5 * LAT_M, TARGET[1] + 5 * LNG_M],
        [c - 5 * LAT_M, TARGET[1] - 5 * LNG_M],
      ],
      distance: 25, height: 12,
    };
    const r = detectBuildingEdgeShas([bld], TARGET);
    expect(r).toHaveLength(1);
    expect(r[0].shaType).toBe('wall_blade');
  });

  it('距离 ≥60m → 不判建筑类煞', () => {
    const bld = mkBuilding('far', 150, 0);
    expect(detectBuildingEdgeShas([bld], TARGET)).toHaveLength(0);
  });
});

describe('detectPylonShas（P4.1 高压线塔）', () => {
  it('pylon <100m → 高压逼近煞', () => {
    const r = detectPylonShas([mkTower('p1', 60, 0)], TARGET);
    expect(r).toHaveLength(1);
    expect(r[0].shaType).toBe('power_pylon');
    expect(r[0].scorePenalty).toBeGreaterThan(0);
  });

  it('pylon ≥100m 或非 pylon 塔 → 不触发', () => {
    expect(detectPylonShas([mkTower('p2', 150, 0)], TARGET)).toHaveLength(0);
    expect(detectPylonShas([mkTower('w1', 40, 0, 'wind_generator')], TARGET)).toHaveLength(0);
  });
});

describe('analyzeExternalShas 扩展（P4.1 extras）', () => {
  it('传入 buildings/towers → buildingShaList + geoHints 生成，罚分叠加', () => {
    const roads = [mkRoad('rush', straightRushPath(400, 40), 40, 'primary')];
    const buildings = [mkBuilding('a', 40, 0), mkBuilding('b', 45, 7)];
    const towers = [mkTower('p1', 60, 0)];
    const a = analyzeExternalShas(roads, TARGET, { buildings, towers });
    expect(a.buildingShaList!.map(b => b.shaType)).toEqual(expect.arrayContaining(['sky_cut', 'power_pylon']));
    expect(a.geoHints).toHaveLength(a.buildingShaList!.length);
    const h = a.geoHints![0];
    expect(h.shaType).toBeDefined();
    expect(h.center).toHaveLength(2);
    expect(h.bearingDeg).toBeGreaterThanOrEqual(0);
    expect(h.bearingDeg).toBeLessThan(360);
    expect(h.distanceM).toBeGreaterThan(0);
    // 罚分叠加：总风险 > 纯道路风险
    const roadOnly = analyzeExternalShas(roads, TARGET);
    expect(a.totalRiskScore).toBeGreaterThan(roadOnly.totalRiskScore);
  });

  it('不传 extras → buildingShaList/geoHints 为 undefined（向后兼容）', () => {
    const roads = [mkRoad('rush', straightRushPath(400, 40), 40)];
    const a = analyzeExternalShas(roads, TARGET);
    expect(a.buildingShaList).toBeUndefined();
    expect(a.geoHints).toBeUndefined();
    expect(a.roadShaList[0].shaType).toBe('luchong');
  });

  it('extras 为空数组 → 不生成 buildingShaList', () => {
    const a = analyzeExternalShas([], TARGET, { buildings: [], towers: [] });
    expect(a.buildingShaList).toBeUndefined();
    expect(a.geoHints).toBeUndefined();
  });
});
