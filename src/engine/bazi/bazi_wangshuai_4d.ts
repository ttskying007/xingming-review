/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 八字旺衰四维量化模型 (Bazi Wangshuai 4D Quantification Model)
 *
 * 源自《滴天髓》旺衰判断精髓：
 *   得令（月令生助日主）- 权重50%
 *   得地（通根透干精算）- 权重25%
 *   得生（印星生助）    - 权重15%
 *   得助（比劫帮扶）    - 权重10%
 *
 * 整合入口：bazi_scoring.ts calculateBaziScoring()
 */

import {
  type BaziChart,
  ZHI_CANG_GAN,
} from "./bazi_engine.ts";
import {
  getElement, generates, overcomes,
  elementThatGeneratesMe, elementThatOvercomesMe, elementIOvercome,
} from "./bazi_wuxing_utils.ts";
import { CLASH_MAP } from "../constants.ts";

// ============================================================
// 接口定义
// ============================================================

export interface Wangshuai4DDimension {
  /** 该维度得分 */
  score: number;
  /** 推断说明 */
  detail: string;
}

export type WangshuaiLevel = '极旺' | '偏旺' | '中和' | '偏弱' | '极弱';

export interface Wangshuai4D {
  /** 得令（月令生助日主）- 满分50 */
  deling: Wangshuai4DDimension;
  /** 得地（通根透干）- 满分25 */
  dedi: Wangshuai4DDimension;
  /** 得生（印星）- 满分15 */
  desheng: Wangshuai4DDimension;
  /** 得助（比劫）- 满分10 */
  dezhu: Wangshuai4DDimension;
  /** 四维总分（0-100） */
  total: number;
  /** 旺衰等级 */
  level: WangshuaiLevel;
  /** 是否从格 */
  isFollowPattern: boolean;
  /** 从格类型（从强/从弱/从财/从官等） */
  followPatternType?: string;
}

// ============================================================
// 地支藏干分层取值
// ============================================================

/** 地支本气（第一个藏干） */
function getBenqi(zhi: string): string {
  const cg = ZHI_CANG_GAN[zhi];
  return cg ? cg[0] : "";
}

/** 地支中气（第二个藏干，若存在） */
function getZhongqi(zhi: string): string {
  const cg = ZHI_CANG_GAN[zhi];
  return cg && cg.length > 1 ? cg[1] : "";
}

/** 地支余气（第三个藏干，若存在） */
function getYuqi(zhi: string): string {
  const cg = ZHI_CANG_GAN[zhi];
  return cg && cg.length > 2 ? cg[2] : "";
}

// ============================================================
// 一、得令计算（满分50）
// ============================================================

/**
 * 月令对日主的生助关系
 *
 * 本气与日主同类（比劫）或生我（印）→ 50分
 * 中气相助 → +5分（上限50）
 * 余气相助 → +3分（上限50）
 * 月令泄日主（食伤当令）→ 10分
 * 月令耗日主（财星当令）→ 15分
 * 月令克日主（官杀当令）→ 0分
 */
function calcDeling(dayStem: string, monthZhi: string): Wangshuai4DDimension {
  const dayEl = getElement(dayStem);

  const benqiGan = getBenqi(monthZhi);
  const benqiEl = getElement(benqiGan);
  const zhongqiGan = getZhongqi(monthZhi);
  const zhongqiEl = getElement(zhongqiGan);
  const yuqiGan = getYuqi(monthZhi);
  const yuqiEl = getElement(yuqiGan);

  let score = 0;
  let detail = "";

  // 本气判定
  if (benqiEl === dayEl) {
    score = 50;
    detail = `${monthZhi}月本气${benqiGan}(${benqiEl})与日主同类，得令极旺`;
  } else if (generates(benqiEl, dayEl)) {
    score = 50;
    detail = `${monthZhi}月本气${benqiGan}(${benqiEl})生日主，得令极旺`;
  } else if (generates(dayEl, benqiEl)) {
    score = 10;
    detail = `${monthZhi}月本气${benqiGan}(${benqiEl})泄日主，月令泄气`;
  } else if (overcomes(dayEl, benqiEl)) {
    score = 15;
    detail = `${monthZhi}月本气${benqiGan}(${benqiEl})耗日主，月令耗气`;
  } else if (overcomes(benqiEl, dayEl)) {
    score = 0;
    detail = `${monthZhi}月本气${benqiGan}(${benqiEl})克日主，不得令`;
  }

  // 中气加成
  if (zhongqiEl && (zhongqiEl === dayEl || generates(zhongqiEl, dayEl))) {
    score = Math.min(50, score + 5);
    detail += `，中气${zhongqiGan}(${zhongqiEl})相助`;
  }

  // 余气加成
  if (yuqiEl && (yuqiEl === dayEl || generates(yuqiEl, dayEl))) {
    score = Math.min(50, score + 3);
    detail += `，余气${yuqiGan}(${yuqiEl})相助`;
  }

  return { score, detail };
}

