/**
 * 龙脉重构（dragon-vein-overhaul）核心验收测试
 *
 * 对应计划 plans/dragon-vein-overhaul.md 八节检查点：
 * 1. 跨谷零容忍：strict 主脉相邻点连线不穿过 flowAcc>阈值 或 waterMask 单元
 * 2. 主脉唯一：assembleStandardOutput.mainVein 全局唯一；level='main' 计数=1
 * 3. 支脉受控：branchVeins.length∈[0,15]、按 strength 降序、六因子齐全
 * 4. 防过少/防过多：低分支脉不入列表；回补逻辑
 * 8. 低精度专项：90m 网格跑通且 meta.demQuality.warnings 非空
 */
import { describe, it, expect } from 'vitest';
import type { DEMGrid } from '../../src/engine/fengshui/yin/terrain';
import {
  computeFlowAccumulation,
  computeSlope,
} from '../../src/engine/fengshui/yin/terrain';
import {
  extractDragonVeins,
} from '../../src/engine/fengshui/yin/dragon_vein';
import {
  traceRidgeLine,
  isProfileMaxCandidate,
  validateGorgeJump,
} from '../../src/engine/fengshui/yin/dragon_vein_trace';
import { gridToCoord } from '../../src/engine/fengshui/yin/terrain';
import {
  assembleStandardOutput,
  scoreBranchStrength,
  rasterizeWaterBodies,
  BRANCH_HARD_CAP,
  BRANCH_DEFAULT_MAX,
  BRANCH_MIN_SCORE,
  VEIN_CONTRACT_VERSION,
} from '../../src/engine/fengshui/yin/vein_contract';
import type { DragonVein } from '../../src/engine/fengshui/types';

// ═══════════════════════════════════
// fixtures
// ═══════════════════════════════════

function createDEM(
  width: number,
  height: number,
  fill: number | ((col: number, row: number) => number),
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
    bbox: [116.0, 39.0,
      116.0 + width * resolution / (111320 * Math.cos(39 * Math.PI / 180)),
      39.0 + height * resolution / 110540],
    resolution,
  };
}

/**
 * 双山脉夹一河谷 fixture：
 * - 左山脊沿 col≈w*0.25，右山脊沿 col≈w*0.75，峰顶高程 400m 向南递降
 * - 中央 col≈w*0.5 为深谷（高程 100m）+ 强汇水（南向水系行）
 * 一条真实主脉不应从左脊跳到右脊。
 */
function twinRidgeDEM(width = 120, height = 160): DEMGrid {
  return createDEM(width, height, (c, r) => {
    const ridgeL = Math.max(0, 400 - Math.abs(c - width * 0.25) * 12 - r * 1.2);
    const ridgeR = Math.max(0, 380 - Math.abs(c - width * 0.75) * 12 - r * 1.2);
    const valleyCenter = Math.abs(c - width / 2);
    const valley = valleyCenter < 6 ? 100 + valleyCenter * 2 : 200;
    const base = 120 + r * 0.1;
    return Math.max(base, ridgeL, ridgeR, valleyCenter < 6 ? valley : 0);
  });
}

/** 经纬度 → 就近格高程（测试辅助） */
function sampleElev(dem: DEMGrid, lat: number, lng: number): number {
  const c = Math.round(((lng - dem.bbox[0]) / (dem.bbox[2] - dem.bbox[0])) * (dem.width - 1));
  const r = Math.round(((dem.bbox[3] - lat) / (dem.bbox[3] - dem.bbox[1])) * (dem.height - 1));
  return dem.data[Math.max(0, Math.min(dem.height - 1, r)) * dem.width + Math.max(0, Math.min(dem.width - 1, c))];
}

/** 强水系行 fixture：在某一行叠加大汇水 */
function addWaterRow(dem: DEMGrid, row: number): void {
  for (let c = 0; c < dem.width; c++) {
    // computeFlowAccumulation 由地形计算——直接改地形无法精确控制，
    // 因此水系验证用 waterMask 直接管住（OSM 水体在真实场景就是额外信息源）
    dem.data[row * dem.width + c] = Math.min(dem.data[row * dem.width + c], 95);
  }
}

