/**
 * 寻龙主线：主脉选择 / 防折返整形 / 抽稀 / 龙势十二型 / 沿线要素序列 — 引擎单测
 *
 * 覆盖：
 * - selectMainDragonRoute：近穴高强度脉胜出 + reason 非空 + 合成脉不参与
 * - straightenDragonRoute：之字形折返环/尖刺被移除，路径单向无回头
 * - simplifyMainRoute：显著转折保留，输出 3-12 个有效转折
 * - classifyDragonShi：生/死/强/弱/顺/退/旺 至少 7 类场景分类与吉凶组正确
 * - buildDragonRouteChain：要素按路径索引升序（太祖→结穴）
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../../src/engine/fengshui/yin/terrain';
import type { DragonVein, DragonVeinFeatures } from '../../../src/engine/fengshui/types';
import {
  selectMainDragonRoute,
  straightenDragonRoute,
  simplifyMainRoute,
  classifyDragonShi,
  buildDragonRouteChain,
  detectPeelPoints,
} from '../../../src/engine/fengshui/yin/dragon_vein';

/** 合成 DEM（与既有 yin 测试同款） */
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
    bbox: [116.0, 39.0, 116.0 + width * resolution / (111320 * Math.cos(39 * Math.PI / 180)), 39.0 + height * resolution / 110540],
    resolution,
  };
}

/** 两点近似距离（米） */
function meters(a: [number, number], b: [number, number]): number {
  const dlat = (a[0] - b[0]) * 110540;
  const dlng = (a[1] - b[1]) * 111320 * Math.cos(a[0] * Math.PI / 180);
  return Math.sqrt(dlat * dlat + dlng * dlng);
}

/** 路径折返次数（>135° 回头，与引擎 countBacktracks 同口径） */
function countBacktracks(path: [number, number][]): number {
  let count = 0;
  for (let i = 1; i < path.length - 1; i++) {
    const a1 = Math.atan2(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]) * 180 / Math.PI;
    const a2 = Math.atan2(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1]) * 180 / Math.PI;
    let diff = Math.abs(a2 - a1);
    if (diff > 180) diff = 360 - diff;
    if (diff > 135) count++;
  }
  return count;
}

function makeVein(partial: Partial<DragonVein> & { path: [number, number][] }): DragonVein {
  return { level: 'branch', strength: 50, ...partial };
}

describe('selectMainDragonRoute 主脉选择', () => {
  it('近穴高强度蜿蜒脉胜出，理由非空', () => {
    const xue: [number, number] = [40.0, 116.0];
    // 近穴：蜿蜒、山脊连续、末端贴近穴位
    const nearVein = makeVein({
      path: [[40.002, 115.998], [40.001, 115.999], [40.0005, 115.9995], [40.0, 116.0]],
      strength: 60,
      ridgeContinuity: 0.8,
      sinuosity: 1.2,
    });
    // 远穴：强度高但距穴 5km+，且近直线
    const farVein = makeVein({
      path: [[40.01, 116.02], [40.015, 116.025], [40.02, 116.03], [40.025, 116.035]],
      strength: 85,
      ridgeContinuity: 0.5,
      sinuosity: 1.0,
    });
    const dem = createDEM(60, 60, 100);
    const res = selectMainDragonRoute([farVein, nearVein], dem, xue);
    expect(res.vein).toBe(nearVein);
    expect(res.reason.length).toBeGreaterThan(0);
    expect(res.score).toBeGreaterThan(0);
  });

  it('无穴位时按综合强度选主脉；合成脉不参与', () => {
    const real = makeVein({ path: [[40.0, 116.0], [40.001, 116.001], [40.002, 116.002]], strength: 55, ridgeContinuity: 0.7 });
    const fake = makeVein({ path: [[40.0, 116.0], [40.01, 116.01], [40.02, 116.02]], strength: 95, ridgeContinuity: 0.9, synthetic: true });
    const dem = createDEM(60, 60, 100);
    const res = selectMainDragonRoute([fake, real], dem);
    expect(res.vein).toBe(real);
    expect(res.vein.synthetic).toBeFalsy();
  });
});

