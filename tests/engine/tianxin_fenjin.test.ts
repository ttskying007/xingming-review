/**
 * 穴情补全测试（寻龙点穴优化阶段四 3.4）
 *
 * 覆盖：天心十道四向剖面 / 72 龙·120 分金几何透出 / 明堂聚气指数 /
 * 割脚水·水射单列 / DEM 高程面距离校正
 *
 * 红线对应：天心十道依据《青囊奥语》QNA_022（库内 verified_original 实引）；
 * 分金为纯几何换算（吉凶仍由规则引擎关联《罗经解定》LJJD 条文）；割脚水/水射
 * basisKind 必须 classic_analogy（古籍无 OSM 水体概念，诚实化红线）。
 */
import { describe, it, expect } from 'vitest';
import {
  detectTianxinShidao,
  fenJinLookup,
  computeQiGather,
  detectWaterShas,
  slopeCorrectedDistance,
} from '../../src/engine/fengshui/yin/xue_qing.ts';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain.ts';
import type { FourSymbols } from '../../src/engine/fengshui/types.ts';

/** 合成 DEM：bbox 跨 0.02°（约 2.2km），n×n 格分辨率约 25m，高程由 elevFn(col,row) 决定 */
function mkDem(n: number, elevFn: (col: number, row: number) => number): DEMGrid {
  const data = new Float32Array(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) data[r * n + c] = elevFn(c, r);
  return {
    width: n, height: n, data, resolution: Math.round(2222 / (n - 1)),
    bbox: [116.0, 39.0, 116.02, 39.02],
    metadata: { source: 'test', gridSize: 'hd' as const },
  };
}

const XUE: [number, number] = [39.01, 116.01]; // DEM 中心

/**
 * 四向齐备地形（facing=180 坐北朝南，穴点在中心盆地 100）：
 * 北 110（玄武枕）· 东西 105（龙虎护卫）· 穴场盆地仅中心列 100（朱雀开阔）
 */
function fourGuardDem(n = 90): DEMGrid {
  const mid = n / 2;
  return mkDem(n, (c, r) => (r < mid ? 110 : (c === mid ? 100 : 105)));
}

describe('detectTianxinShidao 天心十道', () => {
  it('四向护卫齐备 → present=true uniformity=1（依据《青囊奥语》十道）', () => {
    const out = detectTianxinShidao(fourGuardDem(), XUE, 180);
    expect(out.sides).toEqual({ front: true, back: true, left: true, right: true });
    expect(out.uniformity).toBe(1);
    expect(out.present).toBe(true);
    expect(out.evidence.length).toBe(4);
  });

  it('缺白虎护卫 → uniformity=0.75 present=false（十真缺一非真情）', () => {
    const mid = 45;
    // 仅白虎方（facing 180 → 右=西）无护卫：西半区 100，北 110、东 105
    const dem = mkDem(90, (c, r) => (r < mid ? 110 : (c > mid ? 105 : 100)));
    const out = detectTianxinShidao(dem, XUE, 180);
    expect(out.sides.back).toBe(true);
    expect(out.sides.left).toBe(true);
    expect(out.sides.right).toBe(false);
    expect(out.uniformity).toBe(0.75);
    expect(out.present).toBe(false);
  });

  it('前方近阻（朱雀受阻）→ front=false', () => {
    const mid = 45;
    // 南方 30m 处（row 46）起 106 高地（≥穴 100+5）阻挡明堂，穴场盆地 100
    const dem = mkDem(90, (c, r) => (r < mid ? 110 : (r === mid ? 100 : 106)));
    const out = detectTianxinShidao(dem, XUE, 180);
    expect(out.sides.front).toBe(false);
  });

  it('穴点高程缺失 → degraded=true present=false 只提示不扣分', () => {
    const dem = mkDem(90, () => 100);
    const mid = 45;
    dem.data[mid * 90 + mid] = NaN;
    const out = detectTianxinShidao(dem, XUE, 180);
    expect(out.degraded).toBe(true);
    expect(out.present).toBe(false);
    expect(out.uniformity).toBe(0);
  });
});