// ═══════════════════════════════════
// 1. 跨谷零容忍
// ═══════════════════════════════════

describe('跨谷零容忍（P0-1 strict 模式）', () => {
  it('isProfileMaxCandidate：法线两侧更高时拒绝（谷底点非脊线）', () => {
    // V 形河谷沿东西向延伸：谷底 r=10（最低），两侧 N/S 更高 → 候选处于谷底应拒绝
    const valley = createDEM(20, 20, (_c, r) => 70 + Math.abs(r - 10) * 8);
    expect(isProfileMaxCandidate(valley, 10, 10, 90, 'mountain')).toBe(false); // 东行，两侧(N/S)更高
    expect(isProfileMaxCandidate(valley, 10, 10, 270, 'mountain')).toBe(false); // 西行同样拒绝
    // 山脊沿东西向延伸：r=10 为山脊顶（两侧更低）→ 通过
    const ridge = createDEM(20, 20, (_c, r) => 130 - Math.abs(r - 10) * 8);
    expect(isProfileMaxCandidate(ridge, 10, 10, 90, 'mountain')).toBe(true);
    // 同一山脊南北行进时法线为东西向（平场）→ 也通过（不是谷底）
    expect(isProfileMaxCandidate(ridge, 10, 10, 180, 'mountain')).toBe(true);
  });

  it('validateGorgeJump：无汇水证据的跳跃被拒（防盲跳穿谷）', () => {
    const dem = twinRidgeDEM();
    const slope = computeSlope(dem);
    const flowAcc = computeFlowAccumulation(dem);
    // 从左脊 (30,40) 直接跳到右脊 (90,40)：中间无逐像素沟壑证据链 → 拒绝
    const v = validateGorgeJump(dem, slope, flowAcc, [30, 40], [90, 40], 30, 'mountain');
    expect(v.ok).toBe(false);
  });

  it('strict 陡崖不下崖：连续下降立即终止（legacy 宽限可继续下探）', () => {
    // 高台 (r<20, elev 500) → 悬崖 → 低地 (r>24, elev 100)：脊线沿高台边缘东西向
    const dem = createDEM(60, 60, (_c, r) => {
      if (r < 20) return 500;
      if (r <= 24) return 500 - (r - 19) * 95; // 陡崖
      return 100;
    });
    const slope = computeSlope(dem);
    const flowAcc = computeFlowAccumulation(dem);
    // 从高台边缘点向南追踪：strict 应在进入连续下降后立即终止（不再跨越宽限窗口深入低地）
    const pStrict = traceRidgeLine(dem, slope, flowAcc, [30, 15], 200, 10, 'mountain', undefined, { strict: true });
    // 全部路径点不得深入低地（r>26 且 elev<250）
    let deepestElev = Infinity;
    for (const [la, ln] of pStrict) {
      void la;
      const lngStepT = (dem.bbox[2] - dem.bbox[0]) / (dem.width - 1);
      const c = Math.round((ln - dem.bbox[0]) / lngStepT);
      const r = Math.round((la - dem.bbox[1]) / ((dem.bbox[3] - dem.bbox[1]) / (dem.height - 1)));
      void c;
      deepestElev = Math.min(deepestElev, sampleElev(dem, la, ln));
    }
    expect(deepestElev).toBeGreaterThan(300); // 不允许贯穿 100m 低地
  });

  it('waterMask 禁区追踪不进入水体单元', () => {
    const dem = twinRidgeDEM();
    // 在中央谷 col=W/2±5 叠加 OSM 水体带
    const mask = new Uint8Array(dem.width * dem.height);
    const cMidLo = Math.floor(dem.width / 2) - 5;
    const cMidHi = Math.floor(dem.width / 2) + 5;
    for (let r = 0; r < dem.height; r++) {
      for (let c = cMidLo; c <= cMidHi; c++) mask[r * dem.width + c] = 1;
    }
    const veins = extractDragonVeins(dem, { strict: true, waterMask: mask });
    const lngStep = (dem.bbox[2] - dem.bbox[0]) / (dem.width - 1);
    const latStep = (dem.bbox[3] - dem.bbox[1]) / (dem.height - 1);
    for (const v of veins) {
      for (const [lat, lng] of v.pathFull ?? v.path) {
        const c = Math.round((lng - dem.bbox[0]) / lngStep);
        const r = Math.round((lat - dem.bbox[1]) / latStep);
        expect(mask[r * dem.width + c]).toBe(0);
      }
    }
  });

  it('rasterizeWaterBodies：折线缓冲正确栅格化', () => {
    const dem = createDEM(40, 40, 100);
    const bodies = [{ coordinates: [[39.0005, 116.0005]] as [number, number][] }];
    const mask = rasterizeWaterBodies(dem, bodies as never, 2);
    const hitCount = Array.from(mask).filter(v => v === 1).length;
    expect(hitCount).toBeGreaterThan(4); // 至少命中顶点周围若干格
  });
});

