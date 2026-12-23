/**
 * 现代地物形煞评估测试（寻龙点穴优化 3.1，批次85 阶段一）
 *
 * 覆盖：
 * 1. evaluateModernSha 桥煞三型（桥冲/割脚桥/桥压穴）与几何窗口
 * 2. 塔煞四型（尖射/逼压/电磁/风煞）+ 同塔取最重一煞
 * 3. 铁路重罚路 + water/sand 罚分封底
 * 4. 诚实化：basisKind 分类、confidence ≥0.65、DEM NaN 高程跳过不扣分
 * 5. evaluateXuePoint 集成：桥→water 维下降、塔→sand 维下降、shaDetected 透传
 * 6. scoreRoadSha 路分级乘数（classWeights）
 * 7. 契约 v2：assembleStandardOutput 产出 sha.list / meta.coverage / contractVersion=2
 */
import { describe, it, expect } from 'vitest';
import { evaluateModernSha, roadClassMultiplier } from '../../src/engine/fengshui/yin/modern_sha.ts';
import { evaluateXuePoint, scoreRoadSha } from '../../src/engine/fengshui/yin/point_selection.ts';
import { runXingjiaQuantify } from '../../src/engine/fengshui/yin/xingjia_runner.ts';
import { assembleStandardOutput, VEIN_CONTRACT_VERSION } from '../../src/engine/fengshui/yin/vein_contract.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import { sampleElevationAt } from '../../src/engine/fengshui/yin/terrain.ts';

// ── 合成 DEM（与 yin_roadsha_sync.test.ts 同款：中央山峰 115m，边缘 100m）──
const W = 30, H = 30;
const demData = new Float32Array(W * H);
for (let r = 0; r < H; r++) {
  for (let c = 0; c < W; c++) {
    const dc = c - W / 2, dr = r - H / 2;
    demData[r * W + c] = 100 + Math.max(0, 15 - Math.hypot(dc, dr) * 0.8);
  }
}
const dem: DEMGrid = {
  width: W, height: H, data: demData, resolution: 90,
  bbox: [116.0, 39.0, 116.1, 39.1] as [number, number, number, number],
  metadata: { source: 'test', gridSize: 'hd' as const },
};
const coord: [number, number] = [39.05, 116.05];
const slope = new Float32Array(W * H).fill(5);
const flowAcc = new Float32Array(W * H).fill(0);
const FACING = 180; // 朝南

/** 南北轴向桥（轴向北 0°），北端距穴 dLat 度 */
function nsBridge(dLat: number, bridgeType: 'road' | 'rail' = 'road'): any {
  return [{
    name: '测试桥', bridgeType,
    coordinates: [
      [coord[0] + dLat, coord[1]],
      [coord[0] + dLat + 0.002, coord[1]],
    ] as [number, number][],
    distance: Math.round(dLat * 110540),
  }];
}

