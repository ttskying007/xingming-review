/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世排算引擎
 * 基于邵雍《皇极经世书》元会运世体系
 * 实现值年卦推导、爻变修正、年度综合分计算
 */

import { TIANGAN, BRANCHES } from '../constants.ts';
import { logger } from '../../utils/logger';   // B5217：控制台输出统一走 logger（src console 棘轮归零）
import {
  XIANTIAN_ORDER,
  TRIGRAM_DIRECTION,
  TRIGRAM_NATURE,
  TRIGRAM_ELEMENT,
  HEXAGRAMS,
  HEXAGRAM_MAP,
  HEXAGRAM_BY_NUMBER,
  findHexagramByTrigrams,
  type HexagramData,
} from './huangji_hexagrams.ts';
import {
  locateCosmicPosition,
  deriveWorldHexagrams,
  calculateWorldFortune,
  interactPersonalAndWorld,
  getHuiZhengGua,
  type CosmicCycle,
  type WorldFortuneResult,
  type PersonalWorldInteraction,
} from './huangji_cycles.ts';
import { getYaoTexts, getExpandedYaoTexts, type YaoText, type ExpandedYaoText } from './huangji_yao_texts.ts';
import { getGuaCiAndDaXiang, type GuaCiAndDaXiang } from './huangji_guaci_daxiang.ts';
import { analyzeTiyong, analyzeFullTiyong, type TiyongAnalysis, type FullTiyongAnalysis } from './huangji_tiyong.ts';
import { calculateMonthlyHexagrams, calculateSixMonthlyHexagrams, type YearlyHexagramCalendar, type SixMonthlyResult } from './huangji_monthly.ts';
import { calculateDayunHexagramSystem, type DayunHexagramSystem } from './huangji_dayun.ts';
import { getYinyangCycle, type YinyangCycle } from './huangji_yinyang.ts';
import { analyzeGuaBian, type GuaBianResult } from './huangji_gua_bian.ts';
import {
  deriveChangedHexagram as deriveChangedHex,
  deriveNatalGua as deriveNatalGuaShaoyong,
  getDiZhiNumber,
  getTianGanIndex,
  getYaoYinyang,
  SHENG,
  KE,
  type BirthData,
} from './huangji_utils.ts';
import { calcSeasonalModifier } from './huangji_season';
import { analyzeHuangjiLiuqin, type HuangjiLiuqinResult, type BaziLiuqinInput } from './huangji_liuqin.ts';
import { matchHuangjiClauses, type HuangjiClauseMatch } from './huangji_clause_matcher.ts';
import { getGanzhiDayIndex } from '../bazi/ganzhi.ts'; // B3003 改引 ganzhi 纯工具（免拉 engine-bazi 大 chunk）

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface HuangjiYearScore {
  year: number;
  gua: string;
  energy: number;
  bianYao: number;
  bianGua?: string;    // 变爻后的变卦（Task #314）
  phrase?: string;     // 变爻对应的爻辞/解读（Task #314）
  finalScore: number;
  domain: string;      // 流年事项域标签（婚姻/事业/财运/健康等）
  formula: string;     // 该年值年卦+变爻+变卦的推导公式
  /** 卦象推导步骤（可选，供前端展示推算过程） */
  hexagramDerivation?: string[];
}

/** 根据爻辞/变卦内容推断事项域 */
function extractHuangjiDomain(phrase?: string): string {
  if (!phrase) return "综合";
  if (/婚|姻|夫妻|配偶/.test(phrase)) return "婚姻";
  if (/财|富|利|资/.test(phrase)) return "财运";
  if (/官|禄|事业|职/.test(phrase)) return "事业";
  if (/疾|病|医|伤/.test(phrase)) return "健康";
  if (/子|女|胎|孕/.test(phrase)) return "子女";
  if (/父|母|兄弟|六亲/.test(phrase)) return "六亲";
  if (/迁|行|旅/.test(phrase)) return "迁移";
  if (/讼|狱|刑/.test(phrase)) return "官非";
  // B163（2026-09-03）：补 学业/宅产/名誉 三域（原 8 域与月层 tagClauseText 全集不对齐，
  // 致域已知年月窗被错杀、综合年整年放行——见《问题发现台账》皇极流月支撑过滤条）
  if (/学|教|书|试|考|科|文|翰|榜/.test(phrase)) return "学业";
  if (/宅|田|屋|房|庐|居|舍|产/.test(phrase)) return "宅产";
  if (/名|誉|望|显|扬|闻/.test(phrase)) return "名誉";
  return "综合";
}

/** 原法值年卦推导结果 */
export interface YearHexagramDerivation {
  huiGua: string;        // 会卦
  yunGua: string;        // 运卦
  shiGua: string;        // 世卦
  nianGua: string;       // 值年卦
  changingYao: number;   // 变爻位
  method: 'original' | 'simplified'; // 算法类型
}

