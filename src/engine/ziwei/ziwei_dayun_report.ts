/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 紫微斗数大限详批报告生成器
 *
 * 为命盘每一步大限生成完整详批报告，包括：
 * 1. 大限宫位星曜分布（主星/辅星/煞星）
 * 2. 大限四化（宫干飞星落宫）
 * 3. 大限与本命宫位关系（重叠/飞星效应）
 * 4. 十年逐年概要（流年宫位+评分+摘要）
 * 5. 大限综合评分与领域断语（事业/财运/婚姻/健康）
 */

import type { ZiweiChart, ZiweiPalace } from "./ziwei_engine.ts";
import { getPalaceByName } from "./ziwei_engine.ts";
import { getSanFangSiZheng, PALACE_NAMES, TIANGAN } from "./ziwei_palace_config.ts";
import {
  calcDaxianFlyingStar,
  getPalaceGan,
  getSihuaFromGan,
} from "./ziwei_flying_star.ts";
import {
  calcLiunianMingGong,
} from "./ziwei_transit.ts";
import {
  TIANGAN_INDEX,
  DIZHI_INDEX,
  BRIGHTNESS_TABLE,
  BRIGHTNESS_SCORES,
} from "./ziwei_stars.ts";
import { resolveBirthGanzhi } from "./ziwei_birth_ganzhi.ts";

// ============================================================================
// 地支数组常量
// ============================================================================
const DIZHI_ARR = ["子", "丑", "寅", "卯", "辰", "巳", "午", "未", "申", "酉", "戌", "亥"];

// 天干四化中化忌星查找表（用于关键年凶年检测）

// ============================================================================
// 煞星集合（用于关键年凶年检测）
// ============================================================================
const SHA_STARS_SET = new Set(["擎羊", "陀罗", "火星", "铃星", "地空", "地劫"]);
const MAIN_STARS_SET = new Set([
  "紫微", "天机", "太阳", "武曲", "天同", "廉贞",
  "天府", "太阴", "贪狼", "巨门", "天相", "天梁", "七杀", "破军",
]);

// ============================================================================
// 接口定义
// ============================================================================

/** 大限四化落宫信息 */
export interface DayunSihua {
  /** 化禄落宫名称 */
  huaLu: string;
  /** 化权落宫名称 */
  huaQuan: string;
  /** 化科落宫名称 */
  huaKe: string;
  /** 化忌落宫名称 */
  huaJi: string;
}

/** 宫位条目（含四化落星） */
interface SihuaPalaceEntry {
  star: string;
  palace: number;
  palaceName: string;
}

/** 大限与本命关系 */
export interface NatalInteraction {
  /** 大限宫位与本命宫位的对应关系描述 */
  overlap: string;
  /** 大限飞星对本命的影响描述 */
  flyingEffects: string;
}

/** 流年逐年概要 */
export interface YearlyOverviewEntry {
  /** 虚岁年龄 */
  age: number;
  /** 公历年份（近似） */
  year: number;
  /** 流年命宫对应事项宫名 */
  liunianPalace: string;
  /** 流年综合评分 0-100 */
  liunianScore: number;
  /** 一句话概要 */
  summary: string;
}

/** 领域断语 */
export interface DayunDomains {
  /** 事业运势断语 */
  career: string;
  /** 财运断语 */
  wealth: string;
  /** 婚姻感情断语 */
  marriage: string;
  /** 健康断语 */
  health: string;
}

/** 煞星组合检测结果 */
export interface ShaCombinationResult {
  /** 组合名称 */
  name: string;
  /** 组合类型：夹宫或同宫 */
  type: "夹" | "同宫";
  /** 涉及星曜 */
  stars: string[];
  /** 专项分析文本 */
  analysis: string;
}

/** 宫位比对结果 */
export interface PalaceComparisonResult {
  /** 大限宫名 */
  daxianPalaceName: string;
  /** 本命宫名（大限宫位落入的本命宫） */
  natalPalaceName: string;
  /** 比对分析文本 */
  analysis: string;
}

/** 重点流年深度分析 */
export interface YearDetail {
  /** 虚岁年龄 */
  age: number;
  /** 公历年份 */
  year: number;
  /** 流年评分 */
  score: number;
  /** 流年命宫星曜 */
  stars: string[];
  /** 流年四化 */
  sihua: string[];
  /** 三方四正宫位 */
  sanfangStars: string[];
  /** 深度分析文本 */
  analysis: string;
}

/** 专项主题断语 */
export interface ThematicReading {
  /** 主题名称 */
  theme: string;
  /** 触发星曜 */
  triggerStars: string[];
  /** 触发宫位 */
  triggerPalace: string;
  /** 断语文本 */
  reading: string;
}

/** 流年重要宫位分析条目 */
export interface LiunianKeyPalace {
  /** 事项宫名（命宫/财帛/官禄/夫妻） */
  palaceName: string;
  /** 宫位索引 */
  palaceIdx: number;
  /** 流年该宫位星曜 */
  stars: string[];
  /** 流年四化影响该宫位 */
  sihuaEffects: string[];
  /** 评分 0-100 */
  score: number;
  /** 评语 */
  comment: string;
}

/** 流年详细分析条目 */
export interface LiunianDetailEntry {
  /** 虚岁年龄 */
  age: number;
  /** 公历年份（近似） */
  year: number;
  /** 流年天干 */
  liunianGan: string;
  /** 流年地支 */
  liunianZhi: string;
  /** 流年命宫索引 */
  liunianMingGongIdx: number;
  /** 流年命宫对应事项宫名 */
  liunianPalaceName: string;
  /** 流年四化（天干引发） */
  liunianSihua: {
    lu: string;
    quan: string;
    ke: string;
    ji: string;
  };
  /** 流年重要宫位分析 */
  keyPalaces: LiunianKeyPalace[];
  /** 流年综合评分 0-100 */
  score: number;
  /** 流年吉凶等级 */
  level: string;
  /** 流年分析文本 */
  analysis: string;
  /** 关键年标注 */
  keyYearTags: string[];
}

/** 大限格局评价结果 */
export interface DayunPatternEval {
  /** 格局名称 */
  name: string;
  /** 是否成格 */
  formed: boolean;
  /** 涉及星曜 */
  stars: string[];
  /** 吉凶 */
  auspicious: "auspicious" | "neutral" | "inauspicious";
  /** 评价文本 */
  evaluation: string;
}

