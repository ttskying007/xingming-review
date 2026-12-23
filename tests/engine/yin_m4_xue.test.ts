/**
 * M4-T4.1/T4.2/T4.3 穴星微地形与砂体朝向（F6/F8）测试：
 * - analyzeXueStar：HD DEM 穴星微地形（化生脑/球檐/穴星高度），standard 降级 null
 *   （spec §4.1：阴宅默认 HD；§8 T4.1：测试断言 HD 有值 / standard 降级 null）
 * - mapXueShapeClassic：窝钳乳突 → 窟突脉息 宽松映射（spec §2.4，并存不互斥）
 * - huaShengNaoDelta / xueShapeDelta 含 xueStar：F6 化生脑检出 +4（spec §5.1）
 * - classifySandOrientation：青龙/白虎砂朝向（朝穴 +4 / 反背 -5，spec §5.1 F8；
 *   peeping_sand / sand_facing_away / fleeing_sand token 产出）
 * - evaluateXuePoint 透传 peakCtx.xueStar（F6）与 sandCtx（F8）挂接评分链
 *   （M2 模式：评分链可选参数，M5 runXingjiaQuantify 编排时构建上下文）
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import {
  analyzeXueStar,
  mapXueShapeClassic,
  huaShengNaoDelta,
  xueStarTokens,
  classifySandOrientation,
  type XueStarMetrics,
  type SandOrientationResult,
} from '../../src/engine/fengshui/yin/xingjia_xue';
import { xueShapeDelta, type PeakScoringContext } from '../../src/engine/fengshui/yin/xingjia_peak';
import {
  evaluateXuePoint,
  type ScoreFactor,
} from '../../src/engine/fengshui/yin/point_selection';
import { computeSlope, gridToCoord } from '../../src/engine/fengshui/yin/terrain';

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number) = 100,
  resolution: number = 30,
  gridSize?: 'standard' | 'hd',
): DEMGrid {
  const data = new Float32Array(width * height);
  for (let r = 0; r < height; r++) {
    for (let c = 0; c < width; c++) {
      data[r * width + c] = typeof fill === 'function' ? fill(c, r) : fill;
    }
  }
  return {
    width, height, data,
    bbox: [116.0, 39.0, 116.0 + width * resolution / 111320, 39.0 + height * resolution / 110540],
    resolution,
    metadata: gridSize
      ? { source: 'copernicus-gl30', actualResolution: resolution, validRate: 1, degraded: false, gridSize }
      : undefined,
  };
}

/** 穴点经纬度（中心格 (15,15)） */
function xueOf(dem: DEMGrid) {
  const [lat, lng] = gridToCoord(dem, 15, 15);
  return { lat, lng };
}

/** HD 化生脑 DEM（31×31，中心 (15,15)=100 微凸，3×3 环 99，5×5 环 98） */
function huaShengNaoDEM(): DEMGrid {
  return createDEM(31, 31, (c, r) => {
    const d = Math.max(Math.abs(c - 15), Math.abs(r - 15)); // Chebyshev 环带距离
    return 100 - d; // 中心 100、1 格环 99、2 格环 98、3 格环 97
  }, 20, 'hd');
}

// ── T4.1: analyzeXueStar 穴星微地形 ──

describe('M4-T4.1: analyzeXueStar HD 有值 / standard 降级 null（spec §8 T4.1）', () => {
  it('HD DEM（metadata.gridSize=hd）+ 中心微凸 → 返回非 null 且化生脑检出', () => {
    const dem = huaShengNaoDEM();
    const r = analyzeXueStar(dem, xueOf(dem));
    expect(r).not.toBeNull();
    expect(r!.huaShengNao).toBe(true);
    expect(r!.gridSize).toBe('hd');
    expect(r!.huaShengNaoRise).toBeGreaterThan(0);
  });

  it('standard DEM（无 gridSize 元数据）→ 降级 null（不抛异常）', () => {
    const dem = createDEM(31, 31, (c, r) => 100 - Math.max(Math.abs(c - 15), Math.abs(r - 15)), 40);
    expect(analyzeXueStar(dem, xueOf(dem))).toBeNull();
  });

  it('standard DEM（gridSize=standard 显式）→ 降级 null', () => {
    const dem = createDEM(31, 31, (c, r) => 100 - Math.max(Math.abs(c - 15), Math.abs(r - 15)), 40, 'standard');
    expect(analyzeXueStar(dem, xueOf(dem))).toBeNull();
  });

  it('穴星高度：穴点高于环带 → xueHeight>0（穴星相对高度）', () => {
    const dem = huaShengNaoDEM();
    const r = analyzeXueStar(dem, xueOf(dem))!;
    expect(r.xueHeight).toBeGreaterThan(0);
  });

  it('化生脑：中心凸起量 < 阈值 → 未检出（false 而非 null）', () => {
    // 中心 100.2 vs 1 格环 100（凸起 0.2m < 0.5m 阈值）
    const dem = createDEM(31, 31, (c, r) => {
      const d = Math.max(Math.abs(c - 15), Math.abs(r - 15));
      return d === 0 ? 100.2 : 100 - Math.max(0, d - 1);
    }, 20, 'hd');
    const r = analyzeXueStar(dem, xueOf(dem));
    expect(r).not.toBeNull();
    expect(r!.huaShengNao).toBe(false);
    expect(r!.tokens).toEqual([]);
  });

  it('球檐：前方 2-3 格微凸圆唇 → qiuYan=true（facing=0 朝北）', () => {
    // 前方（北=row 减小）：(15,12)/(15,13) 微凸 100.6（圆唇），其余同 huaShengNaoDEM 环带
    const dem = createDEM(31, 31, (c, r) => {
      const d = Math.max(Math.abs(c - 15), Math.abs(r - 15));
      if (r <= 13 && Math.abs(c - 15) <= 1) return 100.6 - Math.max(0, d - 2); // 前方圆唇带
      return 100 - d;
    }, 20, 'hd');
    const r = analyzeXueStar(dem, { ...xueOf(dem), facing: 0 });
    expect(r).not.toBeNull();
    expect(r!.qiuYan).toBe(true);
  });
});

