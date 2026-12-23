/**
 * 外煞评估引擎测试（板块5：门店外煞"恒 100 分"修复）
 *
 * 覆盖 dataQuality 三态：
 *  - none：无周边道路/建筑 → 不应给出可信评分，dataQuality='none'
 *  - sparse：少量要素 → dataQuality='sparse'（结论仅供参考）
 *  - ok：要素充足 → dataQuality='ok'
 * 并验证放宽后的阈值可检出路冲/尖角/天斩。
 */

import { describe, it, expect } from 'vitest';
import { assessExternalSha, type LocationContext } from '../../src/engine/fengshui/yang/external_sha';
import { SHA_TOOL_ORDER, KIND_TO_SHA_TYPE, featureShaContext, type ShaFeature } from '../../src/components/visualizations/StoreShaDrawLayer';

const BASE: Omit<LocationContext, 'roads' | 'buildings' | 'trafficFlow'> = {
  latitude: 39.9,
  longitude: 116.4,
  facing: 180, // 朝南
};

describe('assessExternalSha dataQuality 三态', () => {
  it('none：无道路无建筑时 dataQuality=none 且无煞列表', () => {
    const { result } = assessExternalSha({ ...BASE, roads: [], buildings: [] });
    expect(result.dataQuality).toBe('none');
    expect(result.shaList).toHaveLength(0);
  });

  it('none：完全不传 roads/buildings 也判为 none', () => {
    const { result } = assessExternalSha({ ...BASE });
    expect(result.dataQuality).toBe('none');
  });

  it('sparse：要素总数 <3 时判为 sparse', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 180, type: 'straight', distance: 40, width: 12 }],
      buildings: [],
    });
    expect(result.dataQuality).toBe('sparse');
  });

  it('ok：要素总数 >=3 时判为 ok', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [
        { angle: 180, type: 'straight', distance: 40, width: 12 },
        { angle: 90, type: 'curved', distance: 60, width: 8 },
      ],
      buildings: [
        { angle: 200, distance: 30, height: 20, hasCorner: true },
      ],
    });
    expect(result.dataQuality).toBe('ok');
  });
});

describe('assessExternalSha dataStats 原始统计判定（门店面板传参场景）', () => {
  it('城市商圈：context 过滤后要素少但原始统计充足 → ok（修复稀疏误报）', () => {
    const { result } = assessExternalSha({
      ...BASE,
      // 过滤后无路冲/反弓道路、无 150m 内建筑（模拟城市道路因几何确认被滤除）
      roads: [],
      buildings: [],
      dataStats: { totalRoads: 24, totalBuildings: 57, totalGreenspaces: 0, radius: 500 },
    });
    expect(result.dataQuality).toBe('ok');
  });

  it('景区/公园：原始建筑少但绿地充足 → ok（环境空旷 ≠ 数据缺失）', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 100, width: 8 }],
      buildings: [],
      dataStats: { totalRoads: 1, totalBuildings: 0, totalGreenspaces: 6, radius: 500 },
    });
    expect(result.dataQuality).toBe('ok');
  });

  it('真稀疏：原始统计 1-2 个且无绿地 → sparse', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 180, type: 'straight', distance: 40, width: 12 }],
      buildings: [],
      dataStats: { totalRoads: 1, totalBuildings: 0, totalGreenspaces: 0, radius: 500 },
    });
    expect(result.dataQuality).toBe('sparse');
  });

  it('真无数据：原始统计全 0（含绿地）→ none', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [],
      buildings: [],
      dataStats: { totalRoads: 0, totalBuildings: 0, totalGreenspaces: 0, radius: 500 },
    });
    expect(result.dataQuality).toBe('none');
  });

  it('dataStats 缺 totalGreenspaces 字段（undefined）时安全降级', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [],
      buildings: [],
      dataStats: { totalRoads: 4, totalBuildings: 0 },
    });
    expect(result.dataQuality).toBe('ok');
  });

  it('不传 dataStats 时回退旧逻辑（兼容既有调用方与测试）', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 180, type: 'straight', distance: 40, width: 12 }],
      buildings: [],
    });
    expect(result.dataQuality).toBe('sparse');
  });
});