/** 大限各宫位星曜变化条目 */
export interface DayunPalaceStarChange {
  /** 事项宫名 */
  palaceName: string;
  /** 宫位索引 */
  palaceIdx: number;
  /** 大限视角下该宫位主星 */
  mainStars: string[];
  /** 大限视角下该宫位辅星 */
  auxStars: string[];
  /** 大限视角下该宫位煞星 */
  shaStars: string[];
  /** 大限四化影响（落入该宫的四化） */
  sihuaEffects: string[];
  /** 星曜变化评价 */
  comment: string;
}

/** 大限详批报告 */
export interface ZiweiDayunReport {
  /** 大限对应事项宫名 */
  daxianPalace: string;
  /** 大限地支 */
  daxianBranch: string;
  /** 起始虚岁 */
  startAge: number;
  /** 结束虚岁 */
  endAge: number;
  /** 大限主星 */
  majorStars: string[];
  /** 大限辅星 */
  auxiliaryStars: string[];
  /** 大限煞星 */
  evilStars: string[];
  /** 大限四化落宫 */
  daxianSihua: DayunSihua;
  /** 与原局关系 */
  interactionWithNatal: NatalInteraction;
  /** 十年逐年概要 */
  yearlyOverview: YearlyOverviewEntry[];
  /** 大限综合评分 0-100 */
  score: number;
  /** 大限总结 */
  summary: string;
  /** 四领域断语 */
  domains: DayunDomains;
  /** 煞星组合模式 */
  shaCombinations?: ShaCombinationResult[];
  /** 大限与本命十二宫比对 */
  palaceComparison?: PalaceComparisonResult[];
  /** 重点流年深度分析 */
  keyYears?: { best: YearDetail; worst: YearDetail };
  /** 专项主题断语 */
  thematicReadings?: ThematicReading[];
  /** 流年详细分析（含四化、重要宫位、关键年标注） */
  liunianDetails?: LiunianDetailEntry[];
  /** B3961：出生年干支无法解析 ⇒ 逐流年明细未产出（不是“没有流年”），供面板如实提示 */
  liunianUnresolved?: boolean;
  /** 大限格局评价 */
  patternEvaluation?: DayunPatternEval[];
  /** 大限各宫位星曜变化 */
  palaceStarChanges?: DayunPalaceStarChange[];
}

// ============================================================================
// 辅助函数
// ============================================================================

/** 取模运算 */
function mod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/** 获取流年天干地支（根据出生年干支和虚岁推算） */
/** 流年干支：虚岁 1 = 出生年干支（B1013 起为**唯一实现**，enhanced 层改为引用本函数） */
export function getLiunianGanZhi(birthYearGan: string, birthYearZhi: string, age: number): { gan: string; zhi: string } {
  // B3961：出生年干支未解析（不在表内）⇒ 返回空串，**不再 `?? 0` 展成甲子顺推整段流年**
  // （B3918：解析失败返回"该类型的合法成员"是最彻底的伪造）。调用方用 isLiunianGanzhiResolved 先判。
  const birthGanIdx = TIANGAN_INDEX[birthYearGan];
  const birthZhiIdx = DIZHI_INDEX[birthYearZhi];
  if (birthGanIdx === undefined || birthZhiIdx === undefined) return { gan: '', zhi: '' };
  // 虚岁1 = 出生年干支（虚岁偏移：age - 1）
  const ganIdx = mod(birthGanIdx + age - 1, 10);
  const zhiIdx = mod(birthZhiIdx + age - 1, 12);
  return { gan: TIANGAN[ganIdx], zhi: DIZHI_ARR[zhiIdx] };
}

/** B3961：出生年干支是否可解析（调用方在逐流年循环前判一次，避免拿空串继续算） */
export function isLiunianGanzhiResolved(birthYearGan: string, birthYearZhi: string): boolean {
  return TIANGAN_INDEX[birthYearGan] !== undefined && DIZHI_INDEX[birthYearZhi] !== undefined;
}

/** 提取宫位中的主星列表 */
function getMajorStars(palace: ZiweiPalace): string[] {
  return palace.mainStars.filter(s => MAIN_STARS_SET.has(s));
}

/** 提取宫位中的辅星列表 */
function getAuxiliaryStars(palace: ZiweiPalace): string[] {
  return palace.auxStars.filter(s => !SHA_STARS_SET.has(s));
}

/** 提取宫位中的煞星列表 */
function getEvilStars(palace: ZiweiPalace): string[] {
  return palace.shaStars.filter(s => SHA_STARS_SET.has(s));
}

/** 获取星曜亮度得分（简单映射） */
/** 星曜亮度得分（B1017 起为**唯一实现**；dayun_enhanced 改为引用本函数） */
export function getStarBrightnessScore(starName: string, palaceIdx: number): number {
  const table = BRIGHTNESS_TABLE[starName];
  if (!table) return 0;
  // B3993：星位亮度缺项不再兜「平」（平=40 分：未知亮度会被当成“中性偏好”计分）
  // 取 0 表示**不计该项**；调用方（大限评分）对 0 是“无加分”语义，且 BRI 缺项本身应被表自证锁盯住。
  const brightness = table[palaceIdx];
  if (!brightness) return 0;
  return BRIGHTNESS_SCORES[brightness] ?? 0;
}

/**
 * 计算大限综合评分
 * 基于：主星亮度 + 辅星加分 + 煞星扣分 + 四化影响
 */
function calcDayunScore(
  palace: ZiweiPalace,
  sanfangPalaces: ZiweiPalace[],
  sihuaPalaceMap: Record<string, SihuaPalaceEntry>,
  mingGongIdx: number,
): number {
  let score = 50; // 基准分

  // 主星亮度加分——B2554 勘误：亮度表按「星×星所在宫地支」索引，
  // 旧实现三方会照主星一律用大限命宫索引查表（26/12 限错位），
  // 现改为逐宫取所在宫 index 查亮度（与 calcLiunianScore / 
  // analyzeLiunianKeyPalaces 同口径；星不重复落宫无需去重）。
  for (const p of [palace, ...sanfangPalaces]) {
    for (const star of p.mainStars) {
      const bs = getStarBrightnessScore(star, p.index);
      if (bs > 0) score += Math.min(bs * 1.5, 12);
    }
  }

  // 辅星加分
  const allAux = [...palace.auxStars, ...sanfangPalaces.flatMap(p => p.auxStars)];
  const auxBonus = new Set(allAux).size * 2;
  score += Math.min(auxBonus, 15);

  // 煞星扣分
  const allSha = [...palace.shaStars, ...sanfangPalaces.flatMap(p => p.shaStars)];
  score -= new Set(allSha).size * 5;

  // 四化影响
  const huaLuPalace = sihuaPalaceMap["化禄"]?.palace;
  const huaQuanPalace = sihuaPalaceMap["化权"]?.palace;
  const huaKePalace = sihuaPalaceMap["化科"]?.palace;
  const huaJiPalace = sihuaPalaceMap["化忌"]?.palace;

  // 化禄/权/科在命宫或大限宫 → 加分
  if (huaLuPalace === mingGongIdx || huaLuPalace === palace.index) score += 8;
  if (huaQuanPalace === mingGongIdx || huaQuanPalace === palace.index) score += 5;
  if (huaKePalace === mingGongIdx || huaKePalace === palace.index) score += 5;
  // 化忌在命宫或大限宫 → 扣分
  if (huaJiPalace === mingGongIdx || huaJiPalace === palace.index) score -= 12;

  return Math.max(0, Math.min(100, Math.round(score)));
}

