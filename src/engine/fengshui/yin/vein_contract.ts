/**
 * 龙脉标准输出契约 v1（dragon-vein-overhaul 阶段三）
 *
 * 后端唯一出口：analyzeYinHouse 组装一次，前端只渲染此结构（禁止自行 filter/sort/重算）。
 * 红线：
 * - mainVein 全局唯一
 * - branchVeins 已按 strength 降序 + 自适应剪枝（默认 3-8 条，硬上限 15）
 * - nodes 全部基于正确主脉沿线计算
 * - 所有几何由后端产出；人工校正段 manual:true 诚实标注
 */
import type { DragonVein } from '../types.ts';
import type { DEMGrid } from './terrain.ts';
import { detectMultipleGorges } from './dragon_vein.ts';
import type { ShaDetected } from './point_selection.ts';

/** 节点种类（传统风水要素） */
export type VeinNodeKind =
  | 'taizu' | 'shaozu' | 'fumu'
  | 'zhang' | 'xia'
  | 'husa' | 'sixiang'
  | 'chao' | 'an' | 'mingtang'
  | 'rushou';

/** 段级跨谷可信度分档说明 */
export const CROSS_CONFIDENCE_LEVELS = [
  { min: 0.9, label: '脊线可信', style: 'solid' },
  { min: 0.6, label: '过峡过渡', style: 'dashed-light' },
  { min: 0, label: '低可信段', style: 'dashed' },
] as const;

/** 强度评分六因子明细（支脉列表可解释展示） */
export interface BranchStrengthScore {
  total: number;
  /** 脊线质量因子（0-30） */
  ridge: number;
  /** 长度因子（0-20）：2km 满分 */
  length: number;
  /** 脊线连续性因子（0-15） */
  continuity: number;
  /** 蜿蜒适配因子（0-15）：1.05-1.5 区间满分 */
  sinuosityFit: number;
  /** 过峡束气惩罚（0-10） */
  gorgePenalty: number;
  /** 边界截断/合成惩罚（0-10） */
  edgePenalty: number;
}

/** 段级元数据（与主脉 path 索引对齐） */
export interface VeinSegmentMeta {
  fromIdx: number;
  toIdx: number;
  crossConfidence: number;
  /** 人工校正段 */
  manual?: boolean;
}

/** 支脉（含开枝点与强度明细） */
export interface ContractBranchVein {
  id: string;
  rank: number;
  path: [number, number][];
  pathFull?: [number, number][];
  /** 开枝点在主脉 pathFull 上的索引（-1=独立短链未挂主脉） */
  attachIdx: number;
  parentId: 'main';
  strength: number;
  strengthScore: BranchStrengthScore;
  sinuosity?: number;
  ridgeContinuity?: number;
  truncated?: boolean;
  synthetic?: boolean;
  /** 渲染样式提示（后端定义，前端不得自造；color 为阶段三颜色单源） */
  renderStyle: { weight: number; opacity: number; dashArray?: string; color?: string };
  /** B3388：平洋龙法判据 + 兜底脉标记（透传，供面板诚实展示） */
  plainDragon?: import('./plain_dragon_law.ts').PlainDragonLaw;
  plainFallback?: boolean;
}

/** 主脉（唯一） */
export interface ContractMainVein {
  id: 'main';
  path: [number, number][];
  pathFull?: [number, number][];
  segments: VeinSegmentMeta[];
  strength: number;
  sinuosity?: number;
  ridgeContinuity?: number;
  truncated?: boolean;
  pathSynthetic?: boolean;
  gorges?: [number, number][];
  gorgeWidthRatio?: number;
  kaizhangAngle?: number;
  /** 主脉转折点（v2 增量，阶段三 4.1-2：几何透传，供 zoom≥14 转角标注） */
  turnPoints?: { index: number; angleDeg: number }[];
  /** 立向参考（入首段方位，度 0=北顺时针） */
  direction: { bearing: number; text: string };
  /** B3388：平洋龙法判据（平原脉/兜底脉；原仅引擎侧有，契约未透出 → 面板永远看不到） */
  plainDragon?: import('./plain_dragon_law.ts').PlainDragonLaw;
  /** B3388：平原零脉兜底脉标记（低置信，前端须诚实标注） */
  plainFallback?: boolean;
}

/** 传统节点 */
export interface VeinNode {
  kind: VeinNodeKind;
  name: string;
  coord: [number, number];
  confidence: number;
  evidence: string[];
  onMainIdx?: number;
  /** 人工校正补丁覆盖（寻龙点穴优化阶段二：moveNode 应用） */
  manual?: boolean;
}

/** 图例项 */
export interface LegendItem {
  key: string;
  label: string;
  color: string;
  style: string;
  description: string;
}

/** 地图标注 */
export interface MapLabel {
  kind: VeinNodeKind | 'branch';
  coord: [number, number];
  text: string;
  importance: 'high' | 'medium' | 'low';
}

/** 契约顶层（后端唯一输出，前端唯一输入） */
export interface DragonVeinStandardOutput {
  /**
   * 契约版本：v2 增补式升级（寻龙点穴优化 3.1/3.4）——v1 全部字段名与形态不动，
   * 仅新增可选字段 sha/meta.coverage（向后兼容：v1 消费方按字段存在性判断）。
   */
  contractVersion: 2;
  mainVein: ContractMainVein | null;
  branchVeins: ContractBranchVein[];
  sandCount: number;
  nodes: VeinNode[];
  xueWei: {
    coord: [number, number] | null;
    score: number;
    name: string;
    /** 人工校正补丁覆盖（阶段二：moveXue 应用；score 为原穴评分未重评，调用方 warnings 已诚实标注） */
    manual?: boolean;
  } | null;
  labels: MapLabel[];
  legend: LegendItem[];
  /**
   * 形煞清单（v2 新增，寻龙点穴优化 3.1）：现代地物形煞（桥/塔/铁路）+ 既有道路/水体形煞
   * 结构化输出。basisKind 区分「classic_analogy=古籍法理类比」与「modern_standard=现代标准」
   * （诚实化红线：现代地物不冒充古籍）。confidence <0.5 的要素调用方只提示不扣分。
   */
  sha?: {
    count: number;
    list: ShaDetected[];
  };
  meta: {
    engineVersion: string;
    demSources: { name: string; resolutionM: number; weight: number }[];
    demQuality: { score: number; warnings: string[] };
    /**
     * 数据覆盖度（v2 新增，诚实化）：OSM 拉取失败/数据稀疏时 degraded=true，
     * 前端展示层据此标注「评估结果可能不完整」，不静默当完整数据。
     */
    coverage?: { degraded: boolean; reasons: string[] };
    /** strict 跨谷门控观测（阶段六）：本次分析是否启用 strict；是否降级非 strict 重试 */
    strictMode?: boolean;
    strictDegraded?: boolean;
    /**
     * 穴情补全（阶段四 v2 增量）：天心十道/分金/聚气指数，几何换算透出无吉凶论断。
     * 分金干支纪名待权威本（simplified=true 诚实标注）。
     */
    xueQing?: {
      tianxin?: { present: boolean; uniformity: number; sides: { front: boolean; back: boolean; left: boolean; right: boolean }; degraded?: boolean };
      fenJin?: import('./xue_qing.ts').FenJinInfo;
      qiGather?: import('./xue_qing.ts').QiGatherResult;
      zhanChun?: import('./xue_qing.ts').ZhanChunInfo;
    };
    maxDisplayBranches: number;
    branchCountTotal: number;
    crossConfidenceMin: number;
    generatedAt: string;
    warnings: string[];
    /**
     * AI 视觉辅助参考线（dragon-vein-overhaul 决策②）：LLM 视觉模型输出的山脊走向建议线，
     * simulated=true 诚实标注；仅 DEM 质量分 <0.5 时保留，达标时丢弃并告警。
     * 不参与任何几何计算/评分——纯展示层纠偏参考。
     */
    visualHints?: { points: [number, number][]; confidence: number; simulated: true; disclaimer: string }[];
  };
}

