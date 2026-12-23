import { describe, it, expect } from 'vitest';
import { analyzeXingjiaEnvirons } from '../../src/engine/fengshui/yang/xingjia_environs';
import type { TerrainFeatureSummary, BuildingFeature, RoadFeature } from '../../src/engine/fengshui/osm_types';

// ═══════════════════════════════════════
// 几何构造工具（以宅为原点按方位角/距离生成 OSM 要素）
// ═══════════════════════════════════════

const CENTER: [number, number] = [30.0, 110.0];
const M_PER_LAT = 110540;
const M_PER_LNG = 111320 * Math.cos(CENTER[0] * Math.PI / 180);

/** 按方位角（0=北顺时针）与距离（米）生成坐标 */
function at(bearingDeg: number, meters: number): [number, number] {
  const rad = bearingDeg * Math.PI / 180;
  return [
    CENTER[0] + Math.cos(rad) * meters / M_PER_LAT,
    CENTER[1] + Math.sin(rad) * meters / M_PER_LNG,
  ];
}

/** 构造建筑（coordinates 给两个近重合点 → 近似半径按下限 5m 计） */
function mkBuilding(id: string, bearingDeg: number, meters: number, height?: number): BuildingFeature {
  const c = at(bearingDeg, meters);
  return {
    id, name: id, buildingType: 'residential',
    center: c,
    coordinates: [c, [c[0] + 1e-7, c[1] + 1e-7]],
    distance: meters,
    height,
  };
}

function mkGeo(buildings: BuildingFeature[], roads: RoadFeature[] = []): TerrainFeatureSummary {
  return {
    center: CENTER, radius: 1000,
    roads, waterBodies: [], railways: [], buildings, towers: [], greenspaces: [],
    source: 'offline',
  };
}

/** 直冲宅的路（从北 500m 直线逼近至 50m） */
function rushingRoad(): RoadFeature {
  return {
    id: 'road-rush', name: '测试直路', highway: 'residential',
    coordinates: [at(0, 500), at(0, 300), at(0, 50)],
    distance: 50,
    boundingBox: [29.99, 109.99, 30.01, 110.01],
  };
}

// 朝向固定为南（180°）：朱雀=南、玄武=北、青龙=东、白虎=西
const FACING = 180;

describe('analyzeXingjiaEnvirons 四兽格局', () => {
  it('数据不足（<3 栋建筑）时 dataSufficient=false 并提示实地勘察', () => {
    const r = analyzeXingjiaEnvirons(mkGeo([mkBuilding('b1', 90, 100, 12)]), CENTER, FACING);
    expect(r.dataSufficient).toBe(false);
    expect(r.conclusions.some(c => c.includes('数据不足'))).toBe(true);
  });

  it('四兽扇区归属正确：东=青龙、西=白虎、北=玄武、南=朱雀', () => {
    const r = analyzeXingjiaEnvirons(mkGeo([
      mkBuilding('east', 90, 100, 12),
      mkBuilding('west', 270, 100, 12),
      mkBuilding('north', 0, 100, 20),
      mkBuilding('south', 180, 200, 10),
    ]), CENTER, FACING);
    expect(r.beasts.qinglong.present).toBe(true);
    expect(r.beasts.baihu.present).toBe(true);
    expect(r.beasts.xuanwu.present).toBe(true);
    expect(r.beasts.zhuque.present).toBe(true);
    expect(r.beasts.qinglong.buildingCount).toBe(1);
    // 玄武高楼有靠（≥15m 且 <150m）
    expect(r.features).toContain('house_back_mountain');
    // 三兽齐备 → 围合感
    expect(r.features).toContain('enclosed_feeling');
  });

  it('玄武空陷：宅后无建筑 → sha_back_empty', () => {
    const r = analyzeXingjiaEnvirons(mkGeo([
      mkBuilding('east', 90, 100, 12),
      mkBuilding('west', 270, 100, 12),
      mkBuilding('south', 180, 200, 10),
    ]), CENTER, FACING);
    expect(r.beasts.xuanwu.present).toBe(false);
    expect(r.features).toContain('sha_back_empty');
  });

  it('逼虎：白虎方建筑 <20m 且 ≥18m 高 → tiger_sand_raised', () => {
    const r = analyzeXingjiaEnvirons(mkGeo([
      mkBuilding('tiger', 270, 15, 25),
      mkBuilding('east', 90, 100, 12),
      mkBuilding('north', 0, 100, 12),
    ]), CENTER, FACING);
    expect(r.features).toContain('tiger_sand_raised');
  });

  it('虎强龙弱：白虎明显高于青龙 → tiger_longer_dragon', () => {
    const r = analyzeXingjiaEnvirons(mkGeo([
      mkBuilding('tiger', 270, 100, 45),
      mkBuilding('dragon', 90, 100, 10),
      mkBuilding('north', 0, 100, 12),
    ]), CENTER, FACING);
    expect(r.features).toContain('tiger_longer_dragon');
  });
});