describe('evaluateModernSha 桥煞三型', () => {
  it('桥冲：桥轴延长线 ±15° 内 150m → bridgechong（-20）', () => {
    // 桥南端距穴 ~166m（0.0015°），轴向南北，穴在延长线上
    const r = evaluateModernSha({ dem, coord, facing: FACING, bridges: nsBridge(0.0015) });
    const chong = r.shas.find(s => s.type === 'bridgechong');
    expect(chong).toBeDefined();
    expect(chong!.severity).toBe('medium');
    expect(r.waterPenalty).toBe(-20);
    expect(chong!.basisKind).toBe('classic_analogy');
  });

  it('桥冲近距 <100m → -30 high', () => {
    const r = evaluateModernSha({ dem, coord, facing: FACING, bridges: nsBridge(0.0006) });
    const chong = r.shas.find(s => s.type === 'bridgechong');
    expect(chong).toBeDefined();
    expect(chong!.severity).toBe('high');
    expect(r.waterPenalty).toBe(-30);
  });

  it('桥轴向偏出 ±15° 窗口 → 不判桥冲', () => {
    // 东西轴向桥，穴在桥侧向 → 延长线东西向，穴在正南不在窗口
    const r = evaluateModernSha({
      dem, coord, facing: FACING,
      bridges: [{
        name: '横桥', bridgeType: 'road',
        coordinates: [[coord[0] + 0.001, coord[1] - 0.002], [coord[0] + 0.001, coord[1] + 0.002]],
        distance: 110,
      }],
    });
    expect(r.shas.find(s => s.type === 'bridgechong')).toBeUndefined();
  });

  it('割脚桥：<50m 且居明堂前方（朝向 ±60°）→ bridgegejiao -25', () => {
    // 东西轴向横桥在穴正南 ~44m（朝向 180° 方向，割脚位），轴向东西 → 非桥冲
    const r = evaluateModernSha({
      dem, coord, facing: FACING,
      bridges: [{
        name: '堂前桥', bridgeType: 'road',
        coordinates: [[coord[0] - 0.0004, coord[1] - 0.002], [coord[0] - 0.0004, coord[1] + 0.002]],
        distance: 44,
      }],
    });
    const gj = r.shas.find(s => s.type === 'bridgegejiao');
    expect(gj).toBeDefined();
    expect(r.waterPenalty).toBe(-25);
  });

  it('桥压穴：<100m 桥面 DEM 高程 > 穴场+1.5m → bridgepress（modern_standard）', () => {
    // 专用小尺度 DEM（~3.8m/格）：大格距 DEM 上 <100m 位移高差不足 1.5m，无法触发桥压穴窗口
    const cityData = new Float32Array(W * H);
    for (let r = 0; r < H; r++) {
      for (let c = 0; c < W; c++) {
        const dc = c - W / 2, dr = r - H / 2;
        cityData[r * W + c] = 100 + Math.max(0, 15 - Math.hypot(dc, dr) * 0.8);
      }
    }
    const cityDem: DEMGrid = {
      width: W, height: H, data: cityData, resolution: 4,
      bbox: [116.0495, 39.0495, 116.0505, 39.0505] as [number, number, number, number],
      metadata: { source: 'test', gridSize: 'hd' as const },
    };
    // 穴在峰顶（中心）正南 ~33m；桥东西向短跨过峰顶（端点 dc=±2.9 格对称等高，非桥冲、非割脚位）
    const xue: [number, number] = [39.0497, 116.05];
    const xueElev = sampleElevationAt(cityDem, xue[0], xue[1], NaN);
    const deckElev = (sampleElevationAt(cityDem, 39.05, 116.0498, NaN) + sampleElevationAt(cityDem, 39.05, 116.0502, NaN)) / 2;
    expect(deckElev).toBeGreaterThan(xueElev + 1.5);
    const r = evaluateModernSha({
      dem: cityDem, coord: xue, facing: FACING,
      bridges: [{
        name: '高架桥', bridgeType: 'road',
        coordinates: [[39.05, 116.0498], [39.05, 116.0502]],
        distance: 33,
      }],
    });
    const press = r.shas.find(s => s.type === 'bridgepress');
    expect(press).toBeDefined();
    expect(press!.basisKind).toBe('modern_standard');
    expect(press!.confidence).toBeGreaterThanOrEqual(0.65);
  });

  it('桥面 DEM 高程不可采样（NaN）→ 桥压穴跳过不扣分（诚实化）', () => {
    // 缩小 bbox 的 DEM：穴在边缘内，桥点在 bbox 外 → deckElev NaN
    const smallDem: DEMGrid = {
      width: W, height: H, data: demData, resolution: 90,
      bbox: [116.0495, 39.0495, 116.0505, 39.0505],
      metadata: { source: 'test', gridSize: 'hd' as const },
    };
    const xue: [number, number] = [39.05, 116.05];
    // 桥点 lat 39.0512 超出 north 39.0505 → NaN；距穴 ~134m>100，桥压穴条件本就不触发；
    // 为验证 NaN 分支，把桥点放在 bbox 内外各一（一端 NaN 即跳过）
    const r = evaluateModernSha({
      dem: smallDem, coord: xue, facing: FACING,
      bridges: [{
        name: '界外桥', bridgeType: 'road',
        coordinates: [[39.0504, 116.05], [39.0512, 116.05]], // 第二端 bbox 外
        distance: 44,
      }],
    });
    expect(r.shas.find(s => s.type === 'bridgepress')).toBeUndefined();
    void r;
  });
});

