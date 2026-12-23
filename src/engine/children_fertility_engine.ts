/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Children & Fertility Diagnostic Engine
 * Implements pregnancy, fertility, and embryonic stability analytics 
 * blending Astrometric (男女宫, 太阳, 木星) and Bazi (食伤星, 地支刑冲) systems.
 * Pure astrological descriptions without clinical or medical advice.
 */

import { AstroChart, StarPosition, PalacePosition, RealityContext } from "./types.ts";
import { BaziChart } from "./bazi/bazi_engine.ts";
import { evaluateShishenDedi } from "./bazi/shishen_dedi.ts";

/**
 * B5676 —— **注意：本仓有两份同名类型**（此处 + `engine/types.ts`）。
 * 这一份是本引擎实际使用的；`processor` 以 `as unknown as` 跨赋值（历史遗留，已登记）。
 * 两者都标注：三个分值是**术数象意指数**，不是医学概率。
 */
export interface FertilityEvaluationResult {
  conceptionSignal: number;         // 术数象意 10–100（非受孕率）
  pregnancyStability: number;       // 术数象意 10–100（非妊娠率）
  miscarriageRiskSignal: number;    // 术数象意 5–100（非流产率）
  /** 语义标注：术数象意，不是医学概率/建议 */
  scoreMeaning?: 'astrological-symbolic-not-medical';
  bestWindows: string[];            // Recommended periods
  clinicalAdvice: string;           // Pure academic astrological advice & required medical disclaimer
  evidenceChain: string[];          // Evidence items
  natalConceptionSignal?: number;
  natalPregnancyStability?: number;
  natalMiscarriageRiskSignal?: number;
  realityCalibration?: {
    historyLossCount: number;
    riskDelta: number;
    stabilityDelta: number;
    conceptionDelta: number;
  };
}

const ELEMENT_GENERATORS: Record<string, string> = {
  "木": "火",
  "火": "土",
  "土": "金",
  "金": "水",
  "水": "木"
};

const TIANGAN_ELEMENTS: Record<string, string> = {
  "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土",
  "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水"
};

const DIZHI_ELEMENTS: Record<string, string> = {
  "子": "水", "丑": "土", "寅": "木", "卯": "木", "辰": "土",
  "巳": "火", "午": "火", "未": "土", "申": "金", "酉": "金",
  "戌": "土", "亥": "水"
};

/**
 * Perform precise fertility signal deduction.
 */