export interface HuangjiResult {
  natalGua: string;            // 本命卦
  annualGua: string;           // 值年卦名称
  guaSequence: number;         // 卦序
  upperTrigram: string;        // 上卦
  lowerTrigram: string;        // 下卦
  bianYao: number;             // 变爻位(1-6)
  bianYaoEffect: number;       // 爻变修正分
  guaEnergy: number;           // 卦气基础分
  direction: string;           // 方位
  finalScore: number;          // 最终分值(0-100)
  yearlyScores: HuangjiYearScore[]; // 逐年分值
  score: number;               // 综合评分
  // ── 深化评分新增字段 ──
  monthGua?: string;            // 月卦
  /**
   * B5678（复审 §03 皇极）—— 月卦**语义声明**：这是「目标年 × 出生月日时」投影，
   * targetYear 不参与序号 ⇒ 同一出生输入跨年月卦不变；**不支持任意流月流日**。
   * 要做任意流月需新增显式目标日期 + 历法策略（见台账 B5672）。
   */
  monthGuaBasis?: {
    semantics: 'target-year x birth-month-day-hour projection';
    targetYearIgnoredInMonthSeq: true;
    arbitraryMonthlySupported: false;
    note: string;
  };
  dayGua?: string;              // 日卦
  natalScore?: number;          // 本命卦分
  annualScore?: number;         // 值年卦分
  monthScore?: number;          // 月卦分
  dayScore?: number;            // 日卦分
  interactionScore?: number;    // 卦间生克制化分
  cosmicCycle?: CosmicCycle;    // 元会运世位置
  worldFortune?: WorldFortuneResult; // 天运信息
  personalWorld?: PersonalWorldInteraction; // 个人与天运交互
  yaoTexts?: YaoText[];         // 值年卦六爻爻辞
  expandedYaoTexts?: ExpandedYaoText[]; // 扩充版爻辞
  guaReport?: string;           // 详细卦运报告
  // ── 原法值年卦推导 ──
  yearDerivation?: YearHexagramDerivation; // 原法值年卦推导链（已弃用，仅作参考）
  // ── 体用关系分析 ──
  tiyong?: TiyongAnalysis;       // 基础体用分析
  fullTiyong?: FullTiyongAnalysis; // 完整体用分析（含互卦/变卦）
  monthlyCalendar?: YearlyHexagramCalendar; // 年度月度卦历（12个月值月卦，已弃用）
  // ── 大限卦体系 ──
  dayunSystem?: DayunHexagramSystem;    // 大限卦体系（大运→流年→流月三级）
  // ── 阴阳消长 ──
  natalYinyang?: YinyangCycle;          // 本命卦阴阳消长
  annualYinyang?: YinyangCycle;         // 值年卦阴阳消长
  // ── 卦变分析 ──
  guaBian?: GuaBianResult;              // 本命卦卦变分析
  // ── 完整卦辞+大象传 ──
  guaCiAndDaxiang?: GuaCiAndDaXiang;   // 卦辞原文+大象传+命理解读
  natalGuaCiAndDaxiang?: GuaCiAndDaXiang; // 本命卦卦辞+大象传
  // ── 六亲推断 ──
  liuqin?: HuangjiLiuqinResult;           // 六亲属相推断
  // ── 6值月卦（正统皇极用法） ──
  sixMonthlyCalendar?: SixMonthlyResult;  // 正统6值月卦（每卦管两月）
  // ── 个人化深化评分（Task #30） ──
  personalizedReading?: string;           // 个人化解读文本（约300字）
  cosmicFitScore?: number;                // 元会运世契合度评分（0-20）
  baziGuaScore?: number;                  // 四柱干支与值年卦交互分（0-20）
  // ── 个性化条文匹配（Task #37） ──
  matchedClauses?: HuangjiClauseMatch[];  // 皇极天书个性化条文匹配列表
}

// BirthData 统一从 huangji_utils 导入

// ═══════════════════════════════════════════
// 常量
// ═══════════════════════════════════════════

/** 爻变修正分值表（按爻位 1-6） */
const BIAN_YAO_SCORES: Record<number, number> = {
  1: 5,    // 初爻变：±5
  2: 15,   // 二爻变：±15
  3: 10,   // 三爻变：±10
  4: 12,   // 四爻变：±12
  5: 25,   // 五爻变：±25（君爻，影响最大）
  6: -30,  // 上爻变：固定 -30（上爻动主不利）
};

/** 方位相冲映射 */
const DIRECTION_CLASH: Record<string, string> = {
  西北: '东南', 东南: '西北',
  正西: '正东', 正东: '正西',
  正南: '正北', 正北: '正南',
  东北: '西南', 西南: '东北',
};

/** 天干五行映射（Task #30） */
const TIANGAN_ELEM: Record<string, string> = {
  '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
  '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
};

/** 地支五行映射（Task #30） */
const DIZHI_ELEM: Record<string, string> = {
  '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
  '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水',
};

// ═══════════════════════════════════════════
// 核心工具函数
// ═══════════════════════════════════════════

/**
 * 获取年份的六十甲子序号（0-59）
 * 甲子年 = 0, 乙丑年 = 1, ..., 癸亥年 = 59
 */
function getGanzhiIndex(year: number): number {
  return ((year - 4) % 60 + 60) % 60;
}

/**
 * 先天八卦序号（1-8）
 * 乾1 兑2 离3 震4 巽5 坎6 艮7 坤8
 */
function xiantianIndex(trigram: string): number {
  const idx = XIANTIAN_ORDER.indexOf(trigram as typeof XIANTIAN_ORDER[number]);
  return idx >= 0 ? idx + 1 : 1;
}

/**
 * 由先天八卦序号(1-8)获取卦名
 */
function trigramByXiantianIndex(idx: number): string {
  const i = ((idx - 1) % 8 + 8) % 8;
  return XIANTIAN_ORDER[i];
}

// ═══════════════════════════════════════════
// 先天方圆图60卦序查找表（跳过乾坤坎离四正卦）
// 1984年为起点（鼎卦），60年一循环
// ═══════════════════════════════════════════

export const FANGYUAN_60: string[] = [
  '鼎', '恒', '巽', '井', '蛊', '升',       // 1984-1989
  '讼', '困', '未济', '解', '涣', '蒙',      // 1990-1995
  '师', '遁', '咸', '旅', '小过', '渐',      // 1996-2001
  '蹇', '艮', '谦', '否', '萃', '晋',        // 2002-2007
  '豫', '观', '比', '剥', '复', '颐',        // 2008-2013
  '屯', '益', '震', '噬嗑', '随', '无妄',    // 2014-2019
  '明夷', '贲', '既济', '家人', '丰', '革',   // 2020-2025
  '同人', '临', '损', '节', '中孚', '归妹',   // 2026-2031
  '睽', '兑', '履', '泰', '大畜', '需',      // 2032-2037
  '小畜', '大壮', '大有', '夬', '姤', '大过', // 2038-2043
];

/** 皇极十年卦（旬卦）：每10年一卦主宰 */
const DECADE_HEXAGRAMS: { start: number; end: number; gua: string }[] = [
  { start: 1984, end: 1993, gua: '大有' },
  { start: 1994, end: 2003, gua: '蹇' },
  { start: 2004, end: 2013, gua: '未济' },
  { start: 2014, end: 2023, gua: '蛊' },
  { start: 2024, end: 2033, gua: '姤' },
  { start: 2034, end: 2043, gua: '恒' },
];

/**
 * 获取十年卦（旬卦）
 */
export function getDecadeHexagram(year: number): string {
  const cycleStart = 1984 + Math.floor((year - 1984) / 60) * 60;
  const decadeInCycle = Math.floor(((year - cycleStart) % 60 + 60) % 60 / 10);
  return DECADE_HEXAGRAMS[decadeInCycle]?.gua || '乾';
}

/**
 * 推导值年卦（先天方圆图60卦序查找表）
 * 以1984年（鼎卦）为起点，60年一循环，跳过乾坤坎离四正卦
 * 验证：2025→革, 2024→丰, 2020→明夷, 2010→比, 2000→小过, 1984→鼎
 */
function deriveAnnualHexagram(targetYear: number): { hex: HexagramData; upper: string; lower: string; guaSeq: number } {
  const cycleYear = ((targetYear - 1984) % 60 + 60) % 60;
  const guaName = FANGYUAN_60[cycleYear];
  const hex = HEXAGRAM_MAP[guaName] || HEXAGRAMS[0];
  return { hex, upper: hex.upperTrigram, lower: hex.lowerTrigram, guaSeq: hex.number };
}