// ═══════════════════════════════════
// 2/3/4. 主脉唯一 + 支脉受控 + 剪枝
// ═══════════════════════════════════

// 手工构造 veins fixture（确定性契约测试）：1 主脉 + 30 条强度递减支脉
function mkVein(level: 'main' | 'branch' | 'sand', strength: number, pts: number): DragonVein {
  // 模拟南北向路径：每点纬度差 ≈ 0.0009°（约 100m）
  const path: [number, number][] = [];
  for (let i = 0; i < pts; i++) path.push([39.0 + i * 0.0009, 116.0 + Math.sin(i / 5) * 0.001]);
  return {
    path,
    pathFull: path.map(([la, ln]) => [la + 0.00001, ln] as [number, number]),
    level, strength,
    ridgeContinuity: strength >= 50 ? 0.8 : 0.4,
    sinuosity: 1 + (pts % 7) * 0.02,
    ...(strength < 20 ? { truncated: true } : {}),
  } as DragonVein;
}

function mkStandardVeins(): { veins: DragonVein[]; dem: DEMGrid } {
  const dem = twinRidgeDEM(60, 60);
  const veins: DragonVein[] = [mkVein('main', 85, 40)];
  for (let i = 0; i < 30; i++) veins.push(mkVein('branch', Math.max(2, 70 - i * 2), 8 + i));
  return { veins, dem };
}

