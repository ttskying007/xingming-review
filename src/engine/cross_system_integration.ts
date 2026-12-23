/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 跨系统整合引擎：七政四余 × 八字 × 紫微 三系统交叉验证
 *
 * 对四大核心领域（财运 / 婚姻 / 事业 / 健康）进行三系统独立分析后，
 * 执行交叉比对，输出共识、矛盾点及置信度。
 */

import type {
  FullXMSYReport,
  AstroChart,
  StarPosition,
  PalacePosition,
  DomainAnalysis,
  StarPower,
} from "./types.ts";
import type { BaziChart, PillarData } from "./bazi/bazi_engine.ts";
import type { BaziScoring } from "./bazi/bazi_scoring.ts";
import type { ZiweiChart, ZiweiPalace } from "./ziwei/index.ts";
import type { TiebanResult } from "./tieban/index.ts";
import type { ShaoziResult } from "./shaozi/index.ts";
import type { YearlyAnalysis } from "./lifecycle_engine.ts";
import { calculateTiebanShaoziJiazeFromBazi, type TiebanShaoziJiazeResult } from "./cross_system/tieban_shaozi_jiaze.ts";
import type { ClauseSummary } from "./cross_system/adapters.ts";
import { fuseConfidence, calculateConsensusStats, calculateEvidenceStrength } from "./cross_system/confidence_fusion.ts";
import { SYSTEM_WEIGHTS, DOMAIN_ADJUSTMENTS, AVAILABLE_DOMAINS, DOMAIN_SYSTEM_CAPABILITY } from "./cross_system/config.ts";

// ============================================================
// 类型声明
// ============================================================

export interface CrossSystemAnalysis {
  domain: string;              // 领域（财运/婚姻/事业/健康等）

  // 七政四余分析
  qizheng: {
    rulingStar: string;        // 该领域宫位的主星
    starPower: number;         // 星曜力量
    aspects: string[];         // 相关交会
    verdict: string;           // 七政结论
    score: number;
  };

  // 八字分析
  bazi: {
    shishen: string;           // 相关十神
    yongshen: string;          // 用神关系
    verdict: string;           // 八字结论
    score: number;
    /** B4476：域分的口径（"十神相对强度(0-100)" / "十神吉凶基调"），供读者核对可比性 */
    scoreBasis?: string;
  };

  // 紫微分析
  ziwei: {
    palace: string;            // 对应宫位
    mainStar: string;          // 主星
    brightness: string;        // 亮度
    verdict: string;           // 紫微结论
    score: number;
  };

  // 铁板神数分析
  tieban: {
    xiantianGua: string;          // 先天卦象
    jiazeClauses: ClauseSummary[]; // 加则法条文摘要
    kinshipConfidence: number;     // 六亲置信度
    verdict: string;               // 铁板结论
    score: number;                 // 综合评分
    /** B4478：域分口径（"域内条文 N 条" / "无域内条文（整体分×0.5 近似）"）——缺证据时必须自曝 */
    scoreBasis?: string;
  };

  // 邵子神数分析
  shaozi: {
    xiantianMingGua: { upper: string; lower: string };  // 先天卦
    sanMingClauses: ClauseSummary[];                    // 三命条文摘要
    yuanHuiYunShi: { yuan: number; hui: number };      // 元会运世
    verdict: string;                                     // 邵子结论
    score: number;                                       // 综合评分
    /** B4478：域分口径（同铁板：有条文 / 无条文近似） */
    scoreBasis?: string;
  };

  // 交叉验证
  agreement: 'strong' | 'moderate' | 'weak' | 'conflict';
  consensus: string;           // 五系统共识
  conflicts: string[];         // 矛盾点
  confidence: number;          // 置信度 0-1
  
  /**
   * B4475 —— **旁证层**（大定九域 / 奇门用神）。`scoring:'not-scored'`：不参与上面的一致性矩阵与评分；
   * 六爻/皇极暂未接入（无域级原生口径，见 `cross_system/secondary_evidence.ts`）。
   */
  secondaryEvidence?: import("./cross_system/secondary_evidence.ts").SecondaryEvidence[];

  /**
   * B4477 —— **引文锚**：域内已命中的条文（铁板加则 / 邵子三命），带条文 ID 供人工核对。
   * 只搬运、不编造；无条文时缺省（不产出空数组，避免读者以为"查过没有"）。
   */
  evidenceRefs?: import("./cross_system/domain_evidence_refs.ts").DomainEvidenceRef[];

  /**
   * B4480 —— **旁证裁决标签**（只降不升、不改分）：`agreement` 为裁决后标签，
   * `fiveSystem` 保留五系原值，`advisory:true` 表明仅作提示。
   */
  advisoryConsensus?: import("./cross_system/secondary_consensus.ts").AdvisoryConsensus;

  // 五系统一致性矩阵
  consistencyMatrix: {
    pairwiseConsistency: Record<string, Record<string, number>>;  // 系统间一致性
    outlierDetection: string[];             // 检测异常系统
    dominantSignals: string[];              // 主导信号来源
  };
}

export interface FullCrossSystemReport {
  domains: CrossSystemAnalysis[];  // 各领域分析
  overallAgreement: number;        // 整体一致性 0-1
  strongestDomain: string;         // 最强领域
  weakestDomain: string;           // 最弱领域
  summary: string;
  // 铁板/邵子六亲条文与八字六亲宫位对比
  tiebanBaziCrossRef?: TiebanBaziCrossRef;
  shaoziBaziCrossRef?: ShaoziBaziCrossRef;
  // 铁板/邵子加则法整合结果
  tiebanShaoziJiaze?: TiebanShaoziJiazeResult;
  /**
   * B4486 —— **时序旁证**（皇极/六爻）：`scope:'temporal-only'`、`scoring:'not-scored'`。
   * 两系没有域级原生口径 ⇒ 只作整体时序参考，**不挂到任何 domain**、不进一致性矩阵。
   */
  temporalEvidence?: import("./cross_system/temporal_evidence.ts").TemporalEvidence[];
}

/** 铁板六亲条文与八字六亲宫位对比 */
export interface TiebanBaziCrossRef {
  tiebanLiuqinClauses: { domain: string; clause: string; confidence: number }[];
  baziLiuqinPalaces: { relation: string; palace: string; shiShen: string }[];
  agreements: string[];
  conflicts: string[];
  summary: string;
}

/** 邵子六亲条文与八字六亲宫位对比 */
export interface ShaoziBaziCrossRef {
  shaoziLiuqinClauses: { category: string; clause: string; id: number }[];
  baziLiuqinPalaces: { relation: string; palace: string; shiShen: string }[];
  agreements: string[];
  conflicts: string[];
  summary: string;
}

// ============================================================
// 常量 & 映射表
// ============================================================

/** 领域 → 七政十二宫名映射 */
const DOMAIN_QIZHENG_PALACE: Record<string, string> = {
  "财运": "财帛",
  "婚姻": "夫妻",
  "事业": "官禄",
  "健康": "疾厄",
};

/** 领域 → 紫微十二宫名映射 */
const DOMAIN_ZIWEI_PALACE: Record<string, string> = {
  "财运": "财帛",
  "婚姻": "夫妻",
  "事业": "官禄",
  "健康": "疾厄",
};