/** 当前契约/引擎版本号（渲染端 version 校验用） */
export const VEIN_CONTRACT_VERSION = 2 as const;
export const VEIN_ENGINE_VERSION = 'v3-vein-contract';

// ═══════════════════════════════════════════
// 自适应剪枝常量（防过多/防过少）
// ═══════════════════════════════════════════

export const BRANCH_DEFAULT_MIN = 3;
export const BRANCH_DEFAULT_MAX = 8;/** 手动调整不设上限——此上限仅约束"自动展示数"，UI 显示开关不受限 */
export const BRANCH_HARD_CAP = 15;
/** 低于该总分不进入 branchVeins（归砂脉，防过多） */
export const BRANCH_MIN_SCORE = 30;

/**
 * 前端渲染单源色表（阶段三 4.1-1：线宽/颜色/虚线改读契约，前端字面量色值清零）。
 * 主脉/支脉/砂脉与 legend 色值一致；节点链色表平移自前端 2D/3D 历史映射
 * （统一取亮色系，深色底图可见性优先；2D 原深红系随之统一）。
 */
export const VEIN_RENDER_COLORS = {
  main: '#ef4444',         // 主脉（与 legend.main 一致；原 2D '#CC3300' 随单源化统一）
  branch: '#ff6b6b',       // 支脉（旧报告无 renderStyle 时的回退）
  sand: '#ff8a8a',         // 砂脉
  branchStrong: '#f97316', // 强支脉 Top3（legend.branch-strong）
  branchNormal: '#f59e0b', // 一般支脉（legend.branch-normal）
  manual: '#fbbf24',       // 人工校正段
} as const;

/** 寻龙沿线要素节点链色表（TerrainMap 寻龙顺序线 / Cesium 3D Billboard 共用单源） */
export const NODE_CHAIN_COLORS: Record<string, string> = {
  taizu: '#ff6b6b', shaozu: '#ff8787', fumu: '#ffa94d', bohuan: '#69db7c',
  guoxia: '#f06595', kaizhang: '#b197fc', suqi: '#ffd43b', rushou: '#51cf66',
  sanluo: '#4dabf7', xue: '#ffd43b',
};

/** 渲染端最低期望契约版本（与引擎版本解耦；v2 增补式向后兼容） */
export const VEIN_CONTRACT_RENDER_MIN = 1;

/**
 * 人工校正补丁类型（半自动校正闭环 · 阶段五）
 * - moveXue：拖拽穴位 → 新 [lat,lng]
 * - moveNode：拖拽节点 → 新 [lat,lng]
 * - rerouteSegment：主脉段修正 → 途经锚点序列（引擎 reroute 局部路径的强约束）
 */
export interface CorrectionPatch {
  type: 'moveXue' | 'moveNode' | 'rerouteSegment';
  payload: Record<string, unknown>;
  note?: string;
  appliedAt: string;
  manual: true;
}

interface AssembleInput {
  veins: DragonVein[];
  dem: DEMGrid;
  xueCoord?: [number, number] | null;
  xueScore?: number;
  facingDeg?: number;
  /** 穴位 features（朝案明堂节点数据源，来自 analyzeYinHouse topPoint.features） */
  facingMountain?: { position: [number, number]; shape?: string; distance?: number; height?: number } | null;
  tableMountain?: { position: [number, number]; shape?: string; distance?: number; height?: number } | null;
  mingTang?: { innerCenter?: [number, number]; outerCenter?: [number, number]; area?: number } | null;
  demSources?: { name: string; resolutionM: number; weight: number }[];
  demQualityWarnings?: string[];
  corrections?: CorrectionPatch[];
  /** AI 视觉参考线（来自 /api/vision/assist task=vein-ridge）；仅 DEM 低质量时采纳 */
  visualHints?: { points: [number, number][]; confidence: number }[];
  /** 形煞清单（v2 新增：主穴 shaDetected 汇总，含现代地物形煞） */
  modernShas?: ShaDetected[];
  /** 数据覆盖度（v2 新增：OSM 拉取失败/稀疏诚实标注） */
  coverage?: { degraded: boolean; reasons: string[] };
  /** strict 跨谷门控观测（阶段六）：本次分析是否启用 strict；是否降级非 strict（降级时可信度降低已在 warnings 标注） */
  strictMode?: boolean;
  strictDegraded?: boolean;
  /**
   * 穴情补全（阶段四 v2 增量，yin/xue_qing.ts）：天心十道 + 分金透出 + 明堂聚气。
   * 天心十道 degraded=true 时前端只提示不扣分（诚实降级）。
   */
  xueQing?: {
    tianxin?: { present: boolean; uniformity: number; sides: { front: boolean; back: boolean; left: boolean; right: boolean }; degraded?: boolean };
    fenJin?: import('./xue_qing.ts').FenJinInfo;
    qiGather?: import('./xue_qing.ts').QiGatherResult;
    zhanChun?: import('./xue_qing.ts').ZhanChunInfo;
  };
}

// ═══════════════════════════════════════════
// 六因子强度评分（可解释）
// ═══════════════════════════════════════════

export function scoreBranchStrength(vein: DragonVein): BranchStrengthScore {
  const continuity = Math.min(1, Math.max(0, vein.ridgeContinuity ?? 0));
  const sinuosity = vein.sinuosity ?? 1;
  const lenM = pathLengthMeters(vein.pathFull ?? vein.path);
  const ridge = Math.round(30 * Math.min(1, vein.strength / 100));
  const length = Math.round(20 * Math.min(1, lenM / 2000));
  const conti = Math.round(15 * continuity);
  let sinuosityFit: number;
  if (sinuosity >= 1.05 && sinuosity <= 1.5) sinuosityFit = 15;
  else if (sinuosity > 1.5) sinuosityFit = 9;
  else sinuosityFit = Math.round(15 * Math.min(1, Math.max(0, (sinuosity - 1) / 0.05)) * 0.4);
  const gorgePenalty =
    vein.gorgeWidthRatio != null && vein.gorgeWidthRatio < 0.5 ? 6 :
    vein.gorgeWidthRatio != null && vein.gorgeWidthRatio < 0.6 ? 3 : 0;
  const edgePenalty = (vein.truncated ? 5 : 0) + (vein.synthetic ? 5 : 0);
  const total = Math.max(0, Math.min(100,
    ridge + length + conti + sinuosityFit - gorgePenalty - edgePenalty));
  return { total, ridge, length, continuity: conti, sinuosityFit, gorgePenalty, edgePenalty };
}