// ============================================================
// 二、得地计算（满分25）- 通根透干精算
// ============================================================

/**
 * 日干在地支的通根情况
 *
 * 本气通根（权重3）  地支本气与日干同类
 * 中气通根（权重2）  地支中气与日干同类
 * 余气通根（权重1）  地支余气与日干同类
 * 根被冲（-2分/次） 地支六冲导致根基受损
 * 有根有透（×1.5）  通根+天干透出同时满足
 * 虚浮天干（×0.3）  天干有同类但地支无根
 */
function calcDedi(dayStem: string, chart: BaziChart): Wangshuai4DDimension {
  const dayEl = getElement(dayStem);
  const branches = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const posNames = ["年支", "月支", "日支", "时支"];

  let rawRoot = 0;
  const details: string[] = [];

  // 1. 统计通根
  for (let i = 0; i < branches.length; i++) {
    const zhi = branches[i];
    const bq = getBenqi(zhi);
    const zq = getZhongqi(zhi);
    const yq = getYuqi(zhi);

    if (getElement(bq) === dayEl) {
      rawRoot += 3;
      details.push(`${posNames[i]}${zhi}本气${bq}通根`);
    }
    if (zq && getElement(zq) === dayEl) {
      rawRoot += 2;
      details.push(`${posNames[i]}${zhi}中气${zq}通根`);
    }
    if (yq && getElement(yq) === dayEl) {
      rawRoot += 1;
      details.push(`${posNames[i]}${zhi}余气${yq}通根`);
    }
  }

  // 2. 六冲损根
  for (let i = 0; i < branches.length; i++) {
    for (let j = i + 1; j < branches.length; j++) {
      if (CLASH_MAP[branches[i]] === branches[j]) {
        const hasRootI = [getBenqi(branches[i]), getZhongqi(branches[i]), getYuqi(branches[i])]
          .some(g => g && getElement(g) === dayEl);
        const hasRootJ = [getBenqi(branches[j]), getZhongqi(branches[j]), getYuqi(branches[j])]
          .some(g => g && getElement(g) === dayEl);
        if (hasRootI || hasRootJ) {
          rawRoot = Math.max(0, rawRoot - 2);
          details.push(`${branches[i]}${branches[j]}相冲，根基受损`);
        }
      }
    }
  }

  // 3. 透干检查
  const otherStems = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const hasTougan = otherStems.some(s => getElement(s) === dayEl);

  // 4. 映射到25分满分（rawRoot 理论最大12：四柱皆本气通根）
  let finalScore = Math.min(25, Math.round(rawRoot * 25 / 12));

  if (rawRoot > 0 && hasTougan) {
    // 有根有透：×1.5
    finalScore = Math.min(25, Math.round(finalScore * 1.5));
    details.push("通根透干俱现，力量倍增");
  } else if (rawRoot === 0 && hasTougan) {
    // 虚浮天干：×0.3
    finalScore = Math.round(finalScore * 0.3);
    details.push("天干虚浮无根，力量大减");
  }

  const detail = details.length > 0
    ? details.join("；")
    : "日主地支无通根，根基薄弱";

  return { score: finalScore, detail };
}

// ============================================================
// 三、得生计算（满分15）
// ============================================================

/**
 * 印星对日主的生助
 *
 * 天干透印 → 每个10分
 * 地支藏印（本气5/中气3/余气2）
 * 印被财克 → 每次-5分
 */
function calcDesheng(dayStem: string, chart: BaziChart): Wangshuai4DDimension {
  const dayEl = getElement(dayStem);
  const yinEl = elementThatGeneratesMe(dayEl); // 印星五行
  const caiEl = elementIOvercome(dayEl);        // 财星五行（克印）

  let rawScore = 0;
  const details: string[] = [];

  // 1. 天干透印
  const stems = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const stemPos = ["年干", "月干", "时干"];
  for (let i = 0; i < stems.length; i++) {
    if (getElement(stems[i]) === yinEl) {
      rawScore += 10;
      details.push(`${stemPos[i]}${stems[i]}透印`);
    }
  }

  // 2. 地支藏印
  const branches = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const brPos = ["年支", "月支", "日支", "时支"];
  for (let i = 0; i < branches.length; i++) {
    const zhi = branches[i];
    const bq = getBenqi(zhi);
    const zq = getZhongqi(zhi);
    const yq = getYuqi(zhi);

    if (getElement(bq) === yinEl) {
      rawScore += 5;
      details.push(`${brPos[i]}${zhi}本气藏印`);
    }
    if (zq && getElement(zq) === yinEl) {
      rawScore += 3;
      details.push(`${brPos[i]}${zhi}中气藏印`);
    }
    if (yq && getElement(yq) === yinEl) {
      rawScore += 2;
      details.push(`${brPos[i]}${zhi}余气藏印`);
    }
  }

  // 3. 印被财克
  for (let i = 0; i < stems.length; i++) {
    if (getElement(stems[i]) === caiEl && rawScore > 0) {
      rawScore = Math.max(0, rawScore - 5);
      details.push(`${stemPos[i]}${stems[i]}财星克印，印力受损`);
    }
  }

  // 映射到15分满分（rawScore 理论最大约 10*3+5*4=50，实际常见 ≤25）
  const finalScore = Math.min(15, Math.round(rawScore * 15 / 25));

  const detail = details.length > 0 ? details.join("；") : "命局无印星生助";
  return { score: finalScore, detail };
}

