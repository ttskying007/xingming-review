/**
 * 阴宅形势引擎 — 点穴评分
 *
 * 生成候选穴位，综合龙、砂、水、穴、向五要素评分，
 * 排序返回最优穴位。
 */

import type { DragonVein, WaterFeature, XuePoint, TerrainFeature, AncientScoringCriteria, FourSymbols } from '../types.ts';
import type { DEMGrid } from './terrain.ts';
import {
  getElevation,
  coordToGrid,
  gridToCoord,
  degreeToMountain,
  computeSlope,
  computeFlowAccumulation,
  computeAspect,
  distanceToCircleEdgeKm,
  haversineDistanceKm,
  withinRadius,
} from './terrain.ts';
import { analyzeFourSymbols } from './four_symbols.ts';
import { findFacingMountain, findTableMountain, analyzeMingTang, calculateFacing } from './mountain_method.ts';
import { nineStarScoreAdjust } from './nine_star_peaks.ts';
import { determineDaozhang } from './daozhang_method.ts';
// M2-T2.2：五维权重收敛常量（'综合' 预设共享 weights.ts）与形家 F1/F2/F3 挂接
import { DRAGON_W, SAND_W, WATER_W, XUE_W, FACING_W } from './weights.ts';
import { xueShapeDelta, wuxingFitDelta, peakFormScore, type PeakScoringContext } from './xingjia_peak.ts';
import type { SandOrientationResult } from './xingjia_xue.ts';
// M3-T3.2：卫星 NDWI 栅格上下文（F7，satellite_index.ts 产出）
import { sampleSatelliteIndex, NDWI_WATER_THRESHOLD, type SatelliteIndexResult } from './satellite_index.ts';
// B3292：影像水缘派生（OSM 无水时的补盲证据）
import { deriveSatelliteWaterEdge, deriveWaterEdgeFromImagery } from './satellite_shoreline.ts';
import { evaluateSanheWater, findWaterGate, detectWaterShape, detectAllWaterShapes, detectArcShape } from './water_method.ts';
import type { WaterShapeResult } from './water_method.ts';
import type { OSMRoad, OSMWaterBody } from '../dem_client.ts';
import { analyzeLuopan, analyzeThreePlates } from '../luopan_engine.ts';
import logger from '../../../utils/logger.ts';

// ═══════════════════════════════════════════
// 后天八卦映射（二十四山 → 后天八卦）
// ═══════════════════════════════════════════

const HOUTIAN_BAGUA: Record<string, string> = {
  '壬': '坎', '子': '坎', '癸': '坎',
  '丑': '艮', '艮': '艮', '寅': '艮',
  '甲': '震', '卯': '震', '乙': '震',
  '辰': '巽', '巽': '巽', '巳': '巽',
  '丙': '离', '午': '离', '丁': '离',
  '未': '坤', '坤': '坤', '申': '坤',
  '庚': '兑', '酉': '兑', '辛': '兑',
  '戌': '乾', '乾': '乾', '亥': '乾',
};

// ═══════════════════════════════════════════
// 五行属性（二十四山）
// ═══════════════════════════════════════════

/** 二十四山五行属性
 *  壬子癸=水，丑艮=土，寅甲=木，卯乙=木，辰=土，巽巳=木/火，
 *  丙午丁=火，未坤=土，申庚=金，酉辛=金，戌=土，乾亥=金/水
 */
const MOUNTAIN_WUXING: Record<string, string> = {
  '壬': '水', '子': '水', '癸': '水',
  '丑': '土', '艮': '土',
  '寅': '木', '甲': '木', '卯': '木', '乙': '木',
  '辰': '土', '巽': '木', '巳': '火',
  '丙': '火', '午': '火', '丁': '火',
  '未': '土', '坤': '土',
  '申': '金', '庚': '金', '酉': '金', '辛': '金',
  '戌': '土', '乾': '金', '亥': '水',
};

/** 三元龙分类
 *  地元龙：子午卯酉（四正）
 *  天元龙：乾坤艮巽（四维）
 *  人元龙：其余十二山
 */
const SANYUAN_LONG: Record<string, '地元龙' | '天元龙' | '人元龙'> = {
  '壬': '人元龙', '子': '地元龙', '癸': '人元龙',
  '丑': '人元龙', '艮': '天元龙', '寅': '人元龙',
  '甲': '人元龙', '卯': '地元龙', '乙': '人元龙',
  '辰': '人元龙', '巽': '天元龙', '巳': '人元龙',
  '丙': '人元龙', '午': '地元龙', '丁': '人元龙',
  '未': '人元龙', '坤': '天元龙', '申': '人元龙',
  '庚': '人元龙', '酉': '地元龙', '辛': '人元龙',
  '戌': '人元龙', '乾': '天元龙', '亥': '人元龙',
};

/** 五行相生关系：木→火→土→金→水→木 */
const WUXING_SHENG: Record<string, string> = {
  '木': '火', '火': '土', '土': '金', '金': '水', '水': '木',
};

/** 五行相克关系：木→土→水→火→金→木 */
const WUXING_KE: Record<string, string> = {
  '木': '土', '土': '水', '水': '火', '火': '金', '金': '木',
};

/** 五行相生验证结果 */
export interface WuxingValidation {
  sittingMountain: string;
  facingMountain: string;
  sittingWuxing: string;
  facingWuxing: string;
  /** B3863：山名解析不出时 relation 必须是 **'未知'**，不许被兜底成「比和」 */
  relation: '相生' | '相克' | '比和' | '未知';
  /** B3863：坐/向五行是否都解析成功（false ⇒ relation 无意义，评分不做调整） */
  wuxingResolved: boolean;
  /** B3863：坐/向三元龙是否都解析成功（false ⇒ 既不加"同属"分也不判"出卦"） */
  yuanResolved: boolean;
  sittingYuan: '地元龙' | '天元龙' | '人元龙';
  facingYuan: '地元龙' | '天元龙' | '人元龙';
  isSameYuan: boolean;
  isChuGua: boolean;
  scoreAdjustment: number;
  notes: string;
}

// ═══════════════════════════════════════════
// 评分明细数据结构
// ═══════════════════════════════════════════

/**
 * 评分分项明细 — 每个维度的评分计算过程
 * 让用户看到"因子名称 → 实际测量值 → 理想标准 → 贡献分值 → 古籍依据"
 */
export interface ScoreBreakdown {
  dimension: 'dragon' | 'sand' | 'water' | 'xue' | 'facing';
  /**
   * 该维度的**最终得分**。
   *
   * B4428 —— 必须与实际消费的分维分**保持一致**：水维在 breakdown 建好之后还会被
   * 道路形煞 / 穿心煞 / 现代设施 / 水路煞改动（`scoreWaterWithBreakdown` 不知道这些输入），
   * 旧实现不同步 ⇒ 实测 汉阳陵「水 29」而明细 `totalScore 0`、宋陵「水 36」而明细 `51`
   * ⇒ 面板「最低项为什么」**解释不了显示的分**。
   */
  totalScore: number;
  /**
   * 基分（B4428）：`baseScore + Σfactors[].contribution === totalScore`。
   *
   * factors 里的贡献都是**增减量**，基分（如"水口关锁前的底分"）此前无处可查，
   * 读者按明细求和永远算不出 totalScore。缺省时不展示。
   */
  baseScore?: number;
  factors: ScoreFactor[];
}

export interface ScoreFactor {
  /** 因子名称 */
  name: string;
  /** 实际测量值 */
  measurement: string;
  /** 理想标准 */
  ideal: string;
  /** 贡献分值 */
  contribution: number;
  /** 古籍依据/推理 */
  reasoning: string;
  /**
   * **B5240 —— `contribution: 0` 有两种含义，必须能分开**：
   *  - `scoring: false`（显式）＝**设计上就不计分**（参考测量 / 提示性建议）；
   *  - 缺省（=计分）但贡献恒 0 ＝**可疑**（触发条件从未满足 / 依赖字段没接上）。
   *
   * 由来：`audit_judgement_trigger_rate` 的软判据汇总（B5240）在 12 地块量出 4 个 Σ=0 因子
   * （龙脉长度 / 龙脉节数 / 不足方位警告 / 理想朝向），而前两个的 `ideal: '>500m为有力'`
   * 读起来像「会加分」—— 混在一张表里就会把「设计如此」当成「判据坏了」。
   */
  scoring?: boolean;
}

/**
 * 验证坐向五行相生与三元龙匹配
 *
 * 依据：
 * - 五行相生：木生火、火生土、土生金、金生水、水生木
 * - 三元龙：地元龙(子午卯酉)、天元龙(乾坤艮巽)、人元龙(其余)
 * - 坐山与朝向应同属一元龙，否则标记「出卦」
 */
export function validateFacingWuxing(
  facingDegree: number,
  degreeToMountainFn: (deg: number) => string,
): WuxingValidation {
  const facingMountain = degreeToMountainFn(facingDegree);
  const sittingMountain = degreeToMountainFn((facingDegree + 180) % 360);

  /**
   * B3863：**兜底值不许让"对比"变成通过**（B3861 同类；本处落在阴宅点穴的朝向优选因子）。
   * 原写法两侧各自 `|| '土'` / `|| '人元龙'` 再比相等：
   *   · 两侧都没解析 ⇒ 五行恒等 ⇒ 判「比和」；
   *   · 两侧都没解析 ⇒ 三元龙恒等 ⇒ 判「同属元龙」并 **+5 分**（缺数据被算成加分项）。
   * 现在先判解析成功；任一侧缺失 ⇒ `relation='未知'`，出卦/同属分支都走"无法判定"，评分不调整。
   */
  const sittingWuxingRaw = MOUNTAIN_WUXING[sittingMountain];
  const facingWuxingRaw = MOUNTAIN_WUXING[facingMountain];
  const sittingWuxing = sittingWuxingRaw ?? '土';
  const facingWuxing = facingWuxingRaw ?? '土';
  const wuxingResolved = !!sittingWuxingRaw && !!facingWuxingRaw;

  // 五行关系判定（未解析 ⇒ 未知）
  let relation: '相生' | '相克' | '比和' | '未知';
  if (!wuxingResolved) {
    relation = '未知';
  } else if (sittingWuxing === facingWuxing) {
    relation = '比和';
  } else if (WUXING_SHENG[sittingWuxing] === facingWuxing || WUXING_SHENG[facingWuxing] === sittingWuxing) {
    relation = '相生';
  } else {
    relation = '相克';
  }

  // 三元龙匹配（未解析 ⇒ 既不算"同属"也不判"出卦"）
  const sittingYuanRaw = SANYUAN_LONG[sittingMountain];
  const facingYuanRaw = SANYUAN_LONG[facingMountain];
  const sittingYuan = sittingYuanRaw ?? '人元龙';
  const facingYuan = facingYuanRaw ?? '人元龙';
  const yuanResolved = !!sittingYuanRaw && !!facingYuanRaw;
  const isSameYuan = yuanResolved && sittingYuan === facingYuan;
  const isChuGua = yuanResolved && !isSameYuan;

  // 评分调整
  let scoreAdjustment = 0;
  const noteParts: string[] = [];

  if (relation === '相生') {
    scoreAdjustment += 8;
    noteParts.push(`坐${sittingMountain}(${sittingWuxing})向${facingMountain}(${facingWuxing})，五行相生`);
  } else if (relation === '相克') {
    scoreAdjustment -= 15;
    noteParts.push(`坐${sittingMountain}(${sittingWuxing})向${facingMountain}(${facingWuxing})，五行相克`);
  } else {
    noteParts.push(`坐${sittingMountain}(${sittingWuxing})向${facingMountain}(${facingWuxing})，五行比和`);
  }

  if (!yuanResolved) {
    // B3863：缺数据 ⇒ 不加分也不扣分，并写明"无法判定"
    noteParts.push(`三元龙无法判定（坐向山名未解析，兜底值不代表结论）`);
  } else if (isChuGua) {
    scoreAdjustment -= 10;
    noteParts.push(`出卦(${sittingYuan}对${facingYuan})`);
  } else {
    scoreAdjustment += 5;
    noteParts.push(`三元龙同属${sittingYuan}`);
  }

  return {
    sittingMountain,
    facingMountain,
    sittingWuxing,
    facingWuxing,
    relation,
    wuxingResolved,
    yuanResolved,
    sittingYuan,
    facingYuan,
    isSameYuan,
    isChuGua,
    scoreAdjustment,
    notes: noteParts.join('；'),
  };
}

// ═══════════════════════════════════════════
// 权重预设系统（多流派评分偏好）
// ═══════════════════════════════════════════

/** 权重预设名称 */
export type WeightPresetName = '峦头派' | '水法派' | '理气派' | '综合';

/**
 * 多套权重预设，用于不同风水流派的评分偏好
 *
 * - 峦头派：重龙脉、砂手，轻理气
 * - 水法派：重水法，兼顾龙穴向
 * - 理气派：重穴向理气，龙砂次之
 * - 综合：默认均衡权重
 */
export const WEIGHT_PRESETS: Record<WeightPresetName, {
  dragon: number;
  sand: number;
  water: number;
  xue: number;
  xiang: number; // 对应 facing（向）
}> = {
  '峦头派': { dragon: 0.30, sand: 0.25, water: 0.20, xue: 0.15, xiang: 0.10 },
  '水法派': { dragon: 0.20, sand: 0.15, water: 0.35, xue: 0.15, xiang: 0.15 },
  '理气派': { dragon: 0.15, sand: 0.15, water: 0.20, xue: 0.25, xiang: 0.25 },
  '综合': { dragon: DRAGON_W, sand: SAND_W, water: WATER_W, xue: XUE_W, xiang: FACING_W },
};

// ═══════════════════════════════════════════
// 古籍评分标准（五维）
// ═══════════════════════════════════════════

/** 五维评分的古籍断语标准 */
export const ANCIENT_CRITERIA: Required<AncientScoringCriteria> = {
  dragon: {
    references: [
      '《撼龙经》"龙如美女步红罗，节节生峰起处多"',
      '《疑龙经》"龙行顿起峰峦秀，起伏高低步步高"',
      '《葬书》"势如万马，自天而下"',
    ],
    description: '龙脉宜起伏有致、节节生峰，主龙宜雄壮有力，支龙宜环抱护卫。来龙有力则穴位根基稳固。',
  },
  sand: {
    references: [
      '《葬书》"青龙蜿蜒，白虎驯服"',
      '《撼龙经》"左辅右弼生欢喜，前朝后案喜重重"',
      '《地理人子须知》"砂如奴婢侍从，护卫主山"',
    ],
    description: '砂手宜左右环抱、青龙略高于白虎，四象完整则气聚不散。砂手如侍卫拱主，过远则护卫不力。',
  },
  water: {
    references: [
      '《水龙经》"水对三叉细认踪"',
      '《葬书》"气乘风则散，界水则止"',
      '《青囊经》"天分星宿，地列山川，气行于地，形丽于天"',
    ],
    description: '水法以来水长生、帝旺、临官方为吉，去水宜从衰、病、死方出。水口宜有关锁，水聚明堂主大富。',
  },
  xue: {
    references: [
      '《葬书》"土高水深，郁草茂林"',
      '《撼龙经》"穴如美女步红罗，高低肥瘦要停匀"',
      '《疑龙经》"穴场平正最为良"',
    ],
    description: '穴场宜平坦开阔，坡度适中（5-12度最佳），排水良好，土质坚实。过高则气散，过低则气沉。',
  },
  facing: {
    references: [
      '《葬书》"占山之法，以势为难，而形次之"',
      '《催官篇》"朝山宜端正圆净"',
      '《撼龙经》"贪狼顿笏耸前朝"',
    ],
    description: '朝向宜与来龙方向相反（龙从来方，穴朝去方），前方宜开阔，有朝山案山为佳。',
  },
};

/**
 * 生成评分摘要（含古籍断语）
 */
export function generateScoreSummary(xuePoint: XuePoint): {
  total: string;
  dragon: string;
  sand: string;
  water: string;
  xue: string;
  facing: string;
} {
  const { dragon, sand, water, xue, facing } = xuePoint.scores;
  return {
    total: `综合评分${xuePoint.score}分 — ${xuePoint.score >= 80 ? '上吉之地' : xuePoint.score >= 60 ? '中吉之地' : xuePoint.score >= 40 ? '可用之地' : '不宜立穴'}`,
    dragon: `来龙${dragon}分 — ${dragon >= 80 ? '龙脉雄壮，节节生峰' : dragon >= 60 ? '来龙有力，起伏适中' : '来龙偏弱，气势不足'}`,
    sand: `砂手${sand}分 — ${sand >= 80 ? '四象俱全，青龙蜿蜒白虎驯服' : sand >= 60 ? '砂手环抱，护卫尚可' : '砂手不足，护卫不力'}`,
    water: `水法${water}分 — ${water >= 80 ? '水法上吉，来去合局' : water >= 60 ? '水法尚可，来去尚宜' : '水法欠佳，来去不合'}`,
    xue: `穴场${xue}分 — ${xue >= 80 ? '穴场平坦，土高水深' : xue >= 60 ? '穴场适中，地势尚可' : '穴场不佳，地形不宜'}`,
    facing: `朝向${facing}分 — ${facing >= 80 ? '朝向合龙，前朝后案' : facing >= 60 ? '朝向尚可，前方较开阔' : '朝向偏龙，前方逼仄'}`,
  };
}

// ═══════════════════════════════════════════
// 穴形识别
// ═══════════════════════════════════════════

/**
 * 穴形识别 - 基于穴位周围地形形态
 * 依据：《地理五诀》九种穴形分类
 * 窝穴：四周高中间低（凹形）
 * 钳穴：左右两侧延伸如钳（U形）
 * 乳穴：前方突出如乳头
 * 突穴：穴位明显高于周围
 * 平阳穴：地势平坦，高差极小
 */
export type XueShape = '窝穴' | '钳穴' | '乳穴' | '突穴' | '平阳穴' | '骑龙穴' | '仰卧穴' | '侧卧穴' | '悬崖穴';

export function identifyXueShape(
  dem: DEMGrid,
  x: number,
  y: number,
  facing: number,
): { shape: XueShape; confidence: number; score: number } {
  const centerElev = getElevation(dem, x, y);
  if (isNaN(centerElev)) {
    return { shape: '平阳穴', confidence: 0.3, score: 50 };
  }

  // 5×5 邻域高程统计
  const values: number[] = [];
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (dx === 0 && dy === 0) continue;
      const e = getElevation(dem, x + dx, y + dy);
      if (!isNaN(e)) values.push(e);
    }
  }
  if (values.length === 0) {
    return { shape: '平阳穴', confidence: 0.3, score: 50 };
  }

  const avg = values.reduce((a, b) => a + b, 0) / values.length;
  const std = Math.sqrt(values.reduce((a, b) => a + (b - avg) ** 2, 0) / values.length);
  const centerVsAvg = centerElev - avg;

  // 按朝向采样前/后/左/右高程
  const sampleDir = (dirDeg: number, steps = 2): number => {
    const rad = dirDeg * (Math.PI / 180);
    let sum = 0;
    let count = 0;
    for (let s = 1; s <= steps; s++) {
      const c = Math.round(x + Math.sin(rad) * s);
      const r = Math.round(y - Math.cos(rad) * s);
      if (c >= 0 && c < dem.width && r >= 0 && r < dem.height) {
        const e = getElevation(dem, c, r);
        if (!isNaN(e)) {
          sum += e;
          count++;
        }
      }
    }
    return count > 0 ? sum / count : NaN;
  };

  const frontElev = sampleDir(facing, 2);
  const backElev = sampleDir((facing + 180) % 360, 2);
  const leftElev = sampleDir((facing - 90 + 360) % 360, 2);
  const rightElev = sampleDir((facing + 90) % 360, 2);

  // 平阳穴：高差极小
  if (std < 3 && Math.abs(centerVsAvg) < 3) {
    return { shape: '平阳穴', confidence: 0.85, score: 65 };
  }

  // 窝穴：中心明显低于四周
  if (centerVsAvg < -5 && std < 8) {
    return { shape: '窝穴', confidence: 0.85, score: 90 };
  }

  // 钳穴：左右高>中心，前后相对低
  if (!isNaN(leftElev) && !isNaN(rightElev) && leftElev > centerElev && rightElev > centerElev) {
    return { shape: '钳穴', confidence: 0.75, score: 85 };
  }

  // 乳穴：后高>中心，中心前方有小突起
  if (!isNaN(backElev) && backElev > centerElev && !isNaN(frontElev) && frontElev > centerElev) {
    return { shape: '乳穴', confidence: 0.7, score: 80 };
  }

  // 突穴：中心明显高于四周
  if (centerVsAvg > 5) {
    return { shape: '突穴', confidence: 0.75, score: 75 };
  }

  // 骑龙穴：起伏剧烈且中心偏高
  if (std > 15 && centerVsAvg > 3) {
    return { shape: '骑龙穴', confidence: 0.5, score: 55 };
  }

  // 仰卧穴：中心明显低且周围起伏大
  if (centerVsAvg < -8 && std > 12) {
    return { shape: '仰卧穴', confidence: 0.45, score: 50 };
  }

  // 侧卧穴：明显侧向倾斜
  if (std > 12 && Math.abs(centerVsAvg) > 8) {
    const leftHigher = !isNaN(leftElev) && leftElev > centerElev + 5;
    const rightHigher = !isNaN(rightElev) && rightElev > centerElev + 5;
    if (leftHigher || rightHigher) {
      return { shape: '侧卧穴', confidence: 0.4, score: 45 };
    }
  }

  // 悬崖穴：高差极大且中心低
  if (std > 20 && centerVsAvg < -10) {
    return { shape: '悬崖穴', confidence: 0.35, score: 30 };
  }

  return { shape: '平阳穴', confidence: 0.5, score: 60 };
}