function pathLengthMeters(path: [number, number][]): number {
  let m = 0;
  for (let i = 1; i < path.length; i++) {
    const dLat = (path[i][0] - path[i - 1][0]) * 110540;
    const dLng = (path[i][1] - path[i - 1][1])
      * 111320 * Math.cos(((path[i][0] + path[i - 1][0]) / 2) * Math.PI / 180);
    m += Math.sqrt(dLat * dLat + dLng * dLng);
  }
  return m;
}

function approxDistM(a: [number, number], b: [number, number]): number {
  return pathLengthMeters([a, b]);
}

// ═══════════════════════════════════════════
// DEM 质量评估（低精度脆弱点诚实告警）
// ═══════════════════════════════════════════

export function assessDemQuality(
  dem: DEMGrid,
  lowResSource: boolean,
  warnings: string[],
): { score: number; warnings: string[] } {
  const w: string[] = [...warnings];
  let validCount = 0;
  for (let i = 0; i < dem.data.length; i++) if (!Number.isNaN(dem.data[i])) validCount++;
  const coverage = validCount / dem.data.length;
  // 相邻像素噪声（粗糙度代理）：高程差绝对值中位数与分辨率之比
  const diffs: number[] = [];
  const step = Math.max(1, Math.floor(Math.sqrt(dem.data.length) / 64));
  for (let r = step; r < dem.height; r += step) {
    for (let c = step; c < dem.width; c += step) {
      const a = dem.data[r * dem.width + c];
      const b = dem.data[r * dem.width + c - step];
      if (!Number.isNaN(a) && !Number.isNaN(b)) diffs.push(Math.abs(a - b));
    }
  }
  diffs.sort((x, y) => x - y);
  const medianDiff = diffs.length > 0 ? diffs[Math.floor(diffs.length / 2)] : 0;
  // 中位相邻差 ≫ 分辨率 → 噪声过大或锯齿地形
  const noiseRatio = medianDiff / Math.max(dem.resolution, 1);
  let score = 1;
  if (coverage < 0.95) { score -= (0.95 - coverage) * 2; w.push(`DEM 有效覆盖率 ${(coverage * 100).toFixed(1)}%（存在空洞，脊线可能中断）`); }
  if (noiseRatio > 1.5) { score -= 0.25; w.push(`DEM 相邻像素高差中位数 ${medianDiff.toFixed(1)}m 相对分辨率偏高（噪声/锯齿风险）`); }
  if (dem.resolution > 50) { score -= 0.3; w.push(`DEM 分辨率 ${Math.round(dem.resolution)}m 偏低：小尺度山脊/窄谷不可分辨，节点定位误差可达 ±${Math.round(dem.resolution)}m`); }
  // B1566：低山信噪维度——B1565 全量 41 墓基线证实，层②离群主因不是 DEM 覆盖/噪声/分辨率，
  // 而是低山缓丘场景本身（沈阳型：隆业山 relief 16m/天柱山 35m；汉渭北义陵 60m）。
  // relief（P95-P05 全场高差）<60m：脊线信号弱，龙脉走向/节点置信降级（扣 0.35）；
  // 60-100m：缓丘边缘场景（汉渭北/宋巩义主体，扣 0.15）。山地陵（乾陵 170m/昭陵 277m）不扣。
  const sortedElev: number[] = [];
  for (let i = 0; i < dem.data.length; i++) if (!Number.isNaN(dem.data[i])) sortedElev.push(dem.data[i]);
  sortedElev.sort((a, b) => a - b);
  const relief = sortedElev.length > 20
    ? sortedElev[Math.floor(sortedElev.length * 0.95)] - sortedElev[Math.floor(sortedElev.length * 0.05)]
    : 0;
  if (relief > 0 && relief < 60) {
    score -= 0.35;
    w.push(`低山缓丘场景：全场高差仅 ${Math.round(relief)}m，30m 分辨率下脊线信号弱，龙脉走向/节点定位置信降级，建议人工校正`);
  } else if (relief >= 60 && relief < 100) {
    score -= 0.15;
    w.push(`缓丘场景：全场高差 ${Math.round(relief)}m，龙脉节点置信中等，重点节点建议交叉验证`);
  }
  if (lowResSource) w.push('当前 DEM 源为降级源（优先源不可用），精度受限');
  score = Math.max(0, Math.min(1, score));
  if (score < 0.5) w.push('DEM 质量总分低于 0.5，建议升级数据源或使用人工校正');
  return { score: Math.round(score * 100) / 100, warnings: w };
}

// ══════════════════════════════════════════
// B3282：寻龙降级归因（低分 DEM 瓶颈的可读化）
// ══════════════════════════════════════════

export type VeinDegradationLevel = 'ok' | 'degraded' | 'fallback';

export interface VeinDegradation {
  level: VeinDegradationLevel;
  /** 降级因由（逐条可读，空=无降级） */
  causes: string[];
  /** 处置建议（升级数据源/人工校正——可行动项） */
  actions: string[];
  /** 真实（非合成）龙脉条数 */
  realVeinCount: number;
  /** 仅存合成参考脉（不判定主龙） */
  syntheticOnly: boolean;
}

/**
 * B3311：DEM 有效分辨率（米/格）——范围 ÷ 源网格上限。
 *
 * 说明：GLO-30 瓦片 hd 档受 256 网格上限约束（dem_client TILE_MAX_GRID_HD），
 * 因此**有效分辨率与「选择 30m 档」无关**，只取决于分析范围与网格上限：
 *   5km 范围 ≈ 20m/格；10km ≈ 39m；20km ≈ 78m；40km ≈ 156m。
 * 供精度提示（分析前）与降级处置建议（分析后）共用，避免两处口径漂移。
 */
export function effectiveDemResolutionM(bboxSpanM: number, gridCap = 256): number {
  const cap = Math.max(1, gridCap);
  if (!Number.isFinite(bboxSpanM) || bboxSpanM <= 0) return 0;
  return Math.round(bboxSpanM / cap);
}

/**
 * B3282：寻龙精度降级归因——把「寻龙层空/仅合成参考脉」与「此地无龙」区分开。
 * 语料/实证锚：B2649（51m DEM 下平原封土无算法改良路径）/B2658（90m 档寻龙层空＝参数敏感性）；
 *   低分 DEM 是平原/低山寻龙共同瓶颈，根治=≤10m 高分 DEM 数据基建（数据采购而非算法）。
 * 纯函数：不读全局态，便于锁定；不参与评分（B2626 注记级政策）。
 */