/**
 * 计算流年评分（简化版）
 * 基于流年命宫星曜 + 三方四正 + 大限四化
 */
function calcLiunianScore(
  chart: ZiweiChart,
  liunianMingGongIdx: number,
  daxianPalaceIdx: number,
  daxianSihuaPalaceMap: Record<string, SihuaPalaceEntry>,
): number {
  let score = 50;
  const palace = chart.palaces[liunianMingGongIdx];
  if (!palace) return 50;

  const sanfangIndices = getSanFangSiZheng(liunianMingGongIdx);
  const sanfangPalaces = sanfangIndices.map(i => chart.palaces[i]).filter(Boolean);

  // 流年命宫主星亮度
  for (const star of palace.mainStars) {
    const bs = getStarBrightnessScore(star, palace.index);
    if (bs > 0) score += Math.min(bs * 1.2, 10);
  }

  // 三方四正煞星
  const allSha = sanfangPalaces.flatMap(p => p.shaStars);
  score -= new Set(allSha).size * 4;

  // 三方四正辅星
  const allAux = sanfangPalaces.flatMap(p => p.auxStars);
  score += Math.min(new Set(allAux).size * 1.5, 10);

  // 大限四化对流年的影响
  if (daxianSihuaPalaceMap["化禄"]?.palace === liunianMingGongIdx) score += 7;
  if (daxianSihuaPalaceMap["化权"]?.palace === liunianMingGongIdx) score += 4;
  if (daxianSihuaPalaceMap["化科"]?.palace === liunianMingGongIdx) score += 4;
  if (daxianSihuaPalaceMap["化忌"]?.palace === liunianMingGongIdx) score -= 10;

  // 流年命宫与大限宫重叠
  if (liunianMingGongIdx === daxianPalaceIdx) score += 5;

  return Math.max(0, Math.min(100, Math.round(score)));
}

/** 生成流年一句话概要 */
function buildLiunianSummary(
  chart: ZiweiChart,
  liunianMingGongIdx: number,
  score: number,
  age: number,
): string {
  const palace = chart.palaces[liunianMingGongIdx];
  const palaceName = palace?.name || "未知";
  const mainStr = palace?.mainStars.length > 0 ? palace.mainStars.join("、") : "无主星";
  const hasSha = (palace?.shaStars.length ?? 0) > 0;

  let level: string;
  if (score >= 80) level = "大吉";
  else if (score >= 65) level = "中吉";
  else if (score >= 50) level = "平稳";
  else if (score >= 35) level = "小凶";
  else level = "凶";

  const shaNote = hasSha ? "，需防煞星干扰" : "";
  return `${age}岁流年命宫落${palaceName}宫（${mainStr}），运势${level}（${score}分）${shaNote}。`;
}

/** 生成大限总结 */
function buildDayunSummary(
  score: number,
  daxianPalaceName: string,
  majorStars: string[],
  evilStars: string[],
  daxianSihua: DayunSihua,
): string {
  const starStr = majorStars.length > 0 ? majorStars.join("、") : "无主星";
  const evilStr = evilStars.length > 0 ? evilStars.join("、") : "无煞";

  let level: string;
  if (score >= 80) level = "上佳";
  else if (score >= 65) level = "良好";
  else if (score >= 50) level = "平稳";
  else if (score >= 35) level = "偏弱";
  else level = "低迷";

  const huaJiNote = daxianSihua.huaJi !== "未知" ? `，化忌落${daxianSihua.huaJi}需留意` : "";

  return `此大限行${daxianPalaceName}宫，主星[${starStr}]，煞星[${evilStr}]，综合运势${level}（${score}分）${huaJiNote}。`;
}