// ═══════════════════════════════════════════
// 地形适宜性过滤
// ═══════════════════════════════════════════

/**
 * 判断一个候选点是否位于适宜的地形上
 * 排除：水域、陡坡(>25°)、悬崖
 * 优选：平坦开阔地(5-15°)、微高地
 *
 * 兼容真实 SRTM/ALOS DEM 数据：
 * - 坡度基于 3×3 邻域高程差分计算，天然适配不同分辨率
 * - 汇水面积阈值按像素数设定，30m 分辨率下 50 像素 ≈ 0.045km²
 * - 悬崖检测基于 5×5 窗口高程突变，绝对高差阈值不依赖分辨率
 * - limits 可传入自适应阈值（陡峭山区放宽），缺省保持原 25°/30m 行为
 */
/**
 * B4412 —— **自适应地形阈值只算一处**（筛选与评分必须同一口径）。
 *
 * 现场：`generateXueCandidates()` 用 `slopeMax = max(25°, 坡度P75)` 放宽陡峭山区的筛选，
 * 但 `scoreXueWithBreakdown()` 调 `isTerrainSuitable()` 时**没传 limits** ⇒ 仍用默认 25°，
 * 于是"按自适应被选进来的坡地候选"在评分时被判「地形不适宜立穴」，直接给 **15 分**
 * （实测明长陵/明孝陵 `xue 15`，两处都是山坡上的帝陵）。
 *
 * 记忆化：`slope` 数组在一轮分析里是同一个引用，按引用缓存 P75 结果，避免每个候选都排序 3 万个数。
 */
const _terrainLimitsCache = new WeakMap<Float32Array, { slopeMax: number; cliffMax: number }>();
export function adaptiveTerrainLimits(slope: Float32Array, resolutionM: number): { slopeMax: number; cliffMax: number } {
  const hit = _terrainLimitsCache.get(slope);
  if (hit) return hit;
  const sorted = Float32Array.from(slope).sort();
  const p75 = sorted[Math.floor(sorted.length * 0.75)] || 0;
  const limits = { slopeMax: Math.max(25, p75), cliffMax: Math.max(30, (30 * resolutionM) / 30) };
  _terrainLimitsCache.set(slope, limits);
  return limits;
}

export function isTerrainSuitable(
  dem: DEMGrid,
  slope: Float32Array,
  flowAcc: Float32Array,
  lat: number,
  lng: number,
  limits?: { slopeMax?: number; cliffMax?: number },
): { suitable: boolean; reason?: string; slopeAtPoint: number; flowAccAtPoint: number } {
  const slopeMax = limits?.slopeMax ?? 25;
  const cliffMax = limits?.cliffMax ?? 30;
  const [col, row] = coordToGrid(dem, lat, lng);
  const idx = row * dem.width + col;

  const slopeAtPoint = slope[idx] || 0;
  const flowAccAtPoint = flowAcc[idx] || 0;
  const elevation = dem.data[idx] || 0;

  // 1. 排除陡坡（默认 > 25°，陡峭山区经 limits 自适应放宽）
  if (slopeAtPoint > slopeMax) {
    return { suitable: false, reason: `坡度过陡(${slopeAtPoint.toFixed(1)}°)`, slopeAtPoint, flowAccAtPoint };
  }

  // 2. 排除水域（汇水面积异常大 = 河流/湖泊）
  //    SRTM 30m: 50 像素 ≈ 45,000 m²；ALOS 12.5m 需相应缩小
  const pixelArea = dem.resolution * dem.resolution; // m²
  const waterThreshold = Math.max(10, Math.round(45000 / pixelArea));
  if (flowAccAtPoint > waterThreshold) {
    /**
     * B4412b —— **局部高点不可能是河道**。
     *
     * 现场（明长陵，评估点=真实宝顶）：`xue 15`，原因写着「水域/河道（汇水207）」——
     * 而帝陵宝顶是**人工封土堆**，是全场的局部高点。汇水指数高只说明"上游有坡面汇流经过这片低洼周围"，
     * 30m DEM 上一个 0.19 km² 的小汇水就能让 `flowAcc` 过阈值，于是宝顶被判进河里、直接拿 15 分。
     *
     * 判据收紧：**同时**满足"汇水超阈值"且"不是 5×5 局部高点"才算水域（河谷里的点必然比邻域低）。
     * 只放宽这一条，坡度/悬崖判据不动。
     */
    let isLocalHigh = true;
    for (let dr = -2; dr <= 2 && isLocalHigh; dr += 1) {
      for (let dc = -2; dc <= 2 && isLocalHigh; dc += 1) {
        if (dr === 0 && dc === 0) continue;
        const nr = row + dr;
        const nc = col + dc;
        if (nr < 0 || nr >= dem.height || nc < 0 || nc >= dem.width) continue;
        if (dem.data[nr * dem.width + nc] > elevation + 0.3) isLocalHigh = false;
      }
    }
    if (!isLocalHigh) {
      return { suitable: false, reason: `水域/河道(汇水${flowAccAtPoint})`, slopeAtPoint, flowAccAtPoint };
    }
  }

  /**
   * 3. 排除悬崖（**只看相邻 1 格**的高程突变）。
   *
   * B4412c —— 原来是 **5×5**（±2 格，30m 格点下最远 120m）：`cliffMax` 默认 30m
   * ⇒ **任何坡度超过约 14° 的均匀山坡都会被判成"悬崖"**（40° 坡每格升 25m，两格差 50m > 30）。
   * 实测：陡坡上明明"坡度适宜（自适应放宽到 P75）"，却因这一条被否 —— 与"排除悬崖"的本意
   * （**突然的落差**，不是"坡陡"）不符，也与候选筛选侧的判定打架。
   * 现改为 **1 格邻域**：40° 均匀坡每格 25m < 30m ⇒ 不算悬崖；真陡坎（一格内 >30m 落差）仍然拦。
   */
  let maxElevDiff = 0;
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = row + dr;
      const nc = col + dc;
      if (nr >= 0 && nr < dem.height && nc >= 0 && nc < dem.width) {
        const diff = Math.abs(dem.data[nr * dem.width + nc] - elevation);
        maxElevDiff = Math.max(maxElevDiff, diff);
      }
    }
  }
  if (maxElevDiff > cliffMax) {
    return { suitable: false, reason: `悬崖/陡坎(高差${maxElevDiff}m)`, slopeAtPoint, flowAccAtPoint };
  }

  return { suitable: true, slopeAtPoint, flowAccAtPoint };
}

/**
 * 地形适宜性评分（用于穴位综合评分中的「穴」分）
 *
 * 改进：增加更多细分区间，提高平原地区区分度
 * 坡度 5-12° 最佳，3-15° 良好，2-20° 可接受
 * 平原地区（坡度<5°）细分 50-65 分
 */
function scoreXueTerrain(slopeAtPoint: number, flowAccAtPoint: number): number {
  if (slopeAtPoint >= 5 && slopeAtPoint <= 12) return 90; // 最佳坡度
  if (slopeAtPoint >= 3 && slopeAtPoint <= 15) return 75; // 良好
  if (slopeAtPoint >= 2 && slopeAtPoint <= 20) return 55; // 可接受
  // 平原地区细分
  if (slopeAtPoint >= 1.5 && slopeAtPoint < 2) return 65; // 微坡，较好
  if (slopeAtPoint >= 0.8 && slopeAtPoint < 1.5) return 58; // 近平
  if (slopeAtPoint >= 0.3 && slopeAtPoint < 0.8) return 52; // 平坦
  if (slopeAtPoint < 0.3) {
    // 极度平坦：结合汇水面积判定（低汇水=微高地，高汇水=洼地）
    if (flowAccAtPoint < 5) return 60; // 微高地，佳
    return 45; // 可能洼地
  }
  return 30; // 不理想（坡度过大）
}

// ═══════════════════════════════════════════
// 候选穴位生成
// ═══════════════════════════════════════════

/**
 * 生成候选穴位
 *
 * 规则：
 * - 地形适宜性过滤（排除水域、陡坡、悬崖）
 * - 优选坡度适中(3-15°)的平坦开阔地
 * - 平原特殊处理：坡度<3° 时检查是否为局部微高地
 * - 遵循「高一寸为山，低一寸为水」原则
 */

/** T6.2 龙脉邻近硬约束阈值：候选点距最近龙脉 <2 格（2×resolution 米，验收 §11.3） */
const MAX_VEIN_DIST_CELLS = 2;

/** 候选点距最近龙脉的最小格距（欧氏，网格单位；龙脉为空返回 Infinity） */
function minDistCellsToNearestVein(
  dem: DEMGrid,
  point: [number, number],
  dragonVeins: DragonVein[],
): number {
  const [pc, pr] = coordToGrid(dem, point[0], point[1]);
  let minD2 = Infinity;
  for (const vein of dragonVeins) {
    // 邻近检测用完整路径 pathFull（骨架点稀疏 → 候选点距骨架>2格被误剔，点穴全空）
    const p = vein.pathFull ?? vein.path;
    if (!p || p.length < 2) continue;
    for (const [lat, lng] of p) {
      const [c, r] = coordToGrid(dem, lat, lng);
      const dc = pc - c;
      const dr = pr - r;
      const d2 = dc * dc + dr * dr;
      if (d2 < minD2) minD2 = d2;
      if (minD2 === 0) return 0;
    }
  }
  return Math.sqrt(minD2);
}


/**
 * B1582：点穴候选过滤统计（最近一次 generateXueCandidates 调用的透出态）。
 * 用途：报告/面板诚实展示剔除与合成脉跳过（synthSkip），修复「供报告展示排除
 * 原因」注释与实现不符（此前仅进 logger，前端不可见）。
 * 并发注记：模块级最后态，引擎同步计算后由调用方立即读取；多会话并发下
 * 仅影响展示统计（非判定路径），与 logger 语义同级。
 */
export interface XueFilterStats {
  /** 过滤前候选总数 */
  total: number;
  /** 过滤后保留数 */
  kept: number;
  /** 龙脉邻近硬约束剔除数 */
  noVeinProximity: number;
  /** B1579 合成参考脉跳过硬剔除（平原无真脉兑底） */
  synthSkip: boolean;
}

let lastXueFilterStats: XueFilterStats | null = null;

/** 读取最近一次点穴候选过滤统计（null=本次调用未进入过滤块：无脉或无候选） */
export function getLastXueFilterStats(): XueFilterStats | null {
  return lastXueFilterStats;
}

/** 测试隔离/会话边界重置（B1582） */
export function resetLastXueFilterStats(): void {
  lastXueFilterStats = null;
}

/**
 * 无龙脉邻近点收集（T6.2 标记机制，供报告/测试说明）：
 * 返回候选集中距最近龙脉 ≥2 格（MAX_VEIN_DIST_CELLS）的点——这些点在
 * generateXueCandidates 中被龙脉邻近硬约束剔除（根因 R1：回退/兜底脱离龙脉）。
 */
export function collectNoVeinProximityPoints(
  dem: DEMGrid,
  candidates: readonly [number, number][],
  dragonVeins: DragonVein[],
): [number, number][] {
  if (dragonVeins.length === 0) return [];
  return candidates.filter(c => minDistCellsToNearestVein(dem, c, dragonVeins) >= MAX_VEIN_DIST_CELLS);
}

