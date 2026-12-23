/**
 * 点穴外煞识别深度优化专项测试（Task 4）
 *
 * 覆盖五项新增外煞检测：
 * 1. 穿心煞：道路近 90° 垂直穿过穴场前明堂（<100m）
 * 2. 天斩煞：两崖壁/高楼夹缝正对穴场（DEM 横向剖面"高-低-高"）
 * 3. 凹风/风口：8 方位 ≥2 个方位连续低洼缺口 → 藏风不足
 * 4. 路冲分级：<50m 重 / 50-150m 中 / 150-300m 轻
 * 5. 向校验：preciseFacing 与龙脉入首方向夹角 >45° → 向不合龙
 *
 * 输出统一：结构化 shaDetected 数组 + pitfalls 文本同步
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { coordToGrid, getElevation } from '../../src/engine/fengshui/yin/terrain';
import type { DragonVein, XuePoint } from '../../src/engine/fengshui/types';
import type { OSMRoad } from '../../src/engine/fengshui/dem_client';
import {
  detectChuanxinSha,
  detectTianzhanSha,
  detectAoFeng,
  validateFacingWithDragon,
  scoreRoadSha,
  evaluateXuePoint,
  type ShaDetected,
} from '../../src/engine/fengshui/yin/point_selection';

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number) = 100,
  resolution: number = 30,
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width,
    height,
    data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
  };
}

/** 40×40、30m 分辨率 DEM，穴点取网格中心 (20,20) */
function centerDEM(fill?: (col: number, row: number) => number, res: number = 30): { dem: DEMGrid; xueLat: number; xueLng: number } {
  const dem = createDEM(40, 40, fill ?? 140, res);
  const [c, r] = [20, 20];
  const [lat, lng] = [39.0 + r * dem.resolution / 110540, 116.0 + c * dem.resolution / 111320];
  return { dem, xueLat: lat, xueLng: lng };
}

const METERS_LAT = 110540;
const lngPerMeter = (lat: number) => 111320 * Math.cos(lat * Math.PI / 180);

/** 与 gridToCoord 精确一致的网格坐标换算（40×40、30m、bbox 原点 116/39）：
 *  lat(r) 随 r 增大而减小（向南），lng(c) 随 c 增大而增大（向东）。 */
const DEM_RES = 30, DEM_W = 40, DEM_H = 40;
const MIN_LAT = 39.0, MIN_LNG = 116.0;
const MAX_LAT = MIN_LAT + DEM_H * DEM_RES / METERS_LAT;
const MAX_LNG = MIN_LNG + DEM_W * DEM_RES / 111320;
const latOf = (r: number) => MAX_LAT - (r / (DEM_H - 1)) * (MAX_LAT - MIN_LAT);
const lngOf = (c: number) => MIN_LNG + (c / (DEM_W - 1)) * (MAX_LNG - MIN_LNG);

/** 中心 DEM（40×40、30m、穴点网格(20,20)）的穴点地理坐标——fill 回调内不可引用解构出的 xueLat（TDZ） */
const XUE_LAT = latOf(20);
const XUE_LNG = lngOf(20);

// ═══════════════════════════════════════════
// 1. 穿心煞：明堂前垂直道路
// ═══════════════════════════════════════════

describe('detectChuanxinSha（穿心煞）', () => {
  it('东西向道路垂直穿过穴南（明堂）60m 处 → 命中穿心', () => {
    const { dem, xueLat, xueLng } = centerDEM();
    const roadLat = xueLat - 60 / METERS_LAT;
    const halfSpan = 300 / lngPerMeter(xueLat);
    const coordinates: [number, number][] = [];
    for (let i = 0; i <= 10; i++) {
      coordinates.push([roadLat, xueLng - halfSpan + (2 * halfSpan) * (i / 10)]);
    }
    const road: OSMRoad = { name: '横穿路', type: 'residential', distance: 60, coordinates };
    const sha = detectChuanxinSha(dem, [xueLat, xueLng], 180, [road]);
    expect(sha).not.toBeNull();
    expect(sha!.type).toBe('chuanxin');
    expect(sha!.severity).toBe('high');
    expect(sha!.distance).toBeLessThan(100);
  });

  it('道路横向穿过但距穴 ≥100m → 不命中', () => {
    const { dem, xueLat, xueLng } = centerDEM();
    const roadLat = xueLat - 150 / METERS_LAT; // 150m 外
    const coordinates: [number, number][] = [
      [roadLat, xueLng - 0.003],
      [roadLat, xueLng + 0.003],
    ];
    const road: OSMRoad = { name: '远横路', type: 'residential', distance: 150, coordinates };
    expect(detectChuanxinSha(dem, [xueLat, xueLng], 180, [road])).toBeNull();
  });

  it('南北向道路与朝向平行（非垂直穿堂）→ 不命中', () => {
    const { dem, xueLat, xueLng } = centerDEM();
    const coordinates: [number, number][] = [
      [xueLat - 100 / METERS_LAT, xueLng],
      [xueLat + 100 / METERS_LAT, xueLng],
    ];
    const road: OSMRoad = { name: '纵走路', type: 'residential', distance: 60, coordinates };
    // 南北道路与朝南朝向夹角 0°，非垂直
    expect(detectChuanxinSha(dem, [xueLat, xueLng], 180, [road])).toBeNull();
  });
});

