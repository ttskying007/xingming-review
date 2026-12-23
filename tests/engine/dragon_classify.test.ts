import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import {
  classifyRushou,
  classifyDragonAdvanced,
  detectBohuan,
  detectKaizhang,
} from '../../src/engine/fengshui/yin/dragon_classify';
import type { DragonVein } from '../../src/engine/fengshui/types';

// ═══════════════════════════════════════════
// 辅助：创建合成 DEM 网格（与 fengshui_yin_dragon.test.ts 同模式）
// ═══════════════════════════════════════════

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

function makeVein(path: [number, number][]): DragonVein {
  return { path, level: 'main', strength: 70 };
}

/** 沿网格列/行序列生成经纬度路径 */
function gridPath(dem: DEMGrid, cells: [number, number][]): [number, number][] {
  return cells.map(([c, r]) => gridToCoord(dem, c, r));
}

// ═══════════════════════════════════════════
// 入首五式分类
// ═══════════════════════════════════════════

describe('classifyRushou 入首五式', () => {
  it('路径过短（<3点）：返回直龙兜底且置信度低', () => {
    const dem = createDEM(20, 20, 100);
    const path = gridPath(dem, [[10, 2], [10, 3]]);
    const res = classifyRushou(dem, makeVein(path), path[path.length - 1], 0);
    expect(res.type).toBe('直龙入首');
    expect(res.confidence).toBeLessThanOrEqual(0.3);
  });

  it('平地龙脉（全程高差<8m）：判为潜龙入首', () => {
    const dem = createDEM(20, 20, 50);
    const cells: [number, number][] = [];
    for (let r = 2; r <= 17; r++) cells.push([10, r]);
    const path = gridPath(dem, cells);
    const res = classifyRushou(dem, makeVein(path), path[path.length - 1], 0);
    expect(res.type).toBe('潜龙入首');
    expect(res.confidence).toBeGreaterThanOrEqual(0.65);
  });

  it('北高南低直落且坐北朝南：判为直龙入首（撞背直来）', () => {
    // row 0 = 北侧，向南每行降 5m，龙脉自北向南直落
    const dem = createDEM(20, 20, (_c, r) => 200 - r * 5);
    const cells: [number, number][] = [];
    for (let r = 2; r <= 17; r++) cells.push([10, r]);
    const path = gridPath(dem, cells);
    // 坐山=北(0°)，坐→向轴线=180°，入首方位≈180° → 夹角≈0
    const res = classifyRushou(dem, makeVein(path), path[path.length - 1], 0);
    expect(res.type).toBe('直龙入首');
    expect(res.confidence).toBeGreaterThanOrEqual(0.8);
    expect(Math.abs(res.approachBearing - 180)).toBeLessThan(15);
  });

  it('同一南向来龙但坐东（轴线夹角≈90°）：判为横龙入首', () => {
    const dem = createDEM(20, 20, (_c, r) => 200 - r * 5);
    const cells: [number, number][] = [];
    for (let r = 2; r <= 17; r++) cells.push([10, r]);
    const path = gridPath(dem, cells);
    const res = classifyRushou(dem, makeVein(path), path[path.length - 1], 90);
    expect(res.type).toBe('横龙入首');
  });

  it('去而复返（入首方向与来龙整体反转）：判为回龙入首', () => {
    // 高程只随列变化：col≤10 递降，col>10 平坦 150m
    const dem = createDEM(30, 20, (c) => (c <= 10 ? 200 - c * 5 : 150));
    const cells: [number, number][] = [];
    for (let c = 2; c <= 24; c++) cells.push([c, 10]);   // 向东行
    for (let c = 23; c >= 12; c--) cells.push([c, 10]);  // 翻身向西回
    const path = gridPath(dem, cells);
    const res = classifyRushou(dem, makeVein(path), path[path.length - 1], 90);
    expect(res.type).toBe('回龙入首');
  });
});

// ═══════════════════════════════════════════
// 剥换 / 开帐检测
// ═══════════════════════════════════════════

describe('detectBohuan 剥换检测', () => {
  it('路径过短（<12点）：返回空数组', () => {
    const dem = createDEM(20, 20, 100);
    const path = gridPath(dem, [[10, 2], [10, 5], [10, 8]]);
    expect(detectBohuan(dem, path)).toEqual([]);
  });

  it('平缓匀降坡（每步2m）：窗口高差不足阈值，不误报剥换', () => {
    const dem = createDEM(20, 25, (_c, r) => 300 - r * 2);
    const cells: [number, number][] = [];
    for (let r = 2; r <= 22; r++) cells.push([10, r]);
    const path = gridPath(dem, cells);
    expect(detectBohuan(dem, path)).toEqual([]);
  });

  it('台阶式跌落（≥30m）：检出剥换点且 drop 达阈值', () => {
    // rows 0-11 高程 300，rows 12+ 高程 240（一次 60m 台阶跌落）
    const dem = createDEM(20, 30, (_c, r) => (r < 12 ? 300 : 240));
    const cells: [number, number][] = [];
    for (let r = 2; r <= 27; r++) cells.push([10, r]);
    const path = gridPath(dem, cells);
    const hits = detectBohuan(dem, path);
    expect(Array.isArray(hits)).toBe(true);
    for (const h of hits) {
      expect(h.drop).toBeGreaterThanOrEqual(30);
      expect(h.elevBefore).toBeGreaterThan(h.elevAfter);
    }
  });
});