export function generateXueCandidates(
  dem: DEMGrid,
  dragonVeins: DragonVein[],
  slope?: Float32Array,
  flowAcc?: Float32Array,
  // B1198：用户指定寻龙范围圆形掩码——龙穴候选硬约束在圆内（龙脉可超范围，穴不可）
  circleMask?: { centerLat: number; centerLng: number; radiusKm: number },
  // B3287：范围模式——strict=圆外排除（B1198 既有）；prefer=圆内优先、允许就近外扩
  rangeMode: 'strict' | 'prefer' = 'strict',
  /**
   * B4409 —— **必须参与评分的点**（用户选点 / 指定评估点）。
   *
   * 现场（名墓实测）：候选**只**来自龙脉 40–90% 段采样 ⇒ 一个既不在脉上、又很好的点永远不会成为候选。
   * 明长陵最典型：**真实墓位 44 分，而候选里最高只有 40 分** —— "范围内的最优"比"我指着问的那块地"还低，
   * 这是取点缺陷，不是评分问题。用户指着某个位置问"这块地怎么样"时，这个位置至少要被评一次。
   */
  seedPoints: Array<[number, number]> = [],
): [number, number][] {
  const { width, height } = dem;
  const computedSlope = slope ?? computeSlope(dem);
  const computedFlowAcc = flowAcc ?? computeFlowAccumulation(dem);
  const candidates: [number, number][] = [];
  let waterExcludedCount = 0;
  let slopeExcludedCount = 0;
  let cliffExcludedCount = 0;
  // B1198：圆外排除计数（诚实化：范围硬约束生效量，供报告/调试）
  let maskExcludedCount = 0;

  // 计算水域阈值供龙脉采样使用
  const pixelAreaForVein = dem.resolution * dem.resolution;
  const waterThresholdFallback = Math.max(10, Math.round(45000 / pixelAreaForVein));

  // 自适应阈值：陡峭山区（坡度 P75 > 25°）按分位数放宽坡度上限；
  // 悬崖高差阈值随分辨率缩放（30m 基准，90m 格点下 30m 高差是正常坡面）
  const adaptiveLimits = adaptiveTerrainLimits(computedSlope, dem.resolution);

  // 边界安全边距：至少 3 格且不低于 300m（此前仅 2 格，90m 分辨率下仅 180m，
  // 导致穴位落在分析边界——那是数据截断处而非真结穴）
  const edgeMargin = Math.max(3, Math.ceil(300 / dem.resolution));

  // 沿龙脉路径搜索合适穴位（用完整路径 pathFull——骨架 3-12 点太稀疏：
  // ① length<5 直接跳过全部脉→无候选；② 采样点距过大错过结穴段）
  for (const vein of dragonVeins) {
    const veinFull = vein.pathFull ?? vein.path;
    if (veinFull.length < 5) continue;

    // 4.1 支脉结穴（用户需求）：主脉取中下段 40%-90%（穴位常在末端），
    // 支脉取更靠末端 60%-95%（支脉结穴区更近末端，避免被 90% 截掉）
    const isBranch = vein.level === 'branch';
    const startIdx = isBranch
      ? Math.floor(veinFull.length * 0.6)
      : Math.floor(veinFull.length * 0.4);
    const endIdx = isBranch
      ? Math.min(veinFull.length - 1, Math.floor(veinFull.length * 0.95))
      : Math.min(veinFull.length - 1, Math.floor(veinFull.length * 0.9));

    // 按分辨率自适应采样间隔
    const sampleInterval = Math.max(1, Math.min(3, Math.round(dem.resolution / 30)));
    for (let i = startIdx; i <= endIdx; i += sampleInterval) { // 自适应采样间隔
      const [lat, lng] = veinFull[i];
      const [c, r] = coordToGrid(dem, lat, lng);
      if (c < edgeMargin || c >= width - edgeMargin || r < edgeMargin || r >= height - edgeMargin) continue;

      // B1198：硬约束——圆外候选直接排除（距边 <0.3km 的贴边穴仍产出，由 evaluateXuePoint
      // 边界罚分预警；此处只排除明确出圆的候选，保「龙穴只能在指定范围」）
      // B3287：prefer 模式下不排除——让圆外候选进入评分（由 evaluateXuePoint 按出界距离分级扣分），
      //   实现「范围内无合格穴时尽量靠近范围取最优」；strict 模式维持既有硬约束。
      if (circleMask && rangeMode === 'strict'
          && !withinRadius(lat, lng, circleMask.centerLat, circleMask.centerLng, circleMask.radiusKm)) {
        maskExcludedCount++;
        continue;
      }

      // 地形适宜性检查（自适应阈值）
      const terrain = isTerrainSuitable(dem, computedSlope, computedFlowAcc, lat, lng, adaptiveLimits);
      if (!terrain.suitable) {
        if (terrain.reason?.includes('水域')) waterExcludedCount++;
        else if (terrain.reason?.includes('坡度')) slopeExcludedCount++;
        else if (terrain.reason?.includes('悬崖')) cliffExcludedCount++;
        continue;
      }

      // 优选条件：坡度适中(3°~自适应上限，平缓地区仍为 15°)
      if (terrain.slopeAtPoint >= 3 && terrain.slopeAtPoint <= Math.max(15, adaptiveLimits.slopeMax * 0.6)) {
        candidates.push([lat, lng]);
      }
      // 平原特殊处理：坡度<3° 但为局部微高地也可接受
      else if (terrain.slopeAtPoint < 3) {
        const elev = dem.data[r * width + c];
        let isLocalHigh = true;
        // 检查 5×5 邻域（原为 7×7），放宽平原微高地判定
        for (let dr = -2; dr <= 2 && isLocalHigh; dr++) {
          for (let dc = -2; dc <= 2 && isLocalHigh; dc++) {
            const nr = r + dr, nc = c + dc;
            if (nr >= 0 && nr < height && nc >= 0 && nc < width) {
              if (dem.data[nr * width + nc] > elev + 0.3) { // 高差阈值从 0.5m 放宽至 0.3m
                isLocalHigh = false;
              }
            }
          }
        }
        if (isLocalHigh) candidates.push([lat, lng]);
      }
      // 平原补充：坡度 3-5° 且非水域也可直接接受
      else if (terrain.slopeAtPoint >= 2 && terrain.slopeAtPoint < 3 && terrain.flowAccAtPoint < waterThresholdFallback * 0.5) {
        candidates.push([lat, lng]);
      }
    }
  }

  // 回退采样：在 DEM 范围内均匀采样，必须通过地形检查（同样使用自适应阈值与边界边距）
  if (candidates.length < 5) {
    const step = Math.max(3, Math.floor(Math.min(width, height) / 15)); // 加密采样（原为 /20, min 5）
    const rimStart = Math.max(step, edgeMargin);
    for (let r = rimStart; r < height - rimStart; r += step) {
      for (let c = rimStart; c < width - rimStart; c += step) {
        const [lat, lng] = gridToCoord(dem, c, r);
        const terrain = isTerrainSuitable(dem, computedSlope, computedFlowAcc, lat, lng, adaptiveLimits);
        if (terrain.suitable && terrain.slopeAtPoint <= Math.max(20, adaptiveLimits.slopeMax * 0.8)) {
          // 放宽回退采样坡度下限（原为 >= 2），平原也可入选
          candidates.push([lat, lng]);
        }
      }
    }
  }

  // 最终兜底：真实陡峭 DEM 下候选仍为 0 时，选全域坡度最缓的点入候选
  // （低置信候选；后续 hard veto 降档仍生效，不会产出劣质高分穴）
  if (candidates.length === 0) {
    const flatSpots: { lat: number; lng: number; s: number }[] = [];
    const step = Math.max(2, Math.floor(Math.min(width, height) / 20));
    const rimStart = Math.max(step, edgeMargin);
    for (let r = rimStart; r < height - rimStart; r += step) {
      for (let c = rimStart; c < width - rimStart; c += step) {
        const idx = r * width + c;
        const flowHere = computedFlowAcc[idx] || 0;
        if (flowHere > waterThresholdFallback) continue; // 水域仍硬排除
        const [lat, lng] = gridToCoord(dem, c, r);
        flatSpots.push({ lat, lng, s: computedSlope[idx] || 0 });
      }
    }
    flatSpots.sort((a, b) => a.s - b.s);
    for (const spot of flatSpots.slice(0, 15)) {
      candidates.push([spot.lat, spot.lng]);
    }
    if (candidates.length > 0) {
      logger.warn('terrain',
        `[点穴兜底] 地形过滤全部排除，启用坡度最缓兜底候选 ${candidates.length} 个（低置信）`);
    }
  }

  // T6.2 龙脉邻近硬约束：每候选点距最近龙脉 <2 格（2×resolution 米）。
  // 主路径采样天然沿龙脉（满足）；回退/兜底网格采样点不满足则剔除（根因 R1）。
  // 全部被剔除时返回空（严格满足"候选点全部距龙脉 <2 格"验收），由上层处理无穴场景。
  // B1579：全合成脉（synthetic，平原无真脉兑底产物）不参与硬剔除——合成参考脉本属
  // 低置信兑底（不判定主龙），再作硬性邻近过滤会大面积误杀坡度兜底候选
  // （生产日志实测：剔除 86/90 保留 4 个）；存在真实脉时仍以真实脉作约束。
  if (dragonVeins.length > 0 && candidates.length > 0) {
    const realVeins = dragonVeins.filter(v => !v.synthetic);
    if (realVeins.length > 0) {
      const totalCandidates = candidates.length;
      const kept: [number, number][] = [];
      let noVeinProximityCount = 0;
      for (const cand of candidates) {
        if (minDistCellsToNearestVein(dem, cand, realVeins) < MAX_VEIN_DIST_CELLS) {
          kept.push(cand);
        } else {
          noVeinProximityCount++;
        }
      }
      if (noVeinProximityCount > 0) {
        logger.warn('terrain',
          `[点穴龙脉邻近] 剔除距龙脉 ≥2 格候选 ${noVeinProximityCount} 个，保留 ${kept.length} 个（noVeinProximity）`);
      }
      // B1582：过滤统计透出（供报告/面板展示，修复「供报告展示」注释与实现不符）
      lastXueFilterStats = {
        total: totalCandidates,
        kept: kept.length,
        noVeinProximity: noVeinProximityCount,
        synthSkip: false,
      };
      // B3388：全部候选被剔除时不做硬清空——兜底脉（plainFallback）路径短，
      // 邻近约束会把整批候选杀光，导致后续 bestPoints 为空并在报告组装处崩（实机 500）。
      // 此时保留原候选集（诚实标注 noVeinProximityKept=true），并在统计中如实透出剔除数。
      if (kept.length > 0) {
        // candidates 为 const，原地替换引用内容而非重赋值（保持外部引用有效）
        candidates.length = 0;
        candidates.push(...kept);
      } else {
        lastXueFilterStats = {
          total: totalCandidates,
          kept: totalCandidates,
          noVeinProximity: noVeinProximityCount,
          synthSkip: true,
        };
        logger.warn('terrain',
          `[点穴龙脉邻近] ${noVeinProximityCount}/${totalCandidates} 个候选均距龙脉 ≥2 格（兜底脉过短），放弃硬剔除以免无穴（b3388）`);
        // 不清空：保留原候选集，继续后续流程（统计已如实记录剔除数）
        // B3415（回归修复）：strict 范围模式下，圆外候选**不得**因这条兜底而漏出——
        // 否则「全灭兜底」会绕过 circleMask 硬约束（b3287 锁实测：交出 420m 外候选，超 201m 上限）。
        if (circleMask && rangeMode === 'strict') {
          const inCircle = candidates.filter(([la, ln]) =>
            withinRadius(la, ln, circleMask.centerLat, circleMask.centerLng, circleMask.radiusKm));
          candidates.length = 0;
          candidates.push(...inCircle);
          lastXueFilterStats = {
            total: totalCandidates,
            kept: inCircle.length,
            noVeinProximity: noVeinProximityCount,
            synthSkip: true,
          };
        }
      }
    } else {
      // B1582：合成脉跳过路径同样透出统计（synthSkip 标志供面板诚实明示）
      lastXueFilterStats = {
        total: candidates.length,
        kept: candidates.length,
        noVeinProximity: 0,
        synthSkip: true,
      };
      logger.warn('terrain',
        `[点穴龙脉邻近] 仅存在合成参考脉（低置信），跳过硬性邻近剔除，保留全部 ${candidates.length} 个候选（b1579）`);
    }
  }

  // 排除统计日志输出（供报告展示排除原因）
  if (waterExcludedCount > 0 || slopeExcludedCount > 0 || cliffExcludedCount > 0) {
    const totalPixels = dem.width * dem.height;
    const waterPct = ((waterExcludedCount / Math.max(totalPixels, 1)) * 100).toFixed(1);
    logger.info('terrain',
      `[点穴过滤] 候选: ${candidates.length} | 水体排除: ${waterExcludedCount}(${waterPct}%) | 坡度排除: ${slopeExcludedCount} | 悬崖排除: ${cliffExcludedCount} | 坡度上限: ${adaptiveLimits.slopeMax.toFixed(0)}° | 水域阈值: ${waterThresholdFallback}像素`
    );
  }

  // B3416（回归修复②）：strict 圆约束的**统一收口**。
  // 上面只有「沿脉采样」分支按 circleMask 过滤过，而回退采样（候选 <5 时的全域网格）
  // 与坡度兜底网格不经过该过滤 —— 实测（圆半径 0.05km）strict 仍交出 109–316m 外候选，
  // 即 B3415 只堵了「全灭兜底」一个入口。这里在返回前对最终候选集再过一次圆，
  // 保证任何采样分支都不能漏出「严格限定」范围。prefer 模式不在此过滤（由出界分级扣分处理）。
  if (circleMask && rangeMode === 'strict' && candidates.length > 0) {
    const beforeCircle = candidates.length;
    const inCircle = candidates.filter(([la, ln]) =>
      withinRadius(la, ln, circleMask.centerLat, circleMask.centerLng, circleMask.radiusKm));
    if (inCircle.length !== beforeCircle) {
      candidates.length = 0;
      candidates.push(...inCircle);
      if (lastXueFilterStats) {
        lastXueFilterStats = { ...lastXueFilterStats, kept: inCircle.length };
      }
      logger.warn('terrain',
        `[点穴圆约束] strict 模式最终过滤圆外候选 ${beforeCircle - inCircle.length} 个，保留 ${inCircle.length} 个（b3416）`);
    }
  }

  /**
   * B4409 —— 把"必须评的点"并入候选（去重；仅要求落在 bbox 边距内）。
   *
   * 为什么**不**再过 `isTerrainSuitable`：那是"找穴"的筛选（排除水域/陡坡/悬崖），
   * 而这里是"用户指着的这块地到底怎么样"——它可能就在水边或陡坡上，**更需要**被如实地评出来
   * （评估链自己会给外煞/破败扣分）。跳过筛选 = 不让筛子替用户拦掉他真正想问的点。
   */
  for (const [lat, lng] of seedPoints) {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const [c, r] = coordToGrid(dem, lat, lng);
    if (c < edgeMargin || c >= width - edgeMargin || r < edgeMargin || r >= height - edgeMargin) continue;
    if (candidates.some(([cl, cn]) => Math.abs(cl - lat) < 1e-9 && Math.abs(cn - lng) < 1e-9)) continue;
    candidates.push([lat, lng]);
  }

  return candidates;
}

// ═══════════════════════════════════════════
// 穴位评分
// ═══════════════════════════════════════════

/**
 * 对候选穴位进行全面评分
 *
 * 默认综合评分 = 龙(25%) + 砂(20%) + 水(20%) + 穴(20%) + 向(15%)
 * 可通过 school 参数切换不同流派权重预设。
 *
 * 向后兼容：dragonVeins/waterFeatures/facing 均可选，
 * 未传入时对应维度评分为 0（龙/向）或使用安全默认值（水/砂/穴）。
 */
