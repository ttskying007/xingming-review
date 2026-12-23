/**
 * M5-T5.1 runXingjiaQuantify 编排（spec §4 模块表 / §6.3 无幽灵键）测试：
 * - runXingjiaQuantify：DEM/峰态/五星/九星/穴星/砂体 → XingjiaElement[] + tokens 去重
 *   （HD DEM 含 xue 要素 + hua_sheng_nao；standard 降级无 xue 要素，spec §4.1/§8 T4.1）
 * - peakCtx：wuxing/nineStar/peakForm 三字段透传（F1/F2/F3 上下文，spec §5.1）
 * - sandCtx：青龙/白虎聚合 delta 钳制 [-8,8]（F8）
 * - buildXingjiaAnnotations 消费 elements 产出标注（id 联动 / category 映射，spec §6.1）
 * - evaluateXuePoint 透传 peakCtx/sandCtx/satCtx=null 不抛（评分链可选参数）
 * - 无幽灵键（§6.3）：ENGINE_DETAILS_KEYS 必须登记 xingjiaElements 与 curvatureStats
 * - 端到端：analyzeYinHouse 直传 demData → details.xingjiaElements 非空数组
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import { computeSlope, gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import { evaluateXuePoint } from '../../src/engine/fengshui/yin/point_selection';
import { buildXingjiaAnnotations } from '../../src/engine/fengshui/yin/xingjia_annotations';
import { ENGINE_DETAILS_KEYS } from '../../src/engine/fengshui/yin/audit/pipeline_coverage';
import { analyzeYinHouse } from '../../src/engine/fengshui/yin/index';
import {
  runXingjiaQuantify,
  type XingjiaResult,
} from '../../src/engine/fengshui/yin/xingjia_runner';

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
function xueCoord(dem: DEMGrid): { lat: number; lng: number } {
  const [lat, lng] = gridToCoord(dem, 15, 15);
  return { lat, lng };
}

/** HD 尖峰 DEM（31×31，中心 (15,15)=100，径向欧氏指数衰减 → 8 方向剖面单调陡峭 → 尖峰/贪狼类） */
function peakDEM(): DEMGrid {
  return createDEM(31, 31, (c, r) => {
    return 100 * Math.exp(-Math.hypot(c - 15, r - 15) / 2.5);
  }, 20, 'hd');
}

/** HD 山地 DEM（91×91，res 50，宽 4.5km）：水平主脊 row=45、峰 (5,45)=340m、基底 100m。
 *  沿脊每步降 2.65m（< hilly 下降容限 2.7m/步 → 坡度 3.00° 落候选 3-15° 区间；
 *  实测经 traceRidgeLine 追出真龙脉 len=148、candidates=34，不再走合成龙脉降级链）。
 *  西侧快速下降（8m/格）防逆脊上追；横向 sigma=5 高斯衰减避免 5×5 悬崖误判。
 *  注：对角脊（每步 5.88m）超 2.7m 容限 → 4 步即断 → veins=0；单峰 31×31 因 edgeMargin 占半网格候选恒 0。 */
function mountainDEM(): DEMGrid {
  return createDEM(91, 91, (c, r) => {
    const along = c - 5; // 沿脊偏移（峰 0 → 末端 85）
    const across = r - 45; // 垂直脊线偏移
    const ridge = along >= 0 ? Math.max(100, 340 - 2.65 * along) : 340 + 8 * along;
    const lateral = Math.exp(-(across * across) / 50); // sigma≈5 格横向衰减
    return 100 + (ridge - 100) * lateral;
  }, 50, 'hd');
}

/** HD 化生脑 + 青龙高砂 DEM（31×31：中心 100.8 微凸、东南扇区高砂 130m） */
function sandDEM(): DEMGrid {
  return createDEM(31, 31, (c, r) => {
    const d = Math.max(Math.abs(c - 15), Math.abs(r - 15)); // Chebyshev 环带
    if (d === 0) return 100.8; // 穴点微凸（化生脑）
    // 东南扇区（青龙 135°，facing=180）：c 增大、r 减小方向，距穴 3-8 格
    if (c >= 18 && r <= 12 && Math.hypot(c - 15, r - 15) <= 8) return 130;
    return 100 - Math.max(0, d - 1);
  }, 20, 'hd');
}

// ── T5.1a: runXingjiaQuantify 编排结构（HD 峰形 DEM）──

