/**
 * 廿四山头风水引擎
 *
 * 以二十四山头配合龙水：
 * 1. 坐山在二十四山中的位置分析
 * 2. 坐山阴阳属性
 * 3. 坐山三元龙归属
 * 4. 坐山与朝向的配合（同元为吉）
 * 5. 坐山纳甲分析
 * 6. 廿四山分金吉凶
 */

import { traceMountainFallback } from './mountain_fallback_trace';
import type { FengshuiSchoolPlugin, YangHouseInput, YinHouseInput, SchoolResult } from '../types';
import {
  TWENTY_FOUR_MOUNTAINS,
  MOUNTAIN_YINYANG,
  MOUNTAIN_SAN_YUAN,
  MOUNTAIN_WUXING,
} from '../constants';

// ===== 纳甲表 =====

/** 坐山纳甲：八卦纳天干地支 */
const NA_JIA: Record<string, string[]> = {
  '乾': ['甲'], '坤': ['乙'], '艮': ['丙'], '兑': ['丁'],
  '坎': ['戊', '寅', '辰'], '离': ['己', '申', '戌'],
  '震': ['庚', '亥', '未'], '巽': ['辛', '巳', '丑'],
};

/** 二十四山 → 所属八卦（纳甲用） */
const MOUNTAIN_TO_GUA: Record<string, string> = {
  '壬': '坎', '子': '坎', '癸': '坎',
  '丑': '艮', '艮': '艮', '寅': '艮',
  '甲': '震', '卯': '震', '乙': '震',
  '辰': '巽', '巽': '巽', '巳': '巽',
  '丙': '离', '午': '离', '丁': '离',
  '未': '坤', '坤': '坤', '申': '坤',
  '庚': '兑', '酉': '兑', '辛': '兑',
  '戌': '乾', '乾': '乾', '亥': '乾',
};

// ===== 分金表 =====

/** 简易分金吉凶判定：每山15度，中间9度为正线（吉），两侧各3度为兼线 */
interface FenjinResult {
  type: '正线' | '兼线' | '空亡' | '孤虚';
  auspicious: boolean;
  description: string;
}

function analyzeFenjin(sitting: string, sittingDegree?: number): FenjinResult {
  if (sittingDegree === undefined) {
    return { type: '正线', auspicious: true, description: '未提供精确度数，默认按正线论' };
  }

  const idx = TWENTY_FOUR_MOUNTAINS.indexOf(sitting as typeof TWENTY_FOUR_MOUNTAINS[number]);
  if (idx < 0) {
    return { type: '正线', auspicious: true, description: `${sitting}不在二十四山中` };
  }

  // 每山中心角度
  const centerDeg = idx * 15 + 7.5;
  const diff = Math.abs(sittingDegree - centerDeg);
  const adjustedDiff = Math.min(diff, 360 - diff);

  if (adjustedDiff <= 1.5) {
    return { type: '正线', auspicious: true, description: `坐山${sitting}偏离中心${adjustedDiff.toFixed(1)}°，正线大吉` };
  }
  if (adjustedDiff <= 4.5) {
    return { type: '兼线', auspicious: true, description: `坐山${sitting}偏离中心${adjustedDiff.toFixed(1)}°，兼线可用` };
  }
  if (adjustedDiff <= 6) {
    return { type: '孤虚', auspicious: false, description: `坐山${sitting}偏离中心${adjustedDiff.toFixed(1)}°，落入孤虚线，不吉` };
  }
  return { type: '空亡', auspicious: false, description: `坐山${sitting}偏离中心${adjustedDiff.toFixed(1)}°，落入空亡线，大凶` };
}

// ===== 核心分析 =====

interface NianShantouResult {
  sitting: string;
  facing: string;
  sittingYinyang: string;
  facingYinyang: string;
  sittingYuan: string;
  facingYuan: string;
  sameYuan: boolean;
  /** B3864：坐/向三元龙是否都解析成功（false 时 sameYuan 必为 false，评分走无法判定） */
  yuanResolved: boolean;
  sittingWuxing: string;
  facingWuxing: string;
  naJia: string[];
  fenjin: FenjinResult;
  sittingIndex: number;
  facingIndex: number;
  opposite: boolean;
}