describe('evaluateModernSha 塔煞四型', () => {
  it('尖射：pylon 100m 居朝向 ±20° → jiansha', () => {
    // 朝南 180°：塔在穴正南 100m
    const r = evaluateModernSha({
      dem, coord, facing: FACING,
      towers: [{ name: '铁塔', towerType: 'pylon', position: [coord[0] - 0.0009, coord[1]], distance: 100 }],
    });
    const js = r.shas.find(s => s.type === 'jiansha');
    expect(js).toBeDefined();
    expect(r.sandPenalty).toBeLessThan(0);
    expect(js!.basisKind).toBe('classic_analogy');
  });

  it('逼压：烟囱 50m 居坐山侧 → biya -20', () => {
    // 朝南 → 坐山在北（0°）；烟囱在穴正北 50m
    const r = evaluateModernSha({
      dem, coord, facing: FACING,
      towers: [{ name: '烟囱', towerType: 'chimney', position: [coord[0] + 0.00045, coord[1]], distance: 50 }],
    });
    const by = r.shas.find(s => s.type === 'biya');
    expect(by).toBeDefined();
    expect(r.sandPenalty).toBe(-20);
  });

  it('电磁：pylon 120m 居侧向 → dianci -12（modern_standard）', () => {
    // 正东 120m：非尖射窗口（朝向 180°±20° 外）非逼压窗口 → 电磁
    const r = evaluateModernSha({
      dem, coord, facing: FACING,
      towers: [{ name: '铁塔', towerType: 'pylon', position: [coord[0], coord[1] + 0.00145], distance: 120 }],
    });
    const dc = r.shas.find(s => s.type === 'dianci');
    expect(dc).toBeDefined();
    expect(dc!.basisKind).toBe('modern_standard');
    expect(r.sandPenalty).toBe(-12);
  });

  it('风煞：wind_generator 250m → fengsha -10', () => {
    const r = evaluateModernSha({
      dem, coord, facing: FACING,
      towers: [{ name: '风机', towerType: 'wind_generator', position: [coord[0], coord[1] - 0.00226], distance: 250 }],
    });
    const fs = r.shas.find(s => s.type === 'fengsha');
    expect(fs).toBeDefined();
    expect(r.sandPenalty).toBe(-10);
  });

  it('同塔取最重一煞：尖射塔不再叠加电磁罚', () => {
    // pylon 100m 正南：同时命中尖射(-25~-15)与电磁(-12)，只应产一煞
    const r = evaluateModernSha({
      dem, coord, facing: FACING,
      towers: [{ name: '铁塔', towerType: 'pylon', position: [coord[0] - 0.0009, coord[1]], distance: 100 }],
    });
    const towerShas = r.shas.filter(s => ['jiansha', 'dianci'].includes(s.type));
    expect(towerShas.length).toBe(1);
    expect(towerShas[0].type).toBe('jiansha');
  });
});