// ============================================================
// 四、得助计算（满分10）
// ============================================================

/**
 * 比劫对日主的帮扶
 *
 * 天干透比劫 → 每个8分
 * 地支藏比劫（本气4/中气2/余气1）
 * 比劫被官杀克 → 每次-4分
 */
function calcDezhu(dayStem: string, chart: BaziChart): Wangshuai4DDimension {
  const dayEl = getElement(dayStem);
  const guanEl = elementThatOvercomesMe(dayEl); // 官杀五行（克比劫）

  let rawScore = 0;
  const details: string[] = [];

  // 1. 天干透比劫
  const stems = [chart.year.gan, chart.month.gan, chart.hour.gan];
  const stemPos = ["年干", "月干", "时干"];
  for (let i = 0; i < stems.length; i++) {
    if (getElement(stems[i]) === dayEl) {
      rawScore += 8;
      details.push(`${stemPos[i]}${stems[i]}透比劫帮身`);
    }
  }

  // 2. 地支藏比劫
  const branches = [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi];
  const brPos = ["年支", "月支", "日支", "时支"];
  for (let i = 0; i < branches.length; i++) {
    const zhi = branches[i];
    const bq = getBenqi(zhi);
    const zq = getZhongqi(zhi);
    const yq = getYuqi(zhi);

    if (getElement(bq) === dayEl) {
      rawScore += 4;
      details.push(`${brPos[i]}${zhi}本气藏比劫`);
    }
    if (zq && getElement(zq) === dayEl) {
      rawScore += 2;
      details.push(`${brPos[i]}${zhi}中气藏比劫`);
    }
    if (yq && getElement(yq) === dayEl) {
      rawScore += 1;
      details.push(`${brPos[i]}${zhi}余气藏比劫`);
    }
  }

  // 3. 比劫被官杀克
  for (let i = 0; i < stems.length; i++) {
    if (getElement(stems[i]) === guanEl && rawScore > 0) {
      rawScore = Math.max(0, rawScore - 4);
      details.push(`${stemPos[i]}${stems[i]}官杀克比劫，帮身力减`);
    }
  }

  // 映射到10分满分（rawScore 理论最大约 8*3+4*4=40，实际常见 ≤20）
  const finalScore = Math.min(10, Math.round(rawScore * 10 / 20));

  const detail = details.length > 0 ? details.join("；") : "命无比劫帮身";
  return { score: finalScore, detail };
}

// ============================================================
// 五、从格判定
// ============================================================

/**
 * 从格判断
 *
 * 从弱格：total < 20 且 dedi ≤ 3（日主极弱无根）
 * 从强格：total > 80 且 dedi ≥ 20（日主极旺根固）
 */
function judgeFollowPattern(
  total: number,
  dediScore: number,
): { isFollow: boolean; type?: string } {
  if (total < 20 && dediScore <= 3) {
    return { isFollow: true, type: "从弱格" };
  }
  if (total > 80 && dediScore >= 20) {
    return { isFollow: true, type: "从强格" };
  }
  return { isFollow: false };
}

// ============================================================
// 六、主函数
// ============================================================

/**
 * 计算八字旺衰四维量化
 *
 * @param chart 八字排盘数据（BaziChart）
 * @returns 旺衰四维量化结果
 */
export function evaluateWangshuai4D(chart: BaziChart): Wangshuai4D {
  const dayStem = chart.day.gan;
  const monthZhi = chart.month.zhi;

  // 四维计算
  const deling = calcDeling(dayStem, monthZhi);
  const dedi = calcDedi(dayStem, chart);
  const desheng = calcDesheng(dayStem, chart);
  const dezhu = calcDezhu(dayStem, chart);

  // 总分
  const total = deling.score + dedi.score + desheng.score + dezhu.score;

  // 旺衰等级
  let level: WangshuaiLevel;
  if (total >= 75) level = '极旺';
  else if (total >= 60) level = '偏旺';
  else if (total >= 40) level = '中和';
  else if (total >= 25) level = '偏弱';
  else level = '极弱';

  // 从格判定
  const followResult = judgeFollowPattern(total, dedi.score);

  return {
    deling,
    dedi,
    desheng,
    dezhu,
    total,
    level,
    isFollowPattern: followResult.isFollow,
    followPatternType: followResult.type,
  };
}