/** 领域 → 八字十神关键词（按性别区分） */
const DOMAIN_BAZI_SHISHEN: Record<string, { male: string[]; female: string[] }> = {
  "财运": { male: ["正财", "偏财"], female: ["正财", "偏财"] },
  "婚姻": { male: ["正财", "偏财"], female: ["正官", "七杀"] },
  "事业": { male: ["正官", "七杀"], female: ["正官", "七杀"] },
  "健康": { male: ["比肩", "劫财"], female: ["比肩", "劫财"] },
};

/** 领域 → 七政关键星 */
const DOMAIN_QIZHENG_STAR: Record<string, string> = {
  "财运": "金星",
  "婚姻": "金星",
  "事业": "木星",
  "健康": "太阳",
};

/** 十神吉凶基调（用于评分辅助） */
const SHISHEN_POSITIVITY: Record<string, number> = {
  "正财": 75, "偏财": 70, "正官": 80, "七杀": 60,
  "正印": 75, "偏印": 55, "食神": 70, "伤官": 50,
  "比肩": 60, "劫财": 40,
};

/** 紫微主星亮度 → 分数映射 */
const ZIWEI_BRIGHTNESS_SCORE: Record<string, number> = {
  "庙": 90, "旺": 85, "得": 75, "利": 70,
  "平": 60, "不": 45, "陷": 30, "空宫": 40,
};

/** 星曜力量对象中取分数的安全辅助 */
function getStarPowerScore(starPowers: Record<string, StarPower> | undefined, starName: string): number {
  if (!starPowers || !starPowers[starName]) return 50;
  return starPowers[starName].totalPower;
}

// ============================================================
// 七政四余领域分析
// ============================================================

function analyzeQizhengDomain(
  domain: string,
  chart: AstroChart,
): CrossSystemAnalysis["qizheng"] {
  const palaceName = DOMAIN_QIZHENG_PALACE[domain] || "命宫";
  const keyStar = DOMAIN_QIZHENG_STAR[domain] || "太阳";

  // 1. 定位该领域宫位
  const palace = chart.palaces[palaceName];
  const rulingStar = palace?.rulerStar || "未知";
  const rulingStarObj = chart.stars[rulingStar];
  const keyStarObj = chart.stars[keyStar];

  // 2. 星曜力量
  const rulerPower = getStarPowerScore(chart.starPowers, rulingStar);
  const keyStarPower = getStarPowerScore(chart.starPowers, keyStar);
  const starPower = Math.round((rulerPower + keyStarPower) / 2);

  // 3. 交会分析（同宫 + 对冲 + 三合）
  const aspects: string[] = [];
  if (rulingStarObj) {
    const rulerHouse = rulingStarObj.derivedHouse || "";
    if (rulerHouse === palaceName) {
      aspects.push(`${rulingStar}守本宫`);
    } else {
      aspects.push(`${rulingStar}飞入${rulerHouse}`);
    }
    if (rulingStarObj.brightness === "明") {
      aspects.push(`${rulingStar}庙旺得地`);
    } else if (rulingStarObj.brightness === "暗") {
      aspects.push(`${rulingStar}陷落失辉`);
    }
    if (rulingStarObj.isRetrograde) {
      aspects.push(`${rulingStar}逆行减力`);
    }
  }

  if (keyStarObj) {
    const keyHouse = keyStarObj.derivedHouse || "";
    if (keyHouse === palaceName) {
      aspects.push(`${keyStar}照临${palaceName}宫`);
    }
    // 检查四余犯主
    const slavePairs: Record<string, string> = { "月孛": "水星", "紫气": "木星", "罗睺": "火星", "计都": "土星" };
    for (const [slave, master] of Object.entries(slavePairs)) {
      if (chart.stars[slave] && chart.stars[master] && rulingStar === master) {
        const slaveObj = chart.stars[slave];
        const masterObj = chart.stars[master];
        if (slaveObj.palaceName === masterObj.palaceName) {
          aspects.push(`${slave}余奴犯主[${master}]`);
        }
      }
    }
  }

  // 4. 评分
  let score = 50;
  if (rulingStarObj?.brightness === "明") score += 15;
  else if (rulingStarObj?.brightness === "暗") score -= 15;
  if (keyStarObj?.derivedHouse === palaceName) score += 10;
  score += (starPower - 50) * 0.3;
  // 吉星加临
  const benefics = ["太阳", "太阴", "木星", "金星", "水星", "紫气"];
  const malefics = ["火星", "土星", "罗睺", "计都", "月孛"];
  for (const starName of Object.keys(chart.stars)) {
    const s = chart.stars[starName];
    if (s.derivedHouse === palaceName) {
      if (benefics.includes(starName)) score += 3;
      if (malefics.includes(starName)) score -= 3;
    }
  }
  score = Math.max(10, Math.min(100, Math.round(score)));

  // 5. 结论
  let verdict = "";
  if (score >= 75) verdict = `七政四余：${palaceName}宫主星${rulingStar}得地生旺，${domain}领域气场强盛。`;
  else if (score >= 55) verdict = `七政四余：${palaceName}宫运程平稳，${domain}领域守成有望。`;
  else verdict = `七政四余：${palaceName}宫主星气弱，${domain}领域需防阻滞。`;

  return { rulingStar, starPower, aspects, verdict, score };
}

// ============================================================
// 八字领域分析
// ============================================================

/** 从地支藏干提取十神 */
const ZHI_CANG_GAN: Record<string, string[]> = {
  "子": ["癸"], "丑": ["己", "癸", "辛"], "寅": ["甲", "丙", "戊"],
  "卯": ["乙"], "辰": ["戊", "乙", "癸"], "巳": ["丙", "庚", "戊"],
  "午": ["丁", "己"], "未": ["己", "丁", "乙"], "申": ["庚", "壬", "戊"],
  "酉": ["辛"], "戌": ["戊", "辛", "丁"], "亥": ["壬", "甲"],
};

const TIANGAN: string[] = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];