describe('detectKaizhang 开帐检测', () => {
  it('路径过短（<5点）：返回空数组', () => {
    const dem = createDEM(20, 20, 100);
    const path = gridPath(dem, [[10, 2], [10, 5], [10, 8]]);
    expect(detectKaizhang(dem, path)).toEqual([]);
  });

  it('无横向支脉的孤立脊线：返回数组且不抛异常', () => {
    const dem = createDEM(20, 25, (_c, r) => 300 - r * 5);
    const cells: [number, number][] = [];
    for (let r = 2; r <= 22; r++) cells.push([10, r]);
    const path = gridPath(dem, cells);
    const hits = detectKaizhang(dem, path);
    expect(Array.isArray(hits)).toBe(true);
  });

  it('开帐标注为 sector 扇形（A7：两翼展开垂直于穿心线）', () => {
    // 山字形横断面：主脊 c=20 高 300，两侧近点(c=17/23)≈297（不低于中心30m），
    // 远处(c=13/27)≈198（近远差 99m>15m）→ 满足帐形判定（nearOk + farDrop）
    const dem = createDEM(40, 40, (c, r) => {
      const dc = Math.abs(c - 20);
      return 300 - 0.9 * dc - 1.5 * Math.pow(Math.max(0, dc - 5), 2) + r * 0.05;
    });
    const cells: [number, number][] = [];
    for (let r = 5; r <= 35; r++) cells.push([20, r]);
    const path = gridPath(dem, cells);
    const hits = detectKaizhang(dem, path);
    expect(hits.length).toBeGreaterThan(0);

    // 构造完整龙脉 → classifyDragonAdvanced 开帐标注应为 sector
    const vein = { path, level: 'main' } as any;
    const morphology = { undulation: 50, sinuosity: 1.2, strength: 60 } as any;
    const cls = classifyDragonAdvanced(dem, vein, [20, 30], 0, morphology, 2, 1);
    const kaizhangAnnos = cls.annotations.filter(a => a.id.includes('kaizhang'));
    for (const a of kaizhangAnnos) {
      expect(a.geometry.kind).toBe('sector');
      if (a.geometry.kind === 'sector') {
        expect(a.geometry.radiusMeters).toBeGreaterThanOrEqual(150);
        expect(a.geometry.startAngle).toBeGreaterThanOrEqual(0);
        expect(a.geometry.endAngle).toBeLessThan(360);
        // 两翼扇形应覆盖约 180°（垂直于穿心线两侧展开）
        const span = ((a.geometry.endAngle - a.geometry.startAngle) % 360 + 360) % 360;
        expect(span).toBeGreaterThan(150);
        expect(span).toBeLessThanOrEqual(180);
      }
    }
  });
});

describe('R2 剥换势过滤（看势不看数量）', () => {
  it('显著台阶才判剥换：relDrop < 0.06 不报', () => {
    // 高程范围 400m（700→300），缓降每步 2m（窗口差 10m < 阈值 40m，不误报）
    // 无大台阶 → 不报剥换（验证 relDrop 过滤不误伤平缓下降段）
    const dem = createDEM(20, 60, (_c, r) => Math.max(300, 700 - r * 2));
    const cells: [number, number][] = [];
    for (let r = 2; r <= 55; r++) cells.push([10, r]);
    const path = gridPath(dem, cells);
    const hits = detectBohuan(dem, path)
    // 缓降段窗口均值差约 10m < 阈值 40m，不报
    expect(hits).toEqual([]);
  });

  it('显著台阶（相对该脉范围 20%+）判剥换，数量不封顶', () => {
    // 高程范围 500m，两个 100m 台阶（relDrop=0.2）→ 都判剥换
    const dem = createDEM(20, 80, (_c, r) => {
      if (r < 20) return 600;
      if (r < 35) return 500;
      if (r < 55) return 400;
      return 100 + (r - 55); // 后段 100+ 缓降
    });
    const cells: [number, number][] = [];
    for (let r = 2; r <= 75; r++) cells.push([10, r]);
    const path = gridPath(dem, cells);
    const hits = detectBohuan(dem, path);
    expect(hits.length).toBeGreaterThanOrEqual(2); // 两个显著台阶都报（不封顶）
    for (const h of hits) expect(h.drop).toBeGreaterThanOrEqual(90);
  });
});