export function evaluateXuePoint(
  dem: DEMGrid,
  coord: [number, number],
  dragonVeins?: DragonVein[],
  waterFeatures?: WaterFeature[],
  facing?: number,
  slope?: Float32Array,
  flowAcc?: Float32Array,
  school: WeightPresetName = '综合',
  osm?: {
    roads?: OSMRoad[];
    waterBodies?: OSMWaterBody[];
    /** 桥体（寻龙点穴优化 3.1，fetchOSMBridgesTowers 产出） */
    bridges?: import('../dem_client.ts').OSMBridge[];
    /** 塔类（尖射/逼压/电磁/风煞源） */
    towers?: import('../dem_client.ts').OSTower[];
    /** 铁路（重罚路） */
    railways?: import('../dem_client.ts').OSMRailway[];
    /** B3286：高建筑（逼压/尖射——人工地物补全） */
    buildings?: import('../dem_client.ts').OSMBuilding[];
  },
  circleMask?: { centerLat: number; centerLng: number; radiusKm: number },
  peakCtx?: PeakScoringContext,
  // M4-T4.3：砂体朝向上下文（F8，xingjia_xue.classifySandOrientation 产出）
  sandCtx?: SandOrientationResult,
  // M3-T3.2：卫星 NDWI 栅格上下文（F7，satellite_index.ts 产出）
  satCtx?: SatelliteIndexResult | null,
  // B1205（15-4）：开帐真形态上下文（R15-T1.2 detectCurtainSpread 产出）——
  // 「穴在帐中」：候选穴与两翼端点的对称性评分（居中者真，偏侧者游）
  curtain?: import('../types.ts').CurtainSpreadInfo | null,
  // B3287：范围模式（prefer 时圆外候选按出界距离分级扣分并透明报出）——末位可选参数，
  //   不破坏既有调用方位次
  rangeMode: 'strict' | 'prefer' = 'strict',
  /** B4441：影像分析结果（NDWI 源失效时提供水缘证据；客户端已取，零额外出站） */
  imageryAnalysis?: unknown,
): XuePoint {
  const weights = WEIGHT_PRESETS[school];
  const [cc, cr] = coordToGrid(dem, coord[0], coord[1]);
  const veins = dragonVeins ?? [];
  const waters = waterFeatures ?? [];
  const face = facing ?? 180; // 默认朝南

  // ── 龙评分 ── 未传龙脉则为 0（评分明细合一，避免重复算两遍 scoreDragon+scoreDragonWithBreakdown）
  const dragonInfo = dragonVeins ? scoreDragonWithBreakdown(coord, veins) : null;
  const dragonScore = dragonInfo?.score ?? 0;

  // ── 砂评分 ──（M4-T4.3：sandCtx 挂 F8 砂体朝向 delta；评分明细合一）
  const fourSymbols = analyzeFourSymbols(dem, coord, face);
  const sandInfo = scoreSandWithBreakdown(fourSymbols, sandCtx);
  // 塔煞罚分在下方并入此维（let 可变；桥煞/铁路/路分级入水维）
  let sandScore = sandInfo.score;

  const s = slope || computeSlope(dem);
  const f = flowAcc || computeFlowAccumulation(dem);

  // ── 水评分 ── 未传水系则为 0（M3-T3.2：satCtx 挂 F7 卫星 NDWI 水形 delta）；
  // 道路形煞（路为虚水）在下方并入此维（let 可变）；评分明细合一
  let waterInfo = waterFeatures ? scoreWaterWithBreakdown(dem, coord, waters, face, s, f, satCtx) : null;
  let waterScore = waterInfo?.score ?? 0;

  // ── 穴评分 ── 始终计算地形适宜性（M2-T2.2：peakCtx 挂 F1/F2/F3 形家 delta；评分明细合一）
  const xueInfo = scoreXueWithBreakdown(dem, cc, cr, s, f, face, peakCtx);
  const xueScore = xueInfo.score;

  // ── 向评分 ── 未传朝向则为 0（评分明细合一）
  let facingInfo = facing != null ? scoreFacingWithBreakdown(dem, coord, face, veins) : null;
  let facingScore = facingInfo?.score ?? 0;

  // ── 评分明细（从评分信息对象直接取，不再重复计算） ──
  const dragonBD = dragonInfo;
  const sandBD = sandInfo;
  const waterBD = waterInfo;

  /**
   * B4428 —— **水维改分必须同步进明细**。
   *
   * `scoreWaterWithBreakdown()` 只看 DEM/水形，而 `evaluatePoint` 之后还会因为
   * 道路形煞（−×0.5）、穿心煞（−10）、现代设施（桥/塔/铁路）、水路煞（割脚/水射）再改 `waterScore`。
   * 旧实现不改 `breakdown` ⇒ 实测 汉阳陵「水 29」而明细 `totalScore 0`（宋陵 36 vs 51）
   * ⇒ 面板「最低项 水（29 分）为什么」列出的明细**算不出 29**（B4040「分数链路要对上」同族）。
   *
   * 这里统一补一条 factor（贡献=实际变化量）并刷新 `totalScore`，**不改任何判据**。
   */
  /**
   * B4428d —— 维度明细的**漂移兜底**：明细 totalScore 与最终分不符时补一条 factor。
   * 纯记录，不改分（分数本身由各自的调整逻辑决定）。
   */
  const syncBreakdownDrift = (
    dim: 'dragon' | 'sand' | 'water' | 'xue' | 'facing',
    bd?: { totalScore: number; factors: ScoreFactor[] },
  ) => {
    if (!bd) return undefined;
    const final = { dragon: dragonScore, sand: sandScore, water: waterScore, xue: xueScore, facing: facingScore }[dim];
    const drift = Math.round(final) - bd.totalScore;
    if (drift !== 0) {
      bd.factors.push({
        name: '其它调整（后置步骤）',
        measurement: `调整 ${drift > 0 ? '+' : ''}${drift} 分`,
        ideal: '—',
        contribution: drift,
        reasoning: '由三元龙匹配 / OSM 真实水体形态 / 条文证据等明细之后的步骤调整（已计入总分口径）',
      });
      bd.totalScore = Math.round(final);
    }
    return bd;
  };

  const syncWaterBreakdown = (before: number, name: string, measurement: string, reasoning: string) => {
    const delta = waterScore - before;
    if (!waterBD || delta === 0) return;
    waterBD.breakdown.factors.push({
      name, measurement, ideal: '宜避免此类形煞', contribution: delta, reasoning,
    });
    waterBD.breakdown.totalScore = waterScore;
  };

  const xueBD = xueInfo;
  const facingBD = facingInfo;

  // ── 罗盘分金计算 ──
  const luopanResult = analyzeLuopan(face);
  // ── 卦位计算 ──
  const guaPosition = HOUTIAN_BAGUA[luopanResult.sitting];

  // 三盘综合应用到朝向/罗盘评分

  /**

   * B4410 —— **三盘分必须先归一化到 0–100**。

   *

   * 原写法：`地盘×0.30 + 天盘×0.20 + 人盘×0.15 + (三盘全吉?25:0)`，**权重和只有 0.65**

   * ⇒ 三盘全"正常"（各盘 55–65 分）时加权结果只有 **38–41**，而"全吉"才 66 ——

   * 于是 `向` 维度在**所有**地块上都被系统性压低（实测 6 座帝陵 `facing` 仅 26–34）。

   *

   * 健全性检查（`analyzeThreePlates` 实测）：0°/90°/180°/270° 三盘各 55–65、`allAuspicious=false`；

   * 315° `allAuspicious=true`。也就是说"正常朝向"本来就该落在 60 分附近，而不是 40。

   *

   * 现：先把加权和（满档 0.65）**归一化到 100**，再加"三盘全吉"的 10 分加成（封顶 100）。

   */

  if (facing != null) {

    const threePlates = analyzeThreePlates(face);
    // 融合来龙朝向配合与三盘综合评分（三盘占主导；归一化见 `threePlateScore()`）
    facingScore = Math.round(facingScore * 0.4 + threePlateScore(threePlates) * 0.6);
  }

  // 分金可用性影响向评分
  if (luopanResult.isFenjinViable) {
    facingScore = Math.min(100, facingScore + 10);
  }

  // ── 五行相生 + 三元龙匹配验证（作为朝向优选因子）──
  let wuxingValidation: WuxingValidation | null = null;
  {
    const sMtn = luopanResult.sitting;
    const fMtn = luopanResult.facing;
    // B3863：同 B3861 的形态（见 `validateWuxingByDegree` 注释）——先判解析成功，再谈相等/不等
    const sittingWuxingRaw = MOUNTAIN_WUXING[sMtn];
    const facingWuxingRaw = MOUNTAIN_WUXING[fMtn];
    const sittingWuxing = sittingWuxingRaw ?? '土';
    const facingWuxing = facingWuxingRaw ?? '土';
    const wuxingResolved = !!sittingWuxingRaw && !!facingWuxingRaw;

    // 五行关系判定（未解析 ⇒ 未知，不做评分调整）
    let relation: '相生' | '相克' | '比和' | '未知';
    if (!wuxingResolved) {
      relation = '未知';
    } else if (sittingWuxing === facingWuxing) {
      relation = '比和';
    } else if (WUXING_SHENG[sittingWuxing] === facingWuxing || WUXING_SHENG[facingWuxing] === sittingWuxing) {
      relation = '相生';
    } else {
      relation = '相克';
    }

    // 三元龙匹配（未解析 ⇒ 既不算"同属"也不判"出卦"）
    const sittingYuanRaw = SANYUAN_LONG[sMtn];
    const facingYuanRaw = SANYUAN_LONG[fMtn];
    const sittingYuan = sittingYuanRaw ?? '人元龙';
    const facingYuan = facingYuanRaw ?? '人元龙';
    const yuanResolved = !!sittingYuanRaw && !!facingYuanRaw;
    const isSameYuan = yuanResolved && sittingYuan === facingYuan;
    const isChuGua = yuanResolved && !isSameYuan;

    // 评分调整
    let wuxingAdj = 0;
    const noteParts: string[] = [];

    if (relation === '相生') {
      wuxingAdj += 8;
      noteParts.push(`坐${sMtn}(${sittingWuxing})向${fMtn}(${facingWuxing})，五行相生`);
    } else if (relation === '相克') {
      wuxingAdj -= 15;
      noteParts.push(`坐${sMtn}(${sittingWuxing})向${fMtn}(${facingWuxing})，五行相克`);
    } else {
      noteParts.push(`坐${sMtn}(${sittingWuxing})向${fMtn}(${facingWuxing})，五行比和`);
    }

    if (!yuanResolved) {
      // B3863：缺数据 ⇒ 不加分也不扣分，并且写明"无法判定"（原来会因两侧兜底相等而 +5）
      noteParts.push(`三元龙无法判定（坐向山名未解析，兜底值不代表结论）`);
    } else if (isChuGua) {
      wuxingAdj -= 10;
      noteParts.push(`出卦(${sittingYuan}对${facingYuan})`);
    } else {
      wuxingAdj += 5;
      noteParts.push(`三元龙同属${sittingYuan}`);
    }

    facingScore = Math.max(0, Math.min(100, facingScore + wuxingAdj));

    wuxingValidation = {
      sittingMountain: sMtn,
      facingMountain: fMtn,
      sittingWuxing,
      facingWuxing,
      relation,
      wuxingResolved,
      yuanResolved,
      sittingYuan,
      facingYuan,
      isSameYuan,
      isChuGua,
      scoreAdjustment: wuxingAdj,
      notes: noteParts.join('；'),
    };
  }

  // 综合评分（按流派权重预设）
  let totalScore = Math.round(
    dragonScore * weights.dragon +
    sandScore * weights.sand +
    waterScore * weights.water +
    xueScore * weights.xue +
    facingScore * weights.xiang,
  );
  /**
   * B4040 — **评分可解释链**（实测驱动的诚实化）。
   *
   * 现场（2026-11-08 真实地块）：5 个穴位里 4 个 `score=40`，而它们的五维分项按权重算是 52 / 55 / 59 / 58。
   * 查下来是两个原因叠加：
   *   ① 外煞扣分（天斩 −25 / 凹风 −15 / 向不合龙 −10）**只写进 `pitfalls[]` 文本**，分项分不变；
   *   ② 「地形适宜 ⇒ 总分至少 40」的底线**把扣分又抬回去了**（55 − 25 = 30 ⇒ 抬到 40）。
   * ⇒ 用户按分项加权重算得不到 `score`，看起来像算错了；而底线抬分还把"该低的分"抹平了。
   *
   * 处置：保留规则（底线是产品决定），但把链路**透出**：
   * `scoreExplanation = { weightedBase, adjustments: [{kind, points}], floor?, final }`，
   * 导出/面板据此写「加权 55 − 外煞 25 = 30，按地形适宜底线抬至 40」。
   */
  const weightedBase = totalScore;
  const adjustments: Array<{ kind: string; points: number }> = [];
  let floor: { from: number; to: number; reason: string } | undefined;
  // 道路形煞并入 water 维后需按权重回算总分（roadSha 修改发生在 totalScore 初算之后）
  const waterScoreBase = waterScore;

  // B1205（15-4）：穴在帐中——候选穴与开帐两翼端点的对称性评分。
  // 形家：穴居两翼正中为「帐中真结」，偏侧为「游穴」；对称度 sym∈[0,1]。
  // 分档与 kaizhangDelta 同量级：sym≥0.7 +4 / ≥0.5 +2 / <0.35 -3。
  if (curtain) {
    const dL = haversineDistanceKm(coord[0], coord[1], curtain.leftWing[0], curtain.leftWing[1]);
    const dR = haversineDistanceKm(coord[0], coord[1], curtain.rightWing[0], curtain.rightWing[1]);
    if (dL + dR > 1e-6) {
      const sym = 1 - Math.abs(dL - dR) / (dL + dR);
      const symAdj = sym >= 0.7 ? 4 : sym >= 0.5 ? 2 : sym < 0.35 ? -3 : 0;
      if (symAdj !== 0) {
        totalScore = Math.max(0, Math.min(100, totalScore + symAdj));
        adjustments.push({ kind: symAdj > 0 ? '帐中对称加分' : '帐中偏侧扣分', points: symAdj });
      }
    }
  }

  // 地形适宜底线：terrainSuitable 为 true 时总分至少 40 分
  const terrainCheck = isTerrainSuitable(dem, s, f, coord[0], coord[1]);
  if (terrainCheck.suitable && totalScore < 40) {
    floor = { from: totalScore, to: 40, reason: '地形适宜底线（产品规则：适宜地形不低于 40）' };
    totalScore = 40;
  }

  // ── OSM 道路煞（路反弓/路直冲/割脚）：参与总分，并记入 pitfalls ──
  const pitfalls: string[] = [];
  // ── 结构化外煞明细（穿心/天斩/凹风/路冲分级/向校验，供前端 ⚠️ 标注）──
  const shaDetected: ShaDetected[] = [];

  // B3287：范围优先模式下的出界距离（米；0=圆内）——随结果透出，供前端透明展示
  let outOfRangeM = 0;

  // ── 分析边界惩罚：穴位过近 DEM 边缘 = 数据不完整（龙砂水均可能被截断），非真结穴 ──
  // R2-3: 有 circleMask 时按「距圆边界」计算，否则保持原有方形边界惩罚
  {
    if (circleMask) {
      // 圆形掩码：按距圆边界的距离计算惩罚
      const distToEdge = distanceToCircleEdgeKm(
        coord[0], coord[1], circleMask.centerLat, circleMask.centerLng, circleMask.radiusKm,
      );
      // distToEdge 正值=圆内距边缘（公里），负值=圆外
      // B3287：prefer 模式——圆外候选按出界距离分级扣分（0.5km 内 -8 / 1km 内 -18 / 更远 -30），
      //   并把出界距离写入 pitfalls，使「就近外扩」结论透明可核。
      if (rangeMode === 'prefer' && distToEdge < 0) {
        const outKm = -distToEdge;
        const outPenalty = outKm <= 0.5 ? 8 : outKm <= 1 ? 18 : 30;
        totalScore = Math.max(0, totalScore - outPenalty);
        adjustments.push({ kind: `出界 ${Math.round(outKm * 1000)}m`, points: -outPenalty });
        outOfRangeM = Math.round(outKm * 1000);
        pitfalls.push(`穴位在指定范围外约${outOfRangeM}m（范围优先模式下允许就近外扩，已按出界距离扣${outPenalty}分）`);
      }
      // 距边缘 < 0.3km 时惩罚（类比原 300m 方形阈值）
      if (distToEdge < 0.3) {
        const boundaryPenalty = Math.round(25 * Math.max(0, 1 - distToEdge / 0.3));
        if (boundaryPenalty > 0) {
          totalScore = Math.max(0, totalScore - boundaryPenalty);
          adjustments.push({ kind: `近边界 ${Math.round(distToEdge * 1000)}m`, points: -boundaryPenalty });
          pitfalls.push(`穴位距圆形搜索边界仅约${Math.round(distToEdge * 1000)}m，周边形势数据不完整（建议扩大搜索半径复核）`);
        }
      }
    } else {
      // 原有方形边界惩罚逻辑（向后兼容）
      const edgeCells = Math.min(cc, cr, dem.width - 1 - cc, dem.height - 1 - cr);
      const edgeMeters = edgeCells * dem.resolution;
      if (edgeMeters < 300) {
        const boundaryPenalty = Math.round(25 * (1 - edgeMeters / 300));
        if (boundaryPenalty > 0) {
          totalScore = Math.max(0, totalScore - boundaryPenalty);
          adjustments.push({ kind: `近边界 ${Math.round(edgeMeters)}m`, points: -boundaryPenalty });
          pitfalls.push(`穴位距分析边界仅约${Math.round(edgeMeters)}m，周边形势数据不完整（建议扩大搜索半径复核）`);
        }
      }
    }
  }

  if (osm?.roads?.length) {
    const roadSha = scoreRoadSha(coord, osm.roads, { classWeights: true });
    if (roadSha.penalty !== 0) {
      // 道路形煞（路为虚水）并入 water 维，不再直接扣总分
      const __beforeRoad = waterScore;
      waterScore = Math.max(0, Math.min(100, waterScore + Math.round(roadSha.penalty * 0.5)));
      syncWaterBreakdown(__beforeRoad, '道路形煞（路为虚水）',
        `道路罚分 ${roadSha.penalty}，按 0.5 计入水维`, '路为虚水，贴穴反弓/冲射按水法折半计；据《阳宅十书》路冲之忌');
      pitfalls.push(...roadSha.pitfalls);
    }
    shaDetected.push(...roadSha.shaDetected);

    // 穿心煞：道路近 90° 垂直穿明堂（距穴 <100m）——并入 water 维
    const chuanxin = detectChuanxinSha(dem, coord, face, osm.roads);
    if (chuanxin) {
      const __beforeChuanxin = waterScore;
      waterScore = Math.max(0, waterScore - 10);
      syncWaterBreakdown(__beforeChuanxin, '穿心煞', '道路近 90° 垂直穿明堂（距穴 <100m），扣 10 分',
        '穿心煞主破财伤丁：道路直穿明堂，气不聚');
      pitfalls.push(chuanxin.description);
      shaDetected.push(chuanxin);
    }
  }

  // ── 现代地物形煞（寻龙点穴优化 3.1，yin/modern_sha.ts）：桥煞入 water 虚水维、
  //    塔煞入 sand 砂体维、铁路重罚路入 water 维；罚分独立限额防淹主评分 ──
  const hasModernFeats = (osm?.bridges?.length ?? 0) > 0 || (osm?.towers?.length ?? 0) > 0
    || (osm?.railways?.length ?? 0) > 0 || (osm?.buildings?.length ?? 0) > 0; // B3286：建筑并入
  if (hasModernFeats) {
    const modern = evaluateModernSha({
      dem, coord, facing: face,
      bridges: osm?.bridges, towers: osm?.towers, railways: osm?.railways,
      ...(osm?.buildings ? { buildings: osm.buildings } : {}), // B3286
    });
    const waterBeforeModern = waterScore;
    const sandBeforeModern = sandScore;
    const __beforeModernWater = waterScore;
    if (modern.waterPenalty !== 0) {
      waterScore = Math.max(0, Math.min(100, waterScore + Math.round(modern.waterPenalty * 0.5)));
      syncWaterBreakdown(__beforeModernWater, '现代水法形煞（桥/铁路等）',
        `罚分 ${modern.waterPenalty}，按 0.5 计入水维`, '桥煞/铁路视为虚水重物，按水法折半计');
    }
    if (modern.sandPenalty !== 0) {
      sandScore = Math.max(0, Math.min(100, sandScore + Math.round(modern.sandPenalty * 0.5)));
    }
    if (modern.shas.length > 0) {
      shaDetected.push(...modern.shas);
      pitfalls.push(...modern.shas.map(s => s.description));
    }
    // 维度变更按权重同步进总分
    if (waterScore !== waterScoreBase || sandScore !== sandBeforeModern) {
      const d = Math.round((waterScore - waterBeforeModern) * weights.water);
      if (d !== 0) adjustments.push({ kind: '现代水法/砂法调整', points: d });
      totalScore = Math.max(0, Math.min(100,
        totalScore + Math.round((waterScore - waterBeforeModern) * weights.water)
        + Math.round((sandScore - sandBeforeModern) * weights.sand)));
    }
  }

  // ── 割脚水/水射单列（寻龙点穴优化 3.2 水补全，yin/xue_qing.ts）：
  //    割脚水=水缘<50m 且高于穴场≥3m；水射=直线水体 ±10° 对准穴位且<200m。
  //    本属水法维度，扣分全额入 water 维（不乘 0.5 系数）──
  // B3142：传 facing 启用毡唇余气/上聚豁免（人子须知「眞穴有毡有唇，安有水来割脚」）
  // B3292：影像水缘（卫星 NDWI 像元级）——OSM 无水时作补盲证据（同一 satCtx，零额外取数）
  /**
   * B4441 —— 水缘证据：**NDWI 优先，影像 RGB 兜底**。
   * NDWI 上游已 DNS 永久失效（`details.satelliteWaterEdge` 实测恒 undefined），
   * 于是 B3292 那条"影像补盲割脚水"分支从未触发；影像分析结果客户端本来就随输入带进来。
   */
  const waterShaRes = detectWaterShas(dem, coord, osm?.waterBodies, facing, (() => {
    if (satCtx) {
      const e = deriveSatelliteWaterEdge(satCtx, coord);
      if (e) return { nearest: e.nearest, pixelSizeM: e.pixelSizeM };
    }
    const fromImg = deriveWaterEdgeFromImagery(imageryAnalysis, coord);
    return fromImg ? { nearest: fromImg.nearest, pixelSizeM: fromImg.pixelSizeM } : null;
  })());
  if (waterShaRes.shas.length > 0) {
    const waterBeforeWaterSha = waterScore;
    waterScore = Math.max(0, Math.min(100, waterScore + waterShaRes.penalty));
    shaDetected.push(...waterShaRes.shas);
    pitfalls.push(...waterShaRes.shas.map(s => s.description));
    if (waterScore !== waterBeforeWaterSha) {
      syncWaterBreakdown(waterBeforeWaterSha, '水路煞（割脚水/水射）',
        `罚分 ${waterShaRes.penalty}（全额计入水维）`, '割脚水/水射属水法大忌：据《人子须知》水来割脚、水射穴场');
      const d = Math.round((waterScore - waterBeforeWaterSha) * weights.water);
      if (d !== 0) adjustments.push({ kind: '水路煞', points: d });
      totalScore = Math.max(0, Math.min(100,
        totalScore + Math.round((waterScore - waterBeforeWaterSha) * weights.water)));
    }
  }

  // ── OSM 真实水体形态（有 OSM 时优先于 DEM 推导水路）──
  const osmWaterShapes: WaterShapeResult[] = [];
  if (osm?.waterBodies?.length) {
    for (const wb of osm.waterBodies) {
      if (!wb.coordinates || wb.coordinates.length < 5) continue;
      const shape = detectWaterShape(wb.coordinates, coord);
      if (shape.details.avgDist > 1500) continue; // 过远水体不参与穴位水形评判
      osmWaterShapes.push(shape);
      if (shape.shape === '反弓' && shape.details.avgDist <= 500) {
        pitfalls.push(`水反弓（OSM 真实水体，距穴约${Math.round(shape.details.avgDist)}m）`);
      }
    }
    // OSM 水形调整按水法权重折算进总分（clamp ±30）
    const osmAdj = Math.max(-30, Math.min(20,
      osmWaterShapes.reduce((sum, w) => sum + w.scoreAdjustment, 0)));
    if (osmAdj !== 0) {
      if (Math.round(osmAdj * weights.water) !== 0) {
      adjustments.push({ kind: 'OSM 水系调整', points: Math.round(osmAdj * weights.water) });
    }
    totalScore = Math.max(0, Math.min(100, totalScore + Math.round(osmAdj * weights.water)));
    }
  }

  // 组装地形特征
  const facingMountain = findFacingMountain(dem, coord, face);
  const tableMountain = findTableMountain(dem, coord, face);
  const mingTang = analyzeMingTang(dem, coord, face);

  // 《撼龙经》九星查形：朝案山吉星（贪巨武辅弼）加分、凶星（破禄廉文）减分
  for (const mt of [facingMountain, tableMountain]) {
    if (!mt?.nineStar) continue;
    const adj = nineStarScoreAdjust(mt.nineStar);
    if (adj !== 0) {
      totalScore = Math.max(0, Math.min(100, totalScore + adj));
      if (adj < 0) {
        pitfalls.push(`朝案方见${mt.nineStar.star}星峰（${mt.nineStar.wuxing}，凶星）：${mt.nineStar.description}`);
      }
    }
  }

  // 来去水（优先按 flowType 区分，回退到距离判定）
  const entryCandidates = waters.filter(w => w.flowType === '来水');
  const exitCandidates = waters.filter(w => w.flowType === '去水');
  const waterEntry = entryCandidates.length > 0
    ? entryCandidates.reduce((a, b) => a.distance < b.distance ? a : b)
    : waters.length > 0
      ? waters.reduce((a, b) => a.distance < b.distance ? a : b)
      : { direction: '子', distance: 9999, flowType: '无' };
  const waterExit = exitCandidates.length > 0
    ? exitCandidates.reduce((a, b) => a.distance > b.distance ? a : b)
    : waters.length > 0
      ? waters.reduce((a, b) => a.distance > b.distance ? a : b)
      : { direction: '午', distance: 9999, flowType: '无' };

  const features: TerrainFeature = {
    dragonVein: veins.filter(v => v.level === 'main' || v.level === 'branch'),
    waterExit,
    waterEntry,
    fourSymbols,
    facingMountain: facingMountain ?? undefined,
    tableMountain: tableMountain ?? undefined,
    mingTang,
  };

  // 生成备注（含五行验证信息）
  let notes = generateXueNotes(totalScore, dragonScore, sandScore, waterScore, xueScore, facingScore);
  if (wuxingValidation) {
    if (wuxingValidation.relation === '相克') notes += `，${wuxingValidation.relation === '相克' ? '⚠' : ''}${wuxingValidation.notes}`;
    else if (wuxingValidation.isChuGua) notes += `，⚠${wuxingValidation.notes}`;
    else notes += `，${wuxingValidation.notes}`;
  }

  // 穴位类型判定
  const xueType = classifyXueType(
    { dragon: dragonScore, sand: sandScore, water: waterScore, xue: xueScore, facing: facingScore },
    terrainCheck.suitable,
    weights,
  );

  // 穴形识别（九穴形）+ 结穴处坡度，供可视化展示“结穴是否坦平”
  const xueShapeRes = identifyXueShape(dem, cc, cr, face);
  const slopeAtXue = Math.round(terrainCheck.slopeAtPoint * 10) / 10;

  // 倒杖十二法判定（《葬法倒杖》：依来脉缓急/受脉方式定放棺之法）
  const daozhangRes = determineDaozhang(dem, coord, veins);

  // ── 外煞深度检测（天斩/凹风/向校验）──
  // 天斩煞：两崖夹缝正对穴场（沿朝向 200m 横向剖面"高-低-高"）
  const tianzhan = detectTianzhanSha(dem, coord, face);
  if (tianzhan) {
    totalScore = Math.max(0, totalScore - 25);
    adjustments.push({ kind: '天斩煞', points: -25 });
    pitfalls.push(tianzhan.description);
    shaDetected.push(tianzhan);
  }

  // 凹风/风口：8 方位 ≥2 方位连续低洼缺口 → 藏风不足
  const aofengList = detectAoFeng(dem, coord);
  if (aofengList.length >= 2) {
    totalScore = Math.max(0, totalScore - 15);
    adjustments.push({ kind: '凹风/风口', points: -15 });
    for (const af of aofengList) {
      pitfalls.push(`凹缺：${af.description}`);
      shaDetected.push(af);
    }
  } else if (aofengList.length === 1) {
    // 单方位凹风：不重罚但记入明细提示
    shaDetected.push(...aofengList);
  }

  // 向校验：facing 与龙脉入首夹角 >45° → 向不合龙
  if (facing != null && veins.length > 0) {
    const xiangBuHe = validateFacingWithDragon(face, veins);
    if (xiangBuHe) {
      totalScore = Math.max(0, totalScore - 10);
      adjustments.push({ kind: '向不合龙', points: -10 });
      pitfalls.push(`向不合龙：${xiangBuHe.description}`);
      shaDetected.push(xiangBuHe);
    }
  }

  return {
    coordinates: coord,
    score: totalScore,
    /**
     * B4040：评分链路（`weightedBase` + `adjustments` + `floor` ⇒ `final`）。
     * 有它才能回答"为什么 score 是 40，而分项加权是 55"。
     */
    scoreExplanation: {
      weightedBase,
      adjustments,
      ...(floor ? { floor } : {}),
      final: totalScore,
    },
    ...(outOfRangeM > 0 ? { outOfRangeM } : {}), // B3287：出界距离透出（范围优先模式）
    scores: {
      dragon: dragonScore,
      sand: sandScore,
      water: waterScore,
      xue: xueScore,
      facing: facingScore,
    },
    features,
    notes,
    luopan: luopanResult,
    guaPosition,
    xueType,
    terrainSlope: slopeAtXue,
    xueShape: xueShapeRes.shape,
    xueShapeConfidence: xueShapeRes.confidence,
    daozhang: daozhangRes ?? undefined,
    wuxingValidation: wuxingValidation ?? undefined,
    scoreBreakdowns: {
      /**
       * B4428d —— **五维通用兜底同步**：任何在明细建好之后改分的路径（三元龙调整、
       * OSM 水系调整、条文证据……）都在这里补一条 factor，
       * 保证 `baseScore + Σcontribution === totalScore === scores[dim]`。
       *
       * 实测（汉阳陵 `existingXueEvaluation`）：`facing` 明细 total 50 而显示 **47**
       * （三元龙/出卦调整发生在明细之后）。静默不一致正是本批要消灭的东西。
       */
      water: syncBreakdownDrift('water', waterBD?.breakdown),
      dragon: syncBreakdownDrift('dragon', dragonBD?.breakdown),
      sand: syncBreakdownDrift('sand', sandBD.breakdown),
      xue: syncBreakdownDrift('xue', xueBD.breakdown),
      facing: syncBreakdownDrift('facing', facingBD?.breakdown),
    },
    // OSM 真实水体形态优先，DEM 推导水路形态后置
    waterShapes: osmWaterShapes.length > 0
      ? [...osmWaterShapes, ...(waterBD?.waterShapes ?? [])]
      : waterBD?.waterShapes,
    pitfalls: pitfalls.length > 0 ? pitfalls : undefined,
    // 结构化外煞明细（供前端红色 ⚠️ 标注）
    shaDetected: shaDetected.length > 0 ? shaDetected : undefined,
  } as XuePoint;
}

// ═══════════════════════════════════════════
// 分项评分函数
// ═══════════════════════════════════════════

/** M1-T1.2 F4：过峡束气宽度比分档（<0.6 蜂腰 +5 / 0.6-0.8 束气 +3 / >0.8 散漫 -3） */
function gorgeDelta(r: number): number { return r < 0.6 ? 5 : r < 0.8 ? 3 : -3; }

