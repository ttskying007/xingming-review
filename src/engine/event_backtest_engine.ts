/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * 
 * Event Backtest and Birth Time Calibration Engine (Bazi Edition)
 * Matches historical user events against Bazi dayun/liunian analysis
 * to verify birth hour and chart coordination precision.
 */

import type { BaziChart } from "./bazi/bazi_engine.ts";
import type { BaziScoring } from "./bazi/bazi_scoring.ts";
import type { DayunDetail } from "./bazi/bazi_dayun_detail.ts";
import { getTenGod, get60Ganzhi, ZHI_CANG_GAN } from "./bazi/bazi_engine.ts";
import type { EventMatchNode, CalibrationReport } from "./types.ts";

export interface BacktestEvent {
  year: number;
  description: string;
  /**
   * B5667（用户裁定）—— **结构化事件字段**（可选，优先于关键词识别）：
   * `category` 明确领域；`direction` 正负；`status` 已发生/计划/否定。
   * 口径：只有 `status==='occurred'`（缺省即 occurred）才参与"规则解释度"；
   * 计划/否定事件不当作已发生的验证证据（复审 CAL-01："未婚"不能变"结婚"）。
   */
  category?: EventCategory;
  direction?: 'positive' | 'negative' | 'neutral';
  status?: 'occurred' | 'planned' | 'negated';
}

// ── Local helpers ──

const TIANGAN = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛", "壬", "癸"];

const ELEMENT_MAP: Record<string, string> = {
  "甲": "木", "乙": "木", "丙": "火", "丁": "火", "戊": "土",
  "己": "土", "庚": "金", "辛": "金", "壬": "水", "癸": "水",
  "子": "水", "丑": "土", "寅": "木", "卯": "木", "辰": "土",
  "巳": "火", "午": "火", "未": "土", "申": "金", "酉": "金",
  "戌": "土", "亥": "水"
};

/** 地支六冲 */
const DIZHI_CHONG: Record<string, string> = {
  '子': '午', '午': '子', '丑': '未', '未': '丑',
  '寅': '申', '申': '寅', '卯': '酉', '酉': '卯',
  '辰': '戌', '戌': '辰', '巳': '亥', '亥': '巳',
};

/** 地支六合 */
const DIZHI_HE: Record<string, string> = {
  '子': '丑', '丑': '子', '寅': '亥', '卯': '戌',
  '辰': '酉', '巳': '申', '午': '未', '未': '午',
  '申': '巳', '酉': '辰', '戌': '卯', '亥': '寅',
};

/** 获取指定年份的天干 */
function getYearGan(year: number): string {
  return TIANGAN[((year - 4) % 10 + 10) % 10];
}

/** 获取指定年份的地支 */
function getYearZhi(year: number): string {
  const DIZHI = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];
  return DIZHI[((year - 4) % 12 + 12) % 12];
}

/** 获取流年十神（流年天干相对日主的十神） */
function getLiunianShishen(dayGan: string, year: number): string {
  const yearGan = getYearGan(year);
  return getTenGod(dayGan, yearGan);
}

/** 获取流年地支藏干主气十神 */
function getLiunianDizhiShishen(dayGan: string, year: number): string {
  const yearZhi = getYearZhi(year);
  const cangs = ZHI_CANG_GAN[yearZhi] || [];
  const mainCang = cangs[0] || '';
  return mainCang ? getTenGod(dayGan, mainCang) : '';
}

/**
 * B5661（复审 CAL-01）—— **事件叙述分类单一入口**。
 *
 * 原实现的问题（复审已复现）：
 *  - `isChild` 用 `/生|产|子|育|孕|胎|儿/` —— **"生病"命中"生"** ⇒ 走子女分支，健康事件被解释成"子女宫暗照"；
 *  - 分支顺序 婚→胎停→子女→事业→财→健康，健康永远轮不到；
 *  - 未识别事件也走"常规命题"并得 25 分 ⇒ **无法编码也被惩罚**。
 * 现口径：先健康（病/医/伤/灾），子女只认"生+子/女/儿/育"或明确词；识别不了 → `unknown`，不参与解释分。
 */