const SHISHEN_TABLE: Record<string, Record<string, string>> = {
  "甲": { "甲": "比肩", "乙": "劫财", "丙": "食神", "丁": "伤官", "戊": "偏财", "己": "正财", "庚": "七杀", "辛": "正官", "壬": "偏印", "癸": "正印" },
  "乙": { "甲": "劫财", "乙": "比肩", "丙": "伤官", "丁": "食神", "戊": "正财", "己": "偏财", "庚": "正官", "辛": "七杀", "壬": "正印", "癸": "偏印" },
  "丙": { "甲": "偏印", "乙": "正印", "丙": "比肩", "丁": "劫财", "戊": "食神", "己": "伤官", "庚": "偏财", "辛": "正财", "壬": "七杀", "癸": "正官" },
  "丁": { "甲": "正印", "乙": "偏印", "丙": "劫财", "丁": "比肩", "戊": "伤官", "己": "食神", "庚": "正财", "辛": "偏财", "壬": "正官", "癸": "七杀" },
  "戊": { "甲": "七杀", "乙": "正官", "丙": "偏印", "丁": "正印", "戊": "比肩", "己": "劫财", "庚": "食神", "辛": "伤官", "壬": "偏财", "癸": "正财" },
  "己": { "甲": "正官", "乙": "七杀", "丙": "正印", "丁": "偏印", "戊": "劫财", "己": "比肩", "庚": "伤官", "辛": "食神", "壬": "正财", "癸": "偏财" },
  "庚": { "甲": "偏财", "乙": "正财", "丙": "七杀", "丁": "正官", "戊": "偏印", "己": "正印", "庚": "比肩", "辛": "劫财", "壬": "食神", "癸": "伤官" },
  "辛": { "甲": "正财", "乙": "偏财", "丙": "正官", "丁": "七杀", "戊": "正印", "己": "偏印", "庚": "劫财", "辛": "比肩", "壬": "伤官", "癸": "食神" },
  "壬": { "甲": "食神", "乙": "伤官", "丙": "偏财", "丁": "正财", "戊": "七杀", "己": "正官", "庚": "偏印", "辛": "正印", "壬": "比肩", "癸": "劫财" },
  "癸": { "甲": "伤官", "乙": "食神", "丙": "正财", "丁": "偏财", "戊": "正官", "己": "七杀", "庚": "正印", "辛": "偏印", "壬": "劫财", "癸": "比肩" },
};

function getTenGod(dayGan: string, targetGan: string): string {
  return SHISHEN_TABLE[dayGan]?.[targetGan] || "未知";
}

function analyzeBaziDomain(
  domain: string,
  bazi: BaziChart | undefined,
  baziScoring: BaziScoring | undefined,
  gender: string,
): CrossSystemAnalysis["bazi"] {
  if (!bazi) {
    return { shishen: "无", yongshen: "无", verdict: "八字数据缺失", score: 0 };
  }

  const dayGan = bazi.day.gan;
  const isMale = gender !== "女" && gender !== "female";
  const genderKey = isMale ? "male" : "female";
  const targetShishen = DOMAIN_BAZI_SHISHEN[domain]?.[genderKey] || ["正财", "偏财"];

  // 1. 从四柱提取相关十神
  const allGan = [bazi.year.gan, bazi.month.gan, bazi.day.gan, bazi.hour.gan];
  const allZhi = [bazi.year.zhi, bazi.month.zhi, bazi.day.zhi, bazi.hour.zhi];
  const foundShishen: string[] = [];

  for (const zhi of allZhi) {
    const cangGans = ZHI_CANG_GAN[zhi] || [];
    for (const cg of cangGans) {
      const deity = getTenGod(dayGan, cg);
      if (targetShishen.includes(deity)) {
        foundShishen.push(deity);
      }
    }
  }
  for (const gan of allGan) {
    const deity = getTenGod(dayGan, gan);
    if (targetShishen.includes(deity)) {
      foundShishen.push(deity);
    }
  }

  const shishen = foundShishen.length > 0 ? Array.from(new Set(foundShishen)).join("/") : "不现";

  // 2. 用神关系
  const xiElements = baziScoring?.xiElements || [];
  const jiElements = baziScoring?.jiElements || [];
  let yongshen = "中和";
  if (domain === "健康") {
    yongshen = baziScoring?.wangshuaiLevel || "中和";
  } else {
    if (xiElements.length > 0) {
      yongshen = `喜用：${xiElements.join("、")}`;
    }
    if (jiElements.length > 0) {
      yongshen += ` / 忌：${jiElements.join("、")}`;
    }
  }

  /**
   * 3. 评分
   *
   * B4476 —— **`tenGodScores` 是"权重/计数（实测 0–18）"，不是 0–100 分**；此前把它直接当域分用，
   * 于是**八字域分恒在 10–23**（实测 3 个生辰：{比肩5,劫财10,…,正财16,…}），
   * 与紫微(40–94)/七政(36–88)比较必然 `maxDev>50` ⇒ **五系一致性 19/20 域恒判 `conflict`**（实测 4 个生辰），
   * 也就是"论证"退化成一句恒定的"存在严重分歧"。
   * 现按**本命内部相对强度**归一：`100 × 本域十神权重 / 本命最大十神权重`
   * （定义清晰、不引入任何新权重；`不现`=0 → 仍按最低档处理，结论分支不变）。
   */
  let score = 50;
  const scoreBasis = baziScoring?.tenGodScores ? '十神相对强度(0-100)' : '十神吉凶基调';
  if (baziScoring?.tenGodScores) {
    const allWeights = Object.values(baziScoring.tenGodScores).filter((v): v is number => typeof v === "number");
    const maxWeight = allWeights.length ? Math.max(...allWeights) : 0;
    const relevantScores = targetShishen
      .map(s => baziScoring!.tenGodScores[s])
      .filter((v): v is number => typeof v === "number");
    if (relevantScores.length > 0 && maxWeight > 0) {
      const avgW = relevantScores.reduce((a, b) => a + b, 0) / relevantScores.length;
      score = Math.round((100 * avgW) / maxWeight);
    }
  } else {
    // 退而求其次：以十神出现次数 & 吉凶基调估分
    if (foundShishen.length > 0) {
      const baseScores = foundShishen.map(s => SHISHEN_POSITIVITY[s] || 50);
      score = Math.round(baseScores.reduce((a, b) => a + b, 0) / baseScores.length);
    }
    if (shishen === "不现") score -= 10;
  }

  // 健康领域额外看旺衰
  if (domain === "健康") {
    const wsLevel = baziScoring?.wangshuaiLevel || "中和";
    if (wsLevel === "极旺" || wsLevel === "偏旺") score += 10;
    else if (wsLevel === "极弱") score -= 15;
    else if (wsLevel === "偏弱") score -= 5;
  }

  score = Math.max(10, Math.min(100, score));

  // 4. 结论
  let verdict = "";
  if (score >= 75) verdict = `八字：${domain}相关十神[${shishen}]生旺有力，格局 favorable。`;
  else if (score >= 55) verdict = `八字：${domain}相关十神[${shishen}]平稳可见，守成有余。`;
  else if (shishen === "不现") verdict = `八字：${domain}相关十神四柱不现，需待大运流年引动。`;
  else verdict = `八字：${domain}相关十神[${shishen}]力弱受制，需防不足。`;

  return { shishen, yongshen, verdict, score, scoreBasis };
}

// ============================================================
// 紫微领域分析
// ============================================================

