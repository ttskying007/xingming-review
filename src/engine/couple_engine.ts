/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Couple & Marriage Compatibility Engine (双人合盘与子嗣协同引擎)
 * Conducts dual-chart astrological analysis, element complementarity metrics,
 * and overlapping transit fertility window tracking for couples.
 */

import { AstroChart, FullXMSYReport, RealityContext } from "./types.ts";
import { getJulianDayFromUtc, calculateHighPrecisionOrbitalPositions } from "./astro_ephemeris.ts";
import { BaziChart } from "./bazi/bazi_engine.ts";
import { evaluateChildrenFertility } from "./children_fertility_engine.ts";
import { analyzeHehun, type HehunResult } from "./bazi/bazi_hehun.ts";

export interface CoupleSynergyResult {
  palaceHarmonizationScore: number;     // 行度融洽度 % (0 - 100)
  elementComplementaryScore: number;    // 五行互补度 % (0 - 100)
  jointFertilityScore: number;          // 共同子嗣能量 % (0 - 100)
  synergyGrade: "上吉化吉" | "琴瑟和鸣" | "中和稳润" | "气滞有克" | "重冲需调";
  synergyAnalysis: string;
  fertilityDetails: {
    maleSupport: string[];
    femaleSupport: string[];
    jointWindows: string[];
    medicalRisks: string[];
    hardConstraints: string[];
  };
  maleContribution: string[];
  femaleContribution: string[];
  disclaimer: string;
  /** 八字合婚分析结果 */
  hehunResult?: HehunResult;
}

const SIX_HARMONIES: Record<string, string> = {
  "子": "丑", "丑": "子",
  "寅": "亥", "亥": "寅",
  "卯": "戌", "戌": "卯",
  "辰": "酉", "酉": "辰",
  "巳": "申", "申": "巳",
  "午": "未", "未": "午"
};

const SAN_HE_GROUPS = [
  ["申", "子", "辰"],
  ["巳", "酉", "丑"],
  ["寅", "午", "戌"],
  ["亥", "卯", "未"]
];

const ELEMENT_ATTRACTION: Record<string, string> = {
  "木": "土", // 木疏土，或木火相生
  "火": "金", // 火土生，或火融金
  "土": "水", // 土得水润
  "金": "木", // 金刻木
  "水": "火"  // 水火既济
};

function checkAspect(long1: number, long2: number): string | null {
  const diff = Math.abs(long1 - long2) % 360;
  const angle = diff > 180 ? 360 - diff : diff;
  const orb = 8.0; // 8度容许度
  if (angle <= orb) return "同宫(0°)";
  if (Math.abs(angle - 120) <= orb) return "拱照(120°)";
  if (Math.abs(angle - 180) <= orb) return "冲照(180°)";
  return null;
}

/**
 * Perform a rigorous mathematical dual-chart overlay analysis.
 */