/** 生成四领域断语 */
function buildDayunDomains(
  score: number,
  daxianPalaceName: string,
  majorStars: string[],
  sihuaPalaceMap: Record<string, SihuaPalaceEntry>,
  chart: ZiweiChart,
): DayunDomains {
  // 事业：看大限宫及官禄宫方向
  const guanluPalace = getPalaceByName(chart, "官禄");
  const huaLuInGuanlu = sihuaPalaceMap["化禄"]?.palace === guanluPalace?.index;
  const huaQuanInGuanlu = sihuaPalaceMap["化权"]?.palace === guanluPalace?.index;
  const huaJiInGuanlu = sihuaPalaceMap["化忌"]?.palace === guanluPalace?.index;

  let career: string;
  if (huaLuInGuanlu || huaQuanInGuanlu) {
    career = "事业运极佳，有升职掌权之机，宜积极进取、拓展版图。";
  } else if (huaJiInGuanlu) {
    career = "事业运受压，化忌临官禄，需防小人暗算或岗位变动，宜守成。";
  } else if (score >= 65) {
    career = "事业运良好，工作顺利有进展，宜把握机会。";
  } else if (score >= 50) {
    career = "事业运平稳，维持现状为主，不宜激进。";
  } else {
    career = "事业运偏弱，多阻力阻碍，宜韬光养晦、谨慎行事。";
  }

  // 财运：看化禄落宫及财帛宫
  const caiboPalace = getPalaceByName(chart, "财帛");
  const huaLuInCaibo = sihuaPalaceMap["化禄"]?.palace === caiboPalace?.index;
  const huaJiInCaibo = sihuaPalaceMap["化忌"]?.palace === caiboPalace?.index;

  let wealth: string;
  if (huaLuInCaibo) {
    wealth = "财运亨通，化禄入财帛宫，有意外之财或收入大增之机。";
  } else if (huaJiInCaibo) {
    wealth = "财运不佳，化忌入财帛宫，需防破财漏财，投资宜谨慎。";
  } else if (score >= 70) {
    wealth = "财运良好，正财稳健，偏财小有所获。";
  } else if (score >= 50) {
    wealth = "财运平稳，收支平衡为主，量入为出。";
  } else {
    wealth = "财运偏弱，开销增大，需做好财务规划，避免大额投资。";
  }

  // 婚姻：看夫妻宫方向
  const fuqiPalace = getPalaceByName(chart, "夫妻");
  const huaLuInFuqi = sihuaPalaceMap["化禄"]?.palace === fuqiPalace?.index;
  const huaJiInFuqi = sihuaPalaceMap["化忌"]?.palace === fuqiPalace?.index;

  let marriage: string;
  if (huaLuInFuqi) {
    marriage = "婚姻感情运佳，有喜结良缘或感情升温之机。";
  } else if (huaJiInFuqi) {
    marriage = "婚姻感情运受压，化忌临夫妻宫，需防争吵冷战，多沟通包容。";
  } else if (score >= 65) {
    marriage = "感情运良好，夫妻关系和谐，单身者有桃花运。";
  } else if (score >= 50) {
    marriage = "感情运平稳，维持现状，注意日常关怀。";
  } else {
    marriage = "感情运偏弱，多摩擦矛盾，需相互理解忍让。";
  }

  // 健康：看疾厄宫方向
  const jiePalace = getPalaceByName(chart, "疾厄");
  const huaJiInJie = sihuaPalaceMap["化忌"]?.palace === jiePalace?.index;
  const shaInJie = jiePalace ? jiePalace.shaStars.length > 0 : false;

  let health: string;
  if (huaJiInJie) {
    health = "健康需特别注意，化忌入疾厄宫，旧疾复发或新病上身，宜定期体检。";
  } else if (shaInJie && score < 50) {
    health = "健康运偏弱，疾厄宫有煞，注意作息规律，防意外伤病。";
  } else if (score >= 65) {
    health = "健康运良好，精力充沛，保持运动习惯即可。";
  } else if (score >= 50) {
    health = "健康运平稳，注意饮食均衡，避免过度劳累。";
  } else {
    health = "健康运一般，宜调养身心，远离烟酒，定期体检。";
  }

  return { career, wealth, marriage, health };
}

/** 分析大限与本命宫位的关系 */
function analyzeNatalInteraction(
  chart: ZiweiChart,
  daxianPalaceIdx: number,
  daxianSihuaPalaceMap: Record<string, SihuaPalaceEntry>,
): NatalInteraction {
  // 1. 重叠关系：大限宫位对应的本命事项宫名
  const daxianPalace = chart.palaces[daxianPalaceIdx];
  const mingPalace = chart.palaces[chart.mingGong];

  let overlap: string;
  if (daxianPalaceIdx === chart.mingGong) {
    overlap = "大限宫与本命命宫重叠，大限命宫即本命命宫，本命格局力量在此十年直接彰显。";
  } else if (daxianPalaceIdx === chart.shenGong) {
    overlap = `大限宫与本命身宫重叠（${daxianPalace.name}宫），身宫气场在此十年显著发挥。`;
  } else {
    overlap = `大限宫落本命${daxianPalace.name}宫（${daxianPalace.dizhi}宫），此十年以${daxianPalace.name}领域为核心主题。`;
  }

  // 2. 飞星效应：大限四化落入本命哪些宫位
  const effects: string[] = [];
  const huaLuEntry = daxianSihuaPalaceMap["化禄"];
  const huaQuanEntry = daxianSihuaPalaceMap["化权"];
  const huaKeEntry = daxianSihuaPalaceMap["化科"];
  const huaJiEntry = daxianSihuaPalaceMap["化忌"];

  if (huaLuEntry && huaLuEntry.palace >= 0) {
    const targetPalace = chart.palaces[huaLuEntry.palace];
    if (targetPalace) {
      effects.push(`大限化禄（${huaLuEntry.star}）飞入本命${targetPalace.name}宫，主${targetPalace.name}领域得财禄加持`);
    }
  }
  if (huaQuanEntry && huaQuanEntry.palace >= 0) {
    const targetPalace = chart.palaces[huaQuanEntry.palace];
    if (targetPalace) {
      effects.push(`大限化权（${huaQuanEntry.star}）飞入本命${targetPalace.name}宫，主${targetPalace.name}领域得权势加持`);
    }
  }
  if (huaKeEntry && huaKeEntry.palace >= 0) {
    const targetPalace = chart.palaces[huaKeEntry.palace];
    if (targetPalace) {
      effects.push(`大限化科（${huaKeEntry.star}）飞入本命${targetPalace.name}宫，主${targetPalace.name}领域得名声加持`);
    }
  }
  if (huaJiEntry && huaJiEntry.palace >= 0) {
    const targetPalace = chart.palaces[huaJiEntry.palace];
    if (targetPalace) {
      effects.push(`大限化忌（${huaJiEntry.star}）飞入本命${targetPalace.name}宫，主${targetPalace.name}领域受压制干扰`);
    }
  }

  const flyingEffects = effects.length > 0 ? effects.join("；") + "。" : "大限四化未显著影响本命关键宫位。";

  return { overlap, flyingEffects };
}

// ============================================================================
// 煞星组合模式识别
// ============================================================================

/**
 * 检测大限宫位的煞星组合模式
 *
 * @param palaces 十二宫数组
 * @param daxianPalaceIdx 大限命宫索引
 * @returns 煞星组合结果数组
 */
