/**
 * 扩展外煞检测单测（外煞识别全面补全）
 *
 * 覆盖：白虎/飞刃/蜈蚣/电磁/声/光/味 七种新检测的正反例，
 * 以及 assessExternalSha 的接线（shaList 并入 + 同方位去重）。
 * 全部构造几何数据，不依赖网络。
 */
import { describe, it, expect } from 'vitest';
import {
  detectWhiteTiger, detectFlyingBlade, detectCentipede,
  detectEmSha, detectNoiseSha, detectLightSha, detectSmellSha,
  collectExtendedShaHits,
} from '../../src/engine/fengshui/yang/extended_sha_detect';
import { assessExternalSha, type LocationContext } from '../../src/engine/fengshui/yang/external_sha';

const B = (angle: number, distance: number, height: number, extra: Record<string, unknown> = {}) =>
  ({ angle, distance, height, ...extra });

describe('detectWhiteTiger 白虎煞', () => {
  it('正例：右手侧均高显著高于左手且最高 ≥25m', () => {
    const buildings = [
      B(150, 60, 30), B(170, 70, 28),   // 右侧（facing=90 → 右=180±60）
      B(20, 50, 10), B(340, 55, 12),    // 左侧
    ];
    const hit = detectWhiteTiger(buildings, 90);
    expect(hit).not.toBeNull();
    expect(hit!.type).toBe('white_tiger');
    expect(hit!.direction).toBe(180); // 白虎位 = facing+90
  });
  it('反例：两侧均高接近不触发', () => {
    const buildings = [B(150, 60, 15), B(170, 70, 14), B(20, 50, 14), B(340, 55, 16)];
    expect(detectWhiteTiger(buildings, 90)).toBeNull();
  });
});

describe('detectFlyingBlade 飞刃煞', () => {
  it('正例：hasCorner 建筑位于互斥实效窗（diff∈[40,45]、d∈[40,55)）', () => {
    const hit = detectFlyingBlade([B(133, 45, 20, { hasCorner: true })], 90);
    expect(hit).not.toBeNull();
    expect(hit!.type).toBe('flying_blade');
    expect(hit!.distance).toBe(45);
  });
  it('反例：尖角建筑正对（0°）不在斜角窗', () => {
    expect(detectFlyingBlade([B(90, 40, 20, { hasCorner: true })], 90)).toBeNull();
  });
  it('互斥：与尖角煞重叠区（diff<40）不再计飞刃', () => {
    // diff=30、d=40 同时满足旧飞刃窗与新尖角窗——互斥后飞刃必须返回 null
    expect(detectFlyingBlade([B(120, 40, 20, { hasCorner: true })], 90)).toBeNull();
  });
  it('互斥：与隔角煞重叠区（40≤diff<75 且 d<40）不再计飞刃', () => {
    expect(detectFlyingBlade([B(132, 35, 20, { hasCorner: true })], 90)).toBeNull();
  });
});

describe('detectCentipede 蜈蚣煞', () => {
  it('正例：4 个等距小要素成线', () => {
    const els = [B(100, 30, 8), B(110, 32, 9), B(120, 31, 8), B(130, 33, 9)];
    const hit = detectCentipede(els);
    expect(hit).not.toBeNull();
    expect(hit!.type).toBe('centipede');
  });
  it('反例：间隔极不均匀不成线', () => {
    const els = [B(100, 30, 8), B(101, 32, 9), B(130, 31, 8), B(131, 33, 9)];
    expect(detectCentipede(els)).toBeNull();
  });
});

describe('detectEmSha 电磁煞', () => {
  it('正例：高压塔 <120m', () => {
    const hit = detectEmSha([{ angle: 200, distance: 80, towerType: 'pylon' }]);
    expect(hit).not.toBeNull();
    expect(hit!.type).toBe('em_sha');
    expect(hit!.severity).toBe('medium');
  });
  it('反例：普通塔杆非变电站/高压', () => {
    expect(detectEmSha([{ angle: 200, distance: 80, towerType: 'mast' }])).toBeNull();
  });
});

describe('detectNoiseSha 声煞', () => {
  it('正例：high 流量 <40m', () => {
    const hit = detectNoiseSha([{ angle: 90, volume: 'high', distance: 25 }]);
    expect(hit).not.toBeNull();
    expect(hit!.severity === 'high' || hit!.severity === 'medium').toBe(true);
  });
  it('反例：仅一条 medium 远路不触发', () => {
    expect(detectNoiseSha([{ angle: 90, volume: 'medium', distance: 50 }])).toBeNull();
  });
});