/**
 * 原法值年卦推导（按《皇极经世书》世卦变爻法）
 *
 * @deprecated 此方法与 cycles.ts 的 deriveWorldHexagrams 推导结果不一致。
 *   主函数 calculateHuangji 已改用 FANGYUAN_60 查找表作为值年卦主源。
 *   此方法保留仅作辅助参考字段（yearDerivation）。
 *
 * @param year 目标年份
 * @returns YearHexagramDerivation 完整推导链
 */
function deriveYearHexagramByOriginalMethod(year: number): YearHexagramDerivation {
  const cycle = locateCosmicPosition(year);
  const huiGuaName = getHuiZhengGua(year, cycle.hui);
  const huiGua = HEXAGRAM_MAP[huiGuaName] || HEXAGRAMS[0];

  const yunChangingYao = ((cycle.yunInHui - 1) % 6) + 1;
  const yunGua = deriveChangedHex(huiGua, yunChangingYao);

  const shiChangingYao = Math.floor((cycle.shiInYun - 1) / 2) + 1;
  const shiGua = deriveChangedHex(yunGua, shiChangingYao);

  const nianChangingYao = ((cycle.yearInShi - 1) % 6) + 1;
  const nianGua = deriveChangedHex(shiGua, nianChangingYao);

  return {
    huiGua: huiGua.name,
    yunGua: yunGua.name,
    shiGua: shiGua.name,
    nianGua: nianGua.name,
    changingYao: nianChangingYao,
    method: 'original',
  };
}

/**
 * 传统变爻位计算
 * 由该年在世卦60年周期中的位置决定动爻
 *
 * 传统方法：
 *   世卦管60年（2世×30年），每年在世卦60年周期中有一个位置（1-60）
 *   位置 % 6 = 动爻位（1-6），其中 0 视为 6
 *   例：鼎卦第1年(1984) → 1%6=1 → 初爻动
 *       鼎卦第6年(1989) → 6%6=0→6 → 上爻动
 *       鼎卦第7年(1990) → 7%6=1 → 初爻动
 *
 * @param yearInCycle60 该年在世卦60年周期中的位置（1-60）
 *   由 FANGYUAN_60 查找表确定：((year - 1984) % 60) + 1
 */
function calcBianYao(yearInCycle60: number): number {
  const pos = ((yearInCycle60 - 1) % 6) + 1; // 1-6
  return pos;
}

/**
 * 获取年份在世卦60年周期中的位置（1-60）
 * 以1984年（鼎卦）为起点，60年一循环
 * @param year 公历年份
 * @returns 60年周期中的位置（1-60）
 */
function getYearInCycle60(year: number): number {
  return (((year - 1984) % 60 + 60) % 60) + 1;
}

/**
 * 旧版变爻位计算（自定义公式）
 * @deprecated 非传统方法，已被 calcBianYao(yearInCycle60) 替代。
 *   保留仅作备选，以防传统公式在某些边缘 case 下出问题。
 *   公式：变爻位 = (出生年支数 + 流年天干数) % 6 + 1
 */
function calcBianYaoLegacy(birthYear: number, targetYear: number): number {
  const zhiNum = getDiZhiNumber(birthYear); // 1-12
  const ganNum = getTianGanIndex(targetYear) + 1; // 1-10
  return ((zhiNum + ganNum) % 6) + 1;
}

/**
 * 判断变爻正负（根据实际变爻位置的爻阴阳判定）
 *
 * 修正前：奇数位固定取负，偶数位固定取正（过度简化）
 * 修正后：根据值年卦在该爻位的实际阴阳判定
 *   - 阳爻变阴（阳→阴）→ 负值（失阳刚之力）
 *   - 阴爻变阳（阴→阳）→ 正值（得阳刚之助）
 *   - 上爻（第6位）仍固定为负（上爻动主不利，传统规则）
 *
 * @param bianYao 变爻位 1-6
 * @param annualHex 值年卦数据（用于读取该爻位的实际阴阳）
 */
function getBianYaoEffect(bianYao: number, annualHex: HexagramData): number {
  const base = BIAN_YAO_SCORES[bianYao] ?? 0;

  // 上爻固定为负（传统规则：上爻动主不利）
  if (bianYao === 6) return -30;

  // 根据值年卦在该爻位的实际阴阳判定
  const yinyang = getYaoYinyang(annualHex, bianYao);
  if (yinyang === 'yang') {
    // 阳爻动 → 阳变阴 → 负值
    return -Math.abs(base);
  } else {
    // 阴爻动 → 阴变阳 → 正值
    return Math.abs(base);
  }
}

/**
 * 计算方位修正
 */
function calcDirectionModifier(mingDirection: string, guaDirection: string): number {
  if (mingDirection === guaDirection) return 5;
  if (DIRECTION_CLASH[mingDirection] === guaDirection) return -5;
  return 0;
}

/**
 * 推导本命卦（邵雍起卦法）
 *
 * 委托 huangji_utils.deriveNatalGuaShaoyong 实现：
 *   上卦 = (年支序 + 月数 + 日数) % 8
 *   下卦 = (年支序 + 月数 + 日数 + 时辰序) % 8
 *   动爻 = (年支序 + 月数 + 日数 + 时辰序) % 6
 */
function deriveNatalGua(birth: BirthData): HexagramData {
  return deriveNatalGuaShaoyong(birth);
}

/**
 * 获取命宫方位（根据出生年地支推断）
 */
function getMingDirection(birthYear: number): string {
  const zhiIdx = ((birthYear - 4) % 12 + 12) % 12;
  const zhi = BRANCHES[zhiIdx];
  const map: Record<string, string> = {
    子: '正北', 丑: '东北', 寅: '东北', 卯: '正东',
    辰: '东南', 巳: '东南', 午: '正南', 未: '西南',
    申: '西南', 酉: '正西', 戌: '西北', 亥: '西北',
  };
  return map[zhi] || '西北';
}

// ═══════════════════════════════════════════
// 深化评分：月卦、日卦推导
// ═══════════════════════════════════════════

/**
 * 推导月卦
 */
/**
 * B5672（复审 §03 皇极）—— **月卦的语义必须写清**：这里是
 * 「目标年 × 出生月日时」的**投影**（序号只用 targetMonth/birth.day/birth.hour，
 * targetYear 不参与）⇒ 同一出生输入跨年，月卦子项**不变**；它**不是**任意流月卦。
 * 若产品要"任意流月流日"，需要显式目标日期 + 历法/闰日策略，不能靠改这个函数"看起来更丰富"。
 */