/** M1-T1.2 F5：开帐角度分档（≤15° 中出 +5 / 15-40° 偏出 +2 / >40° 旁出 -3） */
function kaizhangDelta(a: number): number { return a <= 15 ? 5 : a <= 40 ? 2 : -3; }

/** M1-T1.2 F4+F5 形家 delta：字段缺失部分不贡献；导出供测试与明细消费 */
export function dragonXingjiaDelta(vein: DragonVein): number {
  let d = 0;
  if (vein.gorgeWidthRatio != null) d += gorgeDelta(vein.gorgeWidthRatio);
  if (vein.kaizhangAngle != null) d += kaizhangDelta(vein.kaizhangAngle);
  return d;
}

/** M1-T1.3：过峡宽度比 → 特征 token（与 gorgeDelta 同源分档，供 terrainFeatureList 注入） */
export function gorgeToken(r: number | undefined): 'gorge_waist' | 'gorge_tight' | 'gorge_loose' | undefined {
  if (r == null) return undefined;
  return r < 0.6 ? 'gorge_waist' : r < 0.8 ? 'gorge_tight' : 'gorge_loose';
}

/** M1-T1.3：开帐角度 → 特征 token（与 kaizhangDelta 同源分档，供 terrainFeatureList 注入） */
export function kaizhangToken(a: number | undefined): 'kaizhang_center' | 'kaizhang_side' | 'kaizhang_bypass' | undefined {
  if (a == null) return undefined;
  return a <= 15 ? 'kaizhang_center' : a <= 40 ? 'kaizhang_side' : 'kaizhang_bypass';
}

/** 龙评分：来龙强度、龙脉等级（含明细） */
function scoreDragon(coord: [number, number], dragonVeins: DragonVein[]): number {
  let best = 0;
  for (const vein of dragonVeins) {
    const p = vein.pathFull ?? vein.path;
    if (p.length === 0) continue;
    // 计算穴位到龙脉最近点的距离（用完整路径 pathFull——骨架点稀疏致距离虚大评分失真）
    let minDist = Infinity;
    for (const [lat, lng] of p) {
      const dlng = (lng - coord[1]) * 111320 * Math.cos(coord[0] * Math.PI / 180);
      const dlat = (lat - coord[0]) * 110540;
      const d = Math.sqrt(dlng * dlng + dlat * dlat);
      if (d < minDist) minDist = d;
    }
    // 距离龙脉越近分越高；F4/F5 形家 delta 在截断前夹逼 [0,100]
    const distScore = Math.max(0, 100 - minDist / 5);
    const levelBonus = vein.level === 'main' ? 20 : vein.level === 'branch' ? 10 : 0;
    let total = Math.max(0, Math.min(100, distScore * 0.6 + vein.strength * 0.4 + levelBonus + dragonXingjiaDelta(vein)));
    // 4.1 支脉结穴加分：距 branch 脉末端 <300m 且四象完整 → +5（用户需求：支脉也可结穴）
    if (vein.level === 'branch' && p.length > 2) {
      const endPt = p[p.length - 1];
      const dEndLat = (endPt[0] - coord[0]) * 110540;
      const dEndLng = (endPt[1] - coord[1]) * 111320 * Math.cos(coord[0] * Math.PI / 180);
      const distToEnd = Math.sqrt(dEndLat * dEndLat + dEndLng * dEndLng);
      if (distToEnd < 300) total += 5;
    }
    if (total > best) best = total;
  }
  return Math.round(best);
}

/** 龙评分明细版：返回分数+明细因子 */
function scoreDragonWithBreakdown(coord: [number, number], dragonVeins: DragonVein[]): { score: number; breakdown: ScoreBreakdown } {
  const factors: ScoreFactor[] = [];
  let best = 0;
  let bestVein: DragonVein | null = null;
  let bestMinDist = Infinity;

  for (const vein of dragonVeins) {
    if (vein.path.length === 0) continue;
    let minDist = Infinity;
    for (const [lat, lng] of vein.path) {
      const dlng = (lng - coord[1]) * 111320 * Math.cos(coord[0] * Math.PI / 180);
      const dlat = (lat - coord[0]) * 110540;
      const d = Math.sqrt(dlng * dlng + dlat * dlat);
      if (d < minDist) minDist = d;
    }
    const distScore = Math.max(0, 100 - minDist / 5);
    const levelBonus = vein.level === 'main' ? 20 : vein.level === 'branch' ? 10 : 0;
    const total = Math.max(0, Math.min(100, distScore * 0.6 + vein.strength * 0.4 + levelBonus + dragonXingjiaDelta(vein)));
    if (total > best) {
      best = total;
      bestVein = vein;
      bestMinDist = minDist;
    }
  }

  const score = Math.round(best);

  if (bestVein) {
    // 龙脉长度计算
    let pathLength = 0;
    for (let i = 1; i < bestVein.path.length; i++) {
      const dlat = (bestVein.path[i][0] - bestVein.path[i - 1][0]) * 110540;
      const dlng = (bestVein.path[i][1] - bestVein.path[i - 1][1]) * 111320 * Math.cos(bestVein.path[i][0] * Math.PI / 180);
      pathLength += Math.sqrt(dlat * dlat + dlng * dlng);
    }

    const startCoord = bestVein.path[0];
    const endCoord = bestVein.path[bestVein.path.length - 1];
    const distContrib = Math.round(Math.max(0, 100 - bestMinDist / 5) * 0.6);
    const strengthContrib = Math.round(bestVein.strength * 0.4);
    const levelBonus = bestVein.level === 'main' ? 20 : bestVein.level === 'branch' ? 10 : 0;

    factors.push({
      name: '穴位距龙脉距离',
      measurement: `${Math.round(bestMinDist)}米`,
      ideal: '<50米为上吉',
      contribution: distContrib,
      reasoning: '据《撼龙经》"穴在龙身节节生"，穴位距龙脉越近，得气越旺',
    });
    factors.push({
      name: '龙脉强度',
      measurement: `${bestVein.strength}`,
      ideal: '>80为雄壮',
      contribution: strengthContrib,
      reasoning: '据《疑龙经》"龙行顿起峰峦秀"，龙脉强度越高起伏越有力',
    });
    factors.push({
      name: '龙脉等级',
      measurement: bestVein.level === 'main' ? '主龙(干龙)' : bestVein.level === 'branch' ? '支龙' : '细脉',
      ideal: '主龙为最佳',
      contribution: levelBonus,
      reasoning: '据《撼龙经》"干龙长远枝龙短"，干龙气脉长远力量最强',
    });
    factors.push({
      name: '龙脉长度（参考，不计分）',
      measurement: `${(pathLength / 1000).toFixed(2)}km（从${startCoord[0].toFixed(4)},${startCoord[1].toFixed(4)}到${endCoord[0].toFixed(4)},${endCoord[1].toFixed(4)}）`,
      ideal: '>500m为有力',
      contribution: 0,
      /**
       * **B5240 —— 古籍只说「长龙力大」，没有分档**（《地理五诀》「龙有生旺死绝之分」）。
       * 按红线「不引入无据改动」：**不臆造 >500m 加几分** ⇒ 显式 `scoring: false`＋名称写明，
       * 否则 UI 上「理想：>500m为有力」会被读成「会加分」。
       */
      scoring: false,
      reasoning: '据《地理五诀》"龙有生旺死绝之分"，长龙力大短龙力弱',
    });
    factors.push({
      name: '龙脉节数（参考，不计分）',
      measurement: `${bestVein.path.length}个节点`,
      ideal: '节节生峰为佳',
      contribution: 0,
      // B5240：节点数≈几何采样密度，不等于古籍的「节节生峰」⇒ 不计分（同上）
      scoring: false,
      reasoning: '据《撼龙经》"龙如美女步红罗，节节生峰起处多"',
    });
    // M1-T1.2：F4/F5 形家明细因子（与 dragonXingjiaDelta 同口径分档值）
    if (bestVein.gorgeWidthRatio != null) {
      const g = gorgeDelta(bestVein.gorgeWidthRatio);
      factors.push({
        name: '过峡束气宽度比',
        measurement: `${Math.round(bestVein.gorgeWidthRatio * 100)}%`,
        ideal: '<60%蜂腰 60-80%束气',
        contribution: g,
        reasoning: g >= 0
          ? '据《雪心赋》"过峡束气，蜂腰鹤膝"，过峡愈窄束气愈紧，龙气愈聚'
          : '据《雪心赋》，过峡散漫不束气，龙气涣散无力',
      });
    }
    if (bestVein.kaizhangAngle != null) {
      const k = kaizhangDelta(bestVein.kaizhangAngle);
      factors.push({
        name: '开帐角度',
        measurement: `${bestVein.kaizhangAngle}°`,
        ideal: '≤15°中出 15-40°偏出',
        contribution: k,
        reasoning: k >= 0
          ? '据《撼龙经》"帐幕穿心为正格"，中出穿心帐力最大'
          : '据《撼龙经》，旁出斜侧非穿心，帐力减弱',
      });
    }
  } else {
    factors.push({
      name: '龙脉检测',
      measurement: '未检测到龙脉',
      ideal: '需有明确龙脉经过',
      contribution: 0,
      reasoning: '无龙脉则穴位无根基',
    });
  }

  return { score, breakdown: withBase({ dimension: 'dragon', totalScore: score, factors }) };
}

/**
 * **B5255 —— 砂体朝向的枚举值必须本地化。**
 *
 * 现场（B5254 真机）：面板「最低项 砂（10 分）为什么」直接印出
 * `砂体朝向：青龙fleeing(-5)，白虎facing_away(-5)` —— **内部枚举名漏到用户界面**。
 * `xingjia_runner.ts` 里本来有 `SAND_TYPE_LABEL`（朝穴/反背/斜飞/无砂），但这条 measurement 没用它。
 * 这里放一份同义映射（引擎内两个模块都要用，且 `point_selection` 不该反向依赖 runner）。
 */
const SAND_ORIENT_LABEL: Record<string, string> = {
  facing_xue: '朝穴',
  facing_away: '反背',
  fleeing: '斜飞',
  neutral: '无砂',
};

/** 砂评分：四象加权完整度、青龙白虎平衡（M4-T4.3：sandCtx 挂 F8 砂体朝向 delta） */
function scoreSand(symbols: ReturnType<typeof analyzeFourSymbols>, sandCtx?: SandOrientationResult): number {
  const dragon = symbols.qinglong.score;
  const tiger = symbols.baihu.score;
  const sparrow = symbols.zhuque.score;
  const tortoise = symbols.xuanwu.score;

  // 加权平均：青龙 30%、白虎 25%、朱雀 25%、玄武 20%
  let sandScore = dragon * 0.30 + tiger * 0.25 + sparrow * 0.25 + tortoise * 0.20;

  // 四象完整性加分：全部 >60 分额外 +15
  if (dragon > 60 && tiger > 60 && sparrow > 60 && tortoise > 60) {
    sandScore += 15;
  }

  // 青龙白虎平衡加分
  const lrBalance = 100 - Math.abs(dragon - tiger);
  sandScore = sandScore * 0.85 + lrBalance * 0.15;

  // M4-T4.3：F8 砂体朝向 delta（朝穴 +4/反背 -5，两侧钳制 [-8,8]）
  if (sandCtx) sandScore += sandCtx.delta;

  return Math.round(Math.min(100, Math.max(0, sandScore)));
}

/** 砂评分明细版（M4-T4.3：sandCtx 挂 F8 砂体朝向明细因子） */
function scoreSandWithBreakdown(symbols: ReturnType<typeof analyzeFourSymbols>, sandCtx?: SandOrientationResult): { score: number; breakdown: ScoreBreakdown } {
  const factors: ScoreFactor[] = [];
  const dragon = symbols.qinglong.score;
  const tiger = symbols.baihu.score;
  const sparrow = symbols.zhuque.score;
  const tortoise = symbols.xuanwu.score;

  let sandScore = dragon * 0.30 + tiger * 0.25 + sparrow * 0.25 + tortoise * 0.20;

  const dragonContrib = Math.round(dragon * 0.30);
  const tigerContrib = Math.round(tiger * 0.25);
  const sparrowContrib = Math.round(sparrow * 0.25);
  const tortoiseContrib = Math.round(tortoise * 0.20);

  factors.push({
    name: '青龙方(穴左)',
    measurement: `评分${dragon}，高度${symbols.qinglong.height ?? '未知'}m，距离${symbols.qinglong.distance ?? '未知'}m`,
    ideal: '>60为护卫有力，理想高差>10m',
    contribution: dragonContrib,
    reasoning: dragon >= 60
      ? '据《葬书》"青龙蜿蜒"，左砂环抱有力，主长房兴旺'
      : '据《葬书》"青龙蜿蜒"，青龙方高度不足，护卫力弱，主长房不利',
  });
  factors.push({
    name: '白虎方(穴右)',
    measurement: `评分${tiger}，高度${symbols.baihu.height ?? '未知'}m，距离${symbols.baihu.distance ?? '未知'}m`,
    ideal: '>60为驯服，理想略低于青龙',
    contribution: tigerContrib,
    reasoning: tiger >= 60
      ? '据《葬书》"白虎驯服"，右砂低伏有情'
      : '白虎方砂手不足，右侧无遮护，气易散失',
  });
  factors.push({
    name: '朱雀方(穴前)',
    measurement: `评分${sparrow}，形态${symbols.zhuque.shape || '未知'}，距离${symbols.zhuque.distance ?? '未知'}m`,
    ideal: '>60为前方开阔有朝案',
    contribution: sparrowContrib,
    reasoning: sparrow >= 60
      ? '据《催官篇》"朝山宜端正圆净"，前方开阔有朝案'
      : '朱雀方不佳：前方过于逼仄或无朝案山',
  });
  factors.push({
    name: '玄武方(穴后)',
    measurement: `评分${tortoise}，高度${symbols.xuanwu.height ?? '未知'}m`,
    ideal: '>60为有靠山',
    contribution: tortoiseContrib,
    reasoning: tortoise >= 60
      ? '据《葬书》"玄武垂头"，后靠山势雄厚'
      : '玄武方靠山不足，后方缺乏依靠',
  });

  // 四象完整性
  const allComplete = dragon > 60 && tiger > 60 && sparrow > 60 && tortoise > 60;
  if (allComplete) {
    sandScore += 15;
    factors.push({
      name: '四象完整性加分',
      measurement: '四象评分均>60',
      ideal: '四象俱全',
      contribution: 15,
      reasoning: '据《地理人子须知》"砂如奴婢侍从"，四象俱全则气聚不散',
    });
  }

  // 青龙白虎平衡
  const lrBalance = 100 - Math.abs(dragon - tiger);
  const balanceFactor = Math.round(lrBalance * 0.15);
  sandScore = sandScore * 0.85 + lrBalance * 0.15;
  factors.push({
    name: '青龙白虎平衡度',
    measurement: `平衡指数${lrBalance}（差值${Math.abs(dragon - tiger)}）`,
    ideal: '差值<20为平衡',
    contribution: balanceFactor,
    reasoning: Math.abs(dragon - tiger) < 20
      ? '左右砂手平衡，阴阳调和'
      : `${dragon > tiger ? '青龙高于白虎' : '白虎高于青龙'}${Math.abs(dragon - tiger)}分，左右失衡`,
  });

  // 标注哪个方位不足
  const weakDirections: string[] = [];
  if (dragon < 50) weakDirections.push(`青龙方(${dragon}分)严重不足`);
  if (tiger < 50) weakDirections.push(`白虎方(${tiger}分)严重不足`);
  if (sparrow < 40) weakDirections.push(`朱雀方(${sparrow}分)前方不佳`);
  if (tortoise < 50) weakDirections.push(`玄武方(${tortoise}分)缺乏靠山`);
  if (weakDirections.length > 0) {
    factors.push({
      name: '不足方位警告（提示，不计分）',
      measurement: weakDirections.join('；'),
      ideal: '各方位均>60',
      contribution: 0,
      // B5240：这是**改造建议**（补种树木/人工护砂），不是评分项 ⇒ 显式标记，免得被当成「判据恒 0」
      scoring: false,
      reasoning: '砂手不足之处需补种树木或设置人工护砂',
    });
  }

  // M4-T4.3：F8 砂体朝向因子（朝穴 +4/反背 -5，两侧钳制 [-8,8]）
  if (sandCtx && sandCtx.delta !== 0) {
    const f8 = Math.max(-8, Math.min(8, sandCtx.delta));
    sandScore += f8;
    factors.push({
      name: '砂体朝向',
      measurement: `青龙${SAND_ORIENT_LABEL[sandCtx.qinglong.type] ?? sandCtx.qinglong.type}(${sandCtx.qinglong.delta})，白虎${SAND_ORIENT_LABEL[sandCtx.baihu.type] ?? sandCtx.baihu.type}(${sandCtx.baihu.delta})`, 
      ideal: '砂体朝穴环抱有情，忌反背斜飞',
      contribution: f8,
      reasoning: f8 > 0
        ? '据《葬书》"砂如女子之顾夫"，砂体朝穴环抱有情，气聚不散'
        : '砂体反背斜飞，气不聚而散，主败退',
    });
  }

  const score = Math.round(Math.min(100, Math.max(0, sandScore)));
  return { score, breakdown: withBase({ dimension: 'sand', totalScore: score, factors }) };
}

/**
 * M3-T3.2 F7：卫星 NDWI 水形 delta——水口关锁与卫星水体一致 +4 / 枯水 -3。
 * 无卫星数据、未关锁、采样越界（NaN）→ 0（卫星数据无效不惩罚）。
 * 导出供测试与明细消费。
 */
export function satelliteWaterDelta(
  gate: { isLocked: boolean; position: [number, number] },
  satCtx?: SatelliteIndexResult | null,
): number {
  if (!satCtx || !gate.isLocked) return 0;
  const ndwi = sampleSatelliteIndex(satCtx, gate.position[0], gate.position[1]);
  if (Number.isNaN(ndwi)) return 0;
  return ndwi > NDWI_WATER_THRESHOLD ? 4 : -3;
}

/** 水评分：来去水吉凶、水口关锁、水形检测（反弓/环抱） */
function scoreWater(
  dem: DEMGrid,
  coord: [number, number],
  waterFeatures: WaterFeature[],
  facing: number,
  slope: Float32Array,
  flowAcc: Float32Array,
  // M3-T3.2：卫星 NDWI 栅格上下文（F7）
  satCtx?: SatelliteIndexResult | null,
): number {
  if (waterFeatures.length === 0) return 30; // 无水则低分

  const entryCands = waterFeatures.filter(w => w.flowType === '来水');
  const exitCands = waterFeatures.filter(w => w.flowType === '去水');
  const entry = entryCands.length > 0
    ? entryCands.reduce((a, b) => a.distance < b.distance ? a : b)
    : waterFeatures.reduce((a, b) => a.distance < b.distance ? a : b);
  const exit = exitCands.length > 0
    ? exitCands.reduce((a, b) => a.distance > b.distance ? a : b)
    : waterFeatures.reduce((a, b) => a.distance > b.distance ? a : b);

  const sitting = degreeToMountain((facing + 180) % 360);
  const sanhe = evaluateSanheWater(entry, exit, sitting);
  const gate = findWaterGate(dem, exit, coord);

  let score = sanhe.score;
  if (gate.isLocked) score += 15; // 水口关锁加分
  score += satelliteWaterDelta(gate, satCtx); // F7：卫星 NDWI 水形一致/枯水 delta

  // ── 水形检测：反弓/环抱 ──
  // 检测所有水道的几何形态，取最差（反弓）或最优（环抱）调整分数
  const allShapes = detectAllWaterShapes(waterFeatures, coord);
  if (allShapes.length > 0) {
    // 找最严重的反弓（负分最大）和最优的环抱（正分最大）
    const worstAdj = Math.min(...allShapes.map(s => s.scoreAdjustment));
    const bestAdj = Math.max(...allShapes.map(s => s.scoreAdjustment));
    // 反弓惩罚权重100%，环抱奖励权重50%（防止过度加分）
    if (worstAdj < 0) score += worstAdj; // 反弓严重扣分
    if (bestAdj > 0) score += Math.round(bestAdj * 0.5); // 环抱适度加分
  }

  return Math.min(100, Math.max(0, Math.round(score)));
}