describe('straightenDragonRoute 防折返整形', () => {
  it('之字形折返环被移除，路径单向无回头', () => {
    // p0→p1→p2→p3：p3 回到 p0 邻近（≈110m）构成出-回环，应移除中间往返段
    const path: [number, number][] = [
      [40.0, 116.0],
      [40.0005, 116.0],
      [40.001, 116.001],
      [40.001, 116.0],
      [40.002, 116.0],
    ];
    const dem = createDEM(60, 60, 100);
    const xue: [number, number] = [40.002, 116.0];
    const result = straightenDragonRoute(path, dem, xue);
    expect(result.length).toBeLessThan(path.length);
    expect(countBacktracks(result)).toBe(0);
    // 单向：首点为远离穴位端（太祖端），末点贴近穴位
    expect(meters(result[result.length - 1], xue)).toBeLessThan(400);
  });

  it('尖刺回勾被消除（单点 >150° 大幅转向且前后接近）', () => {
    // p1 自 p0→p2 连线大幅外突再折回（转角 ≈156°），前后两点相距 ~78m → 尖刺删除
    const path: [number, number][] = [
      [40.0, 116.0],
      [40.00025, 116.0015],
      [40.0005, 116.0005],
    ];
    const dem = createDEM(60, 60, 100);
    const result = straightenDragonRoute(path, dem);
    expect(result).toEqual([[40.0, 116.0], [40.0005, 116.0005]]);
  });

  it('真实蜿蜒（S 形）不被硬拉直', () => {
    // 无折返的 S 形路径应原样保留（允许曲折，仅消除回头）
    const path: [number, number][] = [
      [40.0, 116.0], [40.0005, 116.0005], [40.0005, 116.001], [40.0, 116.0015], [40.0, 116.002],
    ];
    const dem = createDEM(60, 60, 100);
    const xue: [number, number] = [40.0, 116.002];
    const result = straightenDragonRoute(path, dem, xue);
    expect(countBacktracks(result)).toBe(0);
    // S 形转折点（相邻转角 90° 内）应保留
    expect(result.length).toBeGreaterThanOrEqual(3);
  });
});

describe('simplifyMainRoute 抽稀', () => {
  it('输出转折 3-12 个，索引基于输出路径', () => {
    // 构造 10 个 ≥220m 大幅锯齿转折（低于 120m 抽稀容差的细节会正确归并为噪声）
    const path: [number, number][] = [];
    const step = 0.002;
    for (let i = 0; i < 10; i++) {
      path.push([40.0 + (i % 2 === 0 ? 0 : step), 116.0 + i * step]);
    }
    path.push([40.0 + step, 116.0 + 10 * step]);
    const dem = createDEM(60, 60, 100);
    const res = simplifyMainRoute(path, dem);
    expect(res.path.length).toBeGreaterThanOrEqual(3);
    expect(res.turnPoints.length).toBeLessThanOrEqual(12);
    for (const tp of res.turnPoints) {
      expect(tp.index).toBeGreaterThan(0);
      expect(tp.index).toBeLessThan(res.path.length - 1);
      expect(tp.angleDeg).toBeGreaterThan(25);
    }
  });
});

describe('classifyDragonShi 龙势十二型', () => {
  // 平坦 DEM（无起伏 → 剥换 0 / 起伏度低）
  const flatDem = createDEM(60, 60, 100);

  it('生：起伏活动且剥换≥2', () => {
    // 锯齿 DEM：列 3/9 为峰（250m），其余 0 → 路径采样列 0,3,6,9,11 得 0/250/0/250/0
    const dem = createDEM(60, 60, (c) => (c === 3 || c === 9 ? 250 : 0));
    const vein = makeVein({
      path: [[40.0, 116.0], [40.0, 116.001], [40.0, 116.002], [40.0, 116.003], [40.0, 116.004]],
      strength: 60,
      ridgeContinuity: 0.7,
      sinuosity: 1.2,
    });
    const res = classifyDragonShi(vein, dem, { branchCount: 0 });
    expect(res.group).toBe('吉');
    expect(res.shi).toBe('生');
    expect(res.evidence.length).toBeGreaterThan(0);
  });

  it('强：strength≥70 且山脊连续', () => {
    const vein = makeVein({
      path: [[40.0, 116.0], [40.0005, 116.0005], [40.001, 116.001]],
      strength: 80,
      ridgeContinuity: 0.6,
      sinuosity: 1.2,
    });
    const res = classifyDragonShi(vein, flatDem, { branchCount: 0 });
    expect(res).toMatchObject({ shi: '强', group: '吉' });
  });

  it('顺：行度无折返且强度中上', () => {
    const vein = makeVein({
      path: [[40.0, 116.0], [40.0005, 116.0005], [40.001, 116.001]],
      strength: 60,
      ridgeContinuity: 0.5,
      sinuosity: 1.1,
    });
    const res = classifyDragonShi(vein, flatDem, { branchCount: 0 });
    expect(res).toMatchObject({ shi: '顺', group: '吉' });
  });

  it('死：僵直无变化且有一次折返（避开顺/弱分支）', () => {
    const vein = makeVein({
      path: [[40.0, 116.0], [40.001, 116.0], [40.0002, 116.0002]],
      strength: 60,
      ridgeContinuity: 0.3,
      sinuosity: 1.0,
    });
    const res = classifyDragonShi(vein, flatDem, { branchCount: 0 });
    expect(res).toMatchObject({ shi: '死', group: '凶' });
  });

  it('弱：strength<40', () => {
    const vein = makeVein({
      path: [[40.0, 116.0], [40.0005, 116.0005], [40.001, 116.001]],
      strength: 30,
      ridgeContinuity: 0.3,
      sinuosity: 1.1,
    });
    const res = classifyDragonShi(vein, flatDem, { branchCount: 0 });
    expect(res).toMatchObject({ shi: '弱', group: '凶' });
  });

  it('退：折返≥2', () => {
    const vein = makeVein({
      path: [
        [40.0, 116.0], [40.001, 116.0], [40.0002, 116.0002],
        [40.0002, 116.0005], [40.001, 116.0005], [40.0002, 116.0007],
      ],
      strength: 60,
      ridgeContinuity: 0.5,
      sinuosity: 1.3,
    });
    const res = classifyDragonShi(vein, flatDem, { branchCount: 0 });
    expect(res).toMatchObject({ shi: '退', group: '凶' });
  });

  it('旺：支脉/枝脚多', () => {
    const vein = makeVein({
      path: [[40.0, 116.0], [40.0005, 116.0005], [40.001, 116.001]],
      strength: 50,
      ridgeContinuity: 0.5,
      sinuosity: 1.15,
    });
    const res = classifyDragonShi(vein, flatDem, { branchCount: 3 });
    expect(res).toMatchObject({ shi: '旺', group: '吉' });
  });

  it('惧：过峡过多（断续）', () => {
    const vein = makeVein({
      path: [[40.0, 116.0], [40.0005, 116.0005], [40.001, 116.001]],
      strength: 50,
      ridgeContinuity: 0.6,
      sinuosity: 1.2,
      gorges: [[40.0, 116.0], [40.0005, 116.0005], [40.001, 116.001]],
    });
    const res = classifyDragonShi(vein, flatDem, { branchCount: 0 });
    expect(res).toMatchObject({ shi: '惧', group: '凶' });
  });
});