describe('detectLightSha 光煞', () => {
  it('正例：玻璃幕墙写字楼正对 <50m', () => {
    const hit = detectLightSha([B(95, 35, 40, { buildingType: 'office' })], 90);
    expect(hit).not.toBeNull();
    expect(hit!.type).toBe('light_sha');
  });
  it('反例：住宅楼非幕墙类不触发', () => {
    expect(detectLightSha([B(95, 35, 40, { buildingType: 'residential' })], 90)).toBeNull();
  });
});

describe('detectSmellSha 味煞', () => {
  it('正例：餐饮 POI <80m', () => {
    const hit = detectSmellSha([B(45, 60, 12, { buildingType: 'restaurant' })]);
    expect(hit).not.toBeNull();
    expect(hit!.description).toContain('餐饮油烟');
  });
  it('反例：普通商铺无味源属性', () => {
    expect(detectSmellSha([B(45, 60, 12, { buildingType: 'shop' })])).toBeNull();
  });
});

describe('collectExtendedShaHits 聚合', () => {
  it('多源输入聚合全部命中且 ≤6 条', () => {
    const hits = collectExtendedShaHits({
      facing: 90,
      buildings: [
        B(120, 40, 30, { hasCorner: false }),
        B(95, 35, 38, { buildingType: 'office' }),
        B(45, 60, 12, { buildingType: 'restaurant' }),
      ],
      towers: [{ angle: 210, distance: 70, towerType: 'substation' }],
      trafficFlow: [{ angle: 90, volume: 'high', distance: 20 }],
    });
    expect(hits.length).toBeGreaterThanOrEqual(3);
    expect(hits.length).toBeLessThanOrEqual(6);
    const types = new Set(hits.map(h => h.type));
    expect(types.has('em_sha')).toBe(true);
    expect(types.has('noise_sha')).toBe(true);
    expect(types.has('smell_sha')).toBe(true);
  });
});

describe('assessExternalSha 接线与去重', () => {
  const ctx = (over: Partial<LocationContext>): LocationContext => ({
    latitude: 30, longitude: 120, facing: 90, ...over,
  });

  it('扩展命中并入 shaList 且带 remedy/description', () => {
    const r = assessExternalSha(ctx({
      towers: [{ angle: 200, distance: 70, towerType: 'substation' }],
    }));
    const em = r.result.shaList.find(s => s.type === 'em_sha');
    expect(em).toBeDefined();
    expect(em!.remedy.length).toBeGreaterThan(0);
    // 3D 标记同步产出
    expect(r.shaMarkers3D.some(m => m.type === 'em_sha')).toBe(true);
  });

  it('同方位去重：光煞被更高罚分路冲压制——不入 shaList 且提示有记录', () => {
    // 正对朝向的直路触发基础路冲（direction≈facing，-20），同方位玻璃幕墙触发光煞（-7）
    const r = assessExternalSha(ctx({
      roads: [{ angle: 90, type: 'straight', distance: 30, width: 12 }],
      buildings: [{ angle: 90, distance: 30, height: 30, buildingType: 'office' }],
    }));
    const rush = r.result.shaList.find(s => s.type === 'road_rush');
    expect(rush).toBeDefined();
    // 无条件断言：光煞被去重压制，不在 shaList
    expect(r.result.shaList.filter(s => s.type === 'light_sha')).toHaveLength(0);
    // 去重提示可达：rejectedShaNotes 透传至 recommendations（含“不重复扣分”文案）
    const dedupNote = r.result.recommendations.some(t => t.includes('不重复扣分'));
    expect(dedupNote).toBe(true);
  });

  it('互斥：同一几何不再同时产出尖角煞与飞刃煞', () => {
    // diff=30、d=30 的尖角建筑：旧实现同时命中尖角与飞刃双扣；互斥后只应有尖角
    const r = assessExternalSha(ctx({
      buildings: [{ angle: 120, distance: 30, height: 20, hasCorner: true }],
    }));
    const types = r.result.shaList.map(s => s.type);
    expect(types).toContain('sharp_corner');
    expect(types.filter(t => t === 'flying_blade')).toHaveLength(0);
  });
});