describe('evaluateModernSha 铁路与封底', () => {
  it('铁路 <200m → railway -15；>200m → -8', () => {
    const near = evaluateModernSha({
      dem, coord, facing: FACING,
      railways: [{ name: '干线', railType: 'rail', coordinates: [[coord[0] - 0.001, coord[1] - 0.002], [coord[0] - 0.001, coord[1] + 0.002]], distance: 150 }],
    });
    expect(near.shas.find(s => s.type === 'railway')).toBeDefined();
    expect(near.waterPenalty).toBe(-15);
    const far = evaluateModernSha({
      dem, coord, facing: FACING,
      railways: [{ name: '干线', railType: 'rail', coordinates: [[coord[0] - 0.003, coord[1] - 0.002], [coord[0] - 0.003, coord[1] + 0.002]], distance: 330 }],
    });
    expect(far.waterPenalty).toBe(-8);
  });

  it('water 罚分封底 -60', () => {
    // 三座近距桥冲 -30×3 = -90 → clamp -60
    const r = evaluateModernSha({
      dem, coord, facing: FACING,
      bridges: [nsBridge(0.0006)[0], { ...nsBridge(0.0006)[0], name: '桥2' }, { ...nsBridge(0.0006)[0], name: '桥3' }],
    });
    expect(r.waterPenalty).toBe(-60);
  });

  it('诚实化：全部产出 confidence ≥0.5', () => {
    const r = evaluateModernSha({
      dem, coord, facing: FACING,
      bridges: nsBridge(0.0006),
      towers: [
        { name: '铁塔', towerType: 'pylon', position: [coord[0] - 0.0009, coord[1]], distance: 100 },
        { name: '风机', towerType: 'wind_generator', position: [coord[0], coord[1] - 0.00226], distance: 250 },
      ],
      railways: [{ name: '干线', railType: 'rail', coordinates: [[coord[0] - 0.001, coord[1] - 0.002], [coord[0] - 0.001, coord[1] + 0.002]], distance: 150 }],
    });
    expect(r.shas.length).toBeGreaterThan(0);
    for (const s of r.shas) {
      expect(s.confidence).toBeGreaterThanOrEqual(0.5);
      expect(s.basisKind).toBeDefined();
      expect(s.basis).toBeTruthy();
    }
  });
});

describe('scoreRoadSha 路分级乘数', () => {
  const rushingRoad = (type: string) => [{
    name: '测试路', type: type as any, distance: 50,
    coordinates: [
      [coord[0] + 0.005, coord[1] - 0.003], [coord[0] + 0.004, coord[1] - 0.003],
      [coord[0] + 0.003, coord[1] - 0.003], [coord[0] + 0.002, coord[1] - 0.003],
      [coord[0] + 0.0004, coord[1] - 0.003],
    ] as [number, number][],
    direction: '直冲', distanceToXue: 50,
  }];

  it('classWeights: motorway 罚分更重于 residential', () => {
    const motor = scoreRoadSha(coord, rushingRoad('motorway') as any, { classWeights: true });
    const resi = scoreRoadSha(coord, rushingRoad('residential') as any, { classWeights: true });
    expect(motor.penalty).toBeLessThan(0);
    expect(resi.penalty).toBeLessThan(0);
    expect(motor.penalty).toBeLessThan(resi.penalty); // 更负 = 更重
  });

  it('缺省（无 opts）保持旧行为：不乘分级', () => {
    const legacy = scoreRoadSha(coord, rushingRoad('motorway') as any);
    const resiLegacy = scoreRoadSha(coord, rushingRoad('residential') as any);
    expect(legacy.penalty).toBe(resiLegacy.penalty);
  });

  it('roadClassMultiplier 量级正确', () => {
    expect(roadClassMultiplier('motorway')).toBe(1.5);
    expect(roadClassMultiplier('trunk')).toBe(1.5);
    expect(roadClassMultiplier('primary')).toBe(1.2);
    expect(roadClassMultiplier('secondary')).toBe(1.0);
    expect(roadClassMultiplier('residential')).toBe(0.7);
    expect(roadClassMultiplier(undefined)).toBe(0.7);
  });
});