describe('fenJinLookup 分金透出（纯几何换算）', () => {
  it('0° → 子山正中：正龙 + 正分金 + 无空亡', () => {
    const out = fenJinLookup(0);
    expect(out.mountain).toBe('子');
    expect(out.mountainOffsetDeg).toBe(0);
    expect(out.long72).toEqual({ slot: 2, label: '正龙', isCenter: true });
    expect(out.fenjin120.isCenter).toBe(true);
    expect(out.fenjin120.label).toBe('正分金');
    expect(out.nearBoundary).toBe(false);
    expect(out.simplified).toBe(true); // 干支纪名待权威本（诚实标注）
  });

  it('6.5° → 距山界 1.0° <1.5° → 空亡差错提示（依据《罗经解定》界线法理）', () => {
    const out = fenJinLookup(6.5);
    expect(out.mountain).toBe('子');
    expect(out.nearBoundary).toBe(true);
    expect(out.long72.slot).toBe(3);
  });

  it('187° → 午山右龙偏移 7°（界线附近）', () => {
    const out = fenJinLookup(187);
    expect(out.mountain).toBe('午');
    expect(out.long72.label).toBe('右龙');
    expect(out.mountainOffsetDeg).toBe(7);
    expect(out.nearBoundary).toBe(true);
  });

  it('352.6° → 子山左界侧偏移 -7.4°（空亡差错）', () => {
    const out = fenJinLookup(352.6);
    expect(out.mountain).toBe('子');
    expect(out.mountainOffsetDeg).toBeCloseTo(-7.4, 1);
    expect(out.nearBoundary).toBe(true);
    expect(out.long72.label).toBe('左龙');
  });

  it('180° → 午山正龙正分金（方向回环正确）', () => {
    const out = fenJinLookup(180);
    expect(out.mountain).toBe('午');
    expect(out.fenjin120.isCenter).toBe(true);
    expect(out.nearBoundary).toBe(false);
  });
});

describe('computeQiGather 明堂聚气指数', () => {
  const fsHigh: FourSymbols = {
    qinglong: { height: 10, distance: 100, shape: '环', score: 85, notes: '' },
    baihu: { height: 8, distance: 100, shape: '抱', score: 80, notes: '' },
    zhuque: { height: 0, distance: 200, shape: '开', score: 75, notes: '' },
    xuanwu: { height: 15, distance: 100, shape: '枕', score: 90, notes: '' },
  };

  it('均匀 flowAcc=25 + 高封闭四象 → 高聚气（对数缩放封顶防淹）', () => {
    const dem = mkDem(90, () => 100);
    const out = computeQiGather(new Float32Array(90 * 90).fill(25), dem, XUE, 180, fsHigh);
    expect(out.flowMedian).toBe(25);
    // enclosure = (85+80+75+90)/400 = 0.825
    expect(out.enclosure).toBeCloseTo(0.825, 3);
    // qiFlow = 20*log2(26) ≈ 94 → clamp 50；value = 50 + 50*0.825 = 91
    expect(out.value).toBe(91);
    expect(out.developerNote).toBe(true);
  });

  it('低封闭四象 → 聚气显著降低', () => {
    const dem = mkDem(90, () => 100);
    const fsLow: FourSymbols = {
      qinglong: { height: 0, distance: 900, shape: '旷', score: 10, notes: '' },
      baihu: { height: 0, distance: 900, shape: '旷', score: 10, notes: '' },
      zhuque: { height: 0, distance: 900, shape: '旷', score: 10, notes: '' },
      xuanwu: { height: 0, distance: 900, shape: '旷', score: 10, notes: '' },
    };
    const out = computeQiGather(new Float32Array(90 * 90).fill(25), dem, XUE, 180, fsLow);
    expect(out.value).toBe(55); // 50 + 50*0.1
  });

  it('无 flowAcc → 封闭度回退（诚实降级仍可产出）', () => {
    const dem = mkDem(90, () => 100);
    const out = computeQiGather(undefined, dem, XUE, 180, fsHigh);
    expect(isNaN(out.flowMedian)).toBe(true);
    expect(out.value).toBe(83); // 0.825*100
  });

  it('明堂区取样全出格 → 同封闭度回退', () => {
    const dem = mkDem(10, () => 100); // 分辨率 ~247m，前方 40m 采样仍在格内但 flowAcc 需有效
    const flow = new Float32Array(10 * 10).fill(NaN);
    const out = computeQiGather(flow, dem, XUE, 180, fsHigh);
    expect(isNaN(out.flowMedian)).toBe(true);
    expect(out.value).toBe(83);
  });
});