export function describeVeinDegradation(input: {
  demResolution: number;
  /** B4445：有效每格米数（bbox 跨度/列数）——「请求值」可能因 gridCap/合成兜底而失真 */
  demEffectiveResolutionM?: number | null;
  /** B4445：请求的分辨率（原 `demResolution` 语义即此） */
  demRequestedResolutionM?: number | null;
  demSynthetic?: boolean;
  demDegraded?: boolean;
  nonStrictRetry?: boolean;
  realVeinCount: number;
  hasVeinFallback?: boolean;
  coarseThresholdM?: number;
  /** B3310：分析 bbox 长边（米）——用于判断「切 30m 档」是否真的能提高有效分辨率 */
  bboxSpanM?: number;
  /** B3310：源网格上限（GLO-30 瓦片 hd 档 256），缺省 256 */
  gridCap?: number;
}): VeinDegradation {
  const thr = input.coarseThresholdM ?? 30;
  const causes: string[] = [];
  const actions: string[] = [];
  /** B5005：两段式建议（仅当网格精度不足时才有值） */
  let twoStageAction: string | null = null;
  const syntheticOnly = input.realVeinCount === 0 && !!input.hasVeinFallback;

  /**
   * B4445 —— **按"有效分辨率"判粗细**，并单独点名"请求值失真"。
   *
   * 实测（秦始皇陵 R=10km）：合成兜底网格 30×30，`resolution` 曾报 30m 而实际 **666m/格**；
   * 只按请求值判断会把这种严重失真当成"精细档"。
   */
  const effRes = typeof input.demEffectiveResolutionM === 'number' && input.demEffectiveResolutionM > 0
    ? input.demEffectiveResolutionM
    : input.demResolution;
  const reqRes = typeof input.demRequestedResolutionM === 'number' && input.demRequestedResolutionM > 0
    ? input.demRequestedResolutionM
    : input.demResolution;
  /**
   * ⚠️ 比较前**取整**：有效值由 bbox 跨度现算，2km/133 会得 **30.1m**，
   * 直接 `30.1 > 30` 会让正常的 30m 地块被判"分辨率不足"（实测假降级）。
   */
  if (Math.round(effRes) > thr) {
    causes.push(
      `DEM 有效分辨率 ${Math.round(effRes)}m（精细档为 ${thr}m）：小尺度山脊/窄谷不可分辨，龙脉走向与节点定位置信下降`,
    );
    /**
     * B5005 —— 提示要覆盖**实测受影响的维度**，不能只说"龙脉"。
     *
     * 实测（B5004，同一座秦始皇陵，只改半径）：
     *   2km / DEM **30m**：`dragon 99｜xue 100｜facing 100｜overall 87`
     *   10km / DEM **101m**：`dragon 100｜xue 52｜facing 70.4｜overall 69`
     * ⇒ **龙脉反而更完整，塌的是穴场与朝向**（蝉翼砂/球檐/穴星这类判据依赖网格密度）。
     * 原文只提"龙脉走向与节点定位"，用户会以为"躯干准了，穴准"，而实测是反的。
     */
    causes.push(
      '**穴场、朝向、砂法**三类判据都依赖网格密度（蝉翼砂/球檐/穴星、坐向微差、砂峰高低与远近），'
      + '在当前网格下会明显偏低 —— 这是尺度问题，不是"此处无穴"或"此地无砂"',
    );
    /**
     * B5017 —— **砂法必须点名**：实测（B5015）清昭陵 2km→10km 的降幅里
     * `sand 81 → 36` 是最大的一项（远超 xue 100→87、facing 97→81）。
     * 原文只提"穴场与朝向"，用户看到 `砂 36` 会以为"砂形差"，实际是网格 101m 分辨不出砂峰。
     */
  }
  if (reqRes > 0 && effRes > reqRes * 1.5) {
    causes.push(
      `DEM 请求 ${Math.round(reqRes)}m 但实际每格 ${Math.round(effRes)}m（≈${(effRes / reqRes).toFixed(1)} 倍）：网格上限/合成兜底把精度吃掉了`,
    );
  }
  if (input.nonStrictRetry) {
    causes.push('strict 跨谷追踪无结果，已降级非 strict 模式重试（过峡/断链判定放宽）');
  }
  if (syntheticOnly) {
    causes.push('无真实龙脉可辨，当前展示合成参考脉（低置信），不判定主龙');
  }
  if (input.demSynthetic) {
    causes.push('当前为合成地形（非真实测绘数据）');
  }
  if (input.demDegraded) {
    causes.push('DEM 源降级（优先源不可用，已回退降级源）');
  }

  const level: VeinDegradationLevel =
    syntheticOnly || input.demSynthetic ? 'fallback' : causes.length > 0 ? 'degraded' : 'ok';

  if (level !== 'ok') {
    if (Math.round(effRes) > thr || syntheticOnly || input.demSynthetic) {
      // B3310：先算「最好网格下的有效分辨率」——大范围分析切 30m 档也无济于事
      //   （40km bbox ÷ 256 网格 ≈ 156m，仍远粗于 30m），此时必须建议缩小范围。
      const gridCap = Math.max(1, input.gridCap ?? 256);
      const effectiveAtBest = input.bboxSpanM && input.bboxSpanM > 0
        ? effectiveDemResolutionM(input.bboxSpanM, gridCap)
        : null;
      if (effectiveAtBest != null && effectiveAtBest > thr) {
        const spanKm = Math.round(input.bboxSpanM! / 1000);
        /**
         * B5006 —— **`thr × gridCap` 得到的是「跨度」，不是「半径」**（差 2 倍，用户会照错的数去改）。
         *
         * 实测（秦始皇陵，2026-11-24）：
         *   半径 2km（跨度 4.0km）⇒ DEM **30m**
         *   半径 3.8km（跨度 7.6km）⇒ DEM **30m**   ← 精细档的真实边界
         *   半径 7km（跨度 14km）⇒ DEM **68m**      ← 旧文案说"建议 ≤7km"，照着改仍拿不到 30m
         *   半径 10km（跨度 20km）⇒ DEM **101m**
         */
        const maxSpanKm = Math.max(1, Math.floor((thr * gridCap) / 1000)); // 30×256 ≈ 7.68km（跨度）
        const maxRadiusKm = Math.max(1, Math.floor(maxSpanKm / 2));        // ⇒ 半径 ≈3km（取整到整 km）
        actions.push(
          `缩小寻龙范围后重跑：当前**跨度**约 ${spanKm}km（半径 ${Math.round((input.bboxSpanM! / 2000))}km），`
          + `${gridCap} 网格上限下有效分辨率约 ${Math.round(effectiveAtBest)}m（切 ${thr}m 档在该范围仍达不到）；`
          + `小尺度点穴建议**跨度 ≤${maxSpanKm}km（即半径 ≤${maxRadiusKm}km；面板档位按跨度标注，选对应最小的那一档）**，或上传高分 DEM（≤10m）`,
        );
      } else {
        actions.push(`切换 DEM 至 ${thr} 米（精细）档；如需小尺度点穴，应上传高分 DEM（≤10m）后重跑`);
      }
      /**
       * B5005 —— **两段式建议**（B5004 实测后新增）：大范围定局、小范围定点，本来就是两件事。
       * 实测依据：同墓 2km(DEM 30m) `xue 100 / facing 100 / overall 87`
       *           vs 10km(DEM 101m) `xue 52 / facing 70 / overall 69`，而 `dragon 99→100` 更完整。
       */
      // B5006：同上 —— 这里是**半径**（用户填的那个），= 跨度上限 ÷ 2
      twoStageAction = `大范围用于定龙脉大局；若要据此定穴，请把**半径缩到 ≤${Math.max(1, Math.floor((thr * gridCap) / 2000))}km（跨度 ≤${Math.max(1, Math.floor((thr * gridCap) / 1000))}km）**再算一次穴场（两段式：大局 + 精算），否则穴场/朝向分数会偏低`;
    }
    if (input.nonStrictRetry || input.demDegraded) {
      actions.push('重试或更换 DEM 源（GLO-30 优先），或稍后重跑以避开外部服务降级');
    }
    if (twoStageAction) actions.push(twoStageAction);
    actions.push('结合实地勘察/历史名墓对照，或用地图手工标注校正后再定穴');
  }

  return {
    level,
    causes,
    actions: [...new Set(actions)],
    realVeinCount: input.realVeinCount,
    syntheticOnly,
  };
}