describe('evaluateXuePoint 现代地物集成', () => {
  const embracingWater: import('../../src/engine/fengshui/types.ts').WaterFeature[] = [{
    direction: '朝堂', distance: 80, flowType: '环抱',
    path: [
      [coord[0] + 0.0015, coord[1] - 0.003],
      [coord[0] + 0.0015, coord[1] + 0.003],
    ],
  }];

  function runEval(osm: any) {
    const xj = runXingjiaQuantify({ dem, coord: { lat: coord[0], lng: coord[1] }, facing: FACING, dragonVeins: [] });
    return evaluateXuePoint(dem, coord, [], embracingWater, FACING, slope, flowAcc, '综合', osm, undefined, xj.peakCtx, xj.sandCtx, null);
  }

  it('桥煞压低 water 维并写入 shaDetected', () => {
    const base = runEval(undefined);
    const withBridge = runEval({ bridges: nsBridge(0.0006) });
    const wBase = base.scores?.water ?? 0;
    const wWith = withBridge.scores?.water ?? 0;
    expect(wBase).toBeGreaterThan(0);
    expect(wWith).toBeLessThan(wBase);
    expect((withBridge.shaDetected ?? []).some(s => s.type === 'bridgechong')).toBe(true);
  });

  it('塔煞压低 sand 维并写入 shaDetected', () => {
    const base = runEval(undefined);
    const withTower = runEval({
      towers: [{ name: '铁塔', towerType: 'pylon', position: [coord[0] - 0.0009, coord[1]], distance: 100 }],
    });
    const sBase = base.scores?.sand ?? 0;
    const sWith = withTower.scores?.sand ?? 0;
    expect(sWith).toBeLessThan(sBase);
    expect((withTower.shaDetected ?? []).some(s => s.type === 'jiansha')).toBe(true);
  });

  it('铁路压低 water 维', () => {
    const base = runEval(undefined);
    const withRail = runEval({
      railways: [{ name: '干线', railType: 'rail', coordinates: [[coord[0] - 0.001, coord[1] - 0.002], [coord[0] - 0.001, coord[1] + 0.002]], distance: 150 }],
    });
    expect((withRail.scores?.water ?? 0)).toBeLessThan(base.scores?.water ?? 0);
  });

  it('总分随维度同步下降', () => {
    const base = runEval(undefined);
    const withAll = runEval({
      bridges: nsBridge(0.0006),
      towers: [{ name: '铁塔', towerType: 'pylon', position: [coord[0] - 0.0009, coord[1]], distance: 100 }],
    });
    expect(withAll.score).toBeLessThan(base.score);
  });
});

describe('契约 v2：assembleStandardOutput 形煞与覆盖度', () => {
  it('contractVersion=2 且 modernShas 透传为 sha.list', () => {
    const shas = evaluateModernSha({
      dem, coord, facing: FACING, bridges: nsBridge(0.0006),
    }).shas;
    const out = assembleStandardOutput({ veins: [], dem, modernShas: shas });
    expect(out.contractVersion).toBe(VEIN_CONTRACT_VERSION);
    expect(out.contractVersion).toBe(2);
    expect(out.sha).toBeDefined();
    expect(out.sha!.count).toBe(shas.length);
    expect(out.sha!.list.length).toBe(shas.length);
    expect(out.sha!.list[0].basisKind).toBeDefined();
  });

  it('confidence <0.5 的煞不入 sha.list（只提示不扣分）', () => {
    const shas = evaluateModernSha({ dem, coord, facing: FACING, bridges: nsBridge(0.0006) }).shas;
    const weak = { ...shas[0], type: 'bridgechong' as const, confidence: 0.4 };
    const out = assembleStandardOutput({ veins: [], dem, modernShas: [weak, ...shas] });
    expect(out.sha!.list.some(s => (s.confidence ?? 1) < 0.5)).toBe(false);
    expect(out.sha!.count).toBe(shas.length);
  });

  it('coverage 透传 meta.coverage；未传时无该字段', () => {
    const cov = { degraded: true, reasons: ['OSM 拉取失败'] };
    const out = assembleStandardOutput({ veins: [], dem, coverage: cov });
    expect(out.meta.coverage).toEqual(cov);
    const out2 = assembleStandardOutput({ veins: [], dem });
    expect(out2.meta.coverage).toBeUndefined();
    expect(out2.sha).toBeUndefined();
  });
});