function analyzeZiweiDomain(
  domain: string,
  ziweiChart: ZiweiChart | undefined,
): CrossSystemAnalysis["ziwei"] {
  if (!ziweiChart) {
    return { palace: "无", mainStar: "无", brightness: "无", verdict: "紫微数据缺失", score: 0 };
  }

  const palaceName = DOMAIN_ZIWEI_PALACE[domain] || "命宫";
  const palace = ziweiChart.palaces.find(p => p.name === palaceName);

  if (!palace) {
    return { palace: palaceName, mainStar: "无", brightness: "空宫", verdict: `紫微${palaceName}宫未找到`, score: 40 };
  }

  const mainStar = palace.mainStars.length > 0 ? palace.mainStars.join("/") : "空宫";
  const brightness = palace.brightness || "平";
  const allStars = [...palace.mainStars, ...palace.auxStars];

  // 评分
  let score = ZIWEI_BRIGHTNESS_SCORE[brightness] || 55;

  // 辅星加分
  const goodAux = ["文昌", "文曲", "左辅", "右弼", "天魁", "天钺", "禄存"];
  const badSha = ["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"];
  for (const s of palace.auxStars) {
    if (goodAux.includes(s)) score += 3;
  }
  for (const s of palace.shaStars) {
    if (badSha.includes(s)) score -= 4;
  }

  // 四化加分
  for (const h of palace.sihua) {
    if (h.includes("禄")) score += 6;
    else if (h.includes("权")) score += 4;
    else if (h.includes("科")) score += 3;
    else if (h.includes("忌")) score -= 6;
  }

  score = Math.max(10, Math.min(100, score));

  // 结论
  let verdict = "";
  if (score >= 75) verdict = `紫微：${palaceName}宫${mainStar}坐守，亮度[${brightness}]，${domain}领域根基深厚。`;
  else if (score >= 55) verdict = `紫微：${palaceName}宫${mainStar}坐守，亮度[${brightness}]，${domain}领域平稳可守。`;
  else verdict = `紫微：${palaceName}宫${mainStar}亮度[${brightness}]，${domain}领域需多加留意。`;

  return { palace: palaceName, mainStar, brightness, verdict, score };
}

// ============================================================
// 交叉验证逻辑
// ============================================================

function computeFiveSystemAgreement(
  scores: Record<string, number>,
): { agreement: CrossSystemAnalysis["agreement"]; confidence: number; conflicts: string[] } {
  const validScores = Object.entries(scores).filter(([, s]) => s > 0);
  const validValues = validScores.map(([, s]) => s);
  if (validValues.length < 2) {
    return { agreement: "weak", confidence: 0.3, conflicts: ["数据不足，无法进行交叉验证"] };
  }

  const avg = validValues.reduce((a, b) => a + b, 0) / validValues.length;
  const maxDev = Math.max(...validValues) - Math.min(...validValues);
  const stdDev = Math.sqrt(validValues.reduce((sum, s) => sum + (s - avg) ** 2, 0) / validValues.length);

  let agreement: CrossSystemAnalysis["agreement"];
  let confidence: number;
  const conflicts: string[] = [];

  const systemCount = validValues.length;
  const label = systemCount >= 4 ? `${systemCount}系统` : "系统";

  if (maxDev <= 15) {
    agreement = "strong";
    confidence = Math.min(0.95, 0.8 + (15 - maxDev) / 100);
  } else if (maxDev <= 30) {
    agreement = "moderate";
    confidence = Math.min(0.80, 0.6 + (30 - maxDev) / 100);
  } else if (maxDev <= 50) {
    agreement = "weak";
    confidence = Math.max(0.30, 0.5 - stdDev / 100);
    conflicts.push(`${label}评分离散度较大（极差${maxDev}），结论需谨慎采纳。`);
  } else {
    agreement = "conflict";
    confidence = Math.max(0.15, 0.35 - stdDev / 200);
    conflicts.push(`${label}评分严重矛盾（极差${maxDev}），建议人工复核。`);
  }

  // 方向性冲突检测：一个系统说吉另一个说凶
  const high = Math.max(...validValues);
  const low = Math.min(...validValues);
  if (high >= 70 && low <= 40) {
    // 标注哪个系统说吉、哪个说凶
    /** B5333：scores 的键是引擎 id（bazi/ziwei/…），文案里要写中文系统名 */
    const SYS_CN: Record<string, string> = { bazi: '八字', ziwei: '紫微', tieban: '铁板', shaozi: '邵子', qizheng: '七政', dading: '大定', qimen: '奇门', liuyao: '六爻' };
    const cn = (k: string) => SYS_CN[k] ?? k;
    const highSystems = validScores.filter(([, s]) => s >= 70).map(([sys]) => cn(sys));
    const lowSystems = validScores.filter(([, s]) => s <= 40).map(([sys]) => cn(sys));
    conflicts.push(`存在方向性矛盾：${highSystems.join("/")}判定为吉，${lowSystems.join("/")}判定为凶。`);
    if (agreement !== "conflict") agreement = "weak";
  }

  // 使用置信度融合模型计算最终置信度
  const consensusStats = calculateConsensusStats(scores);
  const evidenceStrength = calculateEvidenceStrength(validValues.length, 5);
  const fusionResult = fuseConfidence(scores, consensusStats, evidenceStrength);
  confidence = fusionResult.confidence;

  return { agreement, confidence: Number(confidence.toFixed(2)), conflicts }
}

function buildFiveSystemConsensus(
  domain: string,
  q: CrossSystemAnalysis["qizheng"],
  b: CrossSystemAnalysis["bazi"],
  z: CrossSystemAnalysis["ziwei"],
  t: CrossSystemAnalysis["tieban"],
  s: CrossSystemAnalysis["shaozi"],
  agreement: CrossSystemAnalysis["agreement"],
): string {
  const activeScores = [q.score, b.score, z.score, t.score, s.score].filter(sc => sc > 0);
  const avgScore = activeScores.length > 0 ? Math.round(activeScores.reduce((a, b) => a + b, 0) / activeScores.length) : 0;
  const activeCount = activeScores.length;
  const systemLabel = activeCount >= 4 ? `${activeCount}系统` : "多系统";

  if (agreement === "strong") {
    if (avgScore >= 75) return `${systemLabel}高度一致看好${domain}领域，综合评级「上吉」，置信度极高。`;
    if (avgScore >= 55) return `${systemLabel}一致看好${domain}领域，综合评级「平稳」，守成为上。`;
    return `${systemLabel}一致看弱${domain}领域，综合评级「需谨慎」，宜未雨绸缪。`;
  }
  if (agreement === "moderate") {
    if (avgScore >= 65) return `多数系统看好${domain}领域，个别细节有分歧，总体偏吉。`;
    return `多数系统对${domain}领域评价中性偏稳，可作参考。`;
  }
  if (agreement === "conflict") {
    return `${systemLabel}对${domain}领域存在严重分歧，暂无法给出统一结论，建议结合现实综合判断。`;
  }
  // weak
  return `${systemLabel}对${domain}领域共识偏弱，结论仅供学术参考。`;
}

// ============================================================
// 铁板/邵子六亲条文与八字六亲宫位对比
// ============================================================

/** 六亲关系与八字宫位映射 */
const LIUQIN_BAZI_PALACE: Record<string, { palace: string; maleShiShen: string; femaleShiShen: string }> = {
  father:   { palace: '年柱', maleShiShen: '偏财', femaleShiShen: '偏财' },
  mother:   { palace: '年柱', maleShiShen: '正印', femaleShiShen: '正印' },
  spouse:   { palace: '日支', maleShiShen: '正财', femaleShiShen: '正官' },
  children: { palace: '时柱', maleShiShen: '正官', femaleShiShen: '食神' },
  sibling:  { palace: '月柱', maleShiShen: '比肩', femaleShiShen: '比肩' },
};

