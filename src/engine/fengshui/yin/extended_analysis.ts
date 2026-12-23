/**
 * 阴宅形势引擎 — 扩展分析聚合器（E1.5）
 *
 * 统一调度 E1.1 龙法深化 / E1.2 砂法扩展 / E1.3 水法细分 /
 * E1.4 穴位吉凶热区，聚合标注与特征标记，供 analyzeYinHouse
 * 主流程单点挂载（接线逻辑全部收敛于此，index.ts 改动 ≤30 行）。
 */

import type { DragonVein, WaterFeature } from '../types.ts';
import type { MapAnnotation } from '../annotation_schema.ts';
import type { DEMGrid } from './terrain.ts';
import { computeDragonMorphology } from './dragon_vein_trace.ts';
import { analyzeDragonDirection } from './dragon_vein.ts';
import { classifyDragonAdvanced, verdictDragonAuthenticity } from './dragon_classify.ts';
import type { DragonClassification, DragonAuthenticityVerdict } from './dragon_classify.ts';
import { detectExtendedSands } from './sand_extended.ts';
import type { ExtendedSandResult } from './sand_extended.ts';
import { analyzeWaterExtended } from './water_extended.ts';
import type { WaterExtendedResult } from './water_extended.ts';
import { computeXueHeatmap } from './xue_heatmap.ts';
import type { XueHeatmapResult } from './xue_heatmap.ts';
import { analyzeBendijiang } from './bendijiang_luantou.ts';
import type { BendijiangResult } from './bendijiang_luantou.ts';

/** 阴宅扩展分析聚合结果 */
export interface YinExtendedAnalysis {
  /** E1.1 龙法深化（主龙路径过短时为 null） */
  dragonClassification: DragonClassification | null;
  /** B2607 龙真伪联合裁断（人子须知 L476「只入首近穴数节内察之」；rushou 缺失时为 null） */
  dragonAuthenticity: DragonAuthenticityVerdict | null;
  /** E1.2 砂法扩展 */
  extendedSands: ExtendedSandResult;
  /** E1.3 水法细分 */
  waterExtended: WaterExtendedResult;
  /** E1.4 穴位吉凶热区 */
  xueHeatmap: XueHeatmapResult;
  /** E1.6 本地姜峦头诀（三畏忌/过峡迎送结穴预测/下砂进神，B156） */
  bendijiang: BendijiangResult | null;
  /**
   * B4091 — **逐项降级必须可解释**（B3807 口径：降级可以是正常态，但必须说明原因）。
   *
   * 本文件五个子分析各自 `try/catch` 独立降级（设计如此，避免一处异常拖垮全部），
   * 但 catch 里只有 `console.warn` ⇒ 面板对应块**静默消失**，用户看不出"是这块没算、还是算出来是空的"。
   *
   * 现：每个 catch 把"哪一块 + 原始错误摘要"记进本数组，随结果返回。
   */
  degradedSections?: { section: string; reason: string }[];
  /** 全部合并标注（供地图渲染层直接消费） */
  annotations: MapAnnotation[];
  /** 全部特征标记（去重，供 PassageRuleContext.terrainFeatures 注入） */
  features: string[];
}

/**
 * 执行阴宅扩展分析（E1.1-E1.4 聚合）
 *
 * 各子分析相互独立，任一子分析异常不影响其余（逐项 try/catch 降级）。
 *
 * @param dem           DEM 网格
 * @param dragonVeins   已提取的龙脉
 * @param waterFeatures 已提取的水系
 * @param xuePoint      主穴坐标 [lat, lng]
 * @param facingDegree  主穴朝向（度，0=北顺时针）
 * @param waterEntry    来水（可选）
 * @param waterExit     去水（可选）
 * @param slope         预计算坡度网格（可选，热区复用）
 * @param flowAcc       预计算汇水网格（可选，热区跳水体）
 */