describe('M5-T5.1: runXingjiaQuantify 全链编排（HD 峰形 DEM，spec §4）', () => {
  it('输出 XingjiaResult：elements 含 peak 要素且 tokens 含 peak_* 之一', () => {
    const dem = peakDEM();
    const r: XingjiaResult = runXingjiaQuantify({ dem, coord: xueCoord(dem), facing: 180 });
    expect(r.elements.length).toBeGreaterThan(0);
    const peaks = r.elements.filter(e => e.type === 'peak');
    expect(peaks.length).toBeGreaterThan(0);
    const tok = peaks.flatMap(e => e.tokens);
    expect(tok.some(t => t.startsWith('peak_'))).toBe(true);
  });

  it('elements 含 mountain_shape 要素（五星 shape ∈ 5 形、confidence ∈ [0,1]）', () => {
    const dem = peakDEM();
    const r = runXingjiaQuantify({ dem, coord: xueCoord(dem), facing: 180 });
    const shapes = r.elements.filter(e => e.type === 'mountain_shape');
    expect(shapes.length).toBeGreaterThan(0);
    const WUXING = ['金形', '木形', '水形', '火形', '土形'];
    for (const s of shapes) {
      expect(WUXING).toContain(s.metrics.shape);
      const conf = s.metrics.confidence as number;
      expect(conf).toBeGreaterThanOrEqual(0);
      expect(conf).toBeLessThanOrEqual(1);
    }
  });

  it('peakCtx 透传 wuxing/nineStar/peakForm 三字段（F1/F2/F3 上下文）', () => {
    const dem = peakDEM();
    const r = runXingjiaQuantify({ dem, coord: xueCoord(dem), facing: 180 });
    expect(r.peakCtx.wuxing).not.toBeNull();
    expect(r.peakCtx.peakForm).not.toBeNull();
    expect('nineStar' in r.peakCtx).toBe(true);
    expect(r.peakCtx.wuxing!.confidence).toBeGreaterThanOrEqual(0);
    expect(['sharp', 'round', 'square', 'straight', 'curved']).toContain(r.peakCtx.peakForm!.form);
  });

  it('sandCtx 非 null 且 delta 钳制 [-8,8]（F8）', () => {
    const dem = peakDEM();
    const r = runXingjiaQuantify({ dem, coord: xueCoord(dem), facing: 180 });
    expect(r.sandCtx).not.toBeNull();
    expect(r.sandCtx.delta).toBeGreaterThanOrEqual(-8);
    expect(r.sandCtx.delta).toBeLessThanOrEqual(8);
  });

  it('tokens 数组去重（无重复 token）', () => {
    const dem = peakDEM();
    const r = runXingjiaQuantify({ dem, coord: xueCoord(dem), facing: 180 });
    expect(new Set(r.tokens).size).toBe(r.tokens.length);
  });

  it('HD DEM 含 xue 要素（化生脑 DEM → tokens 含 hua_sheng_nao）', () => {
    const dem = sandDEM();
    const r = runXingjiaQuantify({ dem, coord: xueCoord(dem), facing: 180 });
    const xue = r.elements.filter(e => e.type === 'xue');
    expect(xue.length).toBeGreaterThan(0);
    expect(xue.flatMap(e => e.tokens)).toContain('hua_sheng_nao');
    expect(r.xueStar).not.toBeNull();
  });

  it('standard DEM 降级：无 xue 要素、xueStar=null（不抛异常）', () => {
    const dem = createDEM(31, 31, (c, r) => {
      return 100 * Math.exp(-Math.hypot(c - 15, r - 15) / 2.5);
    }, 20);
    const r = runXingjiaQuantify({ dem, coord: xueCoord(dem), facing: 180 });
    expect(r.xueStar).toBeNull();
    expect(r.elements.filter(e => e.type === 'xue')).toHaveLength(0);
  });
});

// ── T5.1b: 下游消费链路（标注 / 评分）──