export function detectShaCombinations(
  palaces: ZiweiPalace[],
  daxianPalaceIdx: number,
): ShaCombinationResult[] {
  const results: ShaCombinationResult[] = [];
  const dxPalace = palaces[daxianPalaceIdx];
  if (!dxPalace) return results;

  // 邻宫索引（前/后）
  const prevIdx = mod(daxianPalaceIdx - 1, 12);
  const nextIdx = mod(daxianPalaceIdx + 1, 12);
  const prevPalace = palaces[prevIdx];
  const nextPalace = palaces[nextIdx];

  const dxAllStars = [...dxPalace.mainStars, ...dxPalace.auxStars, ...dxPalace.shaStars];
  const prevAllStars = prevPalace ? [...prevPalace.mainStars, ...prevPalace.auxStars, ...prevPalace.shaStars] : [];
  const nextAllStars = nextPalace ? [...nextPalace.mainStars, ...nextPalace.auxStars, ...nextPalace.shaStars] : [];
  const neighborStars = [...prevAllStars, ...nextAllStars];

  // 1. 火铃夹：火星和铃星分列大限命宫两侧（★B347 勘误：夹局须两曜分列两侧，
  // 旧判定仅验「两曜均在邻宫」未排除同落一侧的误报）
  const fireBellClamp = (prevAllStars.includes("火星") && nextAllStars.includes("铃星")) ||
    (prevAllStars.includes("铃星") && nextAllStars.includes("火星"));
  if (fireBellClamp) {
    results.push({
      name: "火铃夹",
      type: "夹",
      stars: ["火星", "铃星"],
      analysis: "火星与铃星分列大限命宫两侧，形成火铃夹煞格局。此十年性格急躁易冲动，处事缺乏耐心，易因莽撞而招致损失。需特别注意人际关系中的口舌纷争，以及因急躁引发的意外伤害。建议修心养性、三思而行，以静制动方能化解煞气。",
    });
  }

  // 2. 羊陀夹：擎羊和陀罗分列大限命宫两侧（同上分列判定）
  const yangTuoClamp = (prevAllStars.includes("擎羊") && nextAllStars.includes("陀罗")) ||
    (prevAllStars.includes("陀罗") && nextAllStars.includes("擎羊"));
  if (yangTuoClamp) {
    results.push({
      name: "羊陀夹",
      type: "夹",
      stars: ["擎羊", "陀罗"],
      analysis: "擎羊与陀罗分列大限命宫两侧，形成羊陀夹命格局。此十年行事多受阻碑，前有刑伤后有拖延，处境艰难。擎羊主明处的冲突损伤，陀罗主暗中的拖延纠缠，两面受敌难以施展。宜保守稳健、不宜胃险激进，多行善积德以化解煞气，待时运流转方可脱困。",
    });
  }

  // 3. 空劫夹：地空和地劫分列大限命宫两侧（同上分列判定；另按安星诀
  // 「午时生者劫空俱在巳上安之」子/午时生人地空地劫同宫，旧判定在该盘误报空劫夹）
  const kongJieClamp = (prevAllStars.includes("地空") && nextAllStars.includes("地劫")) ||
    (prevAllStars.includes("地劫") && nextAllStars.includes("地空"));
  if (kongJieClamp) {
    results.push({
      name: "空劫夹",
      type: "夹",
      stars: ["地空", "地劫"],
      analysis: "地空与地劫分列大限命宫两侧，形成空劫夹命格局。此十年精神世界波动大，理想与现实脱节，钱财聚散无常。地空主精神空虚、不切实际，地劫主破财损耗、劫夺之象。此运不宜大额投资或投机，应脚踏实地、量入为出，将精力投入学习和修行可转凶为吉。",
    });
  }

  // 4. 火铃同宫：火星和铃星同在大限命宫
  const fireInDx = dxAllStars.includes("火星");
  const bellInDx = dxAllStars.includes("铃星");
  if (fireInDx && bellInDx) {
    results.push({
      name: "火铃同宫",
      type: "同宫",
      stars: ["火星", "铃星"],
      analysis: "火星与铃星同入大限命宫，双煞交煎。此十年性格极端急躁，内心焘烤不安，易因冲动而做出错误决策。火铃同宫主突发性灾祸，包括意外伤害、急性疾病、突发破财等。但火铃亦主爆发力，若能控制脾气、理性行事，反而能在危机中找到转机。宜多运动泄火、远离是非。",
    });
  }

  // 5. 羊陀同宫：擎羊和陀罗同在大限命宫
  const yangInDx = dxAllStars.includes("擎羊");
  const tuoInDx = dxAllStars.includes("陀罗");
  if (yangInDx && tuoInDx) {
    results.push({
      name: "羊陀同宫",
      type: "同宫",
      stars: ["擎羊", "陀罗"],
      analysis: "擎羊与陀罗同入大限命宫，双煞并临。此十年刑伤与拖延并见，做事前有阳力后有纠缠，处处受制。擎羊主刀伤刑克、争斗诉讼，陀罗主暗损拖延、纠缠不清。此运极宜保守，避免与人发生冲突或纠纷，重大决策宜推迟。多行善布施、注意身体健康，方可平安度过。",
    });
  }

  return results;
}

// ============================================================================
// 大限宫与本命十二宫逐一比对
// ============================================================================

/**
 * 逐一分析大限12宫与本命12宫的重叠关系
 *
 * @param daxianPalaceIdx 大限命宫所在的地支宫索引
 * @param natalMingGong 本命命宫所在的地支宫索引
 * @param palaces 十二宫数组
 * @returns 宫位比对结果数组
 */
export function compareDaxianToNatal(
  daxianPalaceIdx: number,
  natalMingGong: number,
  palaces: ZiweiPalace[],
): PalaceComparisonResult[] {
  const results: PalaceComparisonResult[] = [];

  for (let i = 0; i < 12; i++) {
    // 大限第i宫的事项宫名
    const daxianPalaceName = PALACE_NAMES[i];
    // 大限第i宫所在的地支宫索引（B229 勘误：逆转布，兄弟=大限命-1，与本命盘同构）
    const dizhiIdx = mod(daxianPalaceIdx - i, 12);
    // 该地支宫对应的本命事项宫名
    const natalPalace = palaces[dizhiIdx];
    if (!natalPalace) continue;
    const natalPalaceName = natalPalace.name;

    let analysis: string;

    if (i === 0) {
      // 大限命宫
      if (dizhiIdx === natalMingGong) {
        analysis = "大限命宫与本命命宫重叠，本命格局力量在此十年直接彰显，命主性格特质与人生方向最为突出。";
      } else {
        analysis = `大限命宫落入本命${natalPalaceName}宫，此十年以${natalPalaceName}领域为核心主题，本命${natalPalaceName}宫星曜力量被激活。`;
      }
    } else if (i === 4) {
      // 大限财帛
      analysis = `大限财帛宫落入本命${natalPalaceName}宫，此十年财运与${natalPalaceName}领域紧密关联，`;
      if (natalPalaceName === "财帛") analysis += "财帛宫重叠，财运最为直接显著。";
      else if (natalPalaceName === "田宅") analysis += "田宅财为财运主要来源，不动产方面有收益。";
      else if (natalPalaceName === "命宫") analysis += "以自身能力开创财源，主动求财。";
      else analysis += `需关注${natalPalaceName}领域带来的财务影响。`;
    } else if (i === 8) {
      // 大限官禄
      analysis = `大限官禄宫落入本命${natalPalaceName}宫，此十年事业与${natalPalaceName}领域紧密关联，`;
      if (natalPalaceName === "官禄") analysis += "官禄宫重叠，事业发展最为显著。";
      else if (natalPalaceName === "命宫") analysis += "事业与自身紧密关联，主导权强。";
      else analysis += `事业发展受${natalPalaceName}领域影响。`;
    } else if (i === 2) {
      // 大限夫妻
      analysis = `大限夫妻宫落入本命${natalPalaceName}宫，此十年感情与${natalPalaceName}领域交叉，`;
      if (natalPalaceName === "夫妻") analysis += "夫妻宫重叠，感情主题最为突出。";
      else if (natalPalaceName === "福德") analysis += "感情与精神享受相关，注重心灵契合。";
      else analysis += `感情生活受${natalPalaceName}领域影响。`;
    } else {
      // 其他宫位
      if (daxianPalaceName === natalPalaceName) {
        analysis = `大限${daxianPalaceName}宫与本命${natalPalaceName}宫重叠，此领域力量加倍，影响最为直接。`;
      } else {
        analysis = `大限${daxianPalaceName}宫落入本命${natalPalaceName}宫，${daxianPalaceName}事务受${natalPalaceName}领域影响。`;
      }
    }

    results.push({
      daxianPalaceName,
      natalPalaceName,
      analysis,
    });
  }

  return results;
}