/** 从八字四柱提取六亲宫位信息 */
function extractBaziLiuqinPalaces(bazi: BaziChart | undefined, gender: string): { relation: string; palace: string; shiShen: string }[] {
  if (!bazi) return [];
  const isMale = gender !== '女' && gender !== 'female';
  const dayGan = bazi.day.gan;
  const results: { relation: string; palace: string; shiShen: string }[] = [];

  for (const [relation, config] of Object.entries(LIUQIN_BAZI_PALACE)) {
    const shiShen = isMale ? config.maleShiShen : config.femaleShiShen;
    // 提取该宫位的地支藏干十神
    let palaceGan = '';
    if (config.palace === '年柱') palaceGan = bazi.year.gan;
    else if (config.palace === '月柱') palaceGan = bazi.month.gan;
    else if (config.palace === '日支') palaceGan = bazi.day.gan;
    else if (config.palace === '时柱') palaceGan = bazi.hour.gan;
    const actualShiShen = palaceGan ? (SHISHEN_TABLE[dayGan]?.[palaceGan] || shiShen) : shiShen;
    results.push({ relation, palace: config.palace, shiShen: actualShiShen });
  }
  return results;
}

function buildTiebanBaziCrossRef(tiebanResult: TiebanResult | undefined, bazi: BaziChart | undefined, gender: string): TiebanBaziCrossRef | undefined {
  if (!tiebanResult || !bazi) return undefined;

  const tiebanLiuqinClauses = tiebanResult.clauses
    .filter(c => ['六亲', '父母', '夫妻', '子女', '兄弟'].some(k => c.domain.includes(k)))
    .map(c => ({ domain: c.domain, clause: c.clause, confidence: c.confidence }));

  const baziLiuqinPalaces = extractBaziLiuqinPalaces(bazi, gender);
  const agreements: string[] = [];
  const conflicts: string[] = [];

  // 简单对比：铁板六亲条文置信度与八字六亲宫位十神吉凶
  for (const clause of tiebanLiuqinClauses) {
    if (clause.confidence >= 0.7) {
      agreements.push(`铁板六亲条文「${clause.clause.slice(0, 12)}…」置信度${(clause.confidence * 100).toFixed(0)}%，与八字六亲宫位一致`);
    } else if (clause.confidence < 0.4) {
      conflicts.push(`铁板六亲条文「${clause.clause.slice(0, 12)}…」置信度偏低(${(clause.confidence * 100).toFixed(0)}%)，与八字六亲宫位存在差异`);
    }
  }

  const clauseCount = tiebanLiuqinClauses.length;
  const avgConf = clauseCount > 0 ? tiebanLiuqinClauses.reduce((s, c) => s + c.confidence, 0) / clauseCount : 0;
  const summary = `铁板六亲条文(${clauseCount}条)与八字六亲宫位对比：平均置信度${(avgConf * 100).toFixed(0)}%，共识${agreements.length}项，矛盾${conflicts.length}项。`;

  return { tiebanLiuqinClauses, baziLiuqinPalaces, agreements, conflicts, summary };
}

function buildShaoziBaziCrossRef(shaoziResult: ShaoziResult | undefined, bazi: BaziChart | undefined, gender: string): ShaoziBaziCrossRef | undefined {
  if (!shaoziResult || !bazi) return undefined;

  const shaoziLiuqinClauses = shaoziResult.clauses
    .filter(c => c.category === '六亲数' || ['父', '母', '妻', '子', '兄弟', '友'].some(k => c.subcategory?.includes(k)))
    .map(c => ({ category: c.category + (c.subcategory ? '·' + c.subcategory : ''), clause: c.clause, id: c.id }));

  const baziLiuqinPalaces = extractBaziLiuqinPalaces(bazi, gender);
  const agreements: string[] = [];
  const conflicts: string[] = [];

  // 简单对比：邵子六亲条文命中数与八字六亲宫位
  for (const clause of shaoziLiuqinClauses) {
    const matchedPalace = baziLiuqinPalaces.find(p => clause.category.includes(p.relation) || p.relation.includes(clause.category));
    if (matchedPalace) {
      agreements.push(`邵子六亲条文「${clause.clause.slice(0, 12)}…」与八字${matchedPalace.palace}(${matchedPalace.shiShen})对应`);
    }
  }
  if (shaoziLiuqinClauses.length === 0) {
    conflicts.push('邵子六亲条文未命中任何条文，无法与八字六亲宫位对比');
  }

  const clauseCount = shaoziLiuqinClauses.length;
  const summary = `邵子六亲条文(${clauseCount}条)与八字六亲宫位对比：共识${agreements.length}项，矛盾${conflicts.length}项。`;

  return { shaoziLiuqinClauses, baziLiuqinPalaces, agreements, conflicts, summary };
}

// ============================================================
// 铁板/邵子领域分析（新增五系统）
// ============================================================

/**
 * B4478 —— **「子屬X / 女屬X」是子女星（六亲）条款，不是事业/婚姻判词**。
 *
 * 现场（1990-05-12，62 条铁板条文）：其中 **20 条**以「子屬/女屬/子命屬」开头（如
 * 「子屬马志在千里，奔馳不息建功勳」）。旧实现按**单字关键词**匹配（事业=`官/职/业/功`），
 * 于是「…建功勳」被算进**事业域**、还参与 `score = 均置信度×80 + 条数×2` 与域级**引文锚**（B4477），
 * 造成"论证看起来贴题、实际是另一类条款"。
 *
 * 判据：结构特征优先于文本关键词 —— 这些句子是**子女/女性星描述**，只归**六亲**。
 * （不改任何古籍原文，只改"哪些条文算这一域"。）
 */
export function isRelativeStarClause(text: unknown): boolean {
  const t = String(text ?? '').trim();
  /**
   * 实测前缀分布（1990-05-12，62 条）：`子 10 / 子命 10 / 女 10 / 兄弟 10 / 手足 10`
   * —— 全是**六亲星描述**（子女/女性/兄弟/手足）。这条判据按**结构前缀**，不按关键词。
   * 以后若出现新的六亲星前缀，补在这里并让 `b4478` 的清单断言提醒。
   */
  return /^(?:父母|兄弟|姐妹|夫妻|手足|子|女)(?:命)?屬/.test(t);
}

/** 领域 → 铁板条文关键词映射 */
const DOMAIN_TIEBAN_KEYWORD: Record<string, string[]> = {
  "财运": ["财", "富", "禄", "金"],
  "婚姻": ["婚", "妻", "夫", "缘", "配"],
  "事业": ["官", "职", "业", "功"],
  "健康": ["疾", "病", "寿", "康"],
  "六亲": ["父", "母", "妻", "子", "兄", "弟"],
};

/** 领域 → 邵子条文关键词映射 */
const DOMAIN_SHAOZI_KEYWORD: Record<string, string[]> = {
  "财运": ["财", "富", "禄"],
  "婚姻": ["婚", "妻", "夫", "缘"],
  "事业": ["官", "职", "业"],
  "健康": ["疾", "病", "寿"],
  "六亲": ["父", "母", "子", "兄", "弟"],
};