describe('assessExternalSha 阈值放宽后检出', () => {
  it('路冲：角度差 20°/距离 130m（旧阈值 15°/100m 会漏）应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 160, type: 'straight', distance: 130, width: 15 }],
      buildings: [],
    });
    expect(result.shaList.some(s => s.type === 'road_rush')).toBe(true);
  });

  it('尖角：角度差 35°/距离 50m（旧阈值 30°/40m 会漏）应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [],
      buildings: [{ angle: 215, distance: 50, height: 18, hasCorner: true }],
    });
    expect(result.shaList.some(s => s.type === 'sharp_corner')).toBe(true);
  });

  it('天斩：两楼夹角 12°/距离 60m（旧阈值 10°/50m 会漏）应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [],
      buildings: [
        { angle: 174, distance: 60, height: 30 },
        { angle: 186, distance: 60, height: 30 },
      ],
    });
    expect(result.shaList.some(s => s.type === 'sky_cut')).toBe(true);
  });

  it('检出煞气时 baseScore 应小于 100（不再恒满分）', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 180, type: 'straight', distance: 20, width: 15 }],
      buildings: [
        { angle: 180, distance: 15, height: 20, hasCorner: true },
      ],
    });
    expect(result.shaList.length).toBeGreaterThan(0);
    expect(result.baseScore).toBeLessThan(100);
  });
});

describe('assessExternalSha R3-2 扩展形煞/相煞检测', () => {
  // ── 道路相关扩展煞 ──
  it('割脚煞：道路紧贴宅基（distance=5m）应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 5, width: 8 }],
      buildings: [{ angle: 180, distance: 30, height: 20, hasCorner: true }],
    });
    expect(result.shaList.some(s => s.type === 'cut_foot')).toBe(true);
  });

  it('割脚煞：距离>8m 不应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 10, width: 8 }],
      buildings: [{ angle: 180, distance: 30, height: 20, hasCorner: true }],
    });
    expect(result.shaList.some(s => s.type === 'cut_foot')).toBe(false);
  });

  it('镰刀煞：弯曲高架（curved+elevated）应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 180, type: 'curved', distance: 30, width: 15, kind: 'elevated' }],
      buildings: [{ angle: 90, distance: 60, height: 20 }],
    });
    expect(result.shaList.some(s => s.type === 'sickle')).toBe(true);
  });

  it('穿心煞：高架正对中轴应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 180, type: 'straight', distance: 30, width: 20, kind: 'elevated' }],
      buildings: [{ angle: 90, distance: 60, height: 20 }],
    });
    expect(result.shaList.some(s => s.type === 'heart_pierce')).toBe(true);
  });

  // ── 建筑相关扩展煞 ──
  it('壁刀煞：邻楼侧墙正切（!hasCorner）应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 50, width: 8 }],
      buildings: [{ angle: 180, distance: 20, height: 15, hasCorner: false }],
    });
    expect(result.shaList.some(s => s.type === 'wall_blade')).toBe(true);
  });

  it('枪煞：杆柱（kind=pole）正对应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 50, width: 8 }],
      buildings: [{ angle: 180, distance: 15, height: 8, kind: 'pole' }],
    });
    expect(result.shaList.some(s => s.type === 'spear')).toBe(true);
  });

  it('枪煞：非杆柱建筑不应检出枪煞', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 50, width: 8 }],
      buildings: [{ angle: 180, distance: 15, height: 20, kind: 'residential' }],
    });
    expect(result.shaList.some(s => s.type === 'spear')).toBe(false);
  });

  it('火形煞：尖顶建筑（kind=sharp_top）正对应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 50, width: 8 }],
      buildings: [{ angle: 180, distance: 25, height: 20, kind: 'sharp_top' }],
    });
    expect(result.shaList.some(s => s.type === 'fire_shape')).toBe(true);
  });

  it('天桥高架煞：天桥（kind=overpass）应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 50, width: 8 }],
      buildings: [{ angle: 180, distance: 20, height: 12, kind: 'overpass' }],
    });
    expect(result.shaList.some(s => s.type === 'overpass')).toBe(true);
  });

  it('烟囱煞：烟囱（kind=chimney）正对应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 50, width: 8 }],
      buildings: [{ angle: 180, distance: 30, height: 40, kind: 'chimney' }],
    });
    expect(result.shaList.some(s => s.type === 'chimney')).toBe(true);
  });

  it('探头煞：侧后方高楼探出（offset+angleDiff>60°）应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 50, width: 8 }],
      buildings: [{ angle: 90, distance: 30, height: 25, offset: true }],
    });
    expect(result.shaList.some(s => s.type === 'peeping_head')).toBe(true);
  });

  it('隔角煞：斜对角墙角（angleDiff 40°-75°）应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 50, width: 8 }],
      buildings: [{ angle: 230, distance: 25, height: 18, hasCorner: true }],
    });
    expect(result.shaList.some(s => s.type === 'corner_gap')).toBe(true);
  });

  it('隔角煞：角度差<40° 不应检出隔角煞（已被尖角煞覆盖）', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 50, width: 8 }],
      buildings: [{ angle: 190, distance: 25, height: 18, hasCorner: true }],
    });
    expect(result.shaList.some(s => s.type === 'corner_gap')).toBe(false);
  });

  it('高压逼近煞：紧邻超高楼（height>50+distance<15）应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 50, width: 8 }],
      buildings: [{ angle: 180, distance: 10, height: 60 }],
    });
    expect(result.shaList.some(s => s.type === 'lonely_tall')).toBe(true);
  });

  it('孤峰煞：有道路但无建筑应检出', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 100, width: 8 }],
      buildings: [],
    });
    expect(result.shaList.some(s => s.type === 'independent_peak')).toBe(true);
  });
});