// ═══════════════════════════════════════════
// 节点识别（全部基于主脉沿线计算）
// ═══════════════════════════════════════════

const NODE_NAMES: Record<VeinNodeKind, string> = {  taizu: '太祖山', shaozu: '少祖山', fumu: '父母山',
  zhang: '开帐', xia: '过峡',
  husa: '护砂', sixiang: '四相',
  chao: '朝山', an: '案山', mingtang: '明堂',
  rushou: '入首',
};

// ═══════════════════════════════════════
// 节点识别（全部基于主脉沿线计算）
// detectMultipleGorges 从文件头导入
// ═══════════════════════════════════════
function identifyNodes(input: {
  main: DragonVein | null;
  dem: DEMGrid;
  branches: ContractBranchVein[];
  sands: DragonVein[];
  facingDeg?: number;
  facingMountain?: { position: [number, number]; shape?: string; distance?: number; height?: number } | null;
  tableMountain?: { position: [number, number]; shape?: string; distance?: number; height?: number } | null;
  mingTang?: { innerCenter?: [number, number]; outerCenter?: [number, number]; area?: number } | null;
}): VeinNode[] {
  const out: VeinNode[] = [];
  const { main, dem } = input;
  if (!main || main.path.length < 4) return out;

  const full = main.pathFull ?? main.path;
  // 太祖山：链式起点区域（path[0] 附近最高峰）
  out.push({
    kind: 'taizu', name: NODE_NAMES.taizu,
    coord: full[0],
    confidence: main.truncated ? 0.4 : 0.75,
    evidence: ['主脉链式追溯起点（上游最高段落）', main.truncated ? '祖山段被分析边界截断，置信降低' : '《撼龙经》认祖归宗：脉起太祖'],
    onMainIdx: 0,
  });
  // 少祖山：距穴端约 2/3 处附近局部峰
  const shaozuIdx = Math.floor(full.length * (1 / 3));
  out.push({
    kind: 'shaozu', name: NODE_NAMES.shaozu,
    coord: full[shaozuIdx],
    confidence: 0.65,
    evidence: ['主脉沿线距结穴端 1/3 处峰位', '少祖中峙、发脉至此'],
    onMainIdx: shaozuIdx,
  });
  // 父母山：入首前最后一显著起伏点（穴端回退 ~8% 路径）
  const fumuIdx = Math.max(1, full.length - Math.max(2, Math.floor(full.length * 0.08)));
  out.push({
    kind: 'fumu', name: NODE_NAMES.fumu,
    coord: full[fumuIdx],
    confidence: 0.7,
    evidence: ['入首前一峰（主脉末端回溯约 8% 路径）', '父母山近结、化气生穴'],
    onMainIdx: fumuIdx,
  });

  // 过峡点（复用既有检测器，输入全路径 —— 骨架太简会漏检）
  try {
    const gorges = detectMultipleGorges(full, dem);
    for (let gi = 0; gi < gorges.length && gi < 3; gi++) {
      out.push({
        kind: 'xia', name: `${NODE_NAMES.xia}（${gi + 1}）`,
        coord: gorges[gi],
        confidence: 0.72,
        evidence: ['过峡检测：束气最窄处', '过峡处龙气收束、为真龙验应'],
      });
    }
  } catch { /* 过峡检测失败不阻塞输出 */ }

  // 开帐角度（有帐才有节点坐标——帐臂顶点取过峡侧向）
  if (main.kaizhangAngle != null) {
    out.push({
      kind: 'zhang', name: NODE_NAMES.zhang,
      coord: full[Math.floor(full.length * 0.45)],
      confidence: 0.6,
      evidence: [`开帐角度 ${main.kaizhangAngle.toFixed(1)}°（${main.kaizhangAngle <= 15 ? '中出' : main.kaizhangAngle <= 40 ? '偏出' : '旁出'}）`, '开帐展翅、龙势贵验'],
    });
  }

  // 入首
  out.push({
    kind: 'rushou', name: NODE_NAMES.rushou,
    coord: full[full.length - 1],
    confidence: 0.85,
    evidence: ['主脉末端入首结咽处'],
    onMainIdx: full.length - 1,
  });

  // 四相/护砂：基于支脉左右分布（相对主脉入首方位）
  const lastBearing = lastSegmentBearing(full);
  const leftRight = classifySideSand(full, input.branches.map(b => b.path), input.sands.map(s => s.path), dem.resolution);  if (leftRight.left > 0 || leftRight.right > 0) {
    out.push({
      kind: 'sixiang', name: NODE_NAMES.sixiang,
      coord: full[Math.floor(full.length * 0.7)],
      confidence: leftRight.left > 0 && leftRight.right > 0 ? 0.7 : 0.45,
      evidence: [
        `入首方位 ${lastBearing.text}`,
        `左（青龙）侧 ${leftRight.left} 条护从、右（白虎）侧 ${leftRight.right} 条护从`,
        leftRight.left === 0 || leftRight.right === 0 ? '单侧无护从（四相不全），置信降低' : '左右护从齐备',
      ],
    });
    out.push({
      kind: 'husa', name: NODE_NAMES.husa,
      coord: leftRight.nearest ?? full[Math.floor(full.length * 0.6)],
      confidence: 0.55,
      evidence: [`最近护从砂距主脉 ${leftRight.nearestDistM != null ? Math.round(leftRight.nearestDistM) : '?'}m`],
    });
  }

  // 朝山/案山：穴位 features 的 facingMountain/tableMountain（引擎已识别，直按坐标输出）
  if (input.facingMountain?.position) {
    out.push({
      kind: 'chao', name: NODE_NAMES.chao,
      coord: input.facingMountain.position,
      confidence: 0.75,
      evidence: [
        `朝山形${input.facingMountain.shape ?? '未详'}`,
        input.facingMountain.distance != null ? `距穴 ${Math.round(input.facingMountain.distance)}m（远朝 >1km 为真朝）` : '距穴未知',
        '朝山拱揖、宾主相迎',
      ],
    });
  }
  if (input.tableMountain?.position) {
    out.push({
      kind: 'an', name: NODE_NAMES.an,
      coord: input.tableMountain.position,
      confidence: 0.72,
      evidence: [
        `案山形${input.tableMountain.shape ?? '未详'}`,
        '案山近案、穴前据案之内，朝对有情',
      ],
    });
  }
  // 明堂：穴前汇水平坦区（内/外明堂中心取一）
  const mtCenter = input.mingTang?.innerCenter ?? input.mingTang?.outerCenter ?? null;
  if (mtCenter) {
    out.push({
      kind: 'mingtang', name: NODE_NAMES.mingtang,
      coord: mtCenter,
      confidence: input.mingTang?.area ? 0.7 : 0.5,
      evidence: [
        '明堂中心（穴前平坦聚气区）',
        input.mingTang?.area != null ? `面积约 ${Math.round(input.mingTang.area)}㎡` : '面积未知，置信降低',
        '明堂容万马、水口不通舟',
      ],
    });
  }

  return out;
}