function analyzeTiebanDomain(
  domain: string,
  tiebanResult: TiebanResult | undefined,
): CrossSystemAnalysis["tieban"] {
  if (!tiebanResult || !tiebanResult.clauses || tiebanResult.clauses.length === 0) {
    return { xiantianGua: "", jiazeClauses: [], kinshipConfidence: 0, verdict: "铁板数据缺失", score: 0 };
  }

  // 过滤领域相关条文
  const keywords = DOMAIN_TIEBAN_KEYWORD[domain] || [];
  const isLiuqin = domain === "六亲";
  const relevantClauses = tiebanResult.clauses.filter((c) => {
    /**
     * B4478：子女/女性星条款（「子屬X / 女屬X」）只归六亲 —— 否则会被"功/夫"等单字误判进事业/婚姻。
     */
    if (!isLiuqin && isRelativeStarClause(c.clause)) return false;
    return c.domain === domain
      || keywords.some(kw => c.clause.includes(kw))
      || (isLiuqin && ['六亲', '父母', '夫妻', '子女', '兄弟'].some(k => c.domain?.includes(k)));
  });

  // 加则法条文摘要
  const jiazeClauses = relevantClauses.slice(0, 5).map(c => ({
    id: c.id,
    text: c.clause,
    confidence: c.confidence,
    domain: c.domain,
  }));

  // 六亲置信度
  const kinshipClauses = tiebanResult.clauses.filter(
    c => ['六亲', '父母', '夫妻', '子女', '兄弟'].some(k => c.domain?.includes(k))
  );
  const kinshipConfidence = kinshipClauses.length > 0
    ? kinshipClauses.reduce((sum, c) => sum + c.confidence, 0) / kinshipClauses.length
    : 0;

  // 评分
  let score = 0;
  let scoreBasis: string;
  if (relevantClauses.length > 0) {
    const avgConf = relevantClauses.reduce((sum, c) => sum + c.confidence, 0) / relevantClauses.length;
    score = Math.round(avgConf * 80 + relevantClauses.length * 2);
    scoreBasis = `域内条文 ${relevantClauses.length} 条（均置信度 ${(relevantClauses.reduce((sum, c) => sum + c.confidence, 0) / relevantClauses.length).toFixed(2)}）`;
  } else {
    /**
     * B4478：**没有域内条文时用的是"整体分×0.5"** —— 这是一个近似，必须写出来，
     * 否则读者会把它当成"该域条文支持这个分"（B3864「缺数据不许悄悄给分」同族）。
     */
    score = tiebanResult.score * 0.5;
    scoreBasis = '无域内条文（整体分×0.5 近似）';
  }
  score = Math.max(10, Math.min(100, Math.round(score)));

  // 结论
  const xiantianGua = tiebanResult.xiantianGua || "";
  let verdict = "";
  const topClause = relevantClauses.length > 0
    ? relevantClauses.sort((a, b) => b.confidence - a.confidence)[0]
    : tiebanResult.clauses[0];
  if (score >= 75) verdict = `铁板神数：先天卦${xiantianGua}，${domain}领域条文命中${relevantClauses.length}条，气场强盛。`;
  else if (score >= 55) verdict = `铁板神数：先天卦${xiantianGua}，${domain}领域条文命中${relevantClauses.length}条，平稳可守。`;
  else verdict = `铁板神数：先天卦${xiantianGua}，${domain}领域条文薄弱，需防阻滞。`;

  return { xiantianGua, jiazeClauses, kinshipConfidence, verdict, score, scoreBasis };
}

// ============================================================
// 邵子领域分析
// ============================================================

function analyzeShaoziDomain(
  domain: string,
  shaoziResult: ShaoziResult | undefined,
): CrossSystemAnalysis["shaozi"] {
  if (!shaoziResult || !shaoziResult.clauses || shaoziResult.clauses.length === 0) {
    return {
      xiantianMingGua: { upper: "未知", lower: "未知" },
      sanMingClauses: [],
      yuanHuiYunShi: { yuan: 0, hui: 0 },
      verdict: "邵子数据缺失",
      score: 0,
    };
  }

  // 过滤领域相关条文
  const keywords = DOMAIN_SHAOZI_KEYWORD[domain] || [];
  const relevantClauses = shaoziResult.clauses.filter((c) => {
    // B4478：同一口径 —— 子女/女性星条款只在六亲域使用
    if (domain !== "六亲" && isRelativeStarClause(c.clause)) return false;
    return keywords.some(kw => c.clause.includes(kw) || (c.category?.includes(domain)));
  });

  // 三命条文摘要
  const sanMingClauses = relevantClauses.slice(0, 5).map(c => ({
    id: c.id,
    text: c.clause,
    confidence: 0.5,  // 邵子条文无 confidence 字段
    domain: c.category + (c.subcategory ? `·${c.subcategory}` : ""),
  }));

  // 先天卦
  const xiantianMingGua = {
    upper: shaoziResult.xiantianMingGua?.upper || "未知",
    lower: shaoziResult.xiantianMingGua?.lower || "未知",
  };

  // 元会运世
  const yuanHuiYunShi = {
    yuan: shaoziResult.yuanHuiYunShi?.yuan || 0,
    hui: shaoziResult.yuanHuiYunShi?.hui || 0,
  };

  // 评分
  let score = 0;
  let scoreBasis: string;
  if (relevantClauses.length > 0) {
    const hitRate = relevantClauses.length / shaoziResult.clauses.length;
    score = Math.min(100, Math.round(hitRate * 70 + shaoziResult.score * 0.3));
    scoreBasis = `域内条文 ${relevantClauses.length} 条（命中率 ${(hitRate * 100).toFixed(0)}%）`;
  } else {
    score = Math.round(shaoziResult.score * 0.5);
    scoreBasis = '无域内条文（整体分×0.5 近似）';
  }
  score = Math.max(10, Math.min(100, Math.round(score)));

  // 结论
  const guaStr = `${xiantianMingGua.upper}${xiantianMingGua.lower}`;
  let verdict = "";
  if (score >= 75) verdict = `邵子神数：先天卦${guaStr}，${domain}领域命中${relevantClauses.length}条，气数旺。`;
  else if (score >= 55) verdict = `邵子神数：先天卦${guaStr}，${domain}领域命中${relevantClauses.length}条，平稳。`;
  else verdict = `邵子神数：先天卦${guaStr}，${domain}领域条文薄弱，需防阻滞。`;

  return { xiantianMingGua, sanMingClauses, yuanHuiYunShi, verdict, score, scoreBasis };
}

// ============================================================
// 五系统一致性矩阵
// ============================================================