/** 水评分明细版 */
/**
 * B4410 —— **三盘分归一化**（纯函数，便于锁）。
 *
 * 权重 `地盘 0.30 / 天盘 0.20 / 人盘 0.15` 相加只有 **0.65**：三盘都"正常"（各 55–65）时加权只有 **38–41**，
 * 于是 `向` 维度被系统性压低（实测 6 座帝陵 `facing` 仅 26–34，而 `analyzeThreePlates` 显示这些朝向各盘都在 55–65）。
 * 归一化后同组合约 **62**；"三盘全吉"另加 10 分并封顶 100。
 */
export function threePlateScore(t: {
  diPan: { score: number }; tianPan: { score: number }; renPan: { score: number }; allAuspicious: boolean;
}): number {
  const raw = t.diPan.score * 0.30 + t.tianPan.score * 0.20 + t.renPan.score * 0.15;   // 满档 65
  return Math.min(100, Math.round(raw / 0.65) + (t.allAuspicious ? 10 : 0));
}

/**
 * B4428c —— **五维明细统一补基分**，使 `baseScore + Σcontribution === totalScore` 逐维成立。
 *
 * 实测（汉阳陵，同一对象 `existingXueEvaluation.breakdowns`）：
 * `dragon Σ75 / total 74`、`sand Σ58 / 50`、`xue Σ66 / 65`、`facing Σ50 / 47` ——
 * 明细里的 contribution 全是**增减量**，基分（如"距主脉基线"）从未记录 ⇒ 读者按明细求和永远对不上分。
 *
 * 纯函数、不改分：`baseScore = totalScore − Σcontribution`（缺省即"基分 0 + 全增量"的旧语义）。
 */
function withBase(bd: ScoreBreakdown): ScoreBreakdown {
  if (bd.baseScore !== undefined) return bd;
  const sum = bd.factors.reduce((a, f) => a + (Number.isFinite(f.contribution) ? f.contribution : 0), 0);
  return { ...bd, baseScore: bd.totalScore - sum };
}

function scoreWaterWithBreakdown(
  dem: DEMGrid,
  coord: [number, number],
  waterFeatures: WaterFeature[],
  facing: number,
  slope: Float32Array,
  flowAcc: Float32Array,
  // M3-T3.2：卫星 NDWI 栅格上下文（F7）
  satCtx?: SatelliteIndexResult | null,
): { score: number; breakdown: ScoreBreakdown; waterShapes: WaterShapeResult[] } {
  const factors: ScoreFactor[] = [];
  const waterShapes: WaterShapeResult[] = [];

  if (waterFeatures.length === 0) {
        // B5240：无水系是**状态**（水位由下面固定 30 分承载），不是评分因子 ⇒ 显式不计分
    factors.push({ name: '水系检测（状态，不计分）', measurement: '未检测到水系', ideal: '宜有明水环绕', contribution: 0, scoring: false, reasoning: '据《葬书》"气乘风则散，界水则止"，无水则气不聚' });
    return { score: 30, breakdown: { dimension: 'water', totalScore: 30, baseScore: 30, factors }, waterShapes };
  }

  const entryCands = waterFeatures.filter(w => w.flowType === '来水');
  const exitCands = waterFeatures.filter(w => w.flowType === '去水');
  const entry = entryCands.length > 0
    ? entryCands.reduce((a, b) => a.distance < b.distance ? a : b)
    : waterFeatures.reduce((a, b) => a.distance < b.distance ? a : b);
  const exit = exitCands.length > 0
    ? exitCands.reduce((a, b) => a.distance > b.distance ? a : b)
    : waterFeatures.reduce((a, b) => a.distance > b.distance ? a : b);

  const sitting = degreeToMountain((facing + 180) % 360);
  const sanhe = evaluateSanheWater(entry, exit, sitting);
  const gate = findWaterGate(dem, exit, coord);

  let score = sanhe.score;

  // 三合水法因子
  factors.push({
    name: '来水方位(三合水法)',
    measurement: `来水自${sanhe.entryStage}方，${sanhe.entryFortune.description}`,
    ideal: '来水宜从长生/帝旺/临官方来',
    contribution: Math.round(sanhe.entryFortune.score * 0.6),
    reasoning: `据《地理五诀》三合水法，坐${sitting}属${sitting}局，来水自${sanhe.entryStage}方`,
  });
  factors.push({
    name: '去水方位(三合水法)',
    measurement: `去水向${sanhe.exitStage}方，${sanhe.exitFortune.description}`,
    ideal: '去水宜从衰/病/死/墓方出',
    contribution: Math.round((100 - sanhe.exitFortune.score) * 0.4),
    reasoning: '据《地理五诀》"去水宜凶方"，水流凶方则凶气随水而去',
  });

  // 水口关锁
  if (gate.isLocked) {
    score += 15;
    factors.push({ name: '水口关锁', measurement: '水口有关锁', ideal: '宜有关锁收水', contribution: 15, reasoning: '据《水龙经》"水口宜有关锁，关锁则气聚财聚"' });
  } else {
    factors.push({ name: '水口关锁', measurement: '水口无关锁', ideal: '宜有关锁收水', contribution: 0, reasoning: '水口无关锁则气散不聚，宜种植树木或设人工关锁' });
  }

  // M3-T3.2 F7：卫星 NDWI 水形（仅关锁场景有 delta，与关锁因子并存）
  const f7 = satelliteWaterDelta(gate, satCtx);
  if (f7 !== 0) {
    score += f7;
    const ndwi = satCtx ? sampleSatelliteIndex(satCtx, gate.position[0], gate.position[1]) : NaN;
    factors.push({
      name: '卫星水形(NDWI)',
      measurement: `水口 NDWI ${Number.isNaN(ndwi) ? '无数据' : ndwi.toFixed(3)}`, 
      ideal: '水口关锁与卫星 NDWI 水体一致',
      contribution: f7,
      reasoning: f7 > 0
        ? '水口关锁且卫星 NDWI 显示水体实存，关锁收水验证成立，气聚财聚'
        : '水口关锁但卫星 NDWI 显示枯水，水体消失则关锁空锁，气散不聚',
    });
  }

  // 水形检测
  const allShapes = detectAllWaterShapes(waterFeatures, coord);
  waterShapes.push(...allShapes);
  if (allShapes.length > 0) {
    const worstAdj = Math.min(...allShapes.map(s => s.scoreAdjustment));
    const bestAdj = Math.max(...allShapes.map(s => s.scoreAdjustment));
    if (worstAdj < 0) {
      score += worstAdj;
      const worst = allShapes.find(s => s.scoreAdjustment === worstAdj)!;
      factors.push({
        name: '水形检测(反弓/直冲)',
        measurement: `${worst.shape}，曲率${worst.curvature.toFixed(3)}`,
        ideal: '宜环抱有情，忌反弓直冲',
        contribution: worstAdj,
        reasoning: `据《地理五诀·论水形》"${worst.shape === '反弓' ? '反弓之水主破财离乡' : worst.shape === '直冲' ? '直冲之水主灾祸' : '斜飞之水主耗散'}"，${worst.description}`,
      });
    }
    if (bestAdj > 0) {
      const halfAdj = Math.round(bestAdj * 0.5);
      score += halfAdj;
      const best = allShapes.find(s => s.scoreAdjustment === bestAdj)!;
      factors.push({
        name: '水形检测(环抱)',
        measurement: `${best.shape}，曲率${best.curvature.toFixed(3)}`,
        ideal: '环抱有情为上吉',
        contribution: halfAdj,
        reasoning: '据《葬书》"水绕玄武，气聚如库"，水道环抱穴位则气聚不散',
      });
    }
    if (worstAdj >= 0 && bestAdj <= 0) {
      const neutral = allShapes[0];
      factors.push({
        name: '水形检测',
        measurement: `${neutral.shape}，曲率${neutral.curvature.toFixed(3)}`,
        ideal: '宜环抱有情',
        contribution: 0,
        reasoning: neutral.description,
      });
    }
  }

  score = Math.min(100, Math.max(0, Math.round(score)));
  // B4428：基分 = 当前分 − 各因子贡献之和 ⇒ 明细可复算
  const factorSum = factors.reduce((a, f) => a + (Number.isFinite(f.contribution) ? f.contribution : 0), 0);
  return { score, breakdown: { dimension: 'water', totalScore: score, baseScore: score - factorSum, factors }, waterShapes };
}

/** 穴评分明细版 */
function scoreXueWithBreakdown(dem: DEMGrid, cc: number, cr: number, slope: Float32Array, flowAcc: Float32Array, facing: number = 0, peakCtx?: PeakScoringContext): { score: number; breakdown: ScoreBreakdown } {
  const factors: ScoreFactor[] = [];
  const idx = cr * dem.width + cc;
  const slopeAtPoint = slope[idx] || 0;
  const flowAccAtPoint = flowAcc[idx] || 0;

  const [lat, lng] = gridToCoord(dem, cc, cr);
  // B4412：与候选筛选**同一组**自适应阈值（陡峭山区的坡地候选不该在评分时被判"不适宜"）
  const terrain = isTerrainSuitable(dem, slope, flowAcc, lat, lng, adaptiveTerrainLimits(slope, dem.resolution));
  if (!terrain.suitable) {
    factors.push({ name: '地形适宜性', measurement: `不适宜（${terrain.reason ?? '坡度/积水'}）`, ideal: '坡度5-12°，无积水', contribution: 0, reasoning: '地形不适宜立穴，坡度过大或排水不良' });
    return { score: 15, breakdown: withBase({ dimension: 'xue', totalScore: 15, factors }) };
  }

  const terrainScore = scoreXueTerrain(slopeAtPoint, flowAccAtPoint);
  const shapeResult = identifyXueShape(dem, cc, cr, facing);
  const shapeScore = shapeResult.score;
  // M2-T2.2：F1/F2/F3 形家 delta（五星贴合/九星吉凶/峰态），截断前夹逼（同 M1 F4/F5 模式）
  const shapeDelta = peakCtx ? xueShapeDelta(peakCtx) : 0;
  const finalScore = Math.round(Math.max(0, Math.min(100, terrainScore * 0.7 + shapeScore * 0.3 + shapeDelta)));

  /**
   * B4419 —— **`slope[]` 本身已经是"度"**（`computeSlope()` 返回 `atan(...)*180/π`），
   * 这里又 `atan()` 转了一次 ⇒ **7° 被显示成 82°**。
   *
   * 现场（清东陵裕陵/明孝陵的穴评估明细）：`穴场坡度:82.2°` / `74.5°`，
   * 而实际地形坡度是 **7.1° / 4.5°**（都在"5–12° 最佳"档内，所以 `scoreXueTerrain` 给的是高分，
   * 分数与文案自相矛盾：`+31` 配着"坡度过陡，气不聚"的理由）。
   * 用户看到"82°"只会以为这块地在悬崖上 —— **识别准确性被一个单位换算毁掉**。
   *
   * 全仓只有这一处做二次转换（`mountain_method.ts` 里的 `atan()` 作用在**原始梯度比值**上，是对的）。
   */
  const slopeDeg = slopeAtPoint;
  factors.push({
    name: '穴场坡度',
    measurement: `${slopeDeg.toFixed(1)}°`,
    ideal: '5-12°最佳',
    contribution: Math.round(terrainScore * 0.35),
    reasoning: slopeDeg >= 5 && slopeDeg <= 12
      ? '据《葬书》"穴场平正最为良"，坡度适中，排水通畅'
      : slopeDeg < 5 ? '坡度过缓，易积水' : '坡度过陡，气不聚',
  });
  factors.push({
    name: '排水状况',
    measurement: `汇水指数${flowAccAtPoint.toFixed(0)}`,
    ideal: '<50为良好',
    contribution: Math.round(terrainScore * 0.35),
    reasoning: flowAccAtPoint < 50
      ? '排水良好，不积水'
      : '汇水较多，需关注排水',
  });
  factors.push({
    name: '穴形形态',
    measurement: shapeResult.shape || '平地',
    ideal: '窝/钳/乳/突为正穴',
    contribution: Math.round(shapeScore * 0.3),
    reasoning: `据《撼龙经》"穴如美女步红罗"，穴形${shapeResult.shape || '不明确'}`,
  });

  // M2-T2.2：形家量化明细因子（F1 五星贴合 / F2 九星吉凶 / F3 峰态），与 shapeDelta 同源分档值
  if (peakCtx?.wuxing) {
    const f1 = wuxingFitDelta(peakCtx.wuxing.confidence);
    factors.push({
      name: '五星贴合',
      measurement: `${peakCtx.wuxing.shape}（置信度${peakCtx.wuxing.confidence.toFixed(2)}）`,
      ideal: '多尺度投票一致（置信度≥0.7）',
      contribution: f1,
      reasoning: f1 > 0 ? '五星判定多尺度一致，山形贴合所断五星' : '五星判定投票分歧，山形与所断五星不贴合',
    });
  }
  if (peakCtx?.nineStar) {
    const f2 = nineStarScoreAdjust(peakCtx.nineStar, false);
    if (f2 !== 0) {
      factors.push({
        name: '九星吉凶',
        measurement: `${peakCtx.nineStar.star}`,
        ideal: '吉星（贪巨武辅弼）宜为穴星',
        contribution: f2,
        reasoning: f2 > 0 ? '九星吉星，穴星得气' : '九星凶星，穴星失气',
      });
    }
  }
  if (peakCtx?.peakForm) {
    const f3 = peakFormScore(peakCtx.peakForm.form);
    factors.push({
      name: '峰态',
      measurement: `${peakCtx.peakForm.label}（${peakCtx.peakForm.evidence}）`,
      ideal: '尖圆方为正形，曲为忌形',
      contribution: f3,
      reasoning: f3 > 0 ? `峰态${peakCtx.peakForm.label}为正形` : f3 < 0 ? `峰态${peakCtx.peakForm.label}为忌形` : `峰态${peakCtx.peakForm.label}平平`,
    });
  }

  // M4-T4.2：F6 化生脑检出 +4（spec §5.1；xueStar 由 xingjia_xue.analyzeXueStar 产出）
  if (peakCtx?.xueStar?.huaShengNao) {
    factors.push({
      name: '化生脑',
      measurement: `化生脑检出（凸起 ${peakCtx.xueStar.huaShengNaoRise.toFixed(2)}m）`,
      ideal: '穴星圆润微突，脉从此出',
      contribution: 4,
      reasoning: '据《地理人子须知》"化生脑出金泡，脉从此出"，穴星化生脑主福力绵长',
    });
  }

  return { score: finalScore, breakdown: withBase({ dimension: 'xue', totalScore: finalScore, factors }) };
}

/** 向评分明细版 */
function scoreFacingWithBreakdown(
  dem: DEMGrid,
  coord: [number, number],
  facing: number,
  dragonVeins: DragonVein[],
): { score: number; breakdown: ScoreBreakdown } {
  const factors: ScoreFactor[] = [];

  if (dragonVeins.length === 0) {
    factors.push({ name: '来龙配合', measurement: '无龙脉参照', ideal: '朝向应与来龙方向相反', contribution: 50, reasoning: '无龙脉数据，默认50分' });
    return { score: 50, breakdown: withBase({ dimension: 'facing', totalScore: 50, factors }) };
  }

  const mainVein = dragonVeins.find(v => v.level === 'main') || dragonVeins[0];
  if (mainVein.path.length < 2) {
    factors.push({ name: '来龙配合', measurement: '龙脉路径不足', ideal: '需完整龙脉路径', contribution: 50, reasoning: '龙脉路径点不足，无法判定来龙方向' });
    return { score: 50, breakdown: withBase({ dimension: 'facing', totalScore: 50, factors }) };
  }

  const start = mainVein.path[0];
  const end = mainVein.path[mainVein.path.length - 1];
  const dlng = end[1] - start[1];
  const dlat = end[0] - start[0];
  let dragonBearing = Math.atan2(dlng, dlat) * (180 / Math.PI);
  if (dragonBearing < 0) dragonBearing += 360;

  const idealFacing = (dragonBearing + 180) % 360;
  let diff = Math.abs(facing - idealFacing);
  if (diff > 180) diff = 360 - diff;

  let score: number;
  if (diff < 15) score = 95;
  else if (diff < 30) score = 80;
  else if (diff < 45) score = 65;
  else if (diff < 60) score = 50;
  else score = 30;

  factors.push({
    name: '来龙朝向配合',
    measurement: `朝向${facing.toFixed(1)}°，来龙${dragonBearing.toFixed(1)}°，偏差${diff.toFixed(1)}°`,
    ideal: '偏差<15°为上吉',
    contribution: score,
    reasoning: diff < 15
      ? '据《葬书》"占山之法，以势为难"，朝向与来龙完美配合'
      : diff < 45 ? '朝向与来龙尚可，略有偏差' : '朝向与来龙偏差较大，宜调整',
  });
  factors.push({
    name: '理想朝向（参考，不计分）',
    measurement: `来龙自${dragonBearing.toFixed(1)}°，理想朝向${idealFacing.toFixed(1)}°`,
    ideal: '朝向应与来龙方向相反（龙从来方，穴朝去方）',
    contribution: 0,
    // B5240：偏差已由上一因子「朝向偏差」计分，本条只交代理想值；再计分会双罚 ⇒ 不计分
    scoring: false,
    reasoning: '据《撼龙经》"贪狼顿笏耸前朝"，穴向宜面对来龙的反方向',
  });

  return { score, breakdown: withBase({ dimension: 'facing', totalScore: score, factors }) };
}
function scoreXue(dem: DEMGrid, cc: number, cr: number, slope: Float32Array, flowAcc: Float32Array, facing: number = 0, peakCtx?: PeakScoringContext): number {
  const idx = cr * dem.width + cc;
  const slopeAtPoint = slope[idx] || 0;
  const flowAccAtPoint = flowAcc[idx] || 0;

  // 先做地形适宜性检查 — 不适宜直接低分
  const [lat, lng] = gridToCoord(dem, cc, cr);
  const terrain = isTerrainSuitable(dem, slope, flowAcc, lat, lng);
  if (!terrain.suitable) return 15;

  const terrainScore = scoreXueTerrain(slopeAtPoint, flowAccAtPoint);

  // 穴形因子：地形分 70% + 穴形分 30%
  const shapeResult = identifyXueShape(dem, cc, cr, facing);
  const shapeScore = shapeResult.score;

  // M2-T2.2：F1/F2/F3 形家 delta（截断前夹逼，空上下文不扣分）
  const shapeDelta = peakCtx ? xueShapeDelta(peakCtx) : 0;
  return Math.round(Math.max(0, Math.min(100, terrainScore * 0.7 + shapeScore * 0.3 + shapeDelta)));
}

/** 向评分：朝向与来龙配合 */
function scoreFacing(
  dem: DEMGrid,
  coord: [number, number],
  facing: number,
  dragonVeins: DragonVein[],
): number {
  if (dragonVeins.length === 0) return 50;

  // 理想情况：朝向与来龙方向相反（龙从来方，穴朝去方）
  const mainVein = dragonVeins.find(v => v.level === 'main') || dragonVeins[0];
  if (mainVein.path.length < 2) return 50;

  const start = mainVein.path[0];
  const end = mainVein.path[mainVein.path.length - 1];
  const dlng = end[1] - start[1];
  const dlat = end[0] - start[0];
  let dragonBearing = Math.atan2(dlng, dlat) * (180 / Math.PI);
  if (dragonBearing < 0) dragonBearing += 360;

  // 来龙方向的反方向即为理想朝向
  const idealFacing = (dragonBearing + 180) % 360;
  let diff = Math.abs(facing - idealFacing);
  if (diff > 180) diff = 360 - diff;

  // 偏差越小分越高
  if (diff < 15) return 95;
  if (diff < 30) return 80;
  if (diff < 45) return 65;
  if (diff < 60) return 50;
  return 30;
}

// ═══════════════════════════════════════════
// 穴位类型分类（正穴/偏穴/怪穴）
// ═══════════════════════════════════════════

export type XueType = '正穴' | '偏穴' | '怪穴';

/**
 * 根据五维评分与地形条件判定穴位类型
 *
 * 正穴：总分≥70 且龙≥70 且砂≥50 且水≥50（五维均衡且龙强）
 * 偏穴：总分≥50 且龙≥50（有龙但不够完美）
 * 怪穴：条件不佳
 */