describe('detectWaterShas 割脚水/水射', () => {
  it('割脚水：水缘贴穴 <50m 且水位高于穴场 ≥3m → 命中 classic_analogy', () => {
    // 河南北向 lng=116.0095（距穴 116.01 约 43m），河岸高程 105（≥穴 100+3）
    const dem = mkDem(90, (c) => (Math.abs(116.0095 - (116.0 + (c / 89) * 0.02)) < 0.0004 ? 105 : 100));
    const water = [{ name: '无名溪', coordinates: [[39.005, 116.0095], [39.015, 116.0095]] as [number, number][] }];
    const out = detectWaterShas(dem, XUE, water);
    expect(out.shas.length).toBe(1);
    expect(out.shas[0].type).toBe('gejiaoshui');
    expect(out.shas[0].basisKind).toBe('classic_analogy');
    expect(out.shas[0].severity).toBe('medium'); // 43m ∈ [30,50)
    expect(out.penalty).toBe(-15);
  });

  it('割脚水重档：距穴 <30m → severity=high 罚 -25', () => {
    const dem = mkDem(90, (c) => (Math.abs(116.0098 - (116.0 + (c / 89) * 0.02)) < 0.0003 ? 105 : 100));
    const water = [{ name: '贴身水', coordinates: [[39.005, 116.0098], [39.015, 116.0098]] as [number, number][] }];
    const out = detectWaterShas(dem, XUE, water);
    expect(out.shas[0].severity).toBe('high');
    expect(out.penalty).toBe(-25);
  });

  it('水缘低于穴场 → 不判割脚（「割」需水位高于穴场）', () => {
    const dem = mkDem(90, (c) => (Math.abs(116.0095 - (116.0 + (c / 89) * 0.02)) < 0.0004 ? 95 : 100));
    const water = [{ name: '低水', coordinates: [[39.005, 116.0095], [39.015, 116.0095]] as [number, number][] }];
    const out = detectWaterShas(dem, XUE, water);
    expect(out.shas.length).toBe(0);
    expect(out.penalty).toBe(0);
  });

  it('水射：直线水体走向对准穴位且 <200m → 命中', () => {
    const dem = mkDem(90, () => 100);
    // 东西向直线河（西流向，bearing 270° 对准穴点），最近点 (39.01,116.012) → 穴 (39.01,116.01) 距离约 173m
    const water = [{ name: '直冲水', coordinates: [[39.01, 116.014], [39.01, 116.012]] as [number, number][] }];
    const out = detectWaterShas(dem, XUE, water);
    expect(out.shas.length).toBe(1);
    expect(out.shas[0].type).toBe('shuishe');
    expect(out.shas[0].severity).toBe('low'); // 173m ≥100m
    expect(out.penalty).toBe(-10);
  });

  it('弯曲水体（L 形）不判水射（直线度极差 ≥15°）', () => {
    const dem = mkDem(90, () => 100);
    const water = [{
      name: '曲水',
      coordinates: [[39.01, 116.010], [39.01, 116.014], [39.014, 116.014]] as [number, number][],
    }];
    const out = detectWaterShas(dem, XUE, water);
    expect(out.shas.length).toBe(0);
  });

  it('无水体 → 零煞零罚', () => {
    const dem = mkDem(90, () => 100);
    expect(detectWaterShas(dem, XUE, undefined)).toEqual({ shas: [], penalty: 0 });
    expect(detectWaterShas(dem, XUE, [])).toEqual({ shas: [], penalty: 0 });
  });
});

describe('slopeCorrectedDistance DEM 高程面校正（P2#10）', () => {
  it('平面距离 + 高差斜面合成 = hypot', () => {
    // 同纬度两点经度差 0.001° ≈ 86.5m（39°N），高差 50m
    const dem = mkDem(90, (c) => 100 + c * 0.6);
    const a: [number, number] = [39.01, 116.01];
    const b: [number, number] = [39.01, 116.011];
    const out = slopeCorrectedDistance(dem, a, b);
    const planar = 111320 * Math.cos(39.01 * Math.PI / 180) * 0.001;
    expect(out).toBeCloseTo(Math.hypot(planar, 0.6 * Math.round(0.001 / (0.02 / 89))), 0);
  });

  it('高程缺失 → 回退平面距离（诚实降级）', () => {
    const dem = mkDem(90, () => NaN);
    const out = slopeCorrectedDistance(dem, [39.01, 116.01], [39.0105, 116.01]);
    expect(out).toBeCloseTo(55.3, 0); // 纯平面 ≈ 0.0005° * 110540
  });
});