describe('assessExternalSha 周边环境检测明细（envFindings）', () => {
  it('envFindings 应包含全部道路/建筑要素（含方位/距离/类型）', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [
        { angle: 180, type: 'straight', distance: 130, width: 15 },
        { angle: 90, type: 'curved', distance: 60, width: 8, kind: 'water' },
      ],
      buildings: [
        { angle: 200, distance: 30, height: 20, hasCorner: true },
        { angle: 45, distance: 80, height: 12, kind: 'residential' },
      ],
    });
    expect(result.envFindings).toHaveLength(4);
    const road = result.envFindings[0];
    expect(road.category).toBe('road');
    expect(road.label).toBe('直路');
    expect(road.direction).toBe(180);
    expect(road.distance).toBe(130);
    expect(road.width).toBe(15);
    const water = result.envFindings[1];
    expect(water.label).toBe('水流');
    const corner = result.envFindings[2];
    expect(corner.category).toBe('building');
    expect(corner.label).toBe('尖角建筑');
    expect(corner.height).toBe(20);
    const plain = result.envFindings[3];
    expect(plain.label).toBe('建筑');
  });

  it('触发煞判定的要素应标注命中煞名，未触发为 undefined', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 180, type: 'straight', distance: 20, width: 15 }], // 正前 20m 直路 → 路冲
      buildings: [{ angle: 45, distance: 120, height: 15 }], // 远角建筑 → 无煞
    });
    expect(result.shaList.some(s => s.type === 'road_rush')).toBe(true);
    const roadFinding = result.envFindings.find(f => f.category === 'road');
    expect(roadFinding?.shaHit).toContain('路冲煞');
    const bldFinding = result.envFindings.find(f => f.category === 'building');
    expect(bldFinding?.shaHit).toBeUndefined();
  });

  it('无人流数据时 trafficZonesSource=theoretical 且 reason 明示理论默认', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 100, width: 8 }],
      buildings: [{ angle: 180, distance: 30, height: 20 }],
    });
    expect(result.trafficZonesSource).toBe('theoretical');
    expect(result.trafficZones[0].reason).toContain('理论默认');
  });

  it('有人流数据时 trafficZonesSource=measured 且 reason 标注实测', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 100, width: 8 }],
      buildings: [{ angle: 180, distance: 30, height: 20 }],
      trafficFlow: [{ angle: 180, volume: 'high' }],
    });
    expect(result.trafficZonesSource).toBe('measured');
    expect(result.trafficZones[0].score).toBe(90);
    expect(result.trafficZones[0].reason).toContain('实测');
  });

  it('独立峰煞（无建筑）不误标到具体道路要素上', () => {
    const { result } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 90, type: 'curved', distance: 100, width: 8 }],
      buildings: [],
    });
    expect(result.shaList.some(s => s.type === 'independent_peak')).toBe(true);
    expect(result.envFindings.every(f => f.shaHit === undefined)).toBe(true);
  });
});