export function classifyXueType(
  scores: { dragon: number; sand: number; water: number; xue: number; facing: number },
  terrainOk: boolean,
  weights: { dragon: number; sand: number; water: number; xue: number; xiang: number } = WEIGHT_PRESETS['综合'],
): XueType {
  const total =
    scores.dragon * weights.dragon +
    scores.sand * weights.sand +
    scores.water * weights.water +
    scores.xue * weights.xue +
    scores.facing * weights.xiang;
  if (total >= 70 && scores.dragon >= 70 && scores.sand >= 50 && scores.water >= 50 && terrainOk) {
    return '正穴';
  } else if (total >= 50 && scores.dragon >= 50) {
    return '偏穴';
  } else {
    return '怪穴';
  }
}

// ═══════════════════════════════════════════
// 穴位排序与备注
// ═══════════════════════════════════════════

/**
 * 排序并返回最优穴位
 */

// ═══════════════════════════════════════════
// 外煞检测（穿心/天斩/凹风/向校验）与道路煞检测
// ═══════════════════════════════════════════

/** 米制换算常量（纬度方向每度 ≈110540m） */
const METERS_PER_LAT = 110540;

/** 经度方向每度米数（随纬度收缩） */
function lngMetersPerDeg(lat: number): number {
  return 111320 * Math.cos(lat * Math.PI / 180);
}

/** 两点米制距离（局部平面近似，适用于数公里内） */
function metersBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = (lat1 - lat2) * METERS_PER_LAT;
  const dLng = (lng1 - lng2) * lngMetersPerDeg((lat1 + lat2) / 2);
  return Math.sqrt(dLat * dLat + dLng * dLng);
}

/** 方位角（0-360°，0=北，90=东，180=南，270=西）——与 scoreFacing 的龙脉入首角定义一致 */
function bearingBetween(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLngM = (lng2 - lng1) * lngMetersPerDeg((lat1 + lat2) / 2);
  const dLatM = (lat2 - lat1) * METERS_PER_LAT;
  let b = Math.atan2(dLngM, dLatM) * (180 / Math.PI);
  if (b < 0) b += 360;
  return b;
}

/** 角度差归一化到 0-180° */
function angleDiff(a: number, b: number): number {
  let d = Math.abs(a - b);
  return d > 180 ? 360 - d : d;
}

import { evaluateModernSha, roadClassMultiplier } from './modern_sha.ts';
import { detectWaterShas } from './xue_qing.ts';

/** 结构化外煞明细（供前端红色 ⚠️ 标注） */
export interface ShaDetected {
  /** 煞类（qiaocha=现代地物桥煞族，见 yin/modern_sha.ts） */
  type: 'chuanxin' | 'tianzhan' | 'aofeng' | 'luchong' | 'xiangbuhe' | 'fanbo' | 'gejiao'
    | 'bridgechong' | 'bridgegejiao' | 'bridgepress'
    | 'gejiaoshui' | 'shuishe'
    | 'jiansha' | 'biya' | 'dianci' | 'fengsha' | 'railway';
  /** 煞名（中文） */
  name: string;
  /** 严重程度 */
  severity: 'high' | 'medium' | 'low';
  /** 距穴距离（米，部分煞类适用） */
  distance?: number;
  /** 煞源方位（度，0=北 90=东 180=南 270=西，凹风/向校验适用） */
  direction?: number;
  /** 详细描述 */
  description: string;
  /** 判煞依据类别（诚实化：古籍无「桥/塔/电塔」，现代地物形煞必须区分法理类比与现代标准） */
  basisKind?: 'classic_analogy' | 'modern_standard';
  /** 判煞依据出处或 developer_note 说明 */
  basis?: string;
  /** 判定置信度（0-1；<0.5 的要素调用方只提示不扣分） */
  confidence?: number;
}

/**
 * 穿心煞检测：道路近 90° 垂直穿过穴场前明堂（距穴 <100m）
 *
 * 判定三要素：
 * 1. 路段中点距穴 <100m
 * 2. 路段方向与朝向夹角 75°-105°（垂直穿堂）
 * 3. 路段中点相对穴的方位与朝向夹角 ≤60°（确实在明堂前方）
 *
 * 依据：《阳宅十书》"穿心煞"——道路直穿明堂、一气穿破，主家宅不宁、
 * 官非口舌。道路为气之载体，垂直穿破堂气最烈。
 */
export function detectChuanxinSha(
  dem: DEMGrid,
  coord: [number, number],
  facing: number,
  roads: OSMRoad[],
): ShaDetected | null {
  const [lat, lng] = coord;
  for (const road of roads) {
    const coords = road.coordinates;
    if (!coords || coords.length < 2) continue;
    for (let i = 0; i + 1 < coords.length; i++) {
      const [lat1, lng1] = coords[i];
      const [lat2, lng2] = coords[i + 1];
      const midLat = (lat1 + lat2) / 2;
      const midLng = (lng1 + lng2) / 2;
      const dist = metersBetween(lat, lng, midLat, midLng);
      if (dist > 100) continue; // 100m 外不构成穿堂
      const segBearing = bearingBetween(lat1, lng1, lat2, lng2);
      const perpDiff = angleDiff(segBearing, facing);
      if (perpDiff < 75 || perpDiff > 105) continue; // 需近 90° 垂直
      const midBearing = bearingBetween(lat, lng, midLat, midLng);
      if (angleDiff(midBearing, facing) > 60) continue; // 需在明堂前方
      return {
        type: 'chuanxin',
        name: '穿心煞',
        severity: 'high',
        distance: Math.round(dist),
        description:
          `道路穿堂（${road.name}，距穴${Math.round(dist)}m，垂直横穿明堂）：` +
          `一气穿破堂局，据《阳宅十书》穿心之煞主官非口舌、家宅不宁`,
      };
    }
  }
  return null;
}

/**
 * 天斩煞检测：两崖壁/高楼夹缝正对穴场（DEM 横向剖面"高-低-高"）
 *
 * 判定：沿朝向方向 150-250m 处取横向剖面（垂直朝向 ±150m），
 * 若存在宽度 <60m 的低洼夹缝（低于邻近地面 ≥15m），且夹缝两侧
 * 均有明显高峰（高出夹缝底 ≥120m），即为天斩。
 *
 * 依据：《撼龙经》"两山夹峙如刀斩"——窄缝逼仄、天光一线，
 * 罡风贯缝直射穴场，为形煞中最凶之"天斩"。
 */
export function detectTianzhanSha(
  dem: DEMGrid,
  coord: [number, number],
  facing: number,
): ShaDetected | null {
  const [lat, lng] = coord;
  const PROBE_DIST = 200;   // 剖面距穴距离（m）
  const HALF_SPAN = 150;    // 横向扫描半跨度（m）
  const GAP_MAX = 60;       // 夹缝最大宽度（m）
  const GAP_DEPTH = 15;     // 夹缝低于两侧最低门槛（m）
  const PEAK_MIN_ELEV = 120; // 两侧峰相对夹缝底最低高度（m）
  const rad = facing * Math.PI / 180;
  // 剖面中心（沿朝向方向 200m）
  const cxLat = lat + (Math.cos(rad) * PROBE_DIST) / METERS_PER_LAT;
  const cxLng = lng + (Math.sin(rad) * PROBE_DIST) / lngMetersPerDeg(lat);
  // 横向采样（垂直朝向方向，步长细化为 ≤10m：30m 分辨率下按整格粗采样，<30m 窄缝会整体漏进采样盲区）
  const samples: { dist: number; elev: number }[] = [];
  const tRad = (facing + 90) * Math.PI / 180;
  const step = Math.max(5, Math.min(10, Math.round(dem.resolution / 3)));
  for (let d = -HALF_SPAN; d <= HALF_SPAN; d += step) {
    const slat = cxLat + (Math.cos(tRad) * d) / METERS_PER_LAT;
    const slng = cxLng + (Math.sin(tRad) * d) / lngMetersPerDeg(cxLat);
    const [col, row] = coordToGrid(dem, slat, slng);
    const e = getElevation(dem, col, row);
    if (Number.isNaN(e)) continue;
    samples.push({ dist: d, elev: e });
  }
  if (samples.length < 5) return null;
  let minElev = Infinity;
  for (const s of samples) if (s.elev < minElev) minElev = s.elev;
  // 找低洼夹缝段
  let gapStart = Infinity;
  let gapEnd = -Infinity;
  for (const s of samples) {
    if (s.elev < minElev + GAP_DEPTH) {
      if (s.dist < gapStart) gapStart = s.dist;
      if (s.dist > gapEnd) gapEnd = s.dist;
    }
  }
  if (gapStart > gapEnd) return null;
  const gapWidth = gapEnd - gapStart;
  if (gapWidth > GAP_MAX) return null; // 夹缝过宽，属开阔地非天斩
  // 两侧须有明显高峰
  let leftPeak = false;
  let rightPeak = false;
  for (const s of samples) {
    if (s.dist < gapStart - step && s.elev >= minElev + PEAK_MIN_ELEV) leftPeak = true;
    if (s.dist > gapEnd + step && s.elev >= minElev + PEAK_MIN_ELEV) rightPeak = true;
  }
  if (!leftPeak || !rightPeak) return null;
  return {
    type: 'tianzhan',
    name: '天斩煞',
    severity: 'high',
    distance: Math.round(PROBE_DIST),
    description:
      `两峰夹峙窄缝正对穴场（距穴约${PROBE_DIST}m，缝宽${Math.round(gapWidth)}m）：` +
      `天光一线罡风贯缝，据《撼龙经》"两山夹峙如刀斩"，为形煞至凶`,
  };
}

/**
 * 凹风/风口检测：8 方位 ≥2 个方位连续低洼缺口 → 藏风不足
 *
 * 判定：对 8 方位（0/45/.../315）各做 360m 径向采样，任一方位出现
 * 连续 ≥2 格低于穴场高程 15m 的缺口，即该方位凹风候选；再校验该方位
 * 平均高程低于相邻两方位（低 ≥8m），≥2 方位命中则穴场藏风不足。
 *
 * 依据：《葬书》"藏风聚气"——凹风为八煞之首（杨公"八风"之说），
 * 缺口方位气虚风灌，生气随风而散。
 */
export function detectAoFeng(dem: DEMGrid, coord: [number, number]): ShaDetected[] {
  const [lat, lng] = coord;
  const [c0, r0] = coordToGrid(dem, lat, lng);
  const xueElev = getElevation(dem, c0, r0);
  if (Number.isNaN(xueElev)) return [];
  const RANGE = 360; // 径向探测距离（m）
  const LOW_GAP = 15; // 缺口低于穴场门槛（m）
  const MIN_GAP_GRID = 2; // 连续缺口最少格数
  const results: ShaDetected[] = [];
  const hitDirs: { dir: number; avg: number }[] = [];
  for (let dir = 0; dir < 360; dir += 45) {
    const rad = dir * Math.PI / 180;
    let lowRun = 0; // 当前连续低洼格数
    let maxLowRun = 0; // 全程最大连续低洼格数（缺口段结束后 lowRun 清零，须取峰值判定）
    let totalSum = 0;
    let totalCount = 0;
    for (let d = dem.resolution; d <= RANGE; d += dem.resolution) {
      const slat = lat + (Math.cos(rad) * d) / METERS_PER_LAT;
      const slng = lng + (Math.sin(rad) * d) / lngMetersPerDeg(lat);
      const [col, row] = coordToGrid(dem, slat, slng);
      const e = getElevation(dem, col, row);
      if (Number.isNaN(e)) {
        lowRun = 0;
        continue;
      }
      totalSum += e;
      totalCount++;
      if (e < xueElev - LOW_GAP) {
        lowRun++;
        if (lowRun > maxLowRun) maxLowRun = lowRun;
      } else {
        lowRun = 0;
      }
    }
    if (maxLowRun >= MIN_GAP_GRID && totalCount > 0) {
      hitDirs.push({ dir, avg: totalSum / totalCount });
    }
  }
  for (const h of hitDirs) {
    const prevDir = (h.dir + 315) % 360;
    const nextDir = (h.dir + 45) % 360;
    const prevAvg = hitDirs.find(x => x.dir === prevDir)?.avg;
    const nextAvg = hitDirs.find(x => x.dir === nextDir)?.avg;
    // 相邻方位若同样低洼，须本方位凹得更深（低 ≥8m）才算该方位凹风
    if (prevAvg !== undefined && nextAvg !== undefined) {
      const ref = Math.min(prevAvg, nextAvg);
      if (h.avg > ref - 8) continue;
    }
    results.push({
      type: 'aofeng',
      name: '凹风',
      severity: 'medium',
      direction: h.dir,
      description:
        `凹风缺口（${h.dir}°方位，平均高程低于穴场${Math.round(xueElev - h.avg)}m）：` +
        `连续凹缺低洼、藏风不足，据《葬书》凹风为八煞之首，生气随风而散`,
    });
  }
  return results;
}

/**
 * 向校验：preciseFacing 与龙脉入首方向夹角 >45° → 向不合龙
 *
 * 与 scoreFacing 的 dragonBearing/idealFacing 语义一致：
 * 来龙方向的反方向即为理想朝向；偏差 >45° 即"向不合龙"，
 * >60° 为 high（背向来龙），45-60° 为 medium。
 *
 * 依据：《青囊奥语》"认金龙，一经一纬义不穷"——点穴定向须
 * 与来龙入首相合，向背则气不接、穴不真。
 */
export function validateFacingWithDragon(
  facing: number,
  dragonVeins: DragonVein[],
): ShaDetected | null {
  const mainVein = dragonVeins.find(v => v.level === 'main') || dragonVeins[0];
  if (!mainVein || mainVein.path.length < 2) return null;
  const [lat1, lng1] = mainVein.path[0];
  const [lat2, lng2] = mainVein.path[mainVein.path.length - 1];
  const dragonBearing = bearingBetween(lat1, lng1, lat2, lng2);
  const idealFacing = (dragonBearing + 180) % 360;
  const diff = angleDiff(facing, idealFacing);
  if (diff <= 45) return null;
  return {
    type: 'xiangbuhe',
    name: '向不合龙',
    severity: diff > 60 ? 'high' : 'medium',
    direction: Math.round(idealFacing),
    description:
      `朝向与来龙不合（偏差${Math.round(diff)}°，理想朝向${Math.round(idealFacing)}°）：` +
      `龙自${Math.round(dragonBearing)}°方入首，穴向与之相背则气不接，据《青囊奥语》"认金龙"之旨`,
  };
}

/** 道路煞检测结果 */
export interface RoadShaResult {
  /** 道路形煞总分：可为正（环抱 +10~+15）或负（反弓 -30/直冲 -10~-30/割脚 -10，下限 -40） */
  penalty: number;
  /** 煞类描述列表 */
  pitfalls: string[];
  /** 是否存在 300m 内反弓道路（硬否决依据） */
  hasReverseArc: boolean;
  /** 结构化外煞明细（路冲分级/反弓/割脚，供前端 ⚠️ 标注） */
  shaDetected: ShaDetected[];
}

/**
 * 道路煞评分（路反弓/路直冲/割脚路）
 *
 * 依据：《阳宅十书》"反弓水主人退财"——现代形法家以路为虚水，
 * 道路反弓/直冲与水反弓/直冲同断。
 *
 * @param coord 穴位 [lat, lng]
 * @param roads OSM 道路列表（coordinates 为 [lat, lng][]）
 * @param opts.classWeights 公路等级分级乘数（寻龙点穴优化 3.1：motorway/trunk ×1.5、
 *        primary ×1.2、小路 ×0.7，仅乘罚分不乘环抱正分）；缺省 false 保持既有恒定罚分行为
 */
export function scoreRoadSha(
  coord: [number, number],
  roads: OSMRoad[],
  opts?: { classWeights?: boolean },
): RoadShaResult {
  let penalty = 0;
  const pitfalls: string[] = [];
  const shaDetected: ShaDetected[] = [];
  let hasReverseArc = false;
  const classW = opts?.classWeights === true;

  for (const road of roads) {
    if (!road.coordinates || road.coordinates.length === 0) continue;
    /**
     * B5656 —— **隧道/下穿不是"地面路煞"**：车行在地下，地面没有车流直射/离心甩气。
     *
     * 现场：关林（洛阳）`龙门大道隧道`（OSM `tunnel=yes`）在 91m 处被判「路反弓」并触发硬否决，
     * 而同一条路在 80m 处又被判「环抱 +7」—— 同一要素既奖又罚，根因是管道把 tunnel 标签丢了。
     * 口径：**只把 `tunnel` 排除在路冲/反弓/环抱判定之外**；桥（bridge/高架）仍按地面路保守处理
     * （高架车流有噪声/压迫语义），`layer` 不作判据（OSM layer 不等于"地下"）。
     */
    if (road.tunnel === true) continue;
    const arc = detectArcShape(road.coordinates, coord);
    if (arc.minDistance > 300) continue; // 300m 外道路不参与形煞判定
    // 公路等级乘数（仅乘罚分）：高速/主干道车流气冲重于小路
    const cw = classW ? roadClassMultiplier(road.type) : 1;

    if (arc.arc === 'embrace' && !arc.isRushing) {
      // 路环抱正分（路为虚水，环抱有情——之前只罚不奖的缺口）：距穴越近分越高；
      // 直冲路（isRushing）优先判煞不判环抱
      const bonus = Math.min(15, Math.round(10 * (1 - arc.minDistance / 300)));
      if (bonus > 0) {
        penalty += bonus;
        pitfalls.push(`道路环抱（${road.name}，距穴${Math.round(arc.minDistance)}m）：路为虚水环抱有情，气聚不散（+${bonus}）`);
      }
      continue;
    }

    if (arc.arc === 'reverse') {
      // 路反弓 — 重罚（据《阳宅十书》"反弓水主人退财"）
      penalty += Math.round(30 * cw) * -1;
      hasReverseArc = true;
      const desc =
        `道路反弓（${road.name}，距穴${Math.round(arc.minDistance)}m，曲率${arc.curvature.toFixed(1)}）：` +
        `路为虚水，反弓无情离心甩气，据《阳宅十书》"反弓水主人退财"，形煞大忌`;
      pitfalls.push(desc);
      shaDetected.push({
        type: 'fanbo',
        name: '路反弓',
        severity: 'high',
        distance: Math.round(arc.minDistance),
        description: desc,
      });
    } else if (arc.isRushing) {
      // 路直冲 — 按距穴远近三级分级（<50m 重 / ≤150m 中 / ≤300m 轻）
      const d = Math.round(arc.minDistance);
      let level: 'high' | 'medium' | 'low' = 'low';
      let lvPenalty = 10;
      if (d < 50) { level = 'high'; lvPenalty = 30; }
      else if (d <= 150) { level = 'medium'; lvPenalty = 20; }
      penalty += Math.round(lvPenalty * cw) * -1;
      const desc =
        `道路直冲（${road.name}，距穴${d}m）：` +
        `路气直射穴场，据《葬书》"直来直去损人丁"，为枪煞`;
      pitfalls.push(desc);
      shaDetected.push({
        type: 'luchong',
        name: '路冲煞',
        severity: level,
        distance: d,
        description: desc,
      });
    } else if (arc.minDistance < 80) {
      // 割脚路（近距贴穴）
      penalty += Math.round(10 * cw) * -1;
      const desc =
        `道路割脚（${road.name}，距穴仅${Math.round(arc.minDistance)}m）：路气迫近切割穴场，气场不宁`;
      pitfalls.push(desc);
      shaDetected.push({
        type: 'gejiao',
        name: '路割脚',
        severity: 'low',
        distance: Math.round(arc.minDistance),
        description: desc,
      });
    }
  }

  return { penalty: Math.max(-40, penalty), pitfalls, hasReverseArc, shaDetected };
}

/**
 * 白虎开口检测：白虎方近距无砂且地形有开口
 *
 * 判定：白虎评分 <25 且（无有效砂体高度 或 砂体过远无护卫之力）
 * 依据：《地理人子须知》白虎方宜低伏顺俸，开口无砂则西风直灌、阴煞入穴
 */