// ============================================================================
// 重点流年深度分析
// ============================================================================

/**
 * 选取大限中评分最高和最低的各1年，做深度分析
 *
 * @param chart 命盘
 * @param yearlyOverview 逐年概要
 * @param daxianPalaceIdx 大限命宫索引
 * @param sihuaPalaceMap 大限四化落宫
 * @param birthYearGan 出生年干
 * @param birthYearZhi 出生年支
 * @returns 最佳和最差流年深度分析
 */
export function analyzeKeyYears(
  chart: ZiweiChart,
  yearlyOverview: YearlyOverviewEntry[],
  daxianPalaceIdx: number,
  sihuaPalaceMap: Record<string, SihuaPalaceEntry>,
  birthYearGan: string,
  birthYearZhi: string,
): { best: YearDetail; worst: YearDetail } | undefined {
  if (yearlyOverview.length === 0) return undefined;

  // 找出评分最高和最低的年份
  let bestEntry = yearlyOverview[0];
  let worstEntry = yearlyOverview[0];
  for (const entry of yearlyOverview) {
    if (entry.liunianScore > bestEntry.liunianScore) bestEntry = entry;
    if (entry.liunianScore < worstEntry.liunianScore) worstEntry = entry;
  }

  const buildDetail = (entry: YearlyOverviewEntry): YearDetail => {
    const { gan, zhi } = getLiunianGanZhi(birthYearGan, birthYearZhi, entry.age);
    const liunianLayer = calcLiunianMingGong(chart, gan, zhi);
    const liunianMingGongIdx = liunianLayer.mingGong;
    const palace = chart.palaces[liunianMingGongIdx];

    // 流年命宫星曜
    const stars = palace ? [...palace.mainStars, ...palace.auxStars] : [];
    // 流年四化
    const sihua = palace?.sihua ?? [];
    // 三方四正星曜
    const sanfangIndices = getSanFangSiZheng(liunianMingGongIdx);
    const sanfangStars: string[] = [];
    for (const idx of sanfangIndices) {
      if (idx === liunianMingGongIdx) continue;
      const p = chart.palaces[idx];
      if (p) sanfangStars.push(...p.mainStars, ...p.auxStars);
    }

    // 生成深度分析文本
    const starStr = stars.length > 0 ? stars.join("、") : "无主星";
    const sanfangStr = sanfangStars.length > 0 ? [...new Set(sanfangStars)].slice(0, 6).join("、") : "无特殊星曜";
    const sihuaStr = sihua.length > 0 ? sihua.join("、") : "无四化";

    let analysis: string;
    if (entry.liunianScore >= 70) {
      analysis = `${entry.age}岁流年命宫星曜[${starStr}]，三方四正会见[${sanfangStr}]，四化[${sihuaStr}]。此年运势强劲，星曜配合良好，宜积极进取把握机遇。`;
    } else if (entry.liunianScore >= 50) {
      analysis = `${entry.age}岁流年命宫星曜[${starStr}]，三方四正会见[${sanfangStr}]，四化[${sihuaStr}]。此年运势平稳，宜稳扎稳打、守成为主。`;
    } else {
      analysis = `${entry.age}岁流年命宫星曜[${starStr}]，三方四正会见[${sanfangStr}]，四化[${sihuaStr}]。此年运势偏弱，煞星干扰较多，宜韬光养晦、谨慎行事。`;
    }

    return {
      age: entry.age,
      year: entry.year,
      score: entry.liunianScore,
      stars,
      sihua,
      sanfangStars: [...new Set(sanfangStars)],
      analysis,
    };
  };

  return {
    best: buildDetail(bestEntry),
    worst: buildDetail(worstEntry),
  };
}

// ============================================================================
// 专项主题断语
// ============================================================================

/**
 * 针对特定主题输出专项断语
 *
 * @param chart 命盘
 * @param daxianPalaceIdx 大限命宫索引
 * @returns 主题断语数组
 */