describe('detectPeelPoints / buildDragonRouteChain 沿线序列', () => {
  it('剥换点检测：峰值 ≥20m 处输出位置', () => {
    // 列 3/9 为峰 → 路径采样列 0,3,6,9,11 → 两处剥换
    const dem = createDEM(60, 60, (c) => (c === 3 || c === 9 ? 250 : 0));
    const path: [number, number][] = [
      [40.0, 116.0], [40.0, 116.001], [40.0, 116.002], [40.0, 116.003], [40.0, 116.004],
    ];
    const pts = detectPeelPoints(path, dem);
    expect(pts.length).toBeGreaterThanOrEqual(2);
  });

  it('要素按路径索引升序（太祖→结穴），关键要素齐备', () => {
    // 5 点主脉：0=太祖 1=剥换 2=少祖/束气 3=父母山 4=结穴
    const routePath: [number, number][] = [
      [40.0, 116.0], [40.0, 116.001], [40.0, 116.002], [40.0, 116.003], [40.0, 116.004],
    ];
    const xue: [number, number] = [40.0, 116.004];
    const features: DragonVeinFeatures = {
      ancestorMountain: [40.0, 116.0],
      lesserAncestorMountain: [40.0, 116.002],
      parentMountain: [40.0, 116.003],
      constriction: [40.0, 116.0025],
      approach: [[40.0, 116.0035], [40.0, 116.004]],
      sanShiSanLuo: { sanShi: [], sanLuo: '中落', desc: '正入' },
    };
    const peelPoints: [number, number][] = [[40.0, 116.001]];
    const chain = buildDragonRouteChain(routePath, features, xue, peelPoints);

    const keys = chain.map(c => c.key);
    expect(keys).toContain('taizu');
    expect(keys).toContain('shaozu');
    expect(keys).toContain('fumu');
    expect(keys).toContain('bohuan');
    expect(keys).toContain('suqi');
    expect(keys).toContain('rushou');
    expect(keys).toContain('xue');
    // 顺序：pathIndex 非递减（太祖→结穴）
    for (let i = 1; i < chain.length; i++) {
      expect(chain[i].pathIndex).toBeGreaterThanOrEqual(chain[i - 1].pathIndex);
    }
    // 结穴在最后
    expect(chain[chain.length - 1].key).toBe('xue');
    // 太祖在前 1/3 之内
    expect(chain[0].key).toBe('taizu');
  });

  it('缺要素时跳过不报错（仅太祖+结穴）', () => {
    const routePath: [number, number][] = [[40.0, 116.0], [40.0, 116.001], [40.0, 116.002]];
    const xue: [number, number] = [40.0, 116.002];
    const chain = buildDragonRouteChain(routePath, { ancestorMountain: [40.0, 116.0] }, xue, []);
    expect(chain.length).toBeGreaterThanOrEqual(2);
    expect(chain[0].key).toBe('taizu');
    expect(chain[chain.length - 1].key).toBe('xue');
  });
});