// ═══════════════════════════════════════════
// 2. 天斩煞：双峰夹缝正对穴场
// ═══════════════════════════════════════════

describe('detectTianzhanSha（天斩煞）', () => {
  it('穴前 200m 双峰夹 20m 窄缝 → 命中天斩', () => {
    const { dem, xueLat, xueLng } = centerDEM((c, r) => {
      const dy = (latOf(r) - XUE_LAT) * METERS_LAT;
      const dx = (lngOf(c) - XUE_LNG) * lngPerMeter(XUE_LAT);
      if (Math.abs(dy + 200) > 80) return 120; // 仅穴前（朝南=dy 负向）120-280m 剖面带
      if (Math.abs(dx) < 10) return 80;        // 中间窄缝
      if (Math.abs(dx) < 45) return 320;       // 两侧双峰（高差 240m）
      return 120;
    });
    const sha = detectTianzhanSha(dem, [xueLat, xueLng], 180);
    expect(sha).not.toBeNull();
    expect(sha!.type).toBe('tianzhan');
    expect(sha!.severity).toBe('high');
    expect(sha!.distance).toBeGreaterThanOrEqual(100);
    expect(sha!.distance).toBeLessThanOrEqual(400);
  });

  it('穴前开阔（无夹峰）→ 不命中', () => {
    const { dem, xueLat, xueLng } = centerDEM((c, r) => {
      // 前方单调缓坡，无高-低-高模式
      const dy = (latOf(r) - XUE_LAT) * METERS_LAT;
      return 120 - dy * 0.05;
    });
    expect(detectTianzhanSha(dem, [xueLat, xueLng], 180)).toBeNull();
  });
});

// ═══════════════════════════════════════════
// 3. 凹风：8 方位缺口检测
// ═══════════════════════════════════════════

describe('detectAoFeng（凹风）', () => {
  it('正北+正西两方位连续低洼缺口 → 命中凹风且方向正确', () => {
    const { dem, xueLat, xueLng } = centerDEM((c, r) => {
      const dy = (latOf(r) - XUE_LAT) * METERS_LAT;
      const dx = (lngOf(c) - XUE_LNG) * lngPerMeter(XUE_LAT);
      if (dy >= 60 && dy <= 150 && Math.abs(dx) < 30) return 100;  // 正北缺口（lat 增大 = 向北）
      if (dx <= -60 && dx >= -150 && Math.abs(dy) < 30) return 100; // 正西缺口
      return 140;
    });
    const shas = detectAoFeng(dem, [xueLat, xueLng]);
    expect(shas.length).toBeGreaterThanOrEqual(2);
    const dirs = shas.map(s => s.type === 'aofeng' ? s.direction : -1);
    expect(dirs).toContain(0);   // 正北
    expect(dirs).toContain(270); // 正西
    for (const s of shas) expect(s.name).toBe('凹风');
  });

  it('四周完整无缺口 → 不命中', () => {
    const { dem, xueLat, xueLng } = centerDEM(140);
    expect(detectAoFeng(dem, [xueLat, xueLng])).toHaveLength(0);
  });
});

// ═══════════════════════════════════════════
// 4. 向校验：朝向与来龙入首夹角
// ═══════════════════════════════════════════

describe('validateFacingWithDragon（向校验）', () => {
  // 龙自北向南入首 → dragonBearing=180°，理想朝向=0°（朝北）
  const vein: DragonVein = {
    path: [[39.01, 116.0], [39.005, 116.0], [39.0, 116.0]],
    level: 'main',
    strength: 80,
  };

  it('朝向 90°（东）与理想朝向 0° 偏差 90°>45° → 命中向不合龙', () => {
    const sha = validateFacingWithDragon(90, [vein]);
    expect(sha).not.toBeNull();
    expect(sha!.type).toBe('xiangbuhe');
    expect(sha!.severity).toBe('high');
  });

  it('朝向 20° 偏差 20°≤45° → 不命中', () => {
    expect(validateFacingWithDragon(20, [vein])).toBeNull();
  });

  it('无龙脉 → 不命中', () => {
    expect(validateFacingWithDragon(90, [])).toBeNull();
  });
});

// ═══════════════════════════════════════════
// 5. 路冲分级：<50m 重 / 50-150m 中 / 150-300m 轻
// ═══════════════════════════════════════════