export function generateThematicReadings(
  chart: ZiweiChart,
  daxianPalaceIdx: number,
): ThematicReading[] {
  const results: ThematicReading[] = [];

  // 大限命宫和夫妻宫的星曜
  const dxMingPalace = chart.palaces[daxianPalaceIdx];
  // 大限十二宫逆转布（B229 口径：兄弟=大限命-1，与 compareDaxianToNatal/ziwei_dayun_enhanced 同）。
  // B347 勘误：旧 +2/+8/+4 为顺布反读——+2 实为大限福德、+8 实为大限财帛、+4 实为大限官禄，
  // 致桃花（夫妻）/学业（官禄）/财运（财帛）三主题读错宫；迁移 ±6 对称旧值碰巧正确。
  const dxFuqiIdx = mod(daxianPalaceIdx - 2, 12); // 夫妻宫 = 大限命-2
  const dxFuqiPalace = chart.palaces[dxFuqiIdx];
  const dxGuanluIdx = mod(daxianPalaceIdx - 8, 12); // 官禄宫 = 大限命-8
  const dxGuanluPalace = chart.palaces[dxGuanluIdx];
  const dxQianyiIdx = mod(daxianPalaceIdx - 6, 12); // 迁移宫 = 大限命-6（对宫）
  const dxQianyiPalace = chart.palaces[dxQianyiIdx];
  const dxCaiboIdx = mod(daxianPalaceIdx - 4, 12); // 财帛宫 = 大限命-4
  const dxCaiboPalace = chart.palaces[dxCaiboIdx];

  if (!dxMingPalace) return results;

  const dxMingAllStars = [...dxMingPalace.mainStars, ...dxMingPalace.auxStars, ...dxMingPalace.miscStars];
  const dxFuqiAllStars = dxFuqiPalace ? [...dxFuqiPalace.mainStars, ...dxFuqiPalace.auxStars, ...dxFuqiPalace.miscStars] : [];
  const dxGuanluAllStars = dxGuanluPalace ? [...dxGuanluPalace.mainStars, ...dxGuanluPalace.auxStars, ...dxGuanluPalace.miscStars] : [];
  const dxQianyiAllStars = dxQianyiPalace ? [...dxQianyiPalace.mainStars, ...dxQianyiPalace.auxStars, ...dxQianyiPalace.miscStars] : [];
  const dxCaiboAllStars = dxCaiboPalace ? [...dxCaiboPalace.mainStars, ...dxCaiboPalace.auxStars, ...dxCaiboPalace.miscStars] : [];

  // 1. 桃花运：红鸾/天喜/咸池在大限命宫或夫妻宫
  const taohuaStars = ["红鸾", "天喜", "咸池"];
  const taohuaInMing = taohuaStars.filter(s => dxMingAllStars.includes(s));
  const taohuaInFuqi = taohuaStars.filter(s => dxFuqiAllStars.includes(s));
  if (taohuaInMing.length > 0 || taohuaInFuqi.length > 0) {
    const triggerStars = [...taohuaInMing, ...taohuaInFuqi];
    const triggerPalace = taohuaInMing.length > 0 ? "大限命宫" : "大限夫妻宫";
    let reading: string;
    if (triggerStars.includes("红鸾") && triggerStars.includes("天喜")) {
      reading = "红鸾天喜双星并临，此十年桃花运极旺，未婚者有喜结良缘之机，已婚者感情升温。但需防桃花过旺影响事业，宜专情经营一段感情。";
    } else if (triggerStars.includes("咸池")) {
      reading = "咸池星入宫，此十年桃花运旺盛，异性缘极佳。但咸池主肉欲桃花，需防滥情或感情纠纷，把持心性方能化桃花为人脉。";
    } else {
      reading = "桃花星入宫，此十年异性缘佳，有恋爱或婚姻之喜。单身者宜积极社交把握良缘，已婚者注意与配偶增进感情。";
    }
    results.push({ theme: "桃花运", triggerStars, triggerPalace, reading });
  }

  // 2. 学业运：文昌/文曲/化科在大限命宫或官禄宫
  const wenxingInMing = dxMingAllStars.filter(s => ["文昌", "文曲"].includes(s));
  const huaKeInMing = dxMingPalace.sihua.includes("化科");
  const wenxingInGuanlu = dxGuanluAllStars.filter(s => ["文昌", "文曲"].includes(s));
  const huaKeInGuanlu = dxGuanluPalace?.sihua.includes("化科") ?? false;
  if (wenxingInMing.length > 0 || huaKeInMing || wenxingInGuanlu.length > 0 || huaKeInGuanlu) {
    const triggerStars = [...wenxingInMing, ...wenxingInGuanlu];
    if (huaKeInMing) triggerStars.push("化科(命宫)");
    if (huaKeInGuanlu) triggerStars.push("化科(官禄)");
    const triggerPalace = wenxingInMing.length > 0 || huaKeInMing ? "大限命宫" : "大限官禄宫";
    let reading: string;
    if ((wenxingInMing.includes("文昌") || wenxingInGuanlu.includes("文昌")) && (huaKeInMing || huaKeInGuanlu)) {
      reading = "文昌化科并临，此十年学业运极佳，考试登科有望，学术研究有成。宜专心治学、报考重要考试，才华得以充分发挥。";
    } else if (wenxingInMing.length >= 2 || wenxingInGuanlu.length >= 2) {
      reading = "文星双照，此十年思维敏捷、才华横溢，学业和考试运良好。宜多读书学习、充实自我，可取得优异成绩。";
    } else {
      reading = "文星入宫，此十年学习能力增强，思路清晰。宜进修学习、考取证照，文化素养得到提升。";
    }
    results.push({ theme: "学业运", triggerStars, triggerPalace, reading });
  }

  // 3. 搬迁运：天马在大限命宫或迁移宫
  const tianmaInMing = dxMingAllStars.includes("天马");
  const tianmaInQianyi = dxQianyiAllStars.includes("天马");
  if (tianmaInMing || tianmaInQianyi) {
    const triggerPalace = tianmaInMing ? "大限命宫" : "大限迁移宫";
    let reading: string;
    if (tianmaInMing && (dxMingAllStars.includes("禄存") || dxMingAllStars.includes("化禄"))) {
      reading = "天马与禄星同宫，此十年搬迁运极佳，驿马星动主在外发财。宜外出发展、异地求财，动中得利，远行必有收获。";
    } else if (tianmaInQianyi) {
      reading = "天马入迁移宫，此十年外出运强，多有远行或搬迁之机。宜出门发展、旅游开拓视野，在外运势优于守旧。";
    } else {
      reading = "天马入命宫，此十年变动运强，居所或工作地有变动之机。宜顺应变化、主动求变，动中有吉。";
    }
    results.push({ theme: "搬迁运", triggerStars: ["天马"], triggerPalace, reading });
  }

  // 4. 财运：禄存/化禄在大限财帛宫
  const lucunInCaibo = dxCaiboAllStars.includes("禄存");
  const huaLuInCaibo = dxCaiboPalace?.sihua.includes("化禄") ?? false;
  if (lucunInCaibo || huaLuInCaibo) {
    const triggerStars: string[] = [];
    if (lucunInCaibo) triggerStars.push("禄存");
    if (huaLuInCaibo) triggerStars.push("化禄");
    let reading: string;
    if (lucunInCaibo && huaLuInCaibo) {
      reading = "禄存化禄双禄并临大限财帛宫，此十年财运极佳，正偏财皆旺。财源广进、收入大增，投资理财皆可获利，为人生财运高峰期。";
    } else if (huaLuInCaibo) {
      reading = "化禄入大限财帛宫，此十年财运亨通，收入有明显增长。化禄主流动性财源，宜从事销售、贸易等行业，偏财运亦佳。";
    } else {
      reading = "禄存入大限财帛宫，此十年正财稳健，收入稳定有保障。禄存为财库之星，主积少成多、稳健理财，适合长期投资。";
    }
    results.push({ theme: "财运", triggerStars, triggerPalace: "大限财帛宫", reading });
  }

  return results;
}