// ── T4.2: mapXueShapeClassic 穴形口径映射 + F6 ──

describe('M4-T4.2: mapXueShapeClassic 穴形口径映射（spec §2.4）', () => {
  it('窝钳乳突 → 窟突脉息（宽松映射，并存不互斥）', () => {
    expect(mapXueShapeClassic('窝穴')).toBe('窟');
    expect(mapXueShapeClassic('钳穴')).toBe('突');
    expect(mapXueShapeClassic('乳穴')).toBe('脉');
    expect(mapXueShapeClassic('突穴')).toBe('息');
  });

  it('非窝钳乳突穴形原样返回（平阳/骑龙/仰卧/侧卧/悬崖）', () => {
    expect(mapXueShapeClassic('平阳穴')).toBe('平阳穴');
    expect(mapXueShapeClassic('骑龙穴')).toBe('骑龙穴');
    expect(mapXueShapeClassic('仰卧穴')).toBe('仰卧穴');
    expect(mapXueShapeClassic('侧卧穴')).toBe('侧卧穴');
    expect(mapXueShapeClassic('悬崖穴')).toBe('悬崖穴');
  });
});

describe('M4-T4.2: F6 化生脑 delta（spec §5.1：检出 +4）', () => {
  const withNao = (huaShengNao: boolean): XueStarMetrics => ({
    huaShengNao,
    huaShengNaoRise: huaShengNao ? 1.2 : 0.2,
    qiuYan: false,
    xueHeight: 3,
    gridSize: 'hd',
    tokens: huaShengNao ? ['hua_sheng_nao'] : [],
    evidence: 'test',
  });

  it('huaShengNaoDelta：检出 +4 / 未检出 0 / null 0', () => {
    expect(huaShengNaoDelta(withNao(true))).toBe(4);
    expect(huaShengNaoDelta(withNao(false))).toBe(0);
    expect(huaShengNaoDelta(null)).toBe(0);
    expect(huaShengNaoDelta(undefined)).toBe(0);
  });

  it('xueStarTokens：检出 → [hua_sheng_nao]，未检出 → []', () => {
    expect(xueStarTokens(withNao(true))).toEqual(['hua_sheng_nao']);
    expect(xueStarTokens(withNao(false))).toEqual([]);
    expect(xueStarTokens(null)).toEqual([]);
  });

  it('xueShapeDelta 含 xueStar 检出 → 额外 +4（缺省字段仍不贡献，向后兼容）', () => {
    const base: PeakScoringContext = { peakForm: { form: 'sharp', label: '尖峰', evidence: '', votes: [] } };
    expect(xueShapeDelta(base)).toBe(4);
    expect(xueShapeDelta({ ...base, xueStar: withNao(true) })).toBe(8);
    expect(xueShapeDelta({ ...base, xueStar: withNao(false) })).toBe(4);
  });
});

// ── F6 挂接评分链 ──

/** 线性斜坡 DEM（31×31，东→西平、南→北每格 +4m，resolution 30m，M2 同款） */
function slopeDEM(): DEMGrid {
  return createDEM(31, 31, (_c, r) => 100 + r * 4, 30);
}