/** 两点地理方位角（度，0=北顺时针；本地实现避免拉入 dragon_vein 内部符号） */
function localBearing(from: [number, number], to: [number, number]): number {
  const dLng = (to[1] - from[1]) * 111320 * Math.cos(((from[0] + to[0]) / 2) * Math.PI / 180);
  const dLat = (to[0] - from[0]) * 110540;
  return ((Math.atan2(dLng, dLat) * 180 / Math.PI) % 360 + 360) % 360;
}

/** 末段方位角（立向参考） */
function lastSegmentBearing(path: [number, number][]): { bearing: number; text: string } {
  const n = path.length;
  if (n < 2) return { bearing: 0, text: '北' };
  const bearing = localBearing(path[n - 2], path[n - 1]);
  const names = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
  const idx = Math.round(((bearing % 360) + 360) % 360 / 45) % 8;
  return { bearing: Math.round(bearing), text: names[idx] };
}

function classifySideSand(
  mainPath: [number, number][],
  branchPaths: [number, number][][],
  sandPaths: [number, number][][],
  _resolution: number,
): { left: number; right: number; nearest?: [number, number]; nearestDistM?: number } {
  const refA = mainPath[Math.max(0, Math.floor(mainPath.length * 0.75))];
  const refB = mainPath[mainPath.length - 1];
  let left = 0, right = 0;
  let nearest: [number, number] | undefined;
  let nearestDistM = Infinity;
  const sideOf = (p: [number, number]): 1 | -1 | 0 => {
    // 叉积判断左右：向量 refA→refB 与 refA→p
    const ax = refB[1] - refA[1], ay = refB[0] - refA[0];
    const bx = p[1] - refA[1], by = p[0] - refA[0];
    const cross = ax * by - ay * bx;
    if (Math.abs(cross) < 1e-12) return 0;
    return cross > 0 ? -1 : 1; // 地理坐标系下符号与屏幕相反
  };
  for (const paths of [branchPaths, sandPaths]) {
    for (const p of paths) {
      if (!p?.length) continue;
      const s = sideOf(p[Math.floor(p.length / 2)]);
      if (s === -1) left++; else if (s === 1) right++;
      const d = approxDistM(refB, p[p.length - 1]);
      if (d < nearestDistM) { nearestDistM = d; nearest = p[Math.floor(p.length / 2)]; }
    }
  }
  return { left, right, nearest, nearestDistM: nearestDistM === Infinity ? undefined : nearestDistM };}

// ═══════════════════════════════════════════
// 组装器主体
// ═══════════════════════════════════════════