// ============================================================================
// 主函数
// ============================================================================

/**
 * 生成命盘所有大限的详批报告
 *
 * @param chart 紫微斗数命盘（ZiweiChart）
 * @returns 每步大限的详批报告数组
 */
export function generateZiweiDayunReports(chart: ZiweiChart): ZiweiDayunReport[] {
  const reports: ZiweiDayunReport[] = [];

  // 出生年干支：chart.yearGanzhi → birthYear 推导 → 无法解析（B3961 单一真源）
  // 无法解析时**不拿甲子起排**：逐流年明细不产出，报告留痕 liunianUnresolved。
  const _bg = resolveBirthGanzhi(chart);
  const birthYearGan = _bg.gan;
  const birthYearZhi = _bg.zhi;
  const canLiunian = isLiunianGanzhiResolved(birthYearGan, birthYearZhi);

  for (let di = 0; di < chart.daxian.length; di++) {
    const dx = chart.daxian[di];
    const daxianPalaceIdx = dx.palace;
    const daxianPalace = chart.palaces[daxianPalaceIdx];
    if (!daxianPalace) continue;

    // ---- 1. 大限星曜 ----
    const majorStars = getMajorStars(daxianPalace);
    const auxiliaryStars = getAuxiliaryStars(daxianPalace);
    const evilStars = getEvilStars(daxianPalace);

    // ---- 2. 大限四化 ----
    const daxianFlying = calcDaxianFlyingStar(chart, di);
    const sihuaPalaceMap: Record<string, SihuaPalaceEntry> = daxianFlying?.palaceMap || {
      "化禄": { star: "", palace: -1, palaceName: "未知" },
      "化权": { star: "", palace: -1, palaceName: "未知" },
      "化科": { star: "", palace: -1, palaceName: "未知" },
      "化忌": { star: "", palace: -1, palaceName: "未知" },
    };

    const daxianSihua: DayunSihua = {
      huaLu: sihuaPalaceMap["化禄"]?.palaceName || "未知",
      huaQuan: sihuaPalaceMap["化权"]?.palaceName || "未知",
      huaKe: sihuaPalaceMap["化科"]?.palaceName || "未知",
      huaJi: sihuaPalaceMap["化忌"]?.palaceName || "未知",
    };

    // ---- 3. 与本命关系 ----
    const interactionWithNatal = analyzeNatalInteraction(chart, daxianPalaceIdx, sihuaPalaceMap);

    // ---- 4. 三方四正宫位 ----
    const sanfangIndices = getSanFangSiZheng(daxianPalaceIdx);
    const sanfangPalaces = sanfangIndices
      .filter(i => i !== daxianPalaceIdx)
      .map(i => chart.palaces[i])
      .filter(Boolean);

    // ---- 5. 大限综合评分 ----
    const score = calcDayunScore(daxianPalace, sanfangPalaces, sihuaPalaceMap, chart.mingGong);

    // ---- 6. 十年逐年概要 ----
    const yearlyOverview: YearlyOverviewEntry[] = [];
    const totalYears = dx.endAge - dx.startAge + 1;

    for (let y = 0; canLiunian && y < totalYears; y++) {
      const age = dx.startAge + y;
      const { gan, zhi } = getLiunianGanZhi(birthYearGan, birthYearZhi, age);

      // 计算流年命宫
      const liunianLayer = calcLiunianMingGong(chart, gan, zhi);
      const liunianMingGongIdx = liunianLayer.mingGong;
      const liunianPalaceName = chart.palaces[liunianMingGongIdx]?.name || "未知";

      // 流年评分
      const liunianScore = calcLiunianScore(
        chart,
        liunianMingGongIdx,
        daxianPalaceIdx,
        sihuaPalaceMap,
      );

      // 流年概要
      const summary = buildLiunianSummary(chart, liunianMingGongIdx, liunianScore, age);

      // 近似公历年份：出生年 + (虚岁 - 1)
      // B3961：出生年缺失时不再用「当前年份反推」（那是编出来的年份），改记 0，面板显示「年份未知」
      const birthYear = chart.birthYear ?? 0;
      const approxYear = birthYear > 0 ? birthYear + (age - 1) : 0;

      yearlyOverview.push({
        age,
        year: approxYear,
        liunianPalace: liunianPalaceName,
        liunianScore,
        summary,
      });
    }

    // ---- 7. 大限总结 & 领域断语 ----
    const summary = buildDayunSummary(score, daxianPalace.name, majorStars, evilStars, daxianSihua);
    const domains = buildDayunDomains(score, daxianPalace.name, majorStars, sihuaPalaceMap, chart);

    // ---- 8. 煞星组合模式识别 ----
    const shaCombinations = detectShaCombinations(chart.palaces, daxianPalaceIdx);

    // ---- 9. 大限与本命十二宫比对 ----
    const palaceComparison = compareDaxianToNatal(daxianPalaceIdx, chart.mingGong, chart.palaces);

    // ---- 10. 重点流年深度分析 ----
    const keyYears = analyzeKeyYears(chart, yearlyOverview, daxianPalaceIdx, sihuaPalaceMap, birthYearGan, birthYearZhi);

    // ---- 11. 专项主题断语 ----
    const thematicReadings = generateThematicReadings(chart, daxianPalaceIdx);

    reports.push({
      daxianPalace: daxianPalace.name,
      daxianBranch: daxianPalace.dizhi,
      startAge: dx.startAge,
      endAge: dx.endAge,
      majorStars,
      auxiliaryStars,
      evilStars,
      daxianSihua,
      interactionWithNatal,
      yearlyOverview,
      score,
      summary,
      domains,
      shaCombinations: shaCombinations.length > 0 ? shaCombinations : undefined,
      palaceComparison,
      keyYears: keyYears ?? undefined,
      liunianUnresolved: canLiunian ? undefined : true, // B3961：年干无法解析，逐流年明细未产出
      thematicReadings: thematicReadings.length > 0 ? thematicReadings : undefined,
    });
  }

  return reports;
}