describe('scoreRoadSha（路冲三级分级）', () => {
  /** 从穴北 400m 沿正南直冲穴位，终点距穴 endM 米 */
  function rushRoad(endM: number): OSMRoad {
    const coordinates: [number, number][] = [];
    const n = 8;
    for (let i = 0; i < n; i++) {
      const d = 400 + (endM - 400) * (i / (n - 1));
      coordinates.push([39.0 + (20 * 30 / 110540) + d / METERS_LAT, 116.0 + 20 * 30 / 111320]);
    }
    return { name: '直冲路', type: 'residential', distance: endM, coordinates };
  }

  const coord: [number, number] = [39.0 + 20 * 30 / 110540, 116.0 + 20 * 30 / 111320];

  it('距穴 40m 直冲 → 重煞 -30（high）', () => {
    const r = scoreRoadSha(coord, [rushRoad(40)]);
    expect(r.penalty).toBe(-30);
    const sha = r.shaDetected.find(s => s.type === 'luchong')!;
    expect(sha.severity).toBe('high');
    expect(sha.distance).toBeLessThan(50);
  });

  it('距穴 100m 直冲 → 中煞 -20（medium）', () => {
    const r = scoreRoadSha(coord, [rushRoad(100)]);
    expect(r.penalty).toBe(-20);
    expect(r.shaDetected.find(s => s.type === 'luchong')!.severity).toBe('medium');
  });

  it('距穴 190m 直冲 → 轻煞 -10（low）', () => {
    const r = scoreRoadSha(coord, [rushRoad(190)]);
    expect(r.penalty).toBe(-10);
    expect(r.shaDetected.find(s => s.type === 'luchong')!.severity).toBe('low');
  });

  it('反弓道路 → fanbo 结构化输出且 penalty ≤ -30', () => {
    const { dem, xueLat, xueLng } = centerDEM();
    // 反弓：两端贴近穴、中段弓背远离（ratio ≥1.15）
    const coordinates: [number, number][] = [];
    const halfSpan = 80 / lngPerMeter(xueLat);
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      const x = -halfSpan + 2 * halfSpan * t;
      const y = (40 + 100 * Math.sin(t * Math.PI)) / METERS_LAT;
      coordinates.push([xueLat + y, xueLng + x]);
    }
    const road: OSMRoad = { name: '反弓路', type: 'residential', distance: 60, coordinates };
    const r = scoreRoadSha([xueLat, xueLng], [road]);
    expect(r.hasReverseArc).toBe(true);
    expect(r.penalty).toBeLessThanOrEqual(-30);
    expect(r.shaDetected.find(s => s.type === 'fanbo')).toBeDefined();
  });
});

// ═══════════════════════════════════════════
// 6. 集成：evaluateXuePoint 输出 shaDetected + pitfalls 同步
// ═══════════════════════════════════════════

describe('evaluateXuePoint 外煞集成', () => {
  it('路冲 + 凹风场景：shaDetected 与 pitfalls 同步输出', () => {
    const { dem, xueLat, xueLng } = centerDEM((c, r) => {
      const dy = (latOf(r) - XUE_LAT) * METERS_LAT;
      const dx = (lngOf(c) - XUE_LNG) * lngPerMeter(XUE_LAT);
      if (dy >= 60 && dy <= 150 && Math.abs(dx) < 30) return 100;  // 正北缺口
      if (dx <= -60 && dx >= -150 && Math.abs(dy) < 30) return 100; // 正西缺口
      return 140;
    });
    // 穴北 100m 直冲道路
    const rush: OSMRoad = {
      name: '直冲路', type: 'residential', distance: 100,
      coordinates: Array.from({ length: 8 }, (_, i) => {
        const d = 400 + (100 - 400) * (i / 7);
        return [xueLat + d / METERS_LAT, xueLng] as [number, number];
      }),
    };
    const xue = evaluateXuePoint(
      dem, [xueLat, xueLng], [], [], 180, undefined, undefined, '综合',
      { roads: [rush] },
    ) as XuePoint & { shaDetected?: ShaDetected[] };

    expect(xue.shaDetected).toBeDefined();
    const types = xue.shaDetected!.map(s => s.type);
    expect(types).toContain('luchong');
    expect(types).toContain('aofeng');

    const notes = (xue.pitfalls ?? []).join(';');
    expect(notes).toContain('直冲');
    expect(notes).toContain('凹缺');
  });

  it('龙脉入首不合 → 向不合龙进入 shaDetected 且记入 pitfalls', () => {
    const { dem, xueLat, xueLng } = centerDEM(140);
    const vein: DragonVein = {
      path: [[39.01, 116.0], [39.0, 116.0]],
      level: 'main', strength: 80,
    };
    const xue = evaluateXuePoint(
      dem, [xueLat, xueLng], [vein], [], 90, undefined, undefined, '综合',
    ) as XuePoint & { shaDetected?: ShaDetected[] };

    expect(xue.shaDetected!.some(s => s.type === 'xiangbuhe')).toBe(true);
    const notes = (xue.pitfalls ?? []).join(';');
    expect(notes).toContain('向不合龙');
  });
});