export type EventCategory =
  | 'marriage' | 'pregnancyLoss' | 'child' | 'career' | 'wealth' | 'health' | 'unknown';

export function classifyEventDescription(desc: string): EventCategory {
  const d = String(desc ?? '');
  if (!d.trim()) return 'unknown';
  if (/婚|娶|嫁|妻|夫|合婚|相亲|离婚/.test(d)) return 'marriage';
  if (/胎停|流产|生化|滑胎|小产/.test(d)) return 'pregnancyLoss';
  // 健康优先于子女：先挡住"生病/住院/手术/受伤/灾难"
  if (/生病|疾病|患病|重病|住院|手术|开刀|受伤|车祸|灾|病|医/.test(d)) return 'health';
  if (/生[子女儿育]|生育|怀孕|孕期|产子|产女|分娩|添丁|添孙|喜得贵子|抱孙|生小孩|有了孩子/.test(d)) return 'child';
  if (/职|升|官|创业|工作|提拔|入伙|离职|失业|跳槽/.test(d)) return 'career';
  if (/财|富|买房|购车|拆迁|得宝|投资|生意|亏损|盈利/.test(d)) return 'wealth';
  return 'unknown';
}

/** 在dayunDetails中找到指定年份对应的大运 */
function findDayunForYear(dayunDetails: DayunDetail[] | undefined, year: number, birthYear: number): DayunDetail | undefined {
  if (!dayunDetails) return undefined;
  const age = year - birthYear;
  return dayunDetails.find(d => age >= d.startAge && age <= d.endAge);
}

/** 在dayunDetails中找到指定年份的流年概要 */
function findYearlyOverview(dayunDetails: DayunDetail[] | undefined, year: number): { age: number; year: number; liunianGanZhi: string; score: number; summary: string } | undefined {
  if (!dayunDetails) return undefined;
  for (const d of dayunDetails) {
    const match = d.yearlyOverview?.find(y => y.year === year);
    if (match) return match;
  }
  return undefined;
}

/** 检查流年地支与日支的关系（冲/合） */
function checkDayBranchRelation(dayZhi: string, year: number): string[] {
  const yearZhi = getYearZhi(year);
  const relations: string[] = [];
  if (DIZHI_CHONG[dayZhi] === yearZhi) relations.push('冲');
  if (DIZHI_HE[dayZhi] === yearZhi) relations.push('合');
  return relations;
}

/**
 * Conduct high-precision calibration analysis using known events and the computed Bazi chart.
 */