export function assembleStandardOutput(input: AssembleInput): DragonVeinStandardOutput {
  const { veins, dem } = input;
  const warnings: string[] = [...(input.demQualityWarnings ?? [])];

  // ── 人工校正（阶段二 校正闭环）：moveXue 提前解析（labels/节点应用均在其后）──
  const corrections = input.corrections ?? [];
  let xueCoord = input.xueCoord ?? null;
  let xueManual = false;
  let moveXueApplied = false;
  for (const c of corrections) {
    if (c.type !== 'moveXue') continue;
    const nc = (c.payload as { coord?: unknown }).coord;
    if (Array.isArray(nc) && nc.length === 2 && Number.isFinite(nc[0]) && Number.isFinite(nc[1])) {
      xueCoord = [nc[0] as number, nc[1] as number];
      xueManual = true;
      moveXueApplied = true;
    }
  }

  // ── 主脉唯一 ──
  const mains = veins.filter(v => v.level === 'main');
  let main: DragonVein | null = mains[0] ?? null;
  if (mains.length > 1) warnings.push(`检测到 ${mains.length} 条 level='main'，取最强一条为主脉（其余已计入支脉候选）`);
  if (!main && veins.length > 0) {
    main = veins[0];
    warnings.push('无天然主龙，最高强度脉兜底为主脉（低置信）');
  }

  // 其余分流为支脉候选
  const rest = veins.filter(v => v !== main);
  const branchCands = rest.filter(v => v.level === 'branch');
  const sandList = rest.filter(v => v.level !== 'branch');

  // ── 六因子评分 + 排序 ──
  const scored = branchCands
    .map(v => ({ vein: v, score: scoreBranchStrength(v) }))
    .sort((a, b) => b.score.total - a.score.total);

  // ── 自适应剪枝（防过多/防过少）──
  let maxDisplay = BRANCH_HARD_CAP;
  if (scored.length > 0) {
    const goodOnes = scored.filter(s => s.score.total >= BRANCH_MIN_SCORE);
    const medianPlus = Math.ceil(goodOnes.length / 2);
    maxDisplay = Math.min(BRANCH_HARD_CAP, Math.max(BRANCH_DEFAULT_MIN, Math.min(BRANCH_DEFAULT_MAX, medianPlus)));
  }
  const eligible = scored.filter(s => s.score.total >= BRANCH_MIN_SCORE);
  // 排序后 filter 恒取前缀：等价于 eligible.slice(0, maxDisplay)（原双重逻辑为死分支，已简化）
  const finalKept = scored.slice(0, maxDisplay).filter(s => s.score.total >= BRANCH_MIN_SCORE);
  if (finalKept.length < eligible.length) {
    warnings.push(`已按强度剪枝：${scored.length} 条支脉保留 ${finalKept.length} 条展示（阈值 ${BRANCH_MIN_SCORE} 分，其余可手动开启）`);
  }
  // 防过少（诚实化提示）：合格支脉不足 3 条时不凑数、明确告知数据面情况
  if (finalKept.length > 0 && finalKept.length < BRANCH_DEFAULT_MIN) {
    warnings.push(`合格支脉仅 ${finalKept.length} 条（低于推荐 ${BRANCH_DEFAULT_MIN} 条）：该地块山脉发育单一或 DEM 精度不足，结果可信度受限`);
  }

  // ── 开枝点定位（attachIdx）──
  const mainFull = main?.pathFull ?? main?.path ?? [];
  const attachIdxOf = (v: DragonVein): number => {
    if (!mainFull.length || !v.path?.length) return -1;
    let best = -1, bestD = Infinity;
    for (let i = 0; i < mainFull.length; i++) {
      const d = approxDistM(mainFull[i], v.path[0]);
      if (d < bestD) { bestD = d; best = i; }
      if (bestD < 30) break;
    }
    return best;
  };

  const branchRenderStyle = (rank: number): ContractBranchVein['renderStyle'] =>
    rank <= 3
      ? { weight: 3, opacity: 0.9, color: VEIN_RENDER_COLORS.branchStrong }
      : rank <= 6
        ? { weight: 2, opacity: 0.7, color: VEIN_RENDER_COLORS.branchNormal }
        : { weight: 1.5, opacity: 0.5, dashArray: '6,4', color: VEIN_RENDER_COLORS.branchNormal };

  const branchVeins: ContractBranchVein[] = finalKept.map(({ vein, score }, i) => ({
    id: `branch-${String(i + 1).padStart(2, '0')}`,
    rank: i + 1,
    path: vein.path,
    pathFull: vein.pathFull,
    attachIdx: attachIdxOf(vein),
    parentId: 'main' as const,
    strength: vein.strength,
    strengthScore: score,
    sinuosity: vein.sinuosity,
    ridgeContinuity: vein.ridgeContinuity,
    truncated: vein.truncated,
    synthetic: vein.synthetic,
    renderStyle: branchRenderStyle(i + 1),
    ...(vein.plainDragon ? { plainDragon: vein.plainDragon } : {}),
    ...(vein.plainFallback ? { plainFallback: true } : {}),
  }));

  // ── 节点识别 ──
  const nodes = identifyNodes({
    main, dem,
    branches: branchVeins,
    sands: sandList,
    facingDeg: input.facingDeg,
    facingMountain: input.facingMountain,
    tableMountain: input.tableMountain,
    mingTang: input.mingTang,
  });

  // ── 人工校正（阶段二）：moveNode 同 kind 节点坐标替换 + manual 标注；无匹配节点诚实忽略 ──
  let nodeManualCount = 0;
  for (const c of corrections) {
    if (c.type !== 'moveNode') continue;
    const kind = (c.payload as { kind?: unknown }).kind;
    const nc = (c.payload as { coord?: unknown }).coord;
    if (typeof kind !== 'string' || !Array.isArray(nc) || nc.length !== 2
      || !Number.isFinite(nc[0]) || !Number.isFinite(nc[1])) continue;
    const node = nodes.find(n => n.kind === kind);
    if (!node) continue;
    node.coord = [nc[0] as number, nc[1] as number];
    node.manual = true;
    node.evidence = [...(node.evidence ?? []), '人工校正补丁覆盖（手动拖拽位置）'];
    nodeManualCount++;
  }
  if (corrections.some(c => c.type === 'moveNode') && nodeManualCount === 0) {
    warnings.push('moveNode 校正补丁未命中任何传统节点（可能来自旧版本分析），已诚实忽略');
  }
  if (moveXueApplied) {
    warnings.push('穴位坐标已人工校正：xueWei.score 为原穴评分（未对校正点重评）');
  }

  // ── labels ──
  const labels: MapLabel[] = nodes.map(n => ({
    kind: n.kind, coord: n.coord, text: n.name,
    importance: n.confidence >= 0.7 ? 'high' as const : 'medium' as const,
  }));
  branchVeins.forEach(b => {
    const mid = b.path[Math.floor(b.path.length / 2)] ?? b.path[0];
    if (mid) labels.push({ kind: 'branch', coord: mid, text: `支脉${b.rank}`, importance: b.rank <= 3 ? 'medium' : 'low' });
  });

  // ── legend ──
  const legend: LegendItem[] = [
    { key: 'main', label: '主脉', color: '#ef4444', style: 'solid', description: '唯一真实连续山脉脊线（祖山→穴）' },
    { key: 'cross-gorge', label: '过峡过渡段', color: '#ef4444', style: 'dashed-light', description: '显式验证的过峡衔接段（束气，可信度 0.6-0.89）' },
    { key: 'low-confidence', label: '低可信段', color: '#f59e0b', style: 'dashed', description: '剖面验证未完全通过，仅供参考' },
    { key: 'manual', label: '人工校正段', color: '#fbbf24', style: 'solid-manual', description: '用户拖拽校正后的段（可信度视为 1）' },
    { key: 'branch-strong', label: '强支脉', color: '#f97316', style: 'solid', description: '强度评分 Top3 支脉' },
    { key: 'branch-normal', label: '一般支脉', color: '#f59e0b', style: 'solid-dim', description: '通过阈值筛选的中等支脉' },
    { key: 'sand', label: '砂脉（隐藏）', color: '#94a3b8', style: 'dashed-hidden', description: '低于支脉阈值的辅助山脉，可手动开启显示' },
    { key: 'xue', label: '穴位', color: '#fbbf24', style: 'point', description: '综合评分最高穴位' },
    { key: 'node', label: '传统节点', color: '#eab308', style: 'point', description: '太祖/少祖/父母/峡/帐/朝案明堂' },
  ];

  const usedSources = input.demSources ?? [{ name: 'copernicus-glo30', resolutionM: 30, weight: 1 }];
  const hasLowRes = usedSources.some(s => s.resolutionM > 50);

  // 主脉方向（立向参考）
  const direction = main ? lastSegmentBearing(main.pathFull ?? main.path) : { bearing: 0, text: '北' };

  // ── 主脉段级可信度（校正段 manual:true）──
  const segments = buildSegments(main, input.corrections);

  const mainContract: ContractMainVein | null = main ? {
    id: 'main' as const,
    path: main.path,
    pathFull: main.pathFull,
    segments,
    strength: main.strength,
    sinuosity: main.sinuosity,
    ridgeContinuity: main.ridgeContinuity,
    truncated: main.truncated,
    pathSynthetic: main.pathSynthetic,
    gorges: main.gorges,
    gorgeWidthRatio: main.gorgeWidthRatio,
    kaizhangAngle: main.kaizhangAngle,
    ...(main.turnPoints?.length ? { turnPoints: main.turnPoints } : {}),
    direction,
    ...(main.plainDragon ? { plainDragon: main.plainDragon } : {}),
    ...(main.plainFallback ? { plainFallback: true } : {}),
  } : null;

  const demQualityResult = assessDemQuality(dem, hasLowRes, warnings);

  // ── AI 视觉辅助参考线门控（决策②）──
  // 仅 DEM 质量分 <0.5 时保留为纠偏参考；达标时诚实丢弃并告警。
  // 注：当前消费方主要是前端展示层（FengshuiYinPanel 传 visualHints → 注记渲染）；
  // 此门控为未来报告链路（StandardOutput.meta.visualHints 落入报告/导出）预留的统一准入闸——
  // 确保未来接入时不遗漏"DEM 达标即拒绝 AI 纠偏"的诚实化约束。
  let acceptedVisualHints: NonNullable<DragonVeinStandardOutput['meta']['visualHints']> | undefined;
  if (input.visualHints && input.visualHints.length > 0) {
    if (demQualityResult.score < 0.5) {
      acceptedVisualHints = input.visualHints.slice(0, 3).map((h) => ({
        points: h.points,
        confidence: Math.min(1, Math.max(0, h.confidence)),
        simulated: true as const,
        disclaimer: 'AI 视觉输出的建议性参考线，非实测几何，不参与龙脉几何计算与评分',
      }));
      warnings.push(`已采纳 ${acceptedVisualHints.length} 条 AI 影像脊线参考（DEM 质量偏低，仅作展示层纠偏提示）`);
    } else {
      warnings.push('AI 视觉参考线已忽略：DEM 质量达标（无需 AI 纠偏）');
    }
  }

  // v2 新增：形煞清单（modernShas 直接透传，含 basisKind/confidence 诚实化标注）
  const shaList = (input.modernShas ?? []).filter((s) => (s.confidence ?? 1) >= 0.5);
  // confidence <0.5 的要素只提示不扣分——从扣分清单剔除，仅保留在调用方 pitfalls 文案中

  return {
    contractVersion: VEIN_CONTRACT_VERSION,
    mainVein: mainContract,
    branchVeins,
    sandCount: sandList.length,
    nodes,
    xueWei: xueCoord
      ? {
          coord: xueCoord,
          score: input.xueScore ?? 0,
          name: '正穴',
          ...(xueManual ? { manual: true } : {}),
        }
      : null,
    labels,
    legend,
    ...(input.modernShas ? { sha: { count: shaList.length, list: shaList } } : {}),
    ...(input.xueQing ? { xueQing: input.xueQing } : {}),
    meta: {
      ...(input.coverage ? { coverage: input.coverage } : {}),
      strictMode: input.strictMode ?? true,
      strictDegraded: input.strictDegraded ?? false,
      engineVersion: VEIN_ENGINE_VERSION,
      demSources: usedSources,
      demQuality: demQualityResult,
      maxDisplayBranches: maxDisplay,
      branchCountTotal: scored.length,
      crossConfidenceMin: computeCrossConfidenceMin(segments),
      generatedAt: new Date().toISOString(),
      warnings,
      ...(acceptedVisualHints ? { visualHints: acceptedVisualHints } : {}),
    },
  };
}