describe('assessExternalSha manualShas 距离有效性（R8-3 n4a）', () => {
  // 用户实测问题回归：706065m 外割脚煞纯属数据错误，应拒识、0 扣分、0 3D 标记并提示无实际影响
  it('706065m 割脚煞：超远距离拒识、0 扣分、0 3D 标记、提示无实际影响', () => {
    const { result, shaMarkers3D } = assessExternalSha({
      ...BASE,
      manualShas: [{ type: 'cut_foot', direction: 180, distance: 706065 }],
    });
    expect(result.shaList.some(s => s.type === 'cut_foot')).toBe(false);
    expect(result.shaList).toHaveLength(0);
    expect(shaMarkers3D).toHaveLength(0);
    expect(result.totalShaScore).toBe(0);
    const note = result.recommendations.find(r => r.includes('割脚煞'));
    expect(note).toBeDefined();
    expect(note).toContain('706065m');
    expect(note).toContain('无实际影响');
  });

  // 各煞型有效影响距离边界：distance=maxDist 接受、maxDist+1 拒识
  const BOUNDARY_CASES: [string, number][] = [
    ['cut_foot', 15], ['lonely_tall', 15], ['spear', 30],
    ['wall_blade', 40], ['corner_gap', 40], ['overpass', 45],
    ['heart_pierce', 50], ['fire_shape', 50], ['peeping_head', 50],
    ['sharp_corner', 55], ['chimney', 60], ['sky_cut', 65],
    ['sickle', 80], ['reverse_bow', 110], ['road_rush', 150],
  ];
  it.each(BOUNDARY_CASES)('%s 距离=有效边界 %im 应计入扣分', (type, maxDist) => {
    const { result } = assessExternalSha({
      ...BASE,
      manualShas: [{ type, direction: 180, distance: maxDist }],
    });
    expect(result.shaList.some(s => s.type === type)).toBe(true);
    expect(result.recommendations.some(r => r.includes('无实际影响'))).toBe(false);
  });
  it.each(BOUNDARY_CASES)('%s 距离=%im 超限 1m 应拒识且提示无实际影响', (type, maxDist) => {
    const { result, shaMarkers3D } = assessExternalSha({
      ...BASE,
      manualShas: [{ type, direction: 180, distance: maxDist + 1 }],
    });
    expect(result.shaList.some(s => s.type === type)).toBe(false);
    expect(shaMarkers3D).toHaveLength(0);
    expect(result.recommendations.some(r => r.includes('无实际影响'))).toBe(true);
  });

  it('无效距离（NaN/0/负数）应拒识并提示距离无效', () => {
    for (const d of [NaN, 0, -5]) {
      const { result } = assessExternalSha({
        ...BASE,
        manualShas: [{ type: 'cut_foot', direction: 180, distance: d }],
      });
      expect(result.shaList, `distance=${d}`).toHaveLength(0);
      expect(result.recommendations.some(r => r.includes('距离无效'))).toBe(true);
    }
  });

  it('几何检测路径拒识无效距离（distance=0 道路不误判 road_rush/cut_foot，且回退 none）', () => {
    // 若入口未过滤：distance=0 道路会通过 road.distance<150 误判 road_rush（score -25）与割脚煞
    const { result, shaMarkers3D } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 180, type: 'straight', distance: 0, width: 12 }],
      buildings: [],
    });
    expect(result.shaList.some(s => s.type === 'road_rush')).toBe(false);
    expect(result.shaList.some(s => s.type === 'cut_foot')).toBe(false);
    expect(result.shaList).toHaveLength(0);
    expect(shaMarkers3D).toHaveLength(0);
    expect(result.totalShaScore).toBe(0);
    // 过滤后要素为 0 → 数据质量回退为 none（异常要素不当可信输入）
    expect(result.dataQuality).toBe('none');
  });

  it.each([NaN, 0, -5])("几何检测路径拒识 distance=%s 的 roads/buildings", (d) => {
    const { result, shaMarkers3D } = assessExternalSha({
      ...BASE,
      roads: [{ angle: 180, type: 'straight', distance: d as number, width: 12 }],
      buildings: [{ angle: 200, distance: d as number, height: 20, hasCorner: true }],
    });
    expect(result.shaList).toHaveLength(0);
    expect(shaMarkers3D).toHaveLength(0);
    expect(result.dataQuality).toBe('none');
  });

  it('有效距离手工标注正常计入扣分（割脚煞 5m）+ 3D 标记按朝向定位', () => {
    const { result, shaMarkers3D } = assessExternalSha({
      ...BASE,
      manualShas: [{ type: 'cut_foot', direction: 180, distance: 5 }],
    });
    expect(result.shaList.some(s => s.type === 'cut_foot')).toBe(true);
    expect(result.shaList[0].description).toContain('5m 处割脚煞');
    expect(result.totalShaScore).toBeLessThan(0);
    expect(shaMarkers3D).toHaveLength(1);
    // facing=180（朝南）：x=sin(180°)*5≈0，z=-cos(180°)*5=5
    expect(shaMarkers3D[0].position3D[0]).toBeCloseTo(0, 5);
    expect(shaMarkers3D[0].position3D[2]).toBeCloseTo(5, 5);
  });

  it('3D 标记距离钳制到 120m（road_rush 150m 有效但标记不飞出场景）', () => {
    const { result, shaMarkers3D } = assessExternalSha({
      ...BASE,
      manualShas: [{ type: 'road_rush', direction: 90, distance: 150 }],
    });
    expect(result.shaList.some(s => s.type === 'road_rush')).toBe(true);
    expect(shaMarkers3D).toHaveLength(1);
    expect(shaMarkers3D[0].position3D[2]).toBeCloseTo(120, 5);
  });

  it('independent_peak（无距离概念）不受距离校验影响', () => {
    const { result } = assessExternalSha({
      ...BASE,
      manualShas: [{ type: 'independent_peak', direction: 0, distance: 50 }],
    });
    expect(result.shaList.some(s => s.type === 'independent_peak')).toBe(true);
  });

  it('未知煞型被静默忽略不扣分', () => {
    const { result } = assessExternalSha({
      ...BASE,
      manualShas: [{ type: 'unknown_sha', direction: 0, distance: 10 }],
    });
    expect(result.shaList).toHaveLength(0);
  });

  it('有效+超限混合：仅有效者计分，超限者提示无实际影响', () => {
    const { result } = assessExternalSha({
      ...BASE,
      manualShas: [
        { type: 'spear', direction: 180, distance: 10 },
        { type: 'cut_foot', direction: 180, distance: 706065 },
      ],
    });
    expect(result.shaList.some(s => s.type === 'spear')).toBe(true);
    expect(result.shaList.some(s => s.type === 'cut_foot')).toBe(false);
    expect(result.recommendations.some(r => r.includes('无实际影响'))).toBe(true);
  });
});