export function runEventBacktestCalibration(
  baziChart: BaziChart,
  baziScoring: BaziScoring,
  historicalEvents: BacktestEvent[],
  birthYear: number
): CalibrationReport {
  const matchNodes: EventMatchNode[] = [];
  
  if (!historicalEvents || historicalEvents.length === 0) {
    return {
      overallAccuracy: null,
      calibrationFactor: 1.0,
      timeLockRating: "基本拟合",
      rectificationCritique: "未提交个人重大生平经历，大事回测校验度无法进行精度测算。系统已默认采用标准八字排盘演算。",
      matchNodes: []
    };
  }

  const dayGan = baziChart.day.gan;
  const dayZhi = baziChart.day.zhi;
  const dayunDetails = baziScoring.dayunDetails;

  let totalScore = 0;
  
  for (const event of historicalEvents) {
    const eYear = event.year;
    const desc = event.description;
    
    // Find active dayun for this year
    const dayun = findDayunForYear(dayunDetails, eYear, birthYear);
    const yearlyOverview = findYearlyOverview(dayunDetails, eYear);
    
    // Liunian ten-gods
    const liunianShishen = getLiunianShishen(dayGan, eYear);
    const liunianDizhiShishen = getLiunianDizhiShishen(dayGan, eYear);
    
    // Day branch relation with year branch
    const dayBranchRelations = checkDayBranchRelation(dayZhi, eYear);
    const hasDayBranchChong = dayBranchRelations.includes('冲');
    const hasDayBranchHe = dayBranchRelations.includes('合');
    
    let evidenceCount = 0;
    const reasoning: string[] = [];
    let matchedPred = "流年运势平缓过渡";
    let advice = "";

    // B5661：统一分类（健康先于子女；未识别 → unknown，不惩罚）
    const category = event.category && event.category !== 'unknown'
      ? event.category
      : classifyEventDescription(desc);
    const status = event.status ?? 'occurred';
    const direction = event.direction ?? 'neutral';
    const isMarriage = category === 'marriage';
    const isPregnancyLoss = category === 'pregnancyLoss';
    const isChild = category === 'child';
    const isCareer = category === 'career';
    const isWealth = category === 'wealth';
    const isHealth = category === 'health';

    // 0. 未识别 / 计划 / 否定：不编造解释、不参与均分（复审 CAL-01 + B5667）
    if (status !== 'occurred') {
      reasoning.push(`【${status === 'negated' ? '否定' : '计划'}事件】不作为已发生的验证证据（不参与解释分）。`);
      matchedPred = status === 'negated' ? '否定事件（不参与解释分）' : '计划事件（不参与解释分）';
      advice = "该条描述的是未发生/计划中的事，不能用来验证已发生的应期。";
    } else if (category === 'unknown') {
      reasoning.push("【未识别】叙述中没有可匹配的事件类别（婚/育/病/职/财），本事件不参与解释分计算。");
      matchedPred = "未识别的事件类型（不参与解释分）";
      advice = "请补充更具体的事件类型或按类别录入；未编码不会被当作“运势不验”。";
    }
    // 1. Marriage Event Validation
    else if (isMarriage) {
      // 婚姻看财星(男)/官杀(女)流年，日支冲合引动
      const isMarriageShishen =
        liunianShishen === '正财' || liunianShishen === '偏财' ||
        liunianShishen === '正官' || liunianShishen === '七杀';
      if (isMarriageShishen) {
        evidenceCount++;
        reasoning.push(`【流年十神】流年天干十神为${liunianShishen}，引动婚姻主星。`);
      }
      
      // 日支冲合为婚姻应期标志
      if (hasDayBranchChong || hasDayBranchHe) {
        evidenceCount++;
        reasoning.push(`【日支引动】流年地支${dayBranchRelations.join('/')}日支 [${dayZhi}]，婚姻宫被触动。`);
      }
      
      // 大运评分及十神辅助
      if (dayun && (dayun.score >= 55 || dayun.dayunShishen === '正财' || dayun.dayunShishen === '正官' || dayun.dayunShishen === '偏财')) {
        evidenceCount++;
        reasoning.push(`【大运配合】大运 [${dayun.dayunGanZhi}]（${dayun.dayunShishen}）评分${dayun.score}，婚运信号明确。`);
      }
      
      if (evidenceCount === 3) {
        matchedPred = "大运流年十神引合，日支冲合双会";
        advice = "生时较为可靠，流年与八字架构有较强吻合。";
      } else if (evidenceCount === 2) {
        matchedPred = "行运至婚姻宫垣 / 财官星动";
        advice = "时分偏差极小，大运姻缘气场契合。";
      } else if (evidenceCount === 1) {
        matchedPred = "岁运干支带合点缀";
        advice = "原局与大运响应微弱，婚姻引动信号偏弱，时辰可能存在稍许偏角。";
      } else {
        matchedPred = "姻缘引动信号空缺";
        advice = "八字大局无财官引动，此年婚运缺乏命理依据，建议验证时辰。";
      }
    }
    // 1.5. Pregnancy Loss Validation (胎停/流产/生化)
    else if (isPregnancyLoss) {
      // 胎停看食伤受克/七杀伤官等凶星流年
      const hasNatalRisk =
        liunianShishen === '七杀' || liunianShishen === '伤官' ||
        liunianDizhiShishen === '七杀' || liunianDizhiShishen === '伤官';
      if (hasNatalRisk) {
        evidenceCount++;
        reasoning.push(`【流年十神】流年${liunianShishen}/${liunianDizhiShishen}透出，胎元受克之象。`);
      }
      
      // 大运处于忌神运或凶煞运
      if (dayun && (dayun.yongshenMatch === '忌' || dayun.yongshenMatch === '仇' || dayun.score < 40)) {
        evidenceCount++;
        reasoning.push(`【大限限运】大运 [${dayun.dayunGanZhi}]（用神：${dayun.yongshenMatch}，评分${dayun.score}）不利胎气。`);
      }
      
      // 日支冲或流年地支冲日支
      if (hasDayBranchChong) {
        evidenceCount++;
        reasoning.push("【流年应期】流年地支冲日支，触动胎元受损之应期。");
      }
      
      if (evidenceCount >= 2) {
        matchedPred = "大运忌神当令，流年刑冲引动胎气受损";
        advice = "时辰吻合，流年损胎生化之期与命理演进高度相符。";
      } else if (evidenceCount === 1) {
        matchedPred = "岁限微弱刑克子女宫";
        advice = "胎元有小阻，时辰可能略有偏移。";
      } else {
        matchedPred = "未见明显损胎信号";
        advice = "胎停生化事件缺乏八字证据，需复核生辰。";
      }
    }
    // 2. Childbirth Event Validation
    else if (isChild) {
      // 子女看食伤(女)/官杀(男)流年
      const isChildShishen =
        liunianShishen === '食神' || liunianShishen === '伤官' ||
        liunianDizhiShishen === '食神' || liunianDizhiShishen === '伤官' ||
        liunianShishen === '正官' || liunianShishen === '七杀';
      if (isChildShishen) {
        evidenceCount++;
        reasoning.push(`【流年十神】流年天干十神${liunianShishen}，引动子女主星。`);
      }
      
      // 大运利于子息
      if (dayun && (dayun.score >= 55 || dayun.dayunShishen === '食神' || dayun.dayunShishen === '伤官')) {
        evidenceCount++;
        reasoning.push(`【大限限运】大运 [${dayun.dayunGanZhi}]（${dayun.dayunShishen}，评分${dayun.score}）利子息。`);
      }
      
      // 日支有合或时柱被引动
      if (hasDayBranchHe || DIZHI_HE[baziChart.hour.zhi] === getYearZhi(eYear)) {
        evidenceCount++;
        reasoning.push("【流年应期】日支/时柱被流年六合引动，子息宫触发。");
      }

      if (evidenceCount === 3) {
        matchedPred = "子女星流年透干，大运配合，宫位引动";
        advice = "时辰极其吻合，子息生孕点完美合流。";
      } else if (evidenceCount === 2) {
        matchedPred = "食伤/官杀引发生息印照";
        advice = "求子窗口明确，大运与年岁配合紧密。";
      } else if (evidenceCount === 1) {
        matchedPred = "岁限微弱暗照子女宫";
        advice = "子孕之相极微，防阻碍，时分可能因真太阳时偏移几分钟。";
      } else {
        matchedPred = "息曜受阻，不显生息迹象";
        advice = "子女宫受克，生息信号缺失，请复核生辰。";
      }
    }
    // 3. Career Event Validation
    else if (isCareer) {
      // 事业看官杀/印星流年
      const isCareerShishen =
        liunianShishen === '正官' || liunianShishen === '七杀' ||
        liunianShishen === '正印' || liunianShishen === '偏印';
      if (isCareerShishen) {
        evidenceCount++;
        reasoning.push(`【流年十神】流年天干十神${liunianShishen}，引动事业主星。`);
      }
      
      // 大运评分高或十神利事业
      if (dayun && (dayun.score >= 60 || dayun.dayunShishen === '正官' || dayun.dayunShishen === '正印' || dayun.yongshenMatch === '喜')) {
        evidenceCount++;
        reasoning.push(`【大限限运】大运 [${dayun.dayunGanZhi}]（${dayun.dayunShishen}，用神：${dayun.yongshenMatch}，评分${dayun.score}）利事业。`);
      }
      
      // 流年综合评分
      if (yearlyOverview && yearlyOverview.score >= 60) {
        evidenceCount++;
        reasoning.push(`【流年评分】流年 [${yearlyOverview.liunianGanZhi}] 评分${yearlyOverview.score}，运势走高。`);
      }

      if (evidenceCount === 3) {
        matchedPred = "大限行临官禄主星，乾元吉昌之象";
        advice = "变动与升降切合得相对紧密。";
      } else if (evidenceCount === 2) {
        matchedPred = "官印临垣，事业行运震荡引动";
        advice = "流年契合事业向上的转折点。";
      } else if (evidenceCount === 1) {
        matchedPred = "常规性流岁平调";
        advice = "缺乏官印吉曜加持，时有变故，可能是时辰真太阳时存在些许偏差。";
      } else {
        matchedPred = "官禄衰伏，行运无吉神";
        advice = "不应有良机大变，怀疑登记时限与实际气场有差。";
      }
    }
    // 4. Wealth Event Validation
    else if (isWealth) {
      // 财富看财星/食伤流年
      const isWealthShishen =
        liunianShishen === '正财' || liunianShishen === '偏财' ||
        liunianShishen === '食神' || liunianShishen === '伤官';
      if (isWealthShishen) {
        evidenceCount++;
        reasoning.push(`【流年十神】流年天干十神${liunianShishen}，引动财富主星。`);
      }
      
      // 大运处于喜用神或评分高
      if (dayun && (dayun.yongshenMatch === '喜' || dayun.score >= 60)) {
        evidenceCount++;
        reasoning.push(`【大限限运】大运 [${dayun.dayunGanZhi}]（用神：${dayun.yongshenMatch}，评分${dayun.score}）利财运。`);
      }
      
      // 流年评分
      if (yearlyOverview && yearlyOverview.score >= 55) {
        evidenceCount++;
        reasoning.push(`【流年评分】流年 [${yearlyOverview.liunianGanZhi}] 评分${yearlyOverview.score}，财气流通。`);
      }

      if (evidenceCount === 3) {
        matchedPred = "财星透干，大运喜用，流年评分走高";
        advice = "财富应劫，流年与命理架构高度契合。";
      } else if (evidenceCount === 2) {
        matchedPred = "五行得禄，财星临太岁";
        advice = "进财或置办田宅房产时间合流基本拟合。";
      } else if (evidenceCount === 1) {
        matchedPred = "散财、微弱所得流年";
        advice = "财源无根，时辰可能存在分秒偏移。";
      } else {
        matchedPred = "耗神当头，资产不增反减";
        advice = "未获财气滋养，怀疑时辰偏转失真。";
      }
    }
    // 5. Health Risk Event Validation
    else if (isHealth) {
      // 健康看七杀/伤官/劫财/偏印流年（凶神）
      const isHealthRisk =
        liunianShishen === '七杀' || liunianShishen === '伤官' ||
        liunianShishen === '劫财' || liunianShishen === '偏印' ||
        liunianDizhiShishen === '七杀' || liunianDizhiShishen === '伤官';
      if (isHealthRisk) {
        evidenceCount++;
        reasoning.push(`【流年十神】流年${liunianShishen}/${liunianDizhiShishen}透出，健康受克之象。`);
      }
      
      // 大运忌神运或评分低
      if (dayun && (dayun.yongshenMatch === '忌' || dayun.yongshenMatch === '仇' || dayun.score < 40)) {
        evidenceCount++;
        reasoning.push(`【大限限运】大运 [${dayun.dayunGanZhi}]（用神：${dayun.yongshenMatch}，评分${dayun.score}）行步跨入泄生减力之运途。`);
      }
      
      // 日支冲
      if (hasDayBranchChong) {
        evidenceCount++;
        reasoning.push("【流年应期】流年地支冲日支，身体根基动摇。");
      }

      if (evidenceCount === 3) {
        matchedPred = "忌神大运交攻，流年凶神克命";
        advice = "关口显现明显，大运冲击强，时辰秒级对正。";
      } else if (evidenceCount === 2) {
        matchedPred = "凶神微冲健康宫";
        advice = "抵抗力下滑或意外纠缠年份，应期稳妥。";
      } else if (evidenceCount === 1) {
        matchedPred = "偶发伤风小病";
        advice = "病害弱，大概率无重大损伤，建议微调排盘。";
      } else {
        matchedPred = "元神足，平顺安全";
        advice = "毫无疾厄触发，应发生辰错判。";
      }
    }
    // Default matching for general life events
    else {
      evidenceCount = 0;
      matchedPred = "岁运干支中和运转";
      reasoning.push("【常规命题】行运轨道正常更迭，未遭急突碰撞。");
      advice = "中和过度，因无特定激烈干支照临，无显著惊险。";
    }

    const encodable = status === 'occurred' && category !== 'unknown';
    let isExplained = false;
    let score = 25;
    let grade: "A" | "B" | "C" | "D" | "F" = "F";

    if (evidenceCount >= 3) {
      score = 95;
      grade = "A";
      isExplained = true;
    } else if (evidenceCount === 2) {
      score = 75;
      grade = "B";
      isExplained = true;
    } else if (evidenceCount === 1) {
      score = 45;
      grade = "C";
      isExplained = false;
    } else {
      score = 25;
      grade = "F";
      isExplained = false;
    }

    if (encodable) totalScore += score;
    matchNodes.push({
      year: eYear,
      userInputEvent: desc,
      matchedPred,
      isExplained,
      score,
      grade,
      archivalReasoning: reasoning,
      rectificationAdvice: advice,
      // B5661：显式标注"这条能不能编码"，未知事件不混进均分
      encodable,
      category,
      direction,
      status,
    } as EventMatchNode & { encodable: boolean; category: string; direction: string; status: string });
  }

  /**
   * B5661：**这个数是"规则解释分"，不是准确率**。
   * 定义 = 已编码事件的证据数量映射（0/1/2/≥3 → 25/45/75/95）的均值；
   * 不含未发生年份、不含误报，不能当命中率/预测正确率展示。
   */
  const encodableCount = matchNodes.filter((n) => (n as { encodable?: boolean }).encodable !== false).length;
  const unencodableCount = matchNodes.length - encodableCount;
  const explanationScore = encodableCount > 0 ? Math.round(totalScore / encodableCount) : null;
  const overallAccuracy = explanationScore;
  
  // Decide locks and adjustments
  let timeLockRating: "极度精准" | "基本拟合" | "存在偏差" | "强烈疑考" = "存在偏差";
  let calibrationFactor = 1.0;
  let rectificationCritique = "";

  if (explanationScore === null) {
    timeLockRating = "基本拟合";
    calibrationFactor = 1.0;
    rectificationCritique = `【大事回测：未执行】提交的 ${unencodableCount} 条经历均未能归类（婚/育/病/职/财），本系统不为无法编码的叙述打分。`;
  } else if (explanationScore >= 85) {
    timeLockRating = "极度精准";
    calibrationFactor = 1.10;
    rectificationCritique = `【大事回测：解释度较高】规则解释分 **${explanationScore}/100**（衡量十神/大运能否解释这些叙述，**不是预测准确率**）。`;
  } else if (explanationScore >= 60) {
    timeLockRating = "基本拟合";
    calibrationFactor = 1.0;
    rectificationCritique = `【大事回测：基本契合】规则解释分 **${explanationScore}/100**（不是准确率；部分应期可能受环境影响或节气边界微调）。`;
  } else if (explanationScore >= 40) {
    timeLockRating = "存在偏差";
    calibrationFactor = 0.90;
    rectificationCritique = `【大事回测：解释度偏低】规则解释分 **${explanationScore}/100**（不是准确率）。生时可能存在位移，需要更多事件或人工复核。`;
  } else {
    timeLockRating = "强烈疑考";
    calibrationFactor = 0.80;
    rectificationCritique = `【大事回测：解释度很低】规则解释分仅 **${explanationScore}/100**（不是准确率），不排除起盘时间/真太阳时引发节气断层。`;
  }

  return {
    overallAccuracy,
    explanationScore,
    scoreMeaning: 'rule-explanation',
    unencodableCount,
    calibrationFactor,
    timeLockRating,
    rectificationCritique,
    matchNodes
  };
}