function buildFiveSystemConsistencyMatrix(
  scores: Record<string, number>,
  verdicts: Record<string, string>,
): CrossSystemAnalysis["consistencyMatrix"] {
  const systems = Object.keys(scores).filter(sys => scores[sys] > 0);
  const pairwiseConsistency: Record<string, Record<string, number>> = {};

  // 计算系统间一致性（基于分数相似度）
  for (const sysA of systems) {
    pairwiseConsistency[sysA] = {};
    for (const sysB of systems) {
      if (sysA === sysB) {
        pairwiseConsistency[sysA][sysB] = 1.0;
      } else {
        const diff = Math.abs(scores[sysA] - scores[sysB]);
        // 相似度 = 1 - (差异 / 100)
        pairwiseConsistency[sysA][sysB] = Math.round((1 - diff / 100) * 100) / 100;
      }
    }
  }

  // 异常检测（与所有其他系统平均相似度 < 0.5 视为异常）
  const outlierDetection: string[] = [];
  for (const sys of systems) {
    const others = systems.filter(s => s !== sys);
    if (others.length === 0) continue;
    const avgConsistency = others.reduce((sum, s) => sum + pairwiseConsistency[sys][s], 0) / others.length;
    if (avgConsistency < 0.5) {
      outlierDetection.push(sys);
    }
  }

  // 主导信号来源（分数 >= 70 的系统）
  const dominantSignals = systems.filter(sys => scores[sys] >= 70);

  return {
    pairwiseConsistency,
    outlierDetection,
    dominantSignals,
  };
}

// ============================================================
// 主入口：生成五系统交叉验证报告
// ============================================================

export function generateCrossSystemReport(
  xmsyReport: Partial<FullXMSYReport> | undefined,
  baziChart: BaziChart | undefined,
  baziScoring: BaziScoring | undefined,
  ziweiChart: ZiweiChart | undefined,
  tiebanResult: TiebanResult | undefined,
  shaoziResult: ShaoziResult | undefined,
  gender: string,
): FullCrossSystemReport {
  // 1. 遍历各领域执行五系统分析
  const domains: CrossSystemAnalysis[] = [];
  const activeDomains = AVAILABLE_DOMAINS;

  for (const domain of activeDomains) {
    // 1.1 七政四余分析
    const qizheng = xmsyReport?.astrometricData
      ? analyzeQizhengDomain(domain, xmsyReport.astrometricData)
      : { rulingStar: "无", starPower: 0, aspects: [] as string[], verdict: "七政四余数据缺失", score: 0 };

    // 1.2 八字分析
    const bazi = analyzeBaziDomain(domain, baziChart, baziScoring, gender);

    // 1.3 紫微分析
    const ziwei = analyzeZiweiDomain(domain, ziweiChart);

    // 1.4 铁板分析
    const tieban = analyzeTiebanDomain(domain, tiebanResult);

    // 1.5 邵子分析
    const shaozi = analyzeShaoziDomain(domain, shaoziResult);

    // 1.6 五系统一致性矩阵
    const scores = {
      qizheng: qizheng.score,
      bazi: bazi.score,
      ziwei: ziwei.score,
      tieban: tieban.score,
      shaozi: shaozi.score,
    };
    const verdicts = {
      qizheng: qizheng.verdict,
      bazi: bazi.verdict,
      ziwei: ziwei.verdict,
      tieban: tieban.verdict,
      shaozi: shaozi.verdict,
    };
    const consistencyMatrix = buildFiveSystemConsistencyMatrix(scores, verdicts);

    // 1.7 计算五系统共识
    const { agreement, confidence, conflicts } = computeFiveSystemAgreement(scores);
    const consensus = buildFiveSystemConsensus(
      domain,
      qizheng,
      bazi,
      ziwei,
      tieban,
      shaozi,
      agreement,
    );

    domains.push({
      domain,
      qizheng,
      bazi,
      ziwei,
      tieban,
      shaozi,
      agreement,
      consensus,
      conflicts,
      confidence,
      consistencyMatrix,
    });
  }

  // 2. 整体一致性计算
  const domainScores = domains.map(d => d.confidence);
  const overallAgreement = domainScores.length > 0
    ? domainScores.reduce((a, b) => a + b, 0) / domainScores.length
    : 0;

  // 3. 最强/最弱领域
  const sortedDomains = [...domains].sort((a, b) => b.confidence - a.confidence);
  const strongestDomain = sortedDomains[0]?.domain || "无";
  const weakestDomain = sortedDomains[sortedDomains.length - 1]?.domain || "无";

  // 4. 总结
  const highConfDomains = domains.filter(d => d.confidence >= 0.7).length;
  const conflictDomains = domains.filter(d => d.agreement === "conflict").length;
  const summary = `五系统交叉验证覆盖 ${domains.length} 个领域：高度一致 ${highConfDomains} 个，存在冲突 ${conflictDomains} 个。整体一致性 ${(overallAgreement * 100).toFixed(0)}%。`;

  // 5. 铁板/邵子交叉引用（保留原有逻辑）
  const tiebanBaziCrossRef = buildTiebanBaziCrossRef(tiebanResult, baziChart, gender);
  const shaoziBaziCrossRef = buildShaoziBaziCrossRef(shaoziResult, baziChart, gender);

  return {
    domains,
    overallAgreement: Math.round(overallAgreement * 100) / 100,
    strongestDomain,
    weakestDomain,
    summary,
    tiebanBaziCrossRef,
    shaoziBaziCrossRef,
    tiebanShaoziJiaze: baziChart
      ? calculateTiebanShaoziJiazeFromBazi(baziChart)
      : undefined,
  };
}

// ============================================================
// R8：全系统两两交叉验证（7系统 × 21对）
// ============================================================

export interface SystemPairValidation {
  a: string;                 // 系统A
  b: string;                 // 系统B
  /** 一致性 0-1；双方无足够共有数据时为 null（标记“待数据”而非假分） */
  agreement: number | null;
  level: "strong" | "moderate" | "weak" | "conflict" | "nodata";
  evidence: string[];        // 证据链
  conflicts: string[];       // 冲突项
}

export interface FullCrossValidationReport {
  pairs: SystemPairValidation[];
  /** 非 nodata 对的总体一致性 */
  overallAgreement: number | null;
  summary: string;
}

/** 参与两两交叉验证的 7 系统（顺序固定，保证 21 对输出稳定） */
const R8_SYSTEMS: { key: string; label: string }[] = [
  { key: "bazi", label: "八字" },
  { key: "ziwei", label: "紫微" },
  { key: "huangji", label: "皇极" },
  { key: "tieban", label: "铁板" },
  { key: "shaozi", label: "邵子" },
  { key: "dading", label: "大定" },
  { key: "qizheng", label: "七政" },
];

/** 条文领域关键词（用于领域命中重叠率） */
const R8_DOMAIN_KW: [RegExp, string][] = [
  [/财|禄|富/, "财"], [/官|职|权|升|业/, "官"], [/婚|姻|缘|配|妻/, "婚"],
  [/病|疾|寿|安/, "病"], [/迁|移|行|旅/, "迁"], [/学|考|名/, "学"],
];

/** 从年度分析序列提取某系统逐年评分与条文（无数据年份返回 null） */
function extractSystemSeries(years: YearlyAnalysis[], key: string): { year: number; score: number | null; clause: string | null }[] {
  return years.map((y) => {
    switch (key) {
      case "bazi": return { year: y.year, score: y.baziScore, clause: null };
      case "ziwei": return { year: y.year, score: y.ziweiScore, clause: null };
      case "huangji": return { year: y.year, score: y.huangjiScore, clause: null };
      case "tieban": return { year: y.year, score: y.tiebanScore ?? null, clause: y.tiebanClause ?? null };
      case "shaozi": return { year: y.year, score: y.shaoziScore ?? null, clause: y.shaoziClause ?? null };
      case "dading": return { year: y.year, score: y.dadingScore ?? null, clause: y.dadingLevel ? `大定${y.dadingLevel}` : null };
      case "qizheng": return { year: y.year, score: y.qizhengScore ?? null, clause: y.qizhengNotes ?? null };
      default: return { year: y.year, score: null, clause: null };
    }
  });
}