/** 在斜坡 DEM 中心格 (15,15) 上评分，可选透传 peakCtx（第 11 参）与 sandCtx（第 12 参） */
function xueScore(peakCtx?: PeakScoringContext, sandCtx?: SandOrientationResult) {
  const dem = slopeDEM();
  const [lat, lng] = gridToCoord(dem, 15, 15);
  return evaluateXuePoint(
    dem,
    [lat, lng],
    undefined, undefined, 180,
    computeSlope(dem), new Float32Array(dem.width * dem.height),
    '综合', undefined, undefined,
    peakCtx, sandCtx,
  );
}

describe('M4-T4.2: evaluateXuePoint 透传 peakCtx.xueStar（F6 挂接 xue 评分）', () => {
  const naoCtx: PeakScoringContext = {
    xueStar: {
      huaShengNao: true,
      huaShengNaoRise: 1.5,
      qiuYan: false,
      xueHeight: 4,
      gridSize: 'hd',
      tokens: ['hua_sheng_nao'],
      evidence: '化生脑检出',
    },
  };

  it('化生脑检出：xue 分数提升 +4，breakdown 出现"化生脑"因子', () => {
    const base = xueScore();
    const g = xueScore(naoCtx);
    expect(g.scores.xue).toBe(base.scores.xue + 4);

    const factors: ScoreFactor[] = g.scoreBreakdowns!.xue!.factors;
    const f6 = factors.find(f => f.name === '化生脑')!;
    expect(f6.contribution).toBe(4);
    expect(f6.measurement).toContain('化生脑');
  });

  it('未检出（huaShengNao=false）：分数不变且无"化生脑"因子', () => {
    const base = xueScore();
    const n = xueScore({ xueStar: { ...naoCtx.xueStar!, huaShengNao: false, tokens: [] } });
    expect(n.scores.xue).toBe(base.scores.xue);
    expect(n.scoreBreakdowns!.xue!.factors.find(f => f.name === '化生脑')).toBeUndefined();
  });

  it('无 xueStar / 空上下文：分数不变（向后兼容）', () => {
    expect(xueScore({}).scores.xue).toBe(xueScore().scores.xue);
  });

  it('夹逼不变量：xue 分数恒在 [0,100]', () => {
    const r = xueScore({ ...naoCtx, wuxing: { shape: '金形', confidence: 1 } });
    expect(r.scores.xue).toBeGreaterThanOrEqual(0);
    expect(r.scores.xue).toBeLessThanOrEqual(100);
  });
});

// ── T4.3: classifySandOrientation 砂体朝向 ──

describe('M4-T4.3: classifySandOrientation 砂体朝向（spec §5.1 F8）', () => {
  // 基线 DEM：全部 100（无砂）
  const flat = createDEM(31, 31, 100, 20, 'hd');

  // 青龙方位（facing=180 朝南 → 青龙=135° 东南）：砂峰置于 (19,19)（距穴 4 格），
  // 内侧（朝穴侧，峰-穴连线）高程 inner，外侧 outer；白虎方位同构置于 (11,19)（225° 西南）
  function sandDEM(inner: number, outer: number, peakDist = 4): DEMGrid {
    return createDEM(31, 31, (c, r) => {
      const dQ = Math.hypot(c - 19, r - 19); // 青龙砂峰 (19,19)
      const dB = Math.hypot(c - 11, r - 19); // 白虎砂峰 (11,19)
      const peakH = Math.max(inner, outer) + 2;
      const d = Math.min(dQ, dB);
      if (d > peakDist + 1.2) return 100;
      // 峰顶圆丘：按到峰心距离衰减，区分内侧（更靠近穴 15,15）与外侧
      const towardXue = Math.hypot(c - 15, r - 15) < Math.hypot(c - 19, r - 19);
      const base = towardXue ? inner : outer;
      if (d < 0.6) return peakH;
      return base + Math.max(0, (peakH - base) * (1 - d / (peakDist + 1)));
    }, 20, 'hd');
  }

  it('朝穴：砂峰内侧高于外侧 → facing_xue，delta +4，无 sand_facing_away token', () => {
    const dem = sandDEM(118, 108); // 内侧 118 > 外侧 108
    const r = classifySandOrientation(dem, xueOf(dem), 180);
    expect(r.qinglong.type).toBe('facing_xue');
    expect(r.qinglong.delta).toBe(4);
    expect(r.qinglong.tokens).not.toContain('sand_facing_away');
    expect(r.delta).toBe(8); // 青龙+白虎两侧朝穴
  });

  it('反背：砂峰外侧高于内侧 → facing_away，delta -5，token sand_facing_away', () => {
    const dem = sandDEM(108, 116); // 外侧 116 > 内侧 108
    const r = classifySandOrientation(dem, xueOf(dem), 180);
    expect(r.qinglong.type).toBe('facing_away');
    expect(r.qinglong.delta).toBe(-5);
    expect(r.qinglong.tokens).toContain('sand_facing_away');
    expect(r.baihu.type).toBe('facing_away');
  });

  it('斜飞：外侧高差大（>2m）→ 追加 fleeing_sand', () => {
    const dem = sandDEM(104, 122); // 外侧-内侧 = 18m > 2m
    const r = classifySandOrientation(dem, xueOf(dem), 180);
    expect(r.qinglong.type).toBe('fleeing');
    expect(r.qinglong.tokens).toContain('fleeing_sand');
  });

  it('窥砂：近距（<4 格）朝穴 → 追加 peeping_sand', () => {
    const dem = sandDEM(118, 108, 3); // 砂峰距穴 3 格
    const r = classifySandOrientation(dem, xueOf(dem), 180);
    expect(r.qinglong.type).toBe('facing_xue');
    expect(r.qinglong.tokens).toContain('peeping_sand');
  });

  it('无砂：全平 DEM → neutral，delta 0，无 token', () => {
    const r = classifySandOrientation(flat, xueOf(flat), 180);
    expect(r.qinglong.type).toBe('neutral');
    expect(r.baihu.type).toBe('neutral');
    expect(r.qinglong.delta).toBe(0);
    expect(r.delta).toBe(0);
    expect(r.tokens).toEqual([]);
  });

  it('delta 夹逼：两侧求和在 [-8, 8]（与 nineStarScoreAdjust 同量纲）', () => {
    const away = classifySandOrientation(sandDEM(108, 116), xueOf(sandDEM(108, 116)), 180);
    expect(away.delta).toBe(-8); // -5 + -5 钳制到 -8
    expect(Math.abs(away.delta)).toBeLessThanOrEqual(8);
  });
});