function analyzeNianShantou(input: YangHouseInput): NianShantouResult {
  const { sitting, facing, sittingDegree } = input;

  // B3860 留痕：山名不认识时兜底「阳」，但记进 mountainFallbackTraces（净阴净阳判定依赖它）
  const sittingYinyang = MOUNTAIN_YINYANG[sitting] ?? traceMountainFallback('yinyang', sitting, '阳');
  const facingYinyang = MOUNTAIN_YINYANG[facing] ?? traceMountainFallback('yinyang', facing, '阳');
  /**
   * B3864：**兜底值不许让「同元」成立**（B3861/B3863 同类）。
   * 原写法两侧各自 `|| '天元龙'` ⇒ 山名解析不出来时两者恒等 ⇒ `sameYuan = true` ⇒ **+15 分**并报「同元一气」。
   * 现在先判解析成功；任一侧缺失 ⇒ `sameYuan=false` 且 `yuanResolved=false`，评分走「无法判定」（不加不减）。
   */
  const sittingYuanRaw = MOUNTAIN_SAN_YUAN[sitting];
  const facingYuanRaw = MOUNTAIN_SAN_YUAN[facing];
  const sittingYuan = sittingYuanRaw ?? traceMountainFallback('sanyuan', sitting, '天元龙');
  const facingYuan = facingYuanRaw ?? traceMountainFallback('sanyuan', facing, '天元龙');
  const sittingWuxing = MOUNTAIN_WUXING[sitting] || '土';
  const facingWuxing = MOUNTAIN_WUXING[facing] || '土';
  const yuanResolved = !!sittingYuanRaw && !!facingYuanRaw;
  const sameYuan = yuanResolved && sittingYuan === facingYuan;

  // B5619：坐山不认 ⇒ 纳甲按坎起必须留痕（纳甲六亲全错）
  const sittingGua = MOUNTAIN_TO_GUA[sitting] ?? traceMountainFallback('gua', sitting, '坎');
  const naJia = NA_JIA[sittingGua] || [];

  const fenjin = analyzeFenjin(sitting, sittingDegree);

  const sittingIndex = TWENTY_FOUR_MOUNTAINS.indexOf(sitting as typeof TWENTY_FOUR_MOUNTAINS[number]);
  const facingIndex = TWENTY_FOUR_MOUNTAINS.indexOf(facing as typeof TWENTY_FOUR_MOUNTAINS[number]);
  // 坐向对冲：相差12位
  const opposite = sittingIndex >= 0 && facingIndex >= 0 &&
    Math.abs(sittingIndex - facingIndex) === 12;

  return {
    sitting, facing,
    sittingYinyang, facingYinyang,
    sittingYuan, facingYuan,
    sameYuan,
    yuanResolved,
    sittingWuxing, facingWuxing,
    naJia,
    fenjin,
    sittingIndex: sittingIndex >= 0 ? sittingIndex : -1,
    facingIndex: facingIndex >= 0 ? facingIndex : -1,
    opposite,
  };
}

// ===== 评分 =====

function scoreNianShantou(result: NianShantouResult): {
  score: number;
  recommendations: string[];
  auspicious: string[];
  inauspicious: string[];
} {
  const recs: string[] = [];
  const auspicious: string[] = [];
  const inauspicious: string[] = [];
  let s = 55;

  // 坐向同元
  if (!result.yuanResolved) {
    // B3864：缺数据 ⇒ 不加不减，并写明无法判定（旧实现会 +15）
    recs.push(`坐${result.sitting}（${result.sittingYuan}）向${result.facing}（${result.facingYuan}）：三元龙无法判定（山名未解析，兜底值不代表结论）`);
  } else if (result.sameYuan) {
    s += 15;
    auspicious.push('坐向同元龙');
    recs.push(`坐${result.sitting}（${result.sittingYuan}）向${result.facing}（${result.facingYuan}），同元一气，龙水配合`);
  } else {
    s -= 10;
    inauspicious.push('坐向异元');
    recs.push(`坐${result.sitting}（${result.sittingYuan}）向${result.facing}（${result.facingYuan}），元龙不同，龙水不配`);
  }

  // 坐向对冲
  if (result.opposite) {
    s += 10;
    auspicious.push('坐向正对冲');
    recs.push('坐向正对冲（如子午、卯酉），气势端正');
  } else {
    recs.push('坐向非正对冲，需审查是否有偏斜');
  }

  // 阴阳配合
  if (result.sittingYinyang !== result.facingYinyang) {
    s += 5;
    auspicious.push('坐向阴阳相配');
    recs.push(`坐${result.sittingYinyang}向${result.facingYinyang}，阴阳相配为佳`);
  } else {
    s -= 3;
    recs.push(`坐向均为${result.sittingYinyang}，纯阴纯阳不够协调`);
  }

  // 分金
  if (result.fenjin.auspicious) {
    s += 10;
    auspicious.push(`分金${result.fenjin.type}`);
  } else {
    s -= 15;
    inauspicious.push(`分金${result.fenjin.type}`);
  }
  recs.push(result.fenjin.description);

  // 纳甲
  if (result.naJia.length > 0) {
    // B5619 guarded：展示位；`result.sitting` 已在入口按 24 山归一，未解析时写「未知」是**诚实缺省**
    recs.push(`坐山${result.sitting}属${MOUNTAIN_TO_GUA[result.sitting] || '未知'}卦，纳甲为${result.naJia.join('、')}`);
  }

  return { score: Math.max(0, Math.min(100, s)), recommendations: recs, auspicious, inauspicious };
}

// ===== 插件导出 =====

export const nianshantouPlugin: FengshuiSchoolPlugin = {
  school: 'nianshantou',
  name: '廿四山头',

  analyze(input: YangHouseInput | YinHouseInput): SchoolResult {
    const yangInput = input as YangHouseInput;
    const result = analyzeNianShantou(yangInput);
    const { score, recommendations, auspicious, inauspicious } = scoreNianShantou(result);

    return {
      school: 'nianshantou',
      schoolName: '廿四山头',
      score,
      details: result as unknown as Record<string, unknown>,
      auspicious,
      inauspicious,
      recommendations,
      passages: [
        '青囊经·廿四山',
        '地理五诀·山法',
      ],
      sourceVerification: 'inferred',
    };
  },
};