describe('StoreShaDrawLayer 绘制工具 17 类映射（R8-3 n4b）', () => {
  it('SHA_TOOL_ORDER 恰好 17 类且无重复', () => {
    expect(SHA_TOOL_ORDER).toHaveLength(17);
    expect(new Set(SHA_TOOL_ORDER).size).toBe(17);
  });

  it('KIND_TO_SHA_TYPE 16 键映射（energy_boost 吉位除外）且 pole→spear、sharp_top→fire_shape', () => {
    expect(Object.keys(KIND_TO_SHA_TYPE)).toHaveLength(16);
    expect(KIND_TO_SHA_TYPE.pole).toBe('spear');
    expect(KIND_TO_SHA_TYPE.sharp_top).toBe('fire_shape');
    expect(KIND_TO_SHA_TYPE.water).toBe('cut_foot');
    expect(KIND_TO_SHA_TYPE.mountain).toBe('independent_peak');
    expect(KIND_TO_SHA_TYPE.building).toBe('lonely_tall');
    expect(KIND_TO_SHA_TYPE.energy_boost).toBeUndefined();
  });

  it('featureShaContext：point 特征返回方位/距离（南向 15m 水体 → 割脚煞）', () => {
    const f: ShaFeature = { id: 'w1', kind: 'water', geom: 'point', coords: [[39.9 - 15 / 111320, 116.4]] };
    const ctx = featureShaContext(f, [39.9, 116.4]);
    expect(ctx).not.toBeNull();
    expect(ctx!.type).toBe('cut_foot');
    expect(ctx!.distance).toBe(15);
    expect(Math.abs(ctx!.direction - 180)).toBeLessThan(2);
  });

  it('featureShaContext：折线取最近边距离（北向 30m 道路 → 路冲煞）', () => {
    const f: ShaFeature = {
      id: 'r1', kind: 'road', geom: 'line',
      coords: [[39.9 + 30 / 111320, 116.4], [39.9 + 30 / 111320, 116.401]],
    };
    const ctx = featureShaContext(f, [39.9, 116.4]);
    expect(ctx!.type).toBe('road_rush');
    expect(ctx!.distance).toBe(30);
    expect(Math.abs(ctx!.direction - 0)).toBeLessThan(2);
  });

  it('featureShaContext：energy_boost 吉位返回 null 不参与扣分', () => {
    const f: ShaFeature = { id: 'e1', kind: 'energy_boost', geom: 'point', coords: [[39.9, 116.4]] };
    expect(featureShaContext(f, [39.9, 116.4])).toBeNull();
  });

  it('超远绘制特征（~706km）经 featureShaContext→assessExternalSha 全链路被拒识', () => {
    // 用户在 706km 外画了"水体"割脚煞（数据/操作错误）：绘制层算出真实距离 → 引擎拒识并提示无实际影响
    const f: ShaFeature = { id: 'far1', kind: 'water', geom: 'point', coords: [[39.9 + 706065 / 111320, 116.4]] };
    const ctx = featureShaContext(f, [39.9, 116.4]);
    expect(ctx!.type).toBe('cut_foot');
    expect(ctx!.distance).toBeGreaterThan(700000);
    const { result } = assessExternalSha({ ...BASE, manualShas: [ctx!] });
    expect(result.shaList).toHaveLength(0);
    expect(result.recommendations.some(r => r.includes('无实际影响'))).toBe(true);
  });
});