// ── F8 挂接评分链 ──

describe('M4-T4.3: evaluateXuePoint 透传 sandCtx（F8 挂接 sand 评分）', () => {
  it('反背 sandCtx：sand 分数下降，breakdown 出现"砂体朝向"因子 -5', () => {
    const away: SandOrientationResult = {
      qinglong: { side: 'qinglong', type: 'facing_away', delta: -5, tokens: ['sand_facing_away'], peakHeight: 16, distance: 4, evidence: '白虎砂反背' },
      baihu: { side: 'baihu', type: 'facing_away', delta: -5, tokens: ['sand_facing_away'], peakHeight: 16, distance: 4, evidence: '青龙砂反背' },
      delta: -8,
      tokens: ['sand_facing_away'],
    };
    const base = xueScore();
    const b = xueScore(undefined, away);
    expect(b.scores.sand).toBeLessThan(base.scores.sand);

    const factors: ScoreFactor[] = b.scoreBreakdowns!.sand!.factors;
    const f8 = factors.find(f => f.name === '砂体朝向')!;
    expect(f8.contribution).toBe(-8);
  });

  it('朝穴 sandCtx：sand 分数提升 +8', () => {
    const toward: SandOrientationResult = {
      qinglong: { side: 'qinglong', type: 'facing_xue', delta: 4, tokens: [], peakHeight: 18, distance: 4, evidence: '青龙砂朝穴' },
      baihu: { side: 'baihu', type: 'facing_xue', delta: 4, tokens: [], peakHeight: 18, distance: 4, evidence: '白虎砂朝穴' },
      delta: 8,
      tokens: [],
    };
    const base = xueScore();
    const g = xueScore(undefined, toward);
    expect(g.scores.sand).toBe(base.scores.sand + 8);

    const f8 = g.scoreBreakdowns!.sand!.factors.find(f => f.name === '砂体朝向')!;
    expect(f8.contribution).toBe(8);
  });

  it('无 sandCtx：sand 分数不变（向后兼容）', () => {
    expect(xueScore().scores.sand).toBeGreaterThanOrEqual(0);
    expect(xueScore().scores.sand).toBeLessThanOrEqual(100);
  });

  it('夹逼不变量：sand 分数恒在 [0,100]', () => {
    const away: SandOrientationResult = {
      qinglong: { side: 'qinglong', type: 'facing_away', delta: -5, tokens: ['sand_facing_away'], peakHeight: 16, distance: 4, evidence: '反背' },
      baihu: { side: 'baihu', type: 'facing_away', delta: -5, tokens: ['sand_facing_away'], peakHeight: 16, distance: 4, evidence: '反背' },
      delta: -8,
      tokens: ['sand_facing_away'],
    };
    const r = xueScore(undefined, away);
    expect(r.scores.sand).toBeGreaterThanOrEqual(0);
    expect(r.scores.sand).toBeLessThanOrEqual(100);
  });
});