function deriveMonthlyHexagram(birth: BirthData, _targetYear: number, targetMonth: number): HexagramData {
  const monthSeq = ((targetMonth + birth.day + birth.hour) % 64) + 1;
  const upperIdx = Math.ceil(monthSeq / 8);
  const lowerIdx = ((monthSeq - 1) % 8) + 1;
  const upper = trigramByXiantianIndex(upperIdx);
  const lower = trigramByXiantianIndex(lowerIdx);
  return findHexagramByTrigrams(upper, lower) || HEXAGRAM_BY_NUMBER[monthSeq] || HEXAGRAMS[0];
}

/**
 * 推导日卦
 */
function deriveDailyHexagram(targetYear: number, targetMonth: number, targetDay: number): HexagramData {
  const yearSeq = getGanzhiIndex(targetYear) + 1;
  const daySeq = ((yearSeq + targetMonth + targetDay) % 64) + 1;
  const upperIdx = Math.ceil(daySeq / 8);
  const lowerIdx = ((daySeq - 1) % 8) + 1;
  const upper = trigramByXiantianIndex(upperIdx);
  const lower = trigramByXiantianIndex(lowerIdx);
  return findHexagramByTrigrams(upper, lower) || HEXAGRAM_BY_NUMBER[daySeq] || HEXAGRAMS[0];
}

/**
 * 计算两卦之间的生克制化分（使用共享 SHENG/KE 常量）
 */
function calcHexagramInteraction(guaA: HexagramData, guaB: HexagramData): { score: number; relation: string } {
  // B3865：两侧各自兜底后再比相等 ⇒ 都缺失会被判「比和 +10」；先判解析成功
  const elemARaw = TRIGRAM_ELEMENT[guaA.upperTrigram];
  const elemBRaw = TRIGRAM_ELEMENT[guaB.upperTrigram];
  const elemA = elemARaw ?? '土';
  const elemB = elemBRaw ?? '土';
  if (!elemARaw || !elemBRaw) {
    // B3865：缺数据 ⇒ 0 分 + 明确「无法判定」（旧实现 +10，比正常比和还高）
    return { score: 0, relation: '无法判定（卦象五行未解析，兜底值不代表结论）' };
  }

  if (elemA === elemB) return { score: 10, relation: `${elemA}与${elemB}比和` };
  if (SHENG[elemA] === elemB) return { score: 5, relation: `${elemA}生${elemB}（泄气）` };
  if (SHENG[elemB] === elemA) return { score: 8, relation: `${elemB}生${elemA}（相生助我）` };
  if (KE[elemA] === elemB) return { score: -5, relation: `${elemA}克${elemB}（我克）` };
  if (KE[elemB] === elemA) return { score: -8, relation: `${elemB}克${elemA}（克我）` };
  return { score: 0, relation: '无关' };
}

// B3923：`calcSeasonalModifier` 已收敛到 `huangji_season.ts`（此前本文件与 dayun 各有一份同名实现）

/**
 * B3951：本文件五处 `calcSeasonalModifier(TRIGRAM_ELEMENT[..] || '土', …)` 一并改空串 ——
 * `calcSeasonalModifier` 对空串返回 0（B3865/B3923 口径），即"不作时令修正"，不再按土气加减分。
 *
 * 计算元会运世契合度（本命卦与世卦/运卦的五行匹配度）
 * 评分范围 0-20 分（Task #30）
 */
function calcCosmicFitScore(
  natalGua: HexagramData,
  worldFortune: WorldFortuneResult,
): { score: number; description: string } {
  // B3951：三处 `|| '土'` 会让"卦五行未解析"按土参与比和/生/克，产出「五行比和，得天时之助」这类**断语**。
  // 现在：任一未解析 ⇒ 保持基准分 10，并明确"不作判定"（与 B3865/B3916 空串口径一致）。
  const natalElem = natalGua.element || TRIGRAM_ELEMENT[natalGua.upperTrigram] || '';
  const shiGuaElem = worldFortune.hexagrams.shiGua.element || TRIGRAM_ELEMENT[worldFortune.hexagrams.shiGua.upperTrigram] || '';
  const yunGuaElem = worldFortune.hexagrams.yunGua.element || TRIGRAM_ELEMENT[worldFortune.hexagrams.yunGua.upperTrigram] || '';
  if (!natalElem || !shiGuaElem || !yunGuaElem) {
    return { score: 10, description: '卦象五行未解析，元会运世契合度不作判定（不给吉凶断语）' };
  }

  let score = 10; // 基准分
  const parts: string[] = [];

  // 本命卦与世卦比较
  if (natalElem === shiGuaElem) {
    score += 5;
    parts.push(`本命卦${natalGua.name}（${natalElem}）与世卦${worldFortune.hexagrams.shiGuaName}（${shiGuaElem}）五行比和，得天时之助`);
  } else if (SHENG[shiGuaElem] === natalElem) {
    score += 4;
    parts.push(`世卦${worldFortune.hexagrams.shiGuaName}（${shiGuaElem}）生本命卦${natalGua.name}（${natalElem}），世运加持`);
  } else if (KE[shiGuaElem] === natalElem) {
    score -= 4;
    parts.push(`世卦${worldFortune.hexagrams.shiGuaName}（${shiGuaElem}）克本命卦${natalGua.name}（${natalElem}），天时压制`);
  } else if (SHENG[natalElem] === shiGuaElem) {
    score -= 2;
    parts.push(`本命卦${natalGua.name}（${natalElem}）生世卦${worldFortune.hexagrams.shiGuaName}（${shiGuaElem}），精力外泄于时势`);
  }

  // 本命卦与运卦比较
  if (natalElem === yunGuaElem) {
    score += 3;
    parts.push(`与运卦${worldFortune.hexagrams.yunGuaName}（${yunGuaElem}）比和，大运共振`);
  } else if (SHENG[yunGuaElem] === natalElem) {
    score += 3;
    parts.push(`运卦${worldFortune.hexagrams.yunGuaName}（${yunGuaElem}）生本命卦（${natalElem}），大运加持`);
  } else if (KE[yunGuaElem] === natalElem) {
    score -= 3;
    parts.push(`运卦${worldFortune.hexagrams.yunGuaName}（${yunGuaElem}）克本命卦（${natalElem}），大运阻力`);
  }

  score = Math.max(0, Math.min(20, score));
  return { score, description: parts.length > 0 ? parts.join('；') + '。' : '本命卦与当前元会运世无显著五行互动。' };
}

/**
 * 计算四柱干支与值年卦的交互分（Task #30）
 * 将出生年/月天干地支的五行与值年卦五行做生克分析
 * 评分范围 0-20 分
 */