export function runYinExtendedAnalysis(
  dem: DEMGrid,
  dragonVeins: DragonVein[],
  waterFeatures: WaterFeature[],
  xuePoint: [number, number],
  facingDegree: number,
  waterEntry?: WaterFeature,
  waterExit?: WaterFeature,
  slope?: Float32Array,
  flowAcc?: Float32Array,
  // B2607：主龙开帐真伪数据（index.ts curtainMain，B2606 detectCurtainSpread 产出）
  curtain?: import('../types.ts').CurtainSpreadInfo | null,
  // B2615：以穴辨之（假龙必无穴真龙必有穴）——index.ts bestPoints 汇总（候选数+最优分）
  xueAuth?: { candidateCount: number; topScore: number } | null,
): YinExtendedAnalysis {
  const annotations: MapAnnotation[] = [];
  const featureSet = new Set<string>();
  /** B4091：逐项降级的登记表（section = 面板上的块名，reason = 原始错误摘要） */
  const degradedSections: { section: string; reason: string }[] = [];
  const markDegraded = (section: string, err: unknown) => {
    degradedSections.push({ section, reason: String((err as Error)?.message ?? err).slice(0, 120) });
  };
  const sittingDegree = (facingDegree + 180) % 360;

  // ── E1.1 龙法深化（主龙入首五式/九势/剥换开帐） ──
  // B2634：主脉门槛 path≥5 → ≥2——《人子须知》辨龙真假「只入首近穴数节内察之」：近穴数节即可察，
  // 两点即有入首向；classifyRushou/analyzeDragonDirection 对 path<3/<2 均自带 fallback，
  // computeDragonMorphology 纯算术鲁棒。原 ≥5 门槛致小地块/粗网格（主脉 4 点）时龙法深化与
  // 龙真伪裁断静默缺失（dragonClassification=null → 前端 3D 角标+面板行双不显示，FN）。
  let dragonClassification: DragonClassification | null = null;
  const mainVein = dragonVeins.find(v => v.level === 'main') || dragonVeins[0];
  if (mainVein && mainVein.path.length >= 2) {
    try {
      const morphology = computeDragonMorphology(
        mainVein.path, dem, mainVein.strength, mainVein.ridgeContinuity ?? 0.5,
      );
      const { turns } = analyzeDragonDirection(mainVein);
      const branchCount = dragonVeins.filter(v => v.level === 'branch').length;
      dragonClassification = classifyDragonAdvanced(
        dem, mainVein, xuePoint, sittingDegree, morphology, turns, branchCount,
      );
      annotations.push(...dragonClassification.annotations);
      dragonClassification.features.forEach(f => featureSet.add(f));
    } catch (err) {
      console.warn('[扩展分析] 龙法深化失败，跳过：', err);
      markDegraded('龙法深化', err);
    }
  }

  // ── B2607 龙真伪联合裁断（人子须知 L476：只入首近穴数节内察之） ──
  let dragonAuthenticity: DragonAuthenticityVerdict | null = null;
  if (dragonClassification) {
    try {
      // 主判据=rushou；佐证=主龙开帐真伪（B2606）+以穴辨之（B2615 bestPoints 汇总）
      dragonAuthenticity = verdictDragonAuthenticity(dragonClassification.rushou, curtain ?? null, xueAuth ?? null);
    } catch (err) {
      console.warn('[扩展分析] 龙真伪裁断失败，跳过：', err);
      markDegraded('龙真伪裁断', err);
    }
  }

  // ── E1.2 砂法扩展（捍门华表/北辰罗星/下关/官曜/插耳蝉翼） ──

  // ── E1.2 砂法扩展（捍门华表/北辰罗星/下关/官曜/插耳蝉翼） ──
  let extendedSands: ExtendedSandResult = { sands: [], annotations: [], features: [] };
  try {
    extendedSands = detectExtendedSands(dem, xuePoint, facingDegree, waterExit);
    annotations.push(...extendedSands.annotations);
    extendedSands.features.forEach(f => featureSet.add(f));
  } catch (err) {
    console.warn('[扩展分析] 砂法扩展失败，跳过：', err);
      markDegraded('砂法扩展', err);
  }

  // ── E1.3 水法细分（五形水城/九曲/虾须合襟/天门地户） ──
  let waterExtended: WaterExtendedResult = {
    cityForms: [], jiuqu: null, xiaxuHejin: null, tianmenDihu: null, waterJu: null,
    // B5648：默认对象也要写明"为什么没有水局数据"，避免与"判定为无"混淆
    waterJuNote: '水形扩展分析未执行（上游输入缺失或异常）',
    annotations: [], features: [],
  };
  try {
    waterExtended = analyzeWaterExtended(
      dem, xuePoint, facingDegree, waterEntry ?? null, waterExit ?? null, waterFeatures,
    );
    annotations.push(...waterExtended.annotations);
    waterExtended.features.forEach(f => featureSet.add(f));
  } catch (err) {
    console.warn('[扩展分析] 水法细分失败，跳过：', err);
      markDegraded('水法细分', err);
  }

  // ── E1.4 穴位吉凶热区（轻量四因子网格） ──
  let xueHeatmap: XueHeatmapResult = {
    grid: new Float32Array(0), cols: 0, rows: 0,
    bounds: dem.bbox, min: 0, max: 0, validCount: 0,
  };
  try {
    xueHeatmap = computeXueHeatmap(dem, dragonVeins, waterFeatures, {
      resolution: 24, facing: facingDegree, slope, flowAcc,
    });
  } catch (err) {
    console.warn('[扩展分析] 吉凶热区计算失败，跳过：', err);
    markDegraded('穴位吉凶热区', err);
  }

  // ── E1.6 本地姜峦头诀（三畏忌/过峡迎送结穴预测/下砂进神，B156） ──
  let bendijiang: BendijiangResult | null = null;
  try {
    if (mainVein && mainVein.path.length >= 10) {
      // 过峡点集：优先脉体自带 gorges，回退 E1.1 剥换点
      const gorgePositions: [number, number][] =
        (mainVein.gorges && mainVein.gorges.length > 0)
          ? mainVein.gorges
          : (dragonClassification?.bohuan ?? []).map((b) => b.position);
      bendijiang = analyzeBendijiang(
        dem, mainVein.path, xuePoint, facingDegree, waterExit,
        gorgePositions.slice(0, 4),
      );
      annotations.push(...bendijiang.annotations);
      bendijiang.features.forEach((f) => featureSet.add(f));
    }
  } catch (err) {
    console.warn('[扩展分析] 本地姜峦头诀分析失败，跳过：', err);
    markDegraded('本地姜峦头诀', err);
  }

  return {
    ...(degradedSections.length > 0 ? { degradedSections } : {}),
    dragonClassification,
    dragonAuthenticity,
    extendedSands,
    waterExtended,
    xueHeatmap,
    bendijiang,
    annotations,
    features: Array.from(featureSet),
  };
}