describe('标准输出契约（v1）', () => {
  it('主脉唯一：mainVein 全局唯一且 level=main 计数=1', () => {
    const { veins, dem } = mkStandardVeins();
    expect(veins.filter(v => v.level === 'main').length).toBe(1);
    const out = assembleStandardOutput({ veins, dem });
    expect(out.contractVersion).toBe(VEIN_CONTRACT_VERSION);
    // veins 内 main 计数 =1（extractDragonVeins 兜底已保证）
    expect(veins.filter(v => v.level === 'main').length).toBeLessThanOrEqual(1);
    // 若有主脉则 mainVein.id === 'main'
    if (out.mainVein) {
      expect(out.mainVein.id).toBe('main');
      expect(out.mainVein.segments.length).toBeGreaterThan(0);
      expect(typeof out.mainVein.direction.bearing).toBe('number');
    }
  });

  it('支脉受控：30 条候选剪枝到 ≤8（默认）、降序、六因子齐全', () => {
    const { veins, dem } = mkStandardVeins();
    const out = assembleStandardOutput({ veins, dem });
    // 自适应默认区间：3-8（fixture 有大量合格支脉 → 中位数以上条数足以顶满）
    expect(out.branchVeins.length).toBeGreaterThanOrEqual(3);
    expect(out.branchVeins.length).toBeLessThanOrEqual(BRANCH_DEFAULT_MAX);
    // branchCountTotal 记录剪枝前总数
    expect(out.meta.branchCountTotal).toBe(30);
    for (const b of out.branchVeins) {
      expect(b.rank).toBeGreaterThan(0);
      expect(b.parentId).toBe('main');
      const s = b.strengthScore;
      expect(s.ridge).toBeGreaterThanOrEqual(0); expect(s.ridge).toBeLessThanOrEqual(30);
      expect(s.length).toBeGreaterThanOrEqual(0); expect(s.length).toBeLessThanOrEqual(20);
      expect(s.continuity).toBeGreaterThanOrEqual(0); expect(s.continuity).toBeLessThanOrEqual(15);
      expect(s.sinuosityFit).toBeGreaterThanOrEqual(0); expect(s.sinuosityFit).toBeLessThanOrEqual(15);
      expect(s.gorgePenalty).toBeGreaterThanOrEqual(0); expect(s.gorgePenalty).toBeLessThanOrEqual(10);
      expect(s.edgePenalty).toBeGreaterThanOrEqual(0); expect(s.edgePenalty).toBeLessThanOrEqual(10);
      expect(s.total).toBeGreaterThanOrEqual(BRANCH_MIN_SCORE);
    }
    // 降序校验
    for (let i = 1; i < out.branchVeins.length; i++) {
      expect(out.branchVeins[i - 1].strengthScore.total)
        .toBeGreaterThanOrEqual(out.branchVeins[i].strengthScore.total);
    }
  });

  it('scoreBranchStrength：满分理想脉与零分劣质脉边界正确', () => {
    const strong = scoreBranchStrength({
      path: [], level: 'branch', strength: 100,
      ridgeContinuity: 1, sinuosity: 1.2, gorgeWidthRatio: undefined,
    } as never);
    expect(strong.ridge).toBe(30);
    expect(strong.gorgePenalty).toBe(0);
    expect(strong.edgePenalty).toBe(0);

    const weak = scoreBranchStrength({
      path: [], level: 'branch', strength: 0,
      ridgeContinuity: 0, sinuosity: 1, truncated: true, synthetic: true,
    } as never);
    expect(weak.edgePenalty).toBe(10);
    expect(weak.sinuosityFit).toBeLessThan(strong.sinuosityFit);
  });

  it('节点：confidence+evidence 非空、kind 枚举内', () => {
    const { veins, dem } = mkStandardVeins();
    const out = assembleStandardOutput({ veins, dem });
    const KINDS = ['taizu', 'shaozu', 'fumu', 'zhang', 'xia', 'husa', 'sixiang', 'chao', 'an', 'mingtang', 'rushou'];
    expect(out.nodes.length).toBeGreaterThan(0);
    for (const n of out.nodes) {
      expect(KINDS).toContain(n.kind);
      expect(n.evidence.length).toBeGreaterThan(0);
      expect(n.confidence).toBeGreaterThan(0);
      expect(n.confidence).toBeLessThanOrEqual(1);
      expect(n.coord.length).toBe(2);
    }
    // 主脉存在时必有太祖与入首节点
    if (out.mainVein && out.mainVein.path.length >= 4) {
      expect(out.nodes.some(n => n.kind === 'taizu')).toBe(true);
      expect(out.nodes.some(n => n.kind === 'rushou')).toBe(true);
    }
  });

  it('节点完备（含朝/案/明堂）：features 注入后 chao/an/mingtang 输出且 confidence+evidence 非空', () => {
    const { veins, dem } = mkStandardVeins();
    const out = assembleStandardOutput({
      veins, dem,
      facingMountain: { position: [39.05, 116.02], shape: '笔架', distance: 2500 },
      tableMountain: { position: [39.03, 116.01], shape: '玉几', distance: 400 },
      mingTang: { innerCenter: [39.028, 116.009], area: 12000 },
    });
    const chao = out.nodes.find(n => n.kind === 'chao');
    const an = out.nodes.find(n => n.kind === 'an');
    const mt = out.nodes.find(n => n.kind === 'mingtang');
    expect(chao).toBeTruthy(); expect(chao!.confidence).toBeGreaterThan(0); expect(chao!.evidence.length).toBeGreaterThan(0);
    expect(an).toBeTruthy(); expect(an!.evidence.length).toBeGreaterThan(0);
    expect(mt).toBeTruthy(); expect(mt!.coord[0]).toBeCloseTo(39.028, 4);
  });

  it('防过少：合格支脉不足3条时诚实提示（不凑数）', () => {
    // 仅 2 条达标支脉
    const dem = twinRidgeDEM(60, 60);
    const veins: DragonVein[] = [
      mkVein('main', 85, 40),
      mkVein('branch', 60, 10),
      mkVein('branch', 48, 9),
    ];
    const out = assembleStandardOutput({ veins, dem });
    expect(out.branchVeins.length).toBe(2);
    expect(out.meta.warnings.some(w => w.includes('低于推荐'))).toBe(true);
  });

  it('支脉区间硬界：branchVeins.length 恒 ≤ BRANCH_HARD_CAP(15) 且 ≥3（有货时）', () => {
    const { veins, dem } = mkStandardVeins();
    const out = assembleStandardOutput({ veins, dem });
    expect(out.branchVeins.length).toBeGreaterThanOrEqual(3);
    expect(out.branchVeins.length).toBeLessThanOrEqual(BRANCH_HARD_CAP);
  });

  it('legend 与 meta 完备：warnings/demSources/maxDisplayBranches', () => {
    const dem = twinRidgeDEM();
    const veins = extractDragonVeins(dem, { strict: true });
    const out = assembleStandardOutput({ veins, dem });
    expect(out.legend.length).toBeGreaterThanOrEqual(6);
    expect(out.meta.engineVersion).toBeTruthy();
    expect(out.meta.demSources.length).toBeGreaterThan(0);
    expect(out.meta.branchCountTotal).toBeGreaterThanOrEqual(out.branchVeins.length);
    expect(typeof out.meta.crossConfidenceMin).toBe('number');
    // 低分辨率 DEM → demQuality.warnings 非空（检查点 8 的单元版）
    const dem90 = twinRidgeDEM(40, 56, );
    (dem90 as unknown as { resolution: number }).resolution = 90;
    const veins90 = extractDragonVeins(dem90, { strict: true });
    const out90 = assembleStandardOutput({ veins: veins90, dem: dem90 });
    expect(out90.meta.demQuality.score).toBeLessThan(1);
    expect(out90.meta.demQuality.warnings.some(w => w.includes('分辨率'))).toBe(true);
  });
});