export function evaluateChildrenFertility(
  chart: AstroChart,
  bazi: BaziChart | null | undefined,
  reality?: RealityContext
): FertilityEvaluationResult {
  let conceptionSignal = 65;
  let pregnancyStability = 75;
  let miscarriageRiskSignal = 15;
  const evidenceChain: string[] = [];
  const bestWindows: string[] = [];

  // 1. Astrometric Analysis: Children Palace (男女宫)
  const childrenPalace: PalacePosition | undefined = chart.palaces ? chart.palaces["男女"] : undefined;
  
  if (childrenPalace) {
    const ruler = childrenPalace.rulerStar || "未知";
    evidenceChain.push(`【七政】男女宫(子嗣位)守护主星为 [${ruler}]。`);
    
    // Check ruler's position and brightness
    const rulerStar: StarPosition | undefined = chart.stars ? chart.stars[ruler] : undefined;
    if (rulerStar) {
      if (rulerStar.brightness === "明") {
        conceptionSignal += 12;
        pregnancyStability += 10;
        evidenceChain.push(`【七政】男女宫主星 [${ruler}] 得 [光明显彰] 之曜，神足气旺，孕期本元安稳。`);
      } else if (rulerStar.brightness === "暗") {
        conceptionSignal -= 10;
        pregnancyStability -= 12;
        miscarriageRiskSignal += 10;
        evidenceChain.push(`【七政】男女宫主星 [${ruler}] 居于 [虚弱暗照] 宿，本元宿气较柔，宜温煦护摄。`);
      } else {
        evidenceChain.push(`【七政】男女宫主星 [${ruler}] 照临 [中和折半] 度数。`);
      }
    }

    // Check presence of Benefics or Malefics in 男女 palace
    const starsInChildrenPalace: string[] = [];
    if (chart.stars) {
      for (const [starName, starPos] of Object.entries(chart.stars)) {
        if (starPos && starPos.derivedHouse === "男女") {
          starsInChildrenPalace.push(starName);
        }
      }
    }

    if (starsInChildrenPalace.length > 0) {
      evidenceChain.push(`【七政】男女宫内聚居星曜：[${starsInChildrenPalace.join(", ")}]。`);
      
      const benefics = ["太阳", "太阴", "木星", "金星", "水星", "紫气"];
      const malefics = ["罗睺", "计都", "月孛", "火星", "土星"];
      
      let beneficCount = 0;
      let maleficCount = 0;
      
      for (const s of starsInChildrenPalace) {
        if (benefics.includes(s)) {
          beneficCount++;
          conceptionSignal += 8;
          pregnancyStability += 6;
        }
        if (malefics.includes(s)) {
          maleficCount++;
          conceptionSignal -= 5;
          pregnancyStability -= 12;
          miscarriageRiskSignal += 15;
        }
      }

      if (beneficCount > 0) {
        evidenceChain.push(`【七政】吉曜 [${starsInChildrenPalace.filter(s => benefics.includes(s)).join("/")}] 巡临子嗣垣，利于添丁纳祥。`);
      }
      if (maleficCount > 0) {
        evidenceChain.push(`【七政】隐曜/余星 [${starsInChildrenPalace.filter(s => malefics.includes(s)).join("/")}] 侵入子女宿度，防孕期经脉扰动。`);
      }
    }
  } else {
    evidenceChain.push(`【系统】星命男女宫处于交宫临界点，将采用元神及生化历史综合逼近推算。`);
  }

  // 2. Specialty Sun & Jupiter alignment (子嗣星)
  const sun: StarPosition | undefined = chart.stars ? chart.stars["太阳"] : undefined;
  const jup: StarPosition | undefined = chart.stars ? chart.stars["木星"] : undefined;

  if (sun) {
    if (sun.derivedHouse === "男女" || sun.derivedHouse === "命宫" || sun.derivedHouse === "福德") {
      conceptionSignal += 10;
      evidenceChain.push(`【七政】子嗣主阳曜 [太阳] 居于 [${sun.derivedHouse}] 吉旺之乡，阳气充足。`);
    }
  }
  if (jup) {
    if (jup.derivedHouse === "男女" || jup.derivedHouse === "命宫" || jup.derivedHouse === "福德") {
      conceptionSignal += 10;
      pregnancyStability += 8;
      evidenceChain.push(`【七政】繁衍岁正星 [木星] 临 [${jup.derivedHouse}] 学堂，主子嗣聪慧多福。`);
    }
  }

  // 3. Shishang (食伤星) element presence in BaZi
  if (bazi) {
    // 3a. 「食神得地」操作化判定（女命食神主子星/男命官杀，可溯源分档）
    const sexRaw = (reality as any)?.sex ?? (reality as any)?.gender ?? "女";
    const dedi = evaluateShishenDedi(bazi, sexRaw);
    if (dedi.level === "dedi") {
      conceptionSignal += 15;
      pregnancyStability += 8;
      evidenceChain.push(`【生辰八字·食神得地】${dedi.evidences.join(" ")}子星得地，生育本源强旺。`);
    } else if (dedi.level === "youqi") {
      conceptionSignal += 5;
      evidenceChain.push(`【生辰八字·食神得地】${dedi.evidences.join(" ")}子星有气，生育之机存而未旺，宜待岁运引动。`);
    } else {
      conceptionSignal -= 10;
      evidenceChain.push(`【生辰八字·食神得地】${dedi.evidences.join(" ")}子星失地，生育本源偏弱，重点岁运补引。`);
    }
    const dayGan = bazi.day.gan;
    const dayGanElem = TIANGAN_ELEMENTS[dayGan] || "木";
    const shishangElem = ELEMENT_GENERATORS[dayGanElem] || "火";
    
    let shishangCount = 0;
    const pillars = [bazi.year, bazi.month, bazi.day, bazi.hour];
    
    for (const p of pillars) {
      if (p) {
        if (TIANGAN_ELEMENTS[p.gan] === shishangElem) shishangCount++;
        if (DIZHI_ELEMENTS[p.zhi] === shishangElem) shishangCount++;
      }
    }

    evidenceChain.push(`【生辰八字】日元元神属 [${dayGan}${dayGanElem}]，其孕育生化之食伤属性所属为 [${shishangElem}]。`);
    if (shishangCount > 0) {
      conceptionSignal += shishangCount * 5;
      evidenceChain.push(`【生辰八字】原局地支及干透中共藏 [${shishangCount}] 重食伤星曜，生育本源机制活跃。`);
    } else {
      conceptionSignal -= 8;
      evidenceChain.push(`【生辰八字】原局四柱干支中食伤不显，需在岁运流年天干地支引动（如食伤值临流年）中把握契机。`);
    }

    // Check Hour Branch (时支 / 子息位) Clashes or Harm
    const hourZhi = bazi.hour.zhi;
    const dayZhi = bazi.day.zhi;
    const monthZhi = bazi.month.zhi;

    const clashes: Record<string, string> = {
      "子": "午", "午": "子",
      "丑": "未", "未": "丑",
      "寅": "申", "申": "寅",
      "卯": "酉", "酉": "卯",
      "辰": "戌", "戌": "辰",
      "巳": "亥", "亥": "巳"
    };

    const hourClashedByDay = clashes[hourZhi] === dayZhi;
    const hourClashedByMonth = clashes[hourZhi] === monthZhi;

    if (hourClashedByDay || hourClashedByMonth) {
      pregnancyStability -= 25;
      miscarriageRiskSignal += 30;
      evidenceChain.push(`【生辰八字】时支（子息位）[${hourZhi}] 受到日支或月支 [${hourClashedByDay ? dayZhi : monthZhi}] 的【地支六冲】战克，孕期五行胎气易受波动冲犯。`);
    }
  }

  // 4. Incorporate Reproductive History
  let historyLossCount = 0;
  if (reality) {
    if (reality.pregnancyLossRisk) {
      historyLossCount += 1;
    }
    if (reality.priorLossYears && Array.isArray(reality.priorLossYears)) {
      historyLossCount += reality.priorLossYears.length;
    }
    if (reality.biochemicalYears && Array.isArray(reality.biochemicalYears)) {
      historyLossCount += reality.biochemicalYears.length;
    }
  }

  // Standardize pure natal scores
  const finalConception = Math.max(10, Math.min(100, conceptionSignal));
  const finalStability = Math.max(10, Math.min(100, pregnancyStability));
  const finalRisk = Math.max(5, Math.min(100, miscarriageRiskSignal));

  if (historyLossCount > 0) {
    evidenceChain.push(`【现实经历】记录到 [${historyLossCount}] 次历史孕育偏差事件，已独立作为流年修正，不污染本命原局男女宫评分。`);
  }

  // Pure Astrological and five-elements dynamics advice
  let clinicalAdvice = "";
  if (finalRisk < 25) {
    clinicalAdvice = "本命男女宫及八字子息星神交感气流平稳，生化之机昌顺。备孕阶段保持静心调息、五行能量自然运转即可，利于身心安养与子代磁场稳固过渡。";
  } else if (finalRisk < 50) {
    clinicalAdvice = "检测到由于男女宫主星略显低置，或岁运地支有轻微克泄，子息星位存有中度活跃度起伏。从星曜角度看，建议以静养安神为主，疏通肝胆与木火气脉，使原命局气机平和流动，受孕初期宜防范气机冲克战克振动。";
  } else {
    clinicalAdvice = "受时支子息门位重度战克、或原局气场存在较强损耗象影响，本命盘子嗣位存在气流震荡不稳之预警。从天星及五行角度而言，这表明子息星元较难安定。建议先和其大运流年交会中和，以火土之德安稳化煞，不可行事过于急躁冲突。";
  }

  // B5676：显式语义标注（UI/导出据此写"象意指数，不是概率"）
  // Legal safety disclaimer
  clinicalAdvice += "\n\n【学术研讨免责声明】：本命盘五行、天星生化气流结论纯属传统天星命理及术数数理之学术研讨与研究，绝对不可作为任何医学、临床诊断、保胎或合理备孕之依据。如遇不育不孕、备孕阶段身体调养或任何健康关切，请务必前往正规专业医疗机构并咨询医生，临床诊疗务必遵医嘱。";

  // Calculate Best Windows (Pure Astrological labels)
  // Calculate Best Windows（诚实化修正）：废止 new Date() 伪年份窗口
  // （断言与实际不符典型项）——改为岁运意象描述，不承诺具体日历年。
  if (finalRisk >= 50) {
    bestWindows.push("当前大运内：五行木土生化调和期（养精安神，不宜急突）");
    bestWindows.push("次运交脱前后：土德载物，五行中和，子息宿度舒泰之选");
  } else {
    bestWindows.push("本运内流年食伤/天喜引动之年：天干食神气交滋润期（母体元气五行生助，天星拱照窗口）");
    bestWindows.push("本运内流年红鸾天喜照临之年：岁正吉星耀临窗（福星高明，子代宿缘舒畅）");
  }

  return {
    scoreMeaning: 'astrological-symbolic-not-medical' as const,
    conceptionSignal: finalConception,
    pregnancyStability: finalStability,
    miscarriageRiskSignal: finalRisk,
    bestWindows,
    clinicalAdvice,
    evidenceChain,
    natalConceptionSignal: finalConception,
    natalPregnancyStability: finalStability,
    natalMiscarriageRiskSignal: finalRisk,
    realityCalibration: {
      historyLossCount,
      riskDelta: historyLossCount * 22,
      stabilityDelta: -(historyLossCount * 18),
      conceptionDelta: -(historyLossCount * 5)
    }
  };
}