describe('M5-T5.1: 下游消费链路（buildXingjiaAnnotations / evaluateXuePoint）', () => {
  it('buildXingjiaAnnotations 消费 elements 产出标注（id 联动 / category 映射，spec §6.1）', () => {
    const dem = sandDEM();
    const r = runXingjiaQuantify({ dem, coord: xueCoord(dem), facing: 180 });
    const annos = buildXingjiaAnnotations(r.elements);
    expect(annos.length).toBeGreaterThan(0);
    const ids = new Set(r.elements.filter(e => e.geometry).map(e => e.id));
    for (const a of annos) expect(ids).toContain(a.id);
    for (const a of annos) {
      expect(['luantou', 'physical', 'dragon', 'water']).toContain(a.category);
    }
    // 类型映射抽查：peak → physical、mountain_shape → luantou
    const peakEl = r.elements.find(e => e.type === 'peak' && e.geometry);
    const shapeEl = r.elements.find(e => e.type === 'mountain_shape' && e.geometry);
    const peakAnno = annos.find(a => a.id === peakEl?.id);
    const shapeAnno = annos.find(a => a.id === shapeEl?.id);
    if (peakAnno) expect(peakAnno.category).toBe('physical');
    if (shapeAnno) expect(shapeAnno.category).toBe('luantou');
  });

  it('evaluateXuePoint 透传 peakCtx/sandCtx/satCtx=null 不抛异常（评分链可选参数）', () => {
    const dem = sandDEM();
    const r = runXingjiaQuantify({ dem, coord: xueCoord(dem), facing: 180 });
    const [lat, lng] = gridToCoord(dem, 15, 15);
    expect(() => evaluateXuePoint(
      dem, [lat, lng], undefined, undefined, 180,
      computeSlope(dem), undefined, '综合', undefined, undefined,
      r.peakCtx, r.sandCtx, null,
    )).not.toThrow();
    const p = evaluateXuePoint(
      dem, [lat, lng], undefined, undefined, 180,
      computeSlope(dem), undefined, '综合', undefined, undefined,
      r.peakCtx, r.sandCtx, null,
    );
    expect(p.scores).toBeDefined();
    expect(p.score).toBeGreaterThanOrEqual(0);
  });
});

// ── T5.1c: 无幽灵键（spec §6.3 二级对账静态断言）──

describe('M5-T5.1: 无幽灵键——ENGINE_DETAILS_KEYS 登记 details 新键（spec §6.3）', () => {
  it('ENGINE_DETAILS_KEYS 登记 xingjiaElements（引擎产出 → 面板消费，防幽灵）', () => {
    expect(ENGINE_DETAILS_KEYS).toContain('xingjiaElements');
  });

  it('ENGINE_DETAILS_KEYS 登记 curvatureStats（M1 已产出 → 对账同步）', () => {
    expect(ENGINE_DETAILS_KEYS).toContain('curvatureStats');
  });
});

// ── T5.1d: 端到端（analyzeYinHouse 直传 DEM）──

describe('M5-T5.1: analyzeYinHouse 端到端 details.xingjiaElements（无幽灵键闭环）', () => {
  // 整盘 e2e（含寻龙/评分），显式给 60s：整片并行 + 冷启动时 30s 会擦边（B3831d）
  it('直传 demData → details.xingjiaElements 非空数组（元素含 id/tokens/label）', { timeout: 60_000 }, async () => {
    const dem = mountainDEM();
    const { lat, lng } = xueCoord(dem);
    /**
     * B3831d：**测试不许依赖外网**。此前这个用例不传 `prefetched`，引擎就会真去查 Overpass
     * （实测整片并行时 502 + 重试把用例拖到 30s 超时；单跑 9s 侥幸通过）。
     * 传一个"字段齐全的空快照"即走 B3765 的两段式复用分支，零出站。
     */
    const hermeticOsm = {
      osmWaterBodies: [], osmRoads: [], osmBridges: [], osmTowers: [], osmRailways: [], osmBuildings: [],
      satelliteCtx: null, osmFetchFailed: false, osmFailDetail: '',
    };
    const report = await analyzeYinHouse({ latitude: lat, longitude: lng, resolution: 50 }, dem, undefined, hermeticOsm);
    const details = report.results[0].details as Record<string, unknown>;
    const els = details.xingjiaElements as Array<Record<string, unknown>> | undefined;
    expect(Array.isArray(els)).toBe(true);
    expect(els!.length).toBeGreaterThan(0);
    for (const el of els!) {
      expect(typeof el.id).toBe('string');
      expect(Array.isArray(el.tokens)).toBe(true);
      expect(typeof el.label).toBe('string');
    }
  }, 30000);
});