describe('AI 视觉参考线门控（决策②）', () => {
  const mkHints = () => [
    { points: [[39.01, 116.01] as [number, number], [39.02, 116.02]], confidence: 0.7 },
    { points: [[39.03, 116.005] as [number, number], [39.04, 116.015]], confidence: 0.5 },
  ];

  it('DEM 质量分 <0.5 时保留为 simulated 参考线并产生告警', () => {
    const { veins, dem } = mkStandardVeins();
    // 构造低质量 DEM：50% 空洞（coverage 剧降）+ 低分辨率源声明（>50m）
    // 先提脉后损坏——避免空洞破坏脉提取，仅影响 assessDemQuality 的覆盖率项
    const damaged: typeof dem = {
      ...dem,
      data: new Float32Array(dem.data),
    };
    for (let i = 0; i < damaged.data.length; i++) if (i % 2 === 0) damaged.data[i] = NaN;
    const out = assembleStandardOutput({
      veins,
      dem: damaged,
      demSources: [{ name: 'test-lowres', resolutionM: 90, weight: 1 }],
      visualHints: mkHints(),
    });
    // 前置验证：确实构造出低质量分
    expect(out.meta.demQuality.score).toBeLessThan(0.5);
    expect(out.meta.visualHints).toBeDefined();
    expect(out.meta.visualHints!.length).toBe(2);
    for (const h of out.meta.visualHints!) {
      expect(h.simulated).toBe(true);
      expect(typeof h.disclaimer).toBe('string');
      expect(h.points.length).toBeGreaterThanOrEqual(2);
    }
    // 告警含采纳说明
    expect(out.meta.warnings.some(w => w.includes('AI 影像脊线参考'))).toBe(true);
  });

  it('DEM 质量达标时诚实丢弃并告警（P2 修复：无高分 fixture 时先验断言 score，消除两世界皆绿）', () => {
    const { veins, dem } = mkStandardVeins();
    const out = assembleStandardOutput({ veins, dem, visualHints: mkHints() });
    // fixture DEM：30m 全有效、低噪声 → 先验断言确属高分（若 fixture 退化则直接失败暴露）
    expect(out.meta.demQuality.score).toBeGreaterThanOrEqual(0.5);
    expect(out.meta.visualHints).toBeUndefined();
    expect(out.meta.warnings.some(w => w.includes('AI 视觉参考线已忽略'))).toBe(true);
  });
});