describe('analyzeXingjiaEnvirons 五败', () => {
  it('断：四兽缺位（青龙/白虎/玄武任一缺）→ detected', () => {
    const r = analyzeXingjiaEnvirons(mkGeo([
      mkBuilding('east', 90, 100, 12),
      mkBuilding('south1', 180, 200, 10),
      mkBuilding('south2', 175, 210, 10),
    ]), CENTER, FACING);
    const duan = r.wubai.find(w => w.name === '断')!;
    expect(duan.status).toBe('detected');
    expect(duan.description).toContain('缺位');
    // 五败检出时产出 xingjia_wubai 标注（C3）
    const anno = r.annotations.find(a => a.termId === 'xingjia_wubai');
    expect(anno).toBeDefined();
    expect(anno!.tone).toBe('inauspicious');
    expect(anno!.label).toContain('断');
  });

  it('五败全 ok/manual_check 时不产出 xingjia_wubai 标注', () => {
    const r = analyzeXingjiaEnvirons(mkGeo([
      mkBuilding('east', 90, 100, 12),
      mkBuilding('west', 270, 100, 12),
      mkBuilding('north', 0, 100, 12),
    ]), CENTER, FACING);
    expect(r.wubai.every(w => w.status !== 'detected')).toBe(true);
    expect(r.annotations.every(a => a.termId !== 'xingjia_wubai')).toBe(true);
  });

  it('破/伤/害恒为 manual_check（建筑残破度无法自动判定）', () => {
    const r = analyzeXingjiaEnvirons(mkGeo([]), CENTER, FACING);
    for (const name of ['破', '伤', '害'] as const) {
      expect(r.wubai.find(w => w.name === name)!.status).toBe('manual_check');
    }
  });
});

describe('analyzeXingjiaEnvirons 天斩煞', () => {
  it('前方两高楼窄缝正对宅 → 检出并产出 sha_tianzhan 标注', () => {
    // 朝南前方 175°/185° 各 100m 两栋 20m 高楼：
    // 质心间距 ≈ 2·100·sin(5°) ≈ 17.4m，近似半径 5m×2 → 缝隙 ≈ 7.4m ∈ [2,20]
    const r = analyzeXingjiaEnvirons(mkGeo([
      mkBuilding('t1', 175, 100, 20),
      mkBuilding('t2', 185, 100, 20),
      mkBuilding('north', 0, 100, 12),
    ]), CENTER, FACING);
    expect(r.tianzhan).not.toBeNull();
    expect(r.tianzhan!.detected).toBe(true);
    expect(r.tianzhan!.gapWidth).toBeGreaterThanOrEqual(2);
    expect(r.tianzhan!.gapWidth).toBeLessThanOrEqual(20);
    expect(r.features).toContain('sky_cutting_sha');
    const anno = r.annotations.find(a => a.termId === 'sha_tianzhan');
    expect(anno).toBeDefined();
    expect(anno!.tone).toBe('inauspicious');
  });

  it('低层建筑（<15m）不误报天斩', () => {
    const r = analyzeXingjiaEnvirons(mkGeo([
      mkBuilding('t1', 175, 100, 8),
      mkBuilding('t2', 185, 100, 8),
      mkBuilding('north', 0, 100, 12),
    ]), CENTER, FACING);
    expect(r.tianzhan).toBeNull();
    expect(r.features).not.toContain('sky_cutting_sha');
  });
});

describe('analyzeXingjiaEnvirons 路冲', () => {
  it('直路冲宅 → roadSha 检出 luchong 并产出 sha_luchong 标注', () => {
    const r = analyzeXingjiaEnvirons(mkGeo([
      mkBuilding('east', 90, 100, 12),
      mkBuilding('west', 270, 100, 12),
      mkBuilding('south', 180, 200, 10),
    ], [rushingRoad()]), CENTER, FACING);
    expect(r.roadSha.roadShaList.some(s => s.shaType === 'luchong')).toBe(true);
    const anno = r.annotations.find(a => a.termId === 'sha_luchong');
    expect(anno).toBeDefined();
    expect(anno!.label).toBe('路冲煞');
    // W9：路冲推 road_rush/sha_road_rush，不误推反弓词
    expect(r.features).toContain('road_rush');
    expect(r.features).toContain('sha_road_rush');
    expect(r.features).not.toContain('reverse_bow_water');
  });

  it('无路时 roadSha 列表为空且无冲煞标注', () => {
    const r = analyzeXingjiaEnvirons(mkGeo([
      mkBuilding('east', 90, 100, 12),
      mkBuilding('west', 270, 100, 12),
      mkBuilding('north', 0, 100, 12),
    ]), CENTER, FACING);
    expect(r.roadSha.roadShaList).toHaveLength(0);
    expect(r.annotations.every(a => a.termId !== 'sha_luchong' && a.termId !== 'sha_fangong')).toBe(true);
    expect(r.features).not.toContain('road_rush');
    expect(r.features).not.toContain('reverse_bow_water');
  });
});

describe('analyzeXingjiaEnvirons 四兽整体格局标注（C3）', () => {
  it('数据充足时产出 xingjia_sibeast 总纲标注与 per-beast 扇区标注', () => {
    const r = analyzeXingjiaEnvirons(mkGeo([
      mkBuilding('east', 90, 100, 12),
      mkBuilding('west', 270, 100, 12),
      mkBuilding('north', 0, 100, 20),
    ]), CENTER, FACING);
    const overall = r.annotations.find(a => a.termId === 'xingjia_sibeast');
    expect(overall).toBeDefined();
    expect(overall!.tone).toBe('auspicious'); // 龙虎武三兽齐备
    expect(overall!.label).toContain('3/3');
    for (const beast of ['qinglong', 'baihu', 'zhuque', 'xuanwu']) {
      expect(r.annotations.some(a => a.termId === `xingjia_${beast}`)).toBe(true);
    }
  });

  it('数据不足时不产出 xingjia_sibeast 总纲标注', () => {
    const r = analyzeXingjiaEnvirons(mkGeo([mkBuilding('b1', 90, 100, 12)]), CENTER, FACING);
    expect(r.annotations.every(a => a.termId !== 'xingjia_sibeast')).toBe(true);
  });
});