/**
 * waypoints → 主路径索引区间换算（阶段二 校正闭环：UI rerouteSegment 发 {waypoints:[coord]}，
 * 引擎段级元数据基于路径索引；换算口径 = 各锚点最近邻路径点索引的 min/max）。
 * 无合法锚点时返回 null（调用方诚实忽略，不臆造区间）。
 */
export function waypointsToIndices(
  path: [number, number][],
  waypoints: unknown,
): { startIdx: number; endIdx: number } | null {
  if (!Array.isArray(waypoints) || path.length < 2) return null;
  const pts = (waypoints as unknown[]).filter((p): p is [number, number] =>
    Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (pts.length === 0) return null;
  let startIdx = Infinity;
  let endIdx = -1;
  for (const [wLat, wLng] of pts) {
    let best = -1;
    let bestD = Infinity;
    for (let i = 0; i < path.length; i++) {
      const d = approxDistM(path[i], [wLat, wLng]);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best >= 0) {
      startIdx = Math.min(startIdx, best);
      endIdx = Math.max(endIdx, best);
    }
  }
  if (endIdx < 0) return null;
  return { startIdx, endIdx };
}

/** 构建主脉段级元数据：等长分段赋予 crossConfidence；人工校正段标注 manual:true 并给 1.0 */
function buildSegments(main: DragonVein | null, corrections?: CorrectionPatch[]): VeinSegmentMeta[] {
  if (!main || main.path.length < 2) return [];
  const segLen = 10; // 每 10 个骨架点一段
  const segs: VeinSegmentMeta[] = [];
  const nSegs = Math.ceil(main.path.length / segLen);
  // 段级可信度来源：追踪阶段记入的 turnPoints/synthetic/truncated → 简化为统一基础值；
  // 显式过峡段的细化在 trace 引擎内完成后经 pathFidelity 传播，此处以保守基线给出。
  const baseConf = main.synthetic ? 0.5 : main.truncated ? 0.75 : 0.92;
  const end = main.path.length - 1;
  for (let i = 0; i < nSegs; i++) {
    segs.push({
      fromIdx: i * segLen,
      toIdx: Math.min(end, (i + 1) * segLen),
      crossConfidence: baseConf,
    });
  }
  // 校正段覆盖：payload {startIdx,endIdx} 命中的段 → manual:true / conf 1.0；
  // UI 发 {waypoints:[coord]} 时换算为路径索引区间（阶段二 校正闭环）
  for (const c of corrections ?? []) {
    if (c.type !== 'rerouteSegment') continue;
    const startIdx = Number(c.payload.startIdx ?? -1);
    const endIdx = Number(c.payload.endIdx ?? -1);
    if (!(startIdx >= 0 && endIdx > startIdx)) {
      // UI 发 {waypoints:[coord]} 时换算为路径索引（阶段二 校正闭环）；
      // 换算结果允许单点（start==end，命中包含该点的段）；显式索引型要求区间严格递增
      const idx = waypointsToIndices(main.path, c.payload.waypoints);
      if (!idx) continue;
      if (idx.startIdx < idx.endIdx) {
        for (const s of segs) {
          if (s.fromIdx >= idx.startIdx && s.toIdx <= idx.endIdx) {
            s.crossConfidence = 1;
            s.manual = true;
          }
        }
      } else {
        for (const s of segs) {
          if (s.fromIdx <= idx.startIdx && idx.startIdx < s.toIdx) {
            s.crossConfidence = 1;
            s.manual = true;
          }
        }
      }
      continue;
    }
    for (const s of segs) {
      if (s.fromIdx >= startIdx && s.toIdx <= endIdx) {
        s.crossConfidence = 1;
        s.manual = true;
      }
    }
  }
  return segs;
}

function computeCrossConfidenceMin(segments: VeinSegmentMeta[]): number {
  if (segments.length === 0) return 1;
  return Math.min(...segments.map(s => s.crossConfidence));
}

// ═════════════════════════════════════
// OSM 水体栅格化（水系禁区）
// ═════════════════════════════════════

/**
 * 将 OSM 水体折线栅格化为禁区掩码（1=禁入）。
 * 缓冲半径 bufferCells 像素（约 45-75m）：河道实际宽度 + 安全边距，
 * 防止脊线追踪末点落在河漫滩上。
 */
export function rasterizeWaterBodies(
  dem: DEMGrid,
  bodies: Array<{ coordinates: [number, number][] }>,
  bufferCells: number,
): Uint8Array {
  const mask = new Uint8Array(dem.width * dem.height);
  if (!bodies?.length) return mask;
  for (const b of bodies) {
    if (!b.coordinates || b.coordinates.length === 0) continue;
    for (const [lat, lng] of b.coordinates) {
      // 折线顶点所在格 + 邻域缓冲（逐段太重，顶点间距通常 < 格距，够用）
      const cr = (() => { try { return coordToGridLocal(dem, lat, lng); } catch { return null; } })();
      if (!cr) continue;
      const c = cr[0], r = cr[1];
      for (let dr = -bufferCells; dr <= bufferCells; dr++) {
        for (let dc = -bufferCells; dc <= bufferCells; dc++) {
          // 圆形缓冲（非方形）
          if (dc * dc + dr * dr > bufferCells * bufferCells) continue;
          const nc = c + dc, nr = r + dr;
          if (nc < 0 || nc >= dem.width || nr < 0 || nr >= dem.height) continue;
          mask[nr * dem.width + nc] = 1;
        }
      }
    }
  }
  return mask;
}

/** 本地坐标转换（避免循环依赖 terrain.ts 运行时代码——terrain 只被类型引用） */
function coordToGridLocal(dem: DEMGrid, lat: number, lng: number): [number, number] {
  const [minLng, minLat, , ] = dem.bbox as [number, number, number, number];
  const c = Math.round((lng - minLng) / ((dem.bbox[2] - dem.bbox[0]) / dem.width));
  const r = Math.round((lat - minLat) / ((dem.bbox[3] - dem.bbox[1]) / dem.height));
  return [Math.max(0, Math.min(dem.width - 1, c)), Math.max(0, Math.min(dem.height - 1, r))];
}