/** Pearson 相关系数（样本 <3 返回 null） */
function pearsonR(xs: number[], ys: number[]): number | null {
  const n = xs.length;
  if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, dx = 0, dy = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    dx += (xs[i] - mx) ** 2;
    dy += (ys[i] - my) ** 2;
  }
  if (dx === 0 || dy === 0) return null;
  return num / Math.sqrt(dx * dy);
}

/** 评分方向：>=60 吉 / <40 凶 / 其余中性 */
const r8Dir = (s: number) => (s >= 60 ? 1 : s < 40 ? -1 : 0);

/** 转折年份（相邻年差 >15） */
function turningYears(series: { year: number; score: number | null }[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < series.length; i++) {
    const a = series[i - 1].score, b = series[i].score;
    if (a != null && b != null && Math.abs(b - a) > 15) out.push(series[i].year);
  }
  return out;
}

/** 条文领域一致性（仅统计双方均有条文的年份） */
function clauseDomainAgreement(pa: { clause: string | null }[], pb: { clause: string | null }[]): { agree: number; total: number } {
  let agree = 0, total = 0;
  const n = Math.min(pa.length, pb.length);
  for (let i = 0; i < n; i++) {
    const ca = pa[i].clause, cb = pb[i].clause;
    if (!ca || !cb) continue;
    const da = R8_DOMAIN_KW.find(([re]) => re.test(ca))?.[1];
    const db = R8_DOMAIN_KW.find(([re]) => re.test(cb))?.[1];
    if (da && db) {
      total++;
      if (da === db) agree++;
    }
  }
  return { agree, total };
}

/**
 * 构建 7 系统两两（21 对）交叉验证报告（R8）。
 * 证据来源：近 20 年流年评分相关系数、方向一致率、关键转折年重合度、条文领域重叠率。
 * 数据不足的系统对标记 nodata（agreement=null），不参与总体一致性。
 */
export function buildFullCrossValidation(report: Partial<FullXMSYReport>): FullCrossValidationReport {
  const yearly = report.lifecycleReport?.yearlyAnalyses ?? [];
  const recent = yearly.slice(-20);

  const pairs: SystemPairValidation[] = [];

  for (let i = 0; i < R8_SYSTEMS.length; i++) {
    for (let j = i + 1; j < R8_SYSTEMS.length; j++) {
      const a = R8_SYSTEMS[i], b = R8_SYSTEMS[j];
      const sa = extractSystemSeries(recent, a.key);
      const sb = extractSystemSeries(recent, b.key);

      const common: { x: number; y: number; year: number }[] = [];
      for (let k = 0; k < recent.length; k++) {
        if (sa[k].score != null && sb[k].score != null) {
          common.push({ x: sa[k].score!, y: sb[k].score!, year: recent[k].year });
        }
      }

      if (common.length < 3) {
        pairs.push({
          a: a.label, b: b.label, agreement: null, level: "nodata",
          evidence: [`共有数据年份不足 3 年（${common.length} 年），暂无法评估`],
          conflicts: [],
        });
        continue;
      }

      const xs = common.map((c) => c.x);
      const ys = common.map((c) => c.y);
      const r = pearsonR(xs, ys);
      const rNorm = r == null ? 0.5 : (r + 1) / 2;

      // 方向一致率（双方均为非中性的年份）
      const dirSame = common.filter((c) => r8Dir(c.x) !== 0 && r8Dir(c.y) !== 0 && r8Dir(c.x) === r8Dir(c.y)).length;
      const dirTotal = common.filter((c) => r8Dir(c.x) !== 0 && r8Dir(c.y) !== 0).length;
      const dirAgree = dirTotal > 0 ? dirSame / dirTotal : 0.5;

      // 转折年重合度
      const ta = turningYears(sa), tb = turningYears(sb);
      const turnCommon = ta.filter((y) => tb.includes(y)).length;
      const turnUnion = new Set([...ta, ...tb]).size;
      const turnOverlap = turnUnion > 0 ? turnCommon / turnUnion : 0.5;

      // 条文领域重叠率
      const dom = clauseDomainAgreement(sa, sb);
      const domAgree = dom.total > 0 ? dom.agree / dom.total : 0.5;

      const evidence: string[] = [];
      const conflicts: string[] = [];

      evidence.push(r != null
        ? `${a.label}×${b.label} 流年评分相关系数 r=${r.toFixed(2)}（近 ${common.length} 年）`
        : `${a.label}×${b.label} 相关系数无法计算（样本不足）`);
      if (dirTotal > 0) evidence.push(`方向一致 ${dirSame}/${dirTotal} 年（${Math.round(dirAgree * 100)}%）`);
      if (turnUnion > 0) {
        const shared = [...new Set(ta.filter((y) => tb.includes(y)))];
        evidence.push(`关键转折年重合 ${turnCommon}/${turnUnion}（${shared.length > 0 ? shared.join("、") : "无共同转折"}）`);
      }
      if (dom.total > 0) evidence.push(`条文领域一致 ${dom.agree}/${dom.total} 年`);

      if (r != null && r < -0.3) conflicts.push(`相关系数 ${r.toFixed(2)} 为负相关，两系统方向倾向相反`);
      if (dirTotal >= 5 && dirAgree < 0.4) conflicts.push(`方向一致率仅 ${Math.round(dirAgree * 100)}%，多数据年吉凶相左`);
      if (ta.length >= 2 && tb.length >= 2 && turnCommon === 0) conflicts.push(`双方各有 ≥2 处转折但无一年重合`);

      const agreement = Math.round(Math.max(0, Math.min(1, 0.25 * rNorm + 0.35 * dirAgree + 0.2 * turnOverlap + 0.2 * domAgree)) * 100) / 100;
      const level: SystemPairValidation["level"] = agreement >= 0.7 ? "strong" : agreement >= 0.55 ? "moderate" : agreement >= 0.4 ? "weak" : "conflict";

      pairs.push({ a: a.label, b: b.label, agreement, level, evidence, conflicts });
    }
  }

  const rated = pairs.filter((p) => p.agreement != null);
  const overallAgreement = rated.length > 0
    ? Math.round((rated.reduce((s, p) => s + (p.agreement ?? 0), 0) / rated.length) * 100) / 100
    : null;
  const strongCount = rated.filter((p) => p.level === "strong").length;
  const conflictCount = rated.filter((p) => p.level === "conflict").length;
  const nodataCount = pairs.length - rated.length;
  const summary = `七系统两两交叉验证共 ${pairs.length} 对：强一致 ${strongCount} 对、冲突 ${conflictCount} 对、数据不足 ${nodataCount} 对。总体一致性 ${overallAgreement == null ? "无法评估" : `${Math.round(overallAgreement * 100)}%`}。`;

  return { pairs, overallAgreement, summary };
}