export function detectBaihuGap(fourSymbols: FourSymbols): boolean {
  const baihu = fourSymbols.baihu;
  if (!baihu) return false;
  /**
   * B4424 —— **"这块本来没有地形"不是"白虎开口"**。
   *
   * 现场（舟山，海岛）：白虎方是海面 ⇒ `height 0` ⇒ 旧判据 `score<25 && height<=0` **恒真**
   * ⇒ **5/5 候选全被硬否决**（评分 68→40，veto 理由 `{白虎开口:4,…}`）。
   * 这是 B4041「判据在平地上恒真」的同族：**缺数据/无高差被读成格局破败**。
   *
   * 现要求"**该扇区确实有起伏**"（`sectorMaxRiseM >= 3m`，与砂峰显著性下限同口径）：
   * 有起伏却无砂 → 真"开口"；整片都是水面/平地 → **不判开口**（无从谈起"西风直灌"）。
   */
  const riseOk = (baihu.sectorMaxRiseM ?? Number.POSITIVE_INFINITY) >= 3;
  return riseOk && baihu.score < 25 && (baihu.height <= 0 || baihu.distance > 800);
}

/** 硬否决判定：返回该穴位的格局破败原因列表（空=无破） */
/** B4425：一条硬否决的「结论 + 可核对的度量」 */
export interface VetoHit { reason: string; detail: string }

/**
 * B4425 —— 硬否决必须**带上量**，不能只给一句结论。
 *
 * 现场（武夷山）：`明堂 area 900㎡ / openness 0`、`outer 0` ⇒ 四面受阻，判「明堂不纳气」**成立**；
 * 但报告里只有 `reasons: ["明堂不纳气"]` 四个字，用户与专家都看不出"逼仄到什么程度"，
 * 也就无法判断这条判据是否过严（AGENTS 长期挂账的一条）。
 *
 * 处置：每条否决附带 `detail`（实测值 + 判据阈值），随 `veto.details` 透出、并写进
 * `recommendations` 的破败说明。**不改任何判据**（阈值仍待语料/专家裁定）。
 */
function collectVetoHits(p: XuePoint): VetoHit[] {
  const hits: VetoHit[] = [];

  // 1. 水反弓 severity=high（反弓且距穴 ≤500m）
  const fanboWater = p.waterShapes?.find(s => s.shape === '反弓' && s.scoreAdjustment <= -30 && s.details.avgDist <= 500);
  if (fanboWater) {
    hits.push({ reason: '水反弓', detail: `反弓水距穴 ${Math.round(fanboWater.details.avgDist)}m（硬否决阈值 ≤500m），曲率调整 ${fanboWater.scoreAdjustment} 分` });
  }

  /**
   * 2. 路反弓
   *
   * B4052b — **硬否决要加"贴穴"门槛**（与 B4041 修水反弓同一精神）。
   *
   * 实测（2026-11-08，杭州西湖 1km）：5/5 候选全被「路反弓」硬否决（raw 66–87 全压到 40），
   * 而**逐条看距离**：#1 的三条反弓路在 **217/217/236m**、#3 在 **154/220/250/285m** ——
   * 全在 150m 外。形法「反弓水」讲的是**贴穴**之煞；300m 外一条弧就当"不宜立穴"，
   * 路网密集区（景区/城区）必然 100% 触发（B4041「水反弓」同型）。
   *
   * 现判据：**最近反弓路 ≤ 100m** 才进硬否决；100–300m 仍按原有 −30×等级 扣分
   * （`scoreRoadSha` 已经算了），但不整盘否掉。
   * 数据来源用**结构化** `shaDetected`（`type:'fanbo'` 带 distance），不靠 pitfalls 文本正则。
   */
  const fanboDists = (p.shaDetected ?? [])
    .filter((s) => s?.type === 'fanbo')
    .map((s) => Number(s?.distance ?? Infinity))
    .filter((d) => Number.isFinite(d));
  if (fanboDists.length > 0 && Math.min(...fanboDists) <= 100) {
    hits.push({ reason: '路反弓', detail: `最近反弓路 ${Math.round(Math.min(...fanboDists))}m（硬否决阈值 ≤100m，共 ${fanboDists.length} 条反弓路）` });
  }

  const fs = p.features?.fourSymbols;
  // 3. 白虎开口
  if (fs && detectBaihuGap(fs)) {
    const bh = fs.baihu;
    hits.push({
      reason: '白虎开口',
      detail: `白虎 ${Math.round(bh.score)} 分（阈值 <25）｜高 ${Math.round(bh.height)}m｜距 ${Math.round(bh.distance)}m｜扇区起伏 ${Math.round(bh.sectorMaxRiseM ?? 0)}m（需 ≥3m 才判）`,
    });
  }
  // 4. 玄武低陷（靠山评分 <30 且相对高差为负，无依无靠）
  if (fs && fs.xuanwu && fs.xuanwu.score < 30 && fs.xuanwu.height < 0) {
    hits.push({ reason: '玄武低陷', detail: `玄武 ${Math.round(fs.xuanwu.score)} 分（阈值 <30）｜相对高差 ${Math.round(fs.xuanwu.height)}m（<0 = 无靠）` });
  }
  /**
   * 5. 明堂不纳气（无明堂面积或开阔度过低）
   *
   * B4041（P0）— **缺数据不许判破败**（B3863/B3875 的反方向：「缺数据给凶」同样危险）。
   *
   * 现场（2026-11-08，4 个完全不同地块：秦始皇陵 / 北京 / 杭州西湖 / 广州）：
   * **全部 5/5 候选都被否决**，原因清一色「水反弓 + 明堂不纳气」，`overallScore` 一律 40（"不宜立穴"）
   * ⇒ 功能实质失效。查数据发现 `mingTang = { area: 0, openness: 0, innerArea: 0, outerArea: 0 }`
   * —— 明堂**根本没算出来**，而原判据 `mt.area <= 0` 在"未解析"时恒真 ⇒ 100% 触发。
   *
   * 修：先判明堂是否**真的解析出来了**（innerArea/outerArea/openness 任一 > 0）；
   * 未解析 ⇒ **不否决**（只作 advisory，不进入硬否决名单）。
   */
  const mt = p.features?.mingTang;
  // 类型上只有 `area/openness/center`（`innerArea/outerArea` 是运行时附加字段，报告里见过全 0）
  const mtRaw = mt as (typeof mt & { innerArea?: number; outerArea?: number; resolved?: boolean }) | undefined;
  /**
   * B4434 —— **"未解析"必须由引擎明说**（`resolved`），不许用"三个值全为 0"来猜。
   *
   * 现场（武夷山，8 个朝向扫描，同一块地）：
   * ```
   * facing 135/180/225：area 900㎡ / openness 0  ⇒ 5/5 硬否决，overall **40**
   * facing 0/90/270/315：area 0    / openness 0  ⇒ **不判**，overall 69–86
   * ```
   * 而 `openness` 的分母 `fanTotal` 在 DEM 有效时**恒 > 0** ⇒ `openness 0` 是"前方 ±45° 200m 内
   * 一处平缓都没有"的**结论**，`area 0` 同理。旧启发式（三者全 0 ⇒ 未解析）把它们读成"没算"，
   * 于是**零明堂反而逃过否决**，一格明堂却被硬否 —— 严重度恰好反了。
   *
   * 现：新报告用 `resolved`；旧报告（无该字段）**回退旧启发式**（不改变历史结论口径）。
   */
  const mtResolved = mtRaw?.resolved !== undefined
    ? mtRaw.resolved === true
    : (!!mtRaw
      && ((mtRaw.innerArea ?? 0) > 0 || (mtRaw.outerArea ?? 0) > 0 || (mtRaw.openness ?? 0) > 0));
  if (mtResolved && ((mt!.area ?? 0) <= 0 || (mt!.openness ?? 0) < 15)) {
    hits.push({
      reason: '明堂不纳气',
      detail: `明堂面积 ${Math.round(mt!.area ?? 0)}㎡｜开敞度 ${Math.round(mt!.openness ?? 0)}（阈值 <15）｜内 ${Math.round(mtRaw!.innerArea ?? 0)} / 外 ${Math.round(mtRaw!.outerArea ?? 0)}㎡`,
    });
  }

  return hits;
}

/** 兼容旧入口：只要结论字符串 */
function collectVetoReasons(p: XuePoint): string[] {
  return collectVetoHits(p).map((h) => h.reason);
}

/**
 * 选择最佳穴位（硬否决降档 + 回补）
 * @param mode 'hard'=降档至≤40 分（默认）；'soft'=保留原分仅标注警告（演示/对比模式）
 */
export function selectBestXuePoints(
  candidates: XuePoint[],
  topN: number = 5,
  mode: 'soft' | 'hard' = 'hard',
): XuePoint[] {
  // 硬否决过滤：排序前先判格局破败项（水/路反弓、白虎开口、玄武低陷、明堂不纳气）
  const clean: XuePoint[] = [];
  const vetoed: XuePoint[] = [];

  for (const p of candidates) {
    const hits = collectVetoHits(p);
    const reasons = hits.map((h) => h.reason);
    if (reasons.length === 0) {
      clean.push(p);
    } else {
      // 浅克隆后标记，避免污染调用方持有的原候选对象
      const flagged: XuePoint = {
        ...p,
        veto: { vetoed: true, reasons, details: hits },
        /**
         * B4040：**降档前的原始加权分要留住**。
         *
         * 实测（2026-11-08，真实地块）：5 个穴位里 4 个被压到 **score=40**，
         * 而它们的五维加权分其实是 52 / 55 / 59 / 58 —— 两个后果：
         * ① 用户看到「score 40」与分项（龙 99/砂 47/水 12…）**对不上**，像算错了；
         * ② 4 个点同为 40 ⇒ **排序信息丢失**，"最优 5 穴"的后 4 名顺序失去意义。
         *
         * 处置：保留 `rawWeightedScore`（降档前），排序用「降档分 → 原始分」二级比较；
         * 展示层（导出/面板）据此说明「已压分」而不是让读者自己猜。
         */
        rawWeightedScore: p.score,
        // hard 降档压分；soft 保留原分仅加警告（保留供报告展示与回补）
        score: mode === 'hard' ? Math.min(p.score, 40) : p.score,
        notes: p.notes.startsWith('⚠格局有破')
          ? p.notes
          : `⚠格局有破（${reasons.join('、')}）：${p.notes}`,
      };
      vetoed.push(flagged);
    }
  }

  /**
   * B4040：二级排序 —— 主键是**降档后**的分（硬否决必须沉底），
   * 次键是**降档前**的加权分（否则 4 个点同为 40 时顺序退化成数组原序，等于没有排序）。
   */
  const cmp = (a: XuePoint, b: XuePoint): number =>
    (b.score - a.score) || ((b.rawWeightedScore ?? b.score) - (a.rawWeightedScore ?? a.score));
  const sorted = clean.sort(cmp).slice(0, topN);
  if (sorted.length >= topN) return sorted;

  // 干净候选不足时，以降档候选回补（保证报告非空）
  const backfill = vetoed.sort(cmp);
  return [...sorted, ...backfill].slice(0, topN);
}

/**
 * soft 模式快捷入口：保留原分仅标注警告，**供演示对比使用**。
 *
 * @unwired 已知未接线（B4857）：注释本身已写明"供演示对比使用"——
 * 主链（`selectBestXuePoints` + `strict`/`prefer` 两种模式）已覆盖实际取穴需求，
 * 本函数只是 `selectBestXuePoints(candidates, topN, 'soft')` 的一行别名，无独立语义。
 * 若将来要"演示模式"，应在面板侧传 `mode='soft'`，而不是调用这个别名。
 */
export function selectBestXuePointsSoft(candidates: XuePoint[], topN: number = 5): XuePoint[] {
  return selectBestXuePoints(candidates, topN, 'soft');
}

/** 生成穴位备注 */
function generateXueNotes(
  total: number,
  dragon: number,
  sand: number,
  water: number,
  xue: number,
  facing: number,
): string {
  const parts: string[] = [];
  parts.push(`综合${total}分`);

  if (dragon >= 80) parts.push('龙脉雄壮');
  else if (dragon >= 60) parts.push('来龙有力');
  else parts.push('来龙偏弱');

  if (sand >= 80) parts.push('四象俱全');
  else if (sand >= 60) parts.push('砂手环抱');
  else parts.push('砂手不足');

  if (water >= 80) parts.push('水法上吉');
  else if (water >= 60) parts.push('水法尚可');
  else parts.push('水法欠佳');

  if (xue >= 80) parts.push('穴场平坦');
  else if (xue >= 60) parts.push('穴场适中');

  if (facing >= 80) parts.push('朝向合龙');
  else if (facing < 50) parts.push('朝向偏龙');

  return parts.join('，');
}


export type PointFacingSource = 'mingtang' | 'mountain' | 'dragon' | 'aspect' | 'default';

export type PointFacingDetailed = {
  facing: number;
  /** 命中的优先级来源：明堂 > 朝山/案山 > 龙脉走向 > 坡向 > 默认南（B2585 诊断输出） */
  source: PointFacingSource;
};

/**
 * B2585：computePointFacing 诊断版——返回朝向值+命中的优先级来源层。
 * 原函数语义零变化（委托本函数取 facing），供跑批归因层②未命中案例。
 */
export function computePointFacingDetailed(
  coord: [number, number],
  dragonVeins: DragonVein[],
  dem: DEMGrid,
): PointFacingDetailed {
  const facing = computePointFacingImpl(coord, dragonVeins, dem);
  return { facing: facing.facing, source: facing.source };
}

/**
 * B4215 — `computeAspect(dem)` 曾被**每个候选点**调用一次（整幅网格 O(width×height)）。
 *
 * 实测（真 DEM 198×198 / 269 个候选）：`computeAspect` self time **1,268ms**，
 * 而坡向是**只读的全局栅格**，与穴点无关 —— 完全是重复计算
 * （与 B3848「流向场每个种子重算一次」、B3849c「风暴露场每条流线重算一次」同族）。
 *
 * 记忆化键用 `dem.data` 这个 Float32Array 的**引用**（WeakMap）：
 * 同一份 DEM 只算一次、不同 DEM 自动分开、`data` 被回收后条目也自动消失。
 * 不哈希内容是为了零成本 —— 代价是"同一个数组对象被就地改写"时会拿到旧值，
 * 而本仓所有 DEM 都是构造后只读（改写在测试里也是新建对象）。
 */
const __ASPECT_CACHE = new WeakMap<Float32Array, { w: number; h: number; aspect: Float32Array }>();

function aspectFor(dem: DEMGrid): Float32Array {
  const key = dem.data;
  const hit = __ASPECT_CACHE.get(key);
  if (hit && hit.w === dem.width && hit.h === dem.height) return hit.aspect;
  const aspect = computeAspect(dem);
  __ASPECT_CACHE.set(key, { w: dem.width, h: dem.height, aspect });
  return aspect;
}

function computePointFacingImpl(
  coord: [number, number],
  dragonVeins: DragonVein[],
  dem: DEMGrid,
): PointFacingDetailed {
  const [lat, lng] = coord;
  const DEFAULT_FACING = 180;

  // 优先级4：局部地形坡向
  const [col, row] = coordToGrid(dem, lat, lng);
  let localAspect: number | null = null;
  if (col > 0 && col < dem.width - 1 && row > 0 && row < dem.height - 1) {
    const aspect = aspectFor(dem);   // B4215：整幅坡向只算一次（原为每个候选点一次）
    const aspectVal = aspect[row * dem.width + col];
    if (aspectVal >= 0) localAspect = aspectVal;
  }

  // 优先级3：龙脉走向反方向
  let dragonFacing: number | null = null;
  let bestVein: DragonVein | null = null;
  let bestIdx = -1;
  let bestDist = Infinity;

  for (const vein of dragonVeins) {
    if (vein.path.length < 2) continue;
    for (let i = 0; i < vein.path.length; i++) {
      const [vLat, vLng] = vein.path[i];
      const dlng = (vLng - lng) * 111320 * Math.cos(lat * Math.PI / 180);
      const dlat = (vLat - lat) * 110540;
      const d = dlng * dlng + dlat * dlat;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
        bestVein = vein;
      }
    }
  }

  if (bestVein && bestIdx > 0) {
    const prev = bestVein.path[bestIdx - 1];
    const curr = bestVein.path[bestIdx];
    const dlng = curr[1] - prev[1];
    const dlat = curr[0] - prev[0];
    let bearing = Math.atan2(dlng, dlat) * (180 / Math.PI);
    if (bearing < 0) bearing += 360;
    // B1226 语义定夺：龙脉自祖山沿脊向穴行进，脉之前进方向即穴之向方（面向明堂/去水方）。
    // 原 +180 把「指向山体/祖山的坐方」误作向方（实测明长陵：天寿山脊东西走向，
    // 脉末段沿脊下行≈南，+180 后返回 357°朝北，与 Magli 卫星实测坐 6°/向 186° 差 171°）。
    // 修复后与优先级链其余源语义统一：calculateFacing（穴→明堂）均同向方口径。
    dragonFacing = bearing;
  }

  // 临时朝向（用于四象/山法分析）
  const tempFacing = dragonFacing ?? localAspect ?? DEFAULT_FACING;

  // 优先级2：朝山/案山（距离 300-1500m）
  let mountainFacing: number | null = null;
  const tableMountain = findTableMountain(dem, coord, tempFacing);
  if (tableMountain?.position) {
    const dx = (tableMountain.position[1] - lng) * 111320 * Math.cos(lat * Math.PI / 180);
    const dy = (tableMountain.position[0] - lat) * 110540;
    const distance = Math.sqrt(dx * dx + dy * dy);
    if (distance >= 300 && distance <= 1500) {
      mountainFacing = calculateFacing(coord, tableMountain.position);
    }
  }
  if (mountainFacing == null) {
    const facingMountain = findFacingMountain(dem, coord, tempFacing);
    if (facingMountain?.position) {
      const dx = (facingMountain.position[1] - lng) * 111320 * Math.cos(lat * Math.PI / 180);
      const dy = (facingMountain.position[0] - lat) * 110540;
      const distance = Math.sqrt(dx * dx + dy * dy);
      if (distance >= 300 && distance <= 1500) {
        mountainFacing = calculateFacing(coord, facingMountain.position);
      }
    }
  }

  // 优先级1：明堂中心（朱雀得分 > 60）
  let mingtangFacing: number | null = null;
  const fourSymbols = analyzeFourSymbols(dem, coord, tempFacing);
  if (fourSymbols.zhuque.score > 60) {
    const mingTang = analyzeMingTang(dem, coord, tempFacing, fourSymbols);
    if (mingTang.area > 0 && mingTang.center) {
      // B2586 考证定案（《人子须知·论明堂证穴》语证）：
      //  「立穴欲得明堂正」/「大明堂在案山内，立穴要向融聚处为眞，否则非惟失穴，恐结作皆伪」/
      //  「水朝不若水聚」——朝向=穴→明堂融聚中心（findMingTangCenter 平坦低洼区搜索结果）连线，
      //  旧实现取「tempFacing 方向固定偏移点」为伪中心，facing≡tempFacing（龙脉/坡向回声，
      //  B2585 归因 mingtang 层 18 例仅命中 8 的根因）。
      mingtangFacing = calculateFacing(coord, mingTang.center);
    }
  }

  // 优先级直取（修复历史缺陷：原 fuse 累计 ±15° 把朝向锁死在 180°±60° 窄带内，
  // 真实朝西 270°/朝东 90°/朝西北 315° 全被拉偏 60°-105°；且优先级顺序实际失效——
  // 每个源只贡献 15° 偏移，最后值主要受最后一个非空源影响）。
  // 正确语义：从高到低取第一个有效源作为最终朝向（明堂 > 朝山/案山 > 龙脉走向 > 坡向 > 默认南）
  if (mingtangFacing != null) return { facing: Math.round(((mingtangFacing % 360) + 360) % 360), source: 'mingtang' };
  if (mountainFacing != null) return { facing: Math.round(((mountainFacing % 360) + 360) % 360), source: 'mountain' };
  if (dragonFacing != null) return { facing: Math.round(((dragonFacing % 360) + 360) % 360), source: 'dragon' };
  if (localAspect != null) return { facing: Math.round(((localAspect % 360) + 360) % 360), source: 'aspect' };
  return { facing: DEFAULT_FACING, source: 'default' };
}

/** 原签名兼容导出：语义零变化（取 Detailed.facing） */
export function computePointFacing(
  coord: [number, number],
  dragonVeins: DragonVein[],
  dem: DEMGrid,
): number {
  return computePointFacingImpl(coord, dragonVeins, dem).facing;
}