function calcBaziGuaInteractionScore(
  birth: BirthData,
  natalGua: HexagramData,
  annualGua: HexagramData,
): { score: number; details: string[] } {
  const yearGanIdx = ((birth.year - 4) % 10 + 10) % 10;
  const yearZhiIdx = ((birth.year - 4) % 12 + 12) % 12;
  const yearGan = TIANGAN[yearGanIdx];
  const yearZhi = BRANCHES[yearZhiIdx];
  const monthZhiIdx = ((birth.month + 1) % 12 + 12) % 12;
  const monthZhi = BRANCHES[monthZhiIdx];

  // B3951：同族（五处 `|| '土'`）——未解析就不判，避免"年干与本命卦比和，先天根基稳固"这类断语凭空出现
  const yearGanElem = TIANGAN_ELEM[yearGan] || '';
  const yearZhiElem = DIZHI_ELEM[yearZhi] || '';
  const monthZhiElem = DIZHI_ELEM[monthZhi] || '';
  const guaElem = annualGua.element || TRIGRAM_ELEMENT[annualGua.upperTrigram] || '';
  const natalElem = natalGua.element || TRIGRAM_ELEMENT[natalGua.upperTrigram] || '';
  if (!yearGanElem || !yearZhiElem || !monthZhiElem || !guaElem || !natalElem) {
    return { score: 10, details: ['五行未解析，四柱与值年卦交互不作判定'] };
  }

  let score = 10;
  const details: string[] = [];

  // 年干与本命卦五行
  if (yearGanElem === natalElem) {
    score += 3;
    details.push(`年干${yearGan}（${yearGanElem}）与本命卦（${natalElem}）比和，先天根基稳固`);
  } else if (KE[yearGanElem] === natalElem) {
    score -= 3;
    details.push(`年干${yearGan}（${yearGanElem}）克本命卦（${natalElem}），早年有压力但锻炼意志`);
  } else if (SHENG[yearGanElem] === natalElem) {
    score += 3;
    details.push(`年干${yearGan}（${yearGanElem}）生本命卦（${natalElem}），先天得助力`);
  } else if (SHENG[natalElem] === yearGanElem) {
    score -= 1;
    details.push(`本命卦（${natalElem}）生年干${yearGan}（${yearGanElem}），早年精力外泄`);
  }

  // 年支与值年卦五行
  if (yearZhiElem === guaElem) {
    score += 3;
    details.push(`年支${yearZhi}（${yearZhiElem}）与值年卦${annualGua.name}（${guaElem}）比和，流年顺遂`);
  } else if (SHENG[yearZhiElem] === guaElem) {
    score += 2;
    details.push(`年支${yearZhi}（${yearZhiElem}）生值年卦（${guaElem}），先天根基助流年`);
  } else if (KE[yearZhiElem] === guaElem) {
    score -= 2;
    details.push(`年支${yearZhi}（${yearZhiElem}）克值年卦（${guaElem}），根基与流年相冲`);
  }

  // 月支与值年卦五行
  if (monthZhiElem === guaElem) {
    score += 2;
    details.push(`月支${monthZhi}（${monthZhiElem}）与值年卦（${guaElem}）比和，月令助力流年`);
  } else if (SHENG[monthZhiElem] === guaElem) {
    score += 1;
    details.push(`月支${monthZhi}（${monthZhiElem}）生值年卦（${guaElem}），月令生扶流年`);
  }

  score = Math.max(0, Math.min(20, score));
  return { score, details };
}

/**
 * 生成个人化解读文本（约300字）（Task #30）
 *
 * @param natalGua 本命卦数据
 * @param annualGua 值年卦数据
 * @param cosmicCycle 元会运世位置
 * @param worldFortune 天运信息
 * @param birth 出生数据
 * @param cosmicFit 元会运世契合度结果
 * @param baziDetails 四柱干支交互详情
 * @param tiyong 体用关系分析
 */
function generatePersonalizedReading(
  natalGua: HexagramData,
  annualGua: HexagramData,
  cosmicCycle: CosmicCycle,
  worldFortune: WorldFortuneResult,
  birth: BirthData,
  cosmicFit: { score: number; description: string },
  baziDetails: string[],
  tiyong: TiyongAnalysis,
): string {
  const HUI_NAMES: Record<number, string> = {
    1: '子会·复卦', 2: '丑会·临卦', 3: '寅会·泰卦', 4: '卯会·大壮卦',
    5: '辰会·夬卦', 6: '巳会·乾卦', 7: '午会·姤卦', 8: '未会·遁卦',
    9: '申会·否卦', 10: '酉会·观卦', 11: '戌会·剥卦', 12: '亥会·坤卦',
  };

  // B3951：三处 `|| '土'` 会拼出「本命卦X五行属土」「与本命卦五行比和，主顺遂平和」这类**流年断语**。
  // 现在：任一未解析 ⇒ 相关段落改说"未解析、不作判定"（不逐条落土）。
  const natalElem = natalGua.element || TRIGRAM_ELEMENT[natalGua.upperTrigram] || '';
  const annualElem = annualGua.element || TRIGRAM_ELEMENT[annualGua.upperTrigram] || '';
  const huiName = HUI_NAMES[cosmicCycle.hui] || `第${cosmicCycle.hui}会`;

  const lines: string[] = [];

  // ── 第一段：元会运世大周期定位 ──
  const shiGuaElem = worldFortune.hexagrams.shiGua.element || TRIGRAM_ELEMENT[worldFortune.hexagrams.shiGua.upperTrigram] || '';
  lines.push(`【天命定位】生于${huiName}主事之时，当前世卦${worldFortune.hexagrams.shiGuaName}${shiGuaElem ? `（${shiGuaElem}）` : ''}当令。` +
    `本命卦${natalGua.name}${natalElem ? `五行属${natalElem}` : '五行未解析（不作五行判定）'}，${cosmicFit.description}`);

  // ── 第二段：值年卦与本命卦交互 ──
  let annualRelText: string;
  if (!natalElem || !annualElem) {
    annualRelText = `今年值年卦为${annualGua.name}，但其五行或本命卦五行未解析，**本年五行生克不作判定**（不给顺逆断语）。`;
  } else if (natalElem === annualElem) {
    annualRelText = `今年值年卦为${annualGua.name}，${annualGua.name}属${annualElem}，与本命卦${natalGua.name}（${natalElem}）五行比和，主顺遂平和，内外同气，诸事无碍。`;
  } else if (SHENG[annualElem] === natalElem) {
    annualRelText = `今年值年卦为${annualGua.name}，${annualGua.name}属${annualElem}，生本命卦${natalGua.name}（${natalElem}），主得流年生扶，贵人助力，运势上扬。`;
  } else if (SHENG[natalElem] === annualElem) {
    annualRelText = `今年值年卦为${annualGua.name}，${annualGua.name}属${annualElem}，本命卦${natalGua.name}（${natalElem}）生值年卦，主体气外泄，付出增多，宜量力而行。`;
  } else if (KE[annualElem] === natalElem) {
    annualRelText = `今年值年卦为${annualGua.name}，${annualGua.name}属${annualElem}，克本命卦${natalGua.name}（${natalElem}），主流年压力增大，宜韬光养晦，谨慎应对。`;
  } else if (KE[natalElem] === annualElem) {
    annualRelText = `今年值年卦为${annualGua.name}，${annualGua.name}属${annualElem}，本命卦${natalGua.name}（${natalElem}）克值年卦，主费力可得，需加倍努力方有成果。`;
  } else {
    annualRelText = `今年值年卦为${annualGua.name}（${annualElem}），与本命卦${natalGua.name}（${natalElem}）五行互动一般，流年无显著助力亦无大碍。`;
  }
  lines.push(`【流年卦象】${annualRelText}`);

  // ── 第三段：四柱干支与卦象配合 ──
  if (baziDetails.length > 0) {
    lines.push(`【干支配合】${baziDetails.slice(0, 3).join('；')}。`);
  } else {
    lines.push('【干支配合】四柱干支与卦象无显著特殊互动，运势以卦气为主。');
  }

  // ── 第四段：综合建议 ──
  const totalIndic = cosmicFit.score + (tiyong.score / 5);
  if (totalIndic >= 20) {
    lines.push('【综合提示】天时地利俱佳，本命卦得元会运世之助且流年卦气旺盛，宜积极进取，把握机遇，大事可成。');
  } else if (totalIndic >= 14) {
    lines.push('【综合提示】运势整体向好，本命卦与天时基本契合，流年卦气平顺，宜稳中求进，顺势而为。');
  } else if (totalIndic >= 8) {
    lines.push('【综合提示】运势平淡偏弱，本命卦与天时有摩擦，流年卦气一般，宜守成为主，静待时机。');
  } else {
    lines.push('【综合提示】运势低迷，本命卦受天时压制，流年卦气不足，宜韬光养晦，修身养性，不宜冒进。');
  }

  return lines.join('\n');
}