export function analyzeCoupleSynergy(
  maleReport: FullXMSYReport,
  femaleReport: FullXMSYReport,
  maleReality?: RealityContext,
  femaleReality?: RealityContext
): CoupleSynergyResult {
  const maleChart = maleReport.astrometricData;
  const femaleChart = femaleReport.astrometricData;
  const maleBazi = maleChart.bazi;
  const femaleBazi = femaleChart.bazi;
  
  const maleContribution: string[] = [];
  const femaleContribution: string[] = [];
  const overlappingBestYears: string[] = [];

  // --- 1. Palace Harmonization (行度融洽度) ---
  let palaceScore = 60; // Base score

  const mMingGong = maleChart.mingGongName || "子";
  const fMingGong = femaleChart.mingGongName || "子";

  const mShenGong = maleChart.shenGongName || "子";
  const fShenGong = femaleChart.shenGongName || "子";

  // Check Six Harmonies of Ascendants (命宫相合)
  if (SIX_HARMONIES[mMingGong] === fMingGong) {
    palaceScore += 18;
    maleContribution.push(`【命宫交泰】男命命宫 [${mMingGong}] 与女命命宫 [${fMingGong}] 呈地支六合局，天性志趣投契。`);
  }

  // Check Three Harmonies (命宫三合)
  let sanHeMatched = false;
  for (const group of SAN_HE_GROUPS) {
    if (group.includes(mMingGong) && group.includes(fMingGong)) {
      palaceScore += 15;
      sanHeMatched = true;
      maleContribution.push(`【九星相拱】男女命宫同在三合 [${group.join("/")}] 星野，精神境界融洽无碍。`);
      break;
    }
  }

  // Spouse Palace Ruler Compatibility (夫妻宫主相生相合)
  const mSpouseStar = maleChart.palaces?.["夫妻"]?.rulerStar || "金星";
  const fSpouseStar = femaleChart.palaces?.["夫妻"]?.rulerStar || "金星";
  
  if (mSpouseStar === fSpouseStar) {
    palaceScore += 8;
    femaleContribution.push(`【琴心同鸣】双方原局夫妻垣皆由 [${mSpouseStar}] 照拂，姻缘气脉底蕴相似。`);
  }

  if (mShenGong === fShenGong) {
    palaceScore += 10;
    femaleContribution.push(`【身命同行】男女身宫同落在 [${mShenGong}] 宫，生活节奏和精神调摄极具同步默契。`);
  }

  palaceScore = Math.max(40, Math.min(98, palaceScore));


  // --- 2. Element Complementarity (五行互补度) ---
  let elementScore = 55; // Base score
  const mElements = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };
  const fElements = { 木: 0, 火: 0, 土: 0, 金: 0, 水: 0 };

  const extractElements = (bazi: BaziChart, counts: Record<string, number>) => {
    const pillars = [bazi.year, bazi.month, bazi.day, bazi.hour];
    for (const p of pillars) {
      if (p) {
        if (p.elementGan) counts[p.elementGan as keyof typeof counts] = (counts[p.elementGan as keyof typeof counts] || 0) + 1;
        if (p.elementZhi) counts[p.elementZhi as keyof typeof counts] = (counts[p.elementZhi as keyof typeof counts] || 0) + 1;
      }
    }
  };

  if (maleBazi) extractElements(maleBazi, mElements);
  if (femaleBazi) extractElements(femaleBazi, fElements);

  // If both Bazis are present, calculate matching complementary factor
  if (maleBazi && femaleBazi) {
    let excessMale: string[] = [];
    let deficientMale: string[] = [];
    let excessFemale: string[] = [];
    let deficientFemale: string[] = [];

    const keys: ("木" | "火" | "土" | "金" | "水")[] = ["木", "火", "土", "金", "水"];
    for (const k of keys) {
      if (mElements[k] >= 3) excessMale.push(k);
      if (mElements[k] === 0) deficientMale.push(k);
      if (fElements[k] >= 3) excessFemale.push(k);
      if (fElements[k] === 0) deficientFemale.push(k);
    }

    // Complementarity check: Male excess matches Female deficiency
    let complementaryMatches = 0;
    for (const ex of excessMale) {
      if (deficientFemale.includes(ex)) {
        complementaryMatches++;
        maleContribution.push(`【五行得助】男命强金/木之 [${ex}] 气，恰能填补女命局中 [${ex}] 之先天匮乏，形成补偏。`);
      }
    }
    for (const ex of excessFemale) {
      if (deficientMale.includes(ex)) {
        complementaryMatches++;
        femaleContribution.push(`【元炁通润】女命旺盛之 [${ex}] 属性能量，有效调和男命局所缺之 [${ex}] 磁场。`);
      }
    }

    elementScore += complementaryMatches * 15;
    if (complementaryMatches === 0) {
      elementScore += 10; // Medium general balance
    }
  } else {
    elementScore = 72; // Default reasonable value if Bazi is not computed yet
  }

  elementScore = Math.max(50, Math.min(99, elementScore));


  // --- 3. Joint Fertility Score & Combined Windows (共同子嗣能量) ---
  const mFert = evaluateChildrenFertility(maleChart, maleBazi, maleReality);
  const fFert = evaluateChildrenFertility(femaleChart, femaleBazi, femaleReality);

  // Joint score is the balanced geometric mean of individual signals
  const jointFertilityScore = Math.round(
    Math.sqrt(mFert.conceptionSignal * fFert.conceptionSignal) * 0.8 + 
    fFert.pregnancyStability * 0.2
  );

  const maleSupport = mFert.evidenceChain.length > 0 ? mFert.evidenceChain : ["男方原局子息位平和中正。"];
  const femaleSupport = fFert.evidenceChain.length > 0 ? fFert.evidenceChain : ["女方原局安胎维系中和。"];
  const jointWindows: string[] = [];
  const startYear = new Date().getFullYear();
  const resonanceWindows: { year: number; month: number; score: number; desc: string }[] = [];

  for (let yr = startYear; yr <= startYear + 2; yr++) {
    for (let mo = 1; mo <= 12; mo++) {
      // 取月中点
      const midDate = new Date(Date.UTC(yr, mo - 1, 15, 12, 0, 0));
      const jd = getJulianDayFromUtc(midDate);
      const pos = calculateHighPrecisionOrbitalPositions(jd, 120.15, 30.28);
      
      const transJup = pos["木星"].longitude;
      const transMoon = pos["太阴"].longitude;

      // 男方男女宫及主曜位置
      const mChildrenPalace = maleChart.palaces["男女"];
      const mChildrenRuler = mChildrenPalace?.rulerStar || "";
      const mChildrenRulerLong = maleChart.stars[mChildrenRuler]?.longitude ?? 0;
      const mChildrenPalaceMid = mChildrenPalace ? (mChildrenPalace.startLongitude + mChildrenPalace.endLongitude) / 2 : 0;

      // 女方男女宫及主曜位置
      const fChildrenPalace = femaleChart.palaces["男女"];
      const fChildrenRuler = fChildrenPalace?.rulerStar || "";
      const fChildrenRulerLong = femaleChart.stars[fChildrenRuler]?.longitude ?? 0;
      const fChildrenPalaceMid = fChildrenPalace ? (fChildrenPalace.startLongitude + fChildrenPalace.endLongitude) / 2 : 0;

      // 计算流岁（木星）与双方子女位交角
      const mJupAspectRuler = checkAspect(transJup, mChildrenRulerLong);
      const mJupAspectPalace = checkAspect(transJup, mChildrenPalaceMid);
      const fJupAspectRuler = checkAspect(transJup, fChildrenRulerLong);
      const fJupAspectPalace = checkAspect(transJup, fChildrenPalaceMid);

      const maleJupHit = mJupAspectRuler || mJupAspectPalace;
      const femaleJupHit = fJupAspectRuler || fJupAspectPalace;

      // 计算流月（太阴）与双方子女位交角
      const mMoonAspectRuler = checkAspect(transMoon, mChildrenRulerLong);
      const mMoonAspectPalace = checkAspect(transMoon, mChildrenPalaceMid);
      const fMoonAspectRuler = checkAspect(transMoon, fChildrenRulerLong);
      const fMoonAspectPalace = checkAspect(transMoon, fChildrenPalaceMid);

      const maleMoonHit = mMoonAspectRuler || mMoonAspectPalace;
      const femaleMoonHit = fMoonAspectRuler || fMoonAspectPalace;

      let resonanceScore = 0;
      let resonanceDesc = "";

      if (maleJupHit && femaleJupHit) {
        resonanceScore += 50;
        resonanceDesc += `流岁星与男方呈${maleJupHit}，与女方呈${femaleJupHit}。`;
      } else if (maleJupHit || femaleJupHit) {
        resonanceScore += 25;
        resonanceDesc += `流岁星与${maleJupHit ? '男方' : '女方'}呈${maleJupHit || femaleJupHit}。`;
      }

      if (maleMoonHit && femaleMoonHit) {
        resonanceScore += 35;
        resonanceDesc += `流太阴与双方男女位/主星呈同步交角。`;
      } else if (maleMoonHit || femaleMoonHit) {
        resonanceScore += 15;
        resonanceDesc += `流太阴与${maleMoonHit ? '男方' : '女方'}呈${maleMoonHit || femaleMoonHit}。`;
      }

      if (resonanceScore >= 40) {
        // 基于女方原局安胎稳定性调节
        const stabilityAdjust = fFert.pregnancyStability >= 70 ? 10 : (fFert.pregnancyStability < 45 ? -15 : 0);
        const finalScore = Math.max(10, Math.min(95, resonanceScore + stabilityAdjust));
        resonanceWindows.push({
          year: yr,
          month: mo,
          score: finalScore,
          desc: resonanceDesc
        });
      }
    }
  }

  resonanceWindows.sort((a, b) => b.score - a.score);
  const topWindows = resonanceWindows.slice(0, 5);

  if (topWindows.length === 0) {
    jointWindows.push("未来三年内未检测到强烈的物理流曜双向共振，建议保持身心调摄。");
  } else {
    for (const w of topWindows) {
      jointWindows.push(
        `【共振窗口】${w.year}年${w.month}月：生育共振评估分 ${w.score}。${w.desc}`
      );
    }
  }

  const medicalRisks: string[] = [];
  const hardConstraints: string[] = [];

  if (femaleReality?.pregnancyLossRisk || (femaleReality?.priorLossYears?.length || 0) > 0) {
    medicalRisks.push(`【临床风险并轨提示】女方过往已存在受损/胎停记录 (${femaleReality!.priorLossYears?.join(", ")||""})，星盘虽可现气运破绽，但核心仍要求临床高度安胎。`);
  }
  if (femaleReality?.age && femaleReality.age > 40) {
    medicalRisks.push("【高龄备孕并轨提示】女命已步入星盘生命运转周期的高阻限，纯星象学理探讨概率较低，应当倚重现代医学支持。");
  }

  if ((maleReality?.kidsCount ?? 0) >= 4 || (femaleReality?.kidsCount ?? 0) >= 4) {
    hardConstraints.push("【现实阻断】现存子女基数已达峰值。");
  }
  
  if (maleReality?.isContraceptive || femaleReality?.isContraceptive) {
     hardConstraints.push("【干预阻断】双方已采取节育/避孕干预。");
  }

  // Final Synergy Grade
  let synergyGrade: "上吉化吉" | "琴瑟和鸣" | "中和稳润" | "气滞有克" | "重冲需调" = "中和稳润";
  const overallAvg = (palaceScore + elementScore + jointFertilityScore) / 3;

  if (overallAvg >= 85) synergyGrade = "上吉化吉";
  else if (overallAvg >= 75) synergyGrade = "琴瑟和鸣";
  else if (overallAvg >= 60) synergyGrade = "中和稳润";
  else if (overallAvg >= 45) synergyGrade = "气滞有克";
  else synergyGrade = "重冲需调";

  let synergyAnalysis = "";
  if (synergyGrade === "上吉化吉" || synergyGrade === "琴瑟和鸣") {
    synergyAnalysis = `双方命盘五行具有互补可能，主宫关系较为和谐。在共同运势上存在一定的星体同调。这说明双方具有较佳的长远潜力，但请注意，此推算仅做理论印证探讨，仍不具备绝对决策依据。`;
  } else if (synergyGrade === "中和稳润") {
    synergyAnalysis = `合盘关系平稳。无强烈的绝对冲克，但也缺乏大福星的共振引动。建议双方均保持柔和心态，顺势而为，不攀附绝对运势的虚无。`;
  } else {
    synergyAnalysis = `星盘结构中见五星生克之冲刑。此并非不可调和之死局，建议双方均保持安和、克制执念。`;
  }

  const disclaimer = "【学术合盘免责声明】：本合盘分析属于传统星命命理与生辰八字术数学理研究探讨，所得之兼容评分及运势推论绝不构成任何医学诊断、不孕不孕临床指导或法律决策建议。如有健康或生育备孕等医学疑虑，请谨记按临床规范就医并尊临床医嘱。";

  // 八字合婚分析（try-catch 保护）
  let hehunResult: HehunResult | undefined;
  try {
    if (maleBazi && femaleBazi) {
      hehunResult = analyzeHehun(maleBazi, femaleBazi);
    }
  } catch (err) {
    console.warn("[hehun] 八字合婚分析异常:", err);
  }

  return {
    palaceHarmonizationScore: Math.round(palaceScore),
    elementComplementaryScore: Math.round(elementScore),
    jointFertilityScore,
    synergyGrade,
    synergyAnalysis,
    fertilityDetails: {
      maleSupport,
      femaleSupport,
      jointWindows,
      medicalRisks,
      hardConstraints
    },
    maleContribution,
    femaleContribution,
    disclaimer,
    hehunResult,
  };
}