/**
 * 根据日干与目标天干计算十神关系
 */
function getTenDeity(dayGan: string, targetGan: string): string | undefined {
  if (!dayGan || !targetGan) return undefined;
  const dayElem = TIANGAN_ELEM[dayGan];
  const targetElem = TIANGAN_ELEM[targetGan];
  if (!dayElem || !targetElem) return undefined;

  const dayGanIdx = TIANGAN.indexOf(dayGan);
  const targetGanIdx = TIANGAN.indexOf(targetGan);
  const samePolarity = (dayGanIdx % 2) === (targetGanIdx % 2);

  if (dayElem === targetElem) return samePolarity ? '比肩' : '劫财';
  if (SHENG[dayElem] === targetElem) return samePolarity ? '食神' : '伤官';
  if (KE[dayElem] === targetElem) return samePolarity ? '偏财' : '正财';
  if (SHENG[targetElem] === dayElem) return samePolarity ? '偏印' : '正印';
  if (KE[targetElem] === dayElem) return samePolarity ? '七杀' : '正官';
  return undefined;
}

/**
 * 构建详细卦运报告
 */
function buildGuaReport(
  natalGua: HexagramData, annualGua: HexagramData, monthGua: HexagramData, dayGua: HexagramData,
  natalScore: number, annualScore: number, monthScore: number, dayScore: number,
  interactionScore: number, worldFortune?: WorldFortuneResult,
  liuqin?: HuangjiLiuqinResult,
): string {
  const lines: string[] = [];
  lines.push('═══ 皇极经世卦运报告 ═══');
  lines.push(`本命卦：${natalGua.name}（${TRIGRAM_ELEMENT[natalGua.upperTrigram]}）卦气${natalGua.energy}分 → 评分${natalScore}`);
  lines.push(`值年卦：${annualGua.name}（${TRIGRAM_ELEMENT[annualGua.upperTrigram]}）卦气${annualGua.energy}分 → 评分${annualScore}`);
  lines.push(`月卦：${monthGua.name}（${TRIGRAM_ELEMENT[monthGua.upperTrigram]}）卦气${monthGua.energy}分 → 评分${monthScore}`);
  lines.push(`日卦：${dayGua.name}（${TRIGRAM_ELEMENT[dayGua.upperTrigram]}）卦气${dayGua.energy}分 → 评分${dayScore}`);
  lines.push(`卦间生克制化分：${interactionScore}`);

  if (worldFortune) {
    lines.push(`天运：第${worldFortune.cycle.yuan}元·${worldFortune.cycle.hui}会·${worldFortune.cycle.yunInHui}运·${worldFortune.cycle.shiInYun}世`);
    lines.push(`  会卦${worldFortune.hexagrams.huiGuaName}·运卦${worldFortune.hexagrams.yunGuaName}·世卦${worldFortune.hexagrams.shiGuaName}`);
    lines.push(`  天运综合分：${worldFortune.worldFortune}`);
  }

  const avgScore = (natalScore + annualScore + monthScore + dayScore) / 4 + interactionScore * 0.2;
  if (avgScore >= 75) lines.push('综合判断：运势昌隆，诸事顺遂，宜积极进取。');
  else if (avgScore >= 60) lines.push('综合判断：运势平顺，稳中向好，宜把握机遇。');
  else if (avgScore >= 45) lines.push('综合判断：运势平淡，宜守不宜攻，静待时机。');
  else lines.push('综合判断：运势低迷，宜韬光养晦，谨言慎行。');

  // ── 六亲属相推断（Task #314）──
  if (liuqin && liuqin.liuqin.length > 0) {
    lines.push('');
    lines.push('═══ 六亲属相推断 ═══');
    lines.push(liuqin.summary);
    for (const item of liuqin.liuqin) {
      lines.push(`${item.relation}：${item.zodiacText || item.element} [${item.tiyongRelation}]`);
      lines.push(`  ${item.description}`);
    }
  }

  return lines.join('\n');
}

// ═══════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════

/**
 * 皇极经世排算主函数
 * @param birthData 出生数据
 * @param targetYear 目标年份
 * @param range 逐年计算范围（默认前后各20年）
 * @returns HuangjiResult 皇极经世完整结果
 */
export function calculateHuangji(
  birthData: BirthData,
  targetYear: number,
  range: number = 20,
): HuangjiResult {
  const natalGua = deriveNatalGua(birthData);
  const mingDir = getMingDirection(birthData.year);

  // 目标年的值年卦（以 FANGYUAN_60 查找表为主源）
  const { hex, upper, lower, guaSeq } = deriveAnnualHexagram(targetYear);
  const yearInCycle60 = getYearInCycle60(targetYear);
  const bianYao = calcBianYao(yearInCycle60);
  const bianYaoEffect = getBianYaoEffect(bianYao, hex); // 传入值年卦以判定实际阴阳
  const dirModifier = calcDirectionModifier(mingDir, hex.direction);
  const rawScore = hex.energy + bianYaoEffect + dirModifier;
  const finalScore = Math.max(0, Math.min(100, rawScore));

  // ── 深化评分：四层卦象推导 ──
  const targetMonth = birthData.month;
  const targetDay = birthData.day;
  const monthGua = deriveMonthlyHexagram(birthData, targetYear, targetMonth);
  const dayGua = deriveDailyHexagram(targetYear, targetMonth, targetDay);

  // 本命卦评分
  const natalSeasonal = calcSeasonalModifier(TRIGRAM_ELEMENT[natalGua.upperTrigram] || '', targetMonth);
  const natalScore = Math.max(0, Math.min(100, natalGua.energy + calcDirectionModifier(mingDir, natalGua.direction) + natalSeasonal));

  const annualScore = Math.max(0, Math.min(100, finalScore));

  const monthSeasonal = calcSeasonalModifier(TRIGRAM_ELEMENT[monthGua.upperTrigram] || '', targetMonth);
  const monthScore = Math.max(0, Math.min(100, monthGua.energy + monthSeasonal));

  const daySeasonal = calcSeasonalModifier(TRIGRAM_ELEMENT[dayGua.upperTrigram] || '', targetMonth);
  const dayScore = Math.max(0, Math.min(100, dayGua.energy + daySeasonal));

  const interact1 = calcHexagramInteraction(natalGua, hex);
  const interact2 = calcHexagramInteraction(hex, monthGua);
  const interact3 = calcHexagramInteraction(monthGua, dayGua);
  const interactionScore = interact1.score + interact2.score + interact3.score;

  // ── 天运信息（元会运世） ──
  const cosmicCycle = locateCosmicPosition(targetYear);
  const worldFortune = calculateWorldFortune(cosmicCycle);

  // ── 个人命卦与天运交互 ──
  const personalWorld = interactPersonalAndWorld(natalGua.name, worldFortune.hexagrams.shiGuaName, natalScore);

  // ── 爻辞 ──
  const yaoTexts = getYaoTexts(guaSeq);
  const expandedYaoTexts = getExpandedYaoTexts(guaSeq);

  // ── 完整卦辞+大象传 ──
  const guaCiAndDaxiang = getGuaCiAndDaXiang(guaSeq);
  const natalGuaCiAndDaxiang = getGuaCiAndDaXiang(HEXAGRAM_MAP[natalGua.name]?.number || 1);

  // ── 原法值年卦推导（已弃用，仅作参考） ──
  const yearDerivation = deriveYearHexagramByOriginalMethod(targetYear);

  // ── 体用关系分析（本命卦为体，值年卦为用）──
  const tiyong = analyzeTiyong(natalGua.name, hex.name);
  const fullTiyong = analyzeFullTiyong(natalGua.name, hex.name, bianYao);

  // ── 年度月度卦历（保留12月版兼容，主用6值月卦版）──
  const monthlyCalendar = calculateMonthlyHexagrams(targetYear, birthData);
  const sixMonthlyCalendar = calculateSixMonthlyHexagrams(targetYear, birthData);

  // ── 大限卦体系（8步大运覆盖80年）──
  const dayunSystem = calculateDayunHexagramSystem(birthData, 8);

  // ── 阴阳消长分析 ──
  const natalYinyang = getYinyangCycle(natalGua.name);
  const annualYinyang = getYinyangCycle(hex.name);

  // ── 卦变分析 ──
  const guaBian = analyzeGuaBian(natalGua.name);

  // ── 六亲推断（基于本命卦体用关系 + 八字交叉验证）──
  const yearGanIdx = ((birthData.year - 4) % 10 + 10) % 10;
  const monthGanIdx = ((birthData.year - 4) % 10 + birthData.month + 1) % 10;
  const dayGanIdx = getGanzhiDayIndex(birthData.year, birthData.month, birthData.day, 0) % 10;
  const hourGanIdx = (dayGanIdx * 2 + birthData.hour) % 10;

  const yearGan = TIANGAN[((yearGanIdx) % 10 + 10) % 10];
  const monthGan = TIANGAN[((monthGanIdx) % 10 + 10) % 10];
  const dayGan = TIANGAN[((dayGanIdx) % 10 + 10) % 10];
  const hourGan = TIANGAN[((hourGanIdx) % 10 + 10) % 10];

  const baziInput: BaziLiuqinInput = {
    dayGan,
    yearGan,
    monthGan,
    hourGan,
    yearTenDeity: getTenDeity(dayGan, yearGan),
    monthTenDeity: getTenDeity(dayGan, monthGan),
    hourTenDeity: getTenDeity(dayGan, hourGan),
  };
  const liuqin = analyzeHuangjiLiuqin(natalGua, baziInput);

  // ── Task #30：元会运世契合度评分（本命卦与世卦/运卦的五行匹配度，0-20分）──
  const cosmicFit = calcCosmicFitScore(natalGua, worldFortune);

  // ── Task #30：四柱干支与值年卦交互评分（0-20分）──
  const baziInteraction = calcBaziGuaInteractionScore(birthData, natalGua, hex);

  // ── 综合评分：四层加权 + 生克制化 + 天运叠加 + Task #30新维度 ──
  const fourLayerAvg = natalScore * 0.30 + annualScore * 0.35 + monthScore * 0.20 + dayScore * 0.15;
  const deepScore = Math.max(0, Math.min(100, Math.round(
    fourLayerAvg + interactionScore * 0.5
    + (personalWorld.interactionScore - 50) * 0.2
    + (cosmicFit.score - 10) * 0.5       // 元会运世契合度修正（基准10分）
    + (baziInteraction.score - 10) * 0.5, // 四柱干支交互修正（基准10分）
  )));

  // ── Task #30：个人化解读文本（约300字）──
  const personalizedReading = generatePersonalizedReading(
    natalGua, hex, cosmicCycle, worldFortune,
    birthData, cosmicFit, baziInteraction.details, tiyong,
  );

  // ── Task #37：个性化条文匹配（皇极天书6143条，ID 14001-20143）──
  const matchedClauses = matchHuangjiClauses(natalGua, hex, birthData);
  logger.debug('huangji', '[huangji] matchedClauses count:', matchedClauses.length, 'IDs:', matchedClauses.map(m => m.clauseId));

  // ── 详细卦运报告 ──
  const guaReport = buildGuaReport(
    natalGua, hex, monthGua, dayGua,
    natalScore, annualScore, monthScore, dayScore,
    interactionScore, worldFortune,
    liuqin,
  );

  // 逐年分值计算：从出生年到未来 targetYear + range，每年独立计算值年卦+变爻+变卦+爻辞
  // 值年卦体系考证（2026-08，A2-1/A4-1 闭环）：主源采用邵雍先天方圆图 60 值年卦表（FANGYUAN_60）——
  //   以 1984 甲子年（鼎卦）起 60 年一循环、跳过乾坤坎离四正卦，与《皇极经世》通行值年卦表一致
  //   （2024 丰/2025 革/2026 同人等业界权威年卦均吻合，考证见 tests/engine/huangji_yearly_hexagram_audit.test.ts）。
  //   原法（deriveYearHexagramByOriginalMethod，元会运世逐级变爻推演）与 huangji_cycles.ts 的
  //   deriveWorldHexagrams 存在函数级推导差异（deriveChangedHex vs deriveChangedHexagram），
  //   其元会运世定位参数未经权威表核对，仅保留为参考字段（yearDerivation），不作为评分源。
  const yearlyScores: HuangjiYearScore[] = [];
  const startYear = Math.min(birthData.year, targetYear - range);
  // 逐年卦气分覆盖 80 年：从出生年起至少排到出生+80 年，同时兼容 targetYear 前后 range 范围
  const endYear = Math.max(targetYear + range, birthData.year + 80);
  for (let y = startYear; y <= endYear; y++) {
    const yResult = deriveAnnualHexagram(y);
    const yBianYao = calcBianYao(getYearInCycle60(y));
    const yBianGua = deriveChangedHex(yResult.hex, yBianYao);
    const yBianEffect = getBianYaoEffect(yBianYao, yResult.hex);
    const yDirMod = calcDirectionModifier(mingDir, yResult.hex.direction);
    const yAnnualScore = Math.max(0, Math.min(100, yResult.hex.energy + yBianEffect + yDirMod));

    // 变爻爻辞：取本卦在变爻位的爻辞作为流年注解
    const yYaoTexts = getYaoTexts(yResult.hex.number);
    const yBianYaoText = yYaoTexts.find(t => t.yaoPosition === yBianYao);
    const yPhrase = yBianYaoText
      ? `${yBianYaoText.yaoLabel}：${yBianYaoText.originalText}（${yBianYaoText.interpretation}）`
      : undefined;

    // 流年月卦/日卦：使用该年的目标月份和日期，而非出生月日
    const yTargetMonth = ((y - birthData.year) % 12) + 1;
    const yTargetDay = birthData.day;
    const yMonthGua = deriveMonthlyHexagram(birthData, y, yTargetMonth);
    const yDayGua = deriveDailyHexagram(y, yTargetMonth, yTargetDay);

    // 四层评分：本命卦 + 值年卦 + 月卦 + 日卦
    const yMonthSeasonal = calcSeasonalModifier(TRIGRAM_ELEMENT[yMonthGua.upperTrigram] || '', yTargetMonth);
    const yMonthScore = Math.max(0, Math.min(100, yMonthGua.energy + yMonthSeasonal));
    const yDaySeasonal = calcSeasonalModifier(TRIGRAM_ELEMENT[yDayGua.upperTrigram] || '', yTargetMonth);
    const yDayScore = Math.max(0, Math.min(100, yDayGua.energy + yDaySeasonal));

    const yFinal = Math.max(0, Math.min(100, Math.round(
      natalScore * 0.30 + yAnnualScore * 0.35 + yMonthScore * 0.20 + yDayScore * 0.15,
    )));

    const yDomain = extractHuangjiDomain(yPhrase);
    const yFormula = `值年卦${yResult.hex.name}（卦气${yResult.hex.energy}），${yBianYao}爻动化${yBianGua.name}，四层加权：本命${natalScore.toFixed(0)}×0.30 + 值年${yAnnualScore.toFixed(0)}×0.35 + 月卦${yMonthScore.toFixed(0)}×0.20 + 日卦${yDayScore.toFixed(0)}×0.15`;

    yearlyScores.push({
      year: y,
      gua: yResult.hex.name,
      energy: yResult.hex.energy,
      bianYao: yBianYao,
      bianGua: yBianGua.name,
      phrase: yPhrase,
      finalScore: yFinal,
      domain: yDomain,
      formula: yFormula,
      hexagramDerivation: [
        `值年卦=${yResult.hex.name}（上${yResult.upper}下${yResult.lower}，卦气${yResult.hex.energy}）`,
        `变爻位=${yBianYao}（60年周期位置${getYearInCycle60(y)}，${yBianYao}爻动）`,
        `变卦=${yBianGua.name}`,
        `纳甲：流年干支${TIANGAN[((y - 4) % 10 + 10) % 10]}${BRANCHES[((y - 4) % 12 + 12) % 12]}，方位${yResult.hex.direction}`,
      ],
    });
  }

  return {
    natalGua: natalGua.name,
    annualGua: hex.name,
    guaSequence: guaSeq,
    upperTrigram: upper,
    lowerTrigram: lower,
    bianYao,
    bianYaoEffect,
    guaEnergy: hex.energy,
    direction: hex.direction,
    finalScore: deepScore,
    yearlyScores,
    score: deepScore,
    monthGua: monthGua.name,
    monthGuaBasis: {
      semantics: 'target-year x birth-month-day-hour projection',
      targetYearIgnoredInMonthSeq: true,
      arbitraryMonthlySupported: false,
      note: '月卦按「目标年 × 出生月日时」投影，不是任意流月卦；跨年同一出生输入该子项不变',
    },
    dayGua: dayGua.name,
    natalScore,
    annualScore,
    monthScore,
    dayScore,
    interactionScore,
    cosmicCycle,
    worldFortune,
    personalWorld,
    yaoTexts,
    expandedYaoTexts,
    guaReport,
    yearDerivation,
    tiyong,
    fullTiyong,
    monthlyCalendar,
    dayunSystem,
    natalYinyang,
    annualYinyang,
    guaBian,
    guaCiAndDaxiang,
    natalGuaCiAndDaxiang,
    liuqin,
    sixMonthlyCalendar,
    personalizedReading,
    cosmicFitScore: cosmicFit.score,
    baziGuaScore: baziInteraction.score,
    matchedClauses,
  };
}
