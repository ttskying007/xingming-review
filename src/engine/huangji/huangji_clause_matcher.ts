/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 皇极经世 · 个性化条文匹配器
 *
 * 基于皇极天书6143条条文（ID 14001-20143，domain='special'），
 * 结合命主本命卦、值年卦、四柱干支，生成个性化条文匹配。
 *
 * 解决：不同命主值年卦相同却得到完全相同文本的问题。
 */

import { TIANGAN, BRANCHES } from '../constants.ts';
import {
  XIANTIAN_ORDER,
  HEXAGRAM_MAP,
  TRIGRAM_ELEMENT,
  type HexagramData,
} from './huangji_hexagrams.ts';
import {
  getClauseById,
  getClausesByIdRange,
  type TiebanClause,
} from '../tieban/tieban_clause_index.ts';
import { type BirthData } from './huangji_utils.ts';

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

/** 单条匹配结果 */
export interface HuangjiClauseMatch {
  /** 条文ID（14001-20143） */
  clauseId: number;
  /** 条文原文 */
  clauseText: string;
  /** 匹配卦象来源描述（如"本命卦乾·值年卦革"） */
  guaSource: string;
  /** 置信度（0-1，越高越相关） */
  confidence: number;
  /** 个性化上下文解读（2-3句） */
  contextReading: string;
  /** 完整条文对象 */
  clause: TiebanClause;
}

// ═══════════════════════════════════════════
// 常量
// ═══════════════════════════════════════════

/** 皇极天书条文ID区间 */
const CLAUSE_ID_MIN = 14001;
const CLAUSE_ID_MAX = 20143;
const CLAUSE_ID_RANGE = CLAUSE_ID_MAX - CLAUSE_ID_MIN + 1; // 6143

/** 天干五行映射 */
const TIANGAN_ELEM: Record<string, string> = {
  '甲': '木', '乙': '木', '丙': '火', '丁': '火', '戊': '土',
  '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
};

/** 地支五行映射 */
const DIZHI_ELEM: Record<string, string> = {
  '子': '水', '丑': '土', '寅': '木', '卯': '木', '辰': '土', '巳': '火',
  '午': '火', '未': '土', '申': '金', '酉': '金', '戌': '土', '亥': '水',
};

/** 时辰对应小时映射（用于解读） */
const SHICHEN_HOURS: Record<string, string> = {
  '子': '23:00-01:00', '丑': '01:00-03:00', '寅': '03:00-05:00',
  '卯': '05:00-07:00', '辰': '07:00-09:00', '巳': '09:00-11:00',
  '午': '11:00-13:00', '未': '13:00-15:00', '申': '15:00-17:00',
  '酉': '17:00-19:00', '戌': '19:00-21:00', '亥': '21:00-23:00',
};

// ═══════════════════════════════════════════
// 工具函数
// ═══════════════════════════════════════════

/**
 * 计算六十四卦先天序号（0-63）
 * 取上卦先天序号(0-7) × 8 + 下卦先天序号(0-7)
 * 先天八卦序：乾0 兑1 离2 震3 巽4 坎5 艮6 坤7
 */
function hexagramXiantianSeq(hex: HexagramData): number {
  const upperIdx = XIANTIAN_ORDER.indexOf(hex.upperTrigram as typeof XIANTIAN_ORDER[number]);
  const lowerIdx = XIANTIAN_ORDER.indexOf(hex.lowerTrigram as typeof XIANTIAN_ORDER[number]);
  const u = upperIdx >= 0 ? upperIdx : 0;
  const l = lowerIdx >= 0 ? lowerIdx : 0;
  return u * 8 + l;
}

/**
 * 计算日干序号（0-9）
 * 基于已知参考日推算：2000年1月1日 = 甲子日（干序0）
 * 注：此处为近似推算，用于生成确定性ID，非严格天文历算
 */
function getDayGanIndex(year: number, month: number, day: number): number {
  // 参考日：2000-01-01 设为干序0（甲）
  const refDate = new Date(2000, 0, 1);
  const targetDate = new Date(year, month - 1, day);
  const diffDays = Math.round((targetDate.getTime() - refDate.getTime()) / 86400000);
  return ((diffDays % 10) + 10) % 10;
}

/**
 * 获取时辰地支（根据出生小时）
 */
function getHourZhi(hour: number): string {
  // 子时23-1, 丑时1-3, ...
  const hourZhiMap: [number, number, string][] = [
    [23, 24, '子'], [0, 1, '子'], [1, 3, '丑'], [3, 5, '寅'],
    [5, 7, '卯'], [7, 9, '辰'], [9, 11, '巳'], [11, 13, '午'],
    [13, 15, '未'], [15, 17, '申'], [17, 19, '酉'], [19, 21, '戌'],
    [21, 23, '亥'],
  ];
  for (const [start, end, zhi] of hourZhiMap) {
    if (hour >= start && hour < end) return zhi;
  }
  return '子';
}

/**
 * 获取年干（根据出生年份）
 */
function getYearGan(year: number): string {
  const idx = ((year - 4) % 10 + 10) % 10;
  return TIANGAN[idx];
}

/**
 * 获取年支（根据出生年份）
 */
function getYearZhi(year: number): string {
  const idx = ((year - 4) % 12 + 12) % 12;
  return BRANCHES[idx];
}

/**
 * 将候选ID映射到皇极天书条文区间（14001-20143）
 */
function mapToClauseRange(rawId: number): number {
  return CLAUSE_ID_MIN + (((rawId % CLAUSE_ID_RANGE) + CLAUSE_ID_RANGE) % CLAUSE_ID_RANGE);
}

// ═══════════════════════════════════════════
// 核心函数
// ═══════════════════════════════════════════

/**
 * 生成皇极条文候选ID列表（3-5个）
 *
 * 生成逻辑：
 *   - 本命卦先天序号(0-63) × 100 + 值年卦先天序号(0-63) → 基础ID
 *   - 加上出生年支序号(1-12) × 日干序号(1-10) 的偏移
 *   - 映射到皇极天书条文区间(14001-20143)
 *
 * @param natalGua 本命卦数据
 * @param annualGua 值年卦数据
 * @param birth 出生数据
 * @returns 3-5个候选条文ID
 */
export function generateHuangjiClauseId(
  natalGua: HexagramData,
  annualGua: HexagramData,
  birth: BirthData,
): number[] {
  const natalSeq = hexagramXiantianSeq(natalGua);   // 0-63
  const annualSeq = hexagramXiantianSeq(annualGua);  // 0-63

  const yearZhiIdx = ((birth.year - 4) % 12 + 12) % 12;  // 0-11
  const dayGanIdx = getDayGanIndex(birth.year, birth.month, birth.day);  // 0-9
  const yearGanIdx = ((birth.year - 4) % 10 + 10) % 10;  // 0-9
  const hourZhi = getHourZhi(birth.hour);
  const hourZhiIdx = BRANCHES.indexOf(hourZhi);  // 0-11

  // 基础ID：本命卦×100 + 值年卦（0-6363）
  const baseId = natalSeq * 100 + annualSeq;

  // 主偏移：年支序号(1-12) × 日干序号(1-10)（1-120）
  const mainOffset = (yearZhiIdx + 1) * (dayGanIdx + 1);

  // 生成5个候选ID（使用不同的干支组合偏移）
  const candidates: number[] = [
    mapToClauseRange(baseId + mainOffset),
    mapToClauseRange(baseId + mainOffset + (yearGanIdx + 1) * 7),
    mapToClauseRange(baseId * 3 + mainOffset + (hourZhiIdx + 1) * 11),
    mapToClauseRange(baseId + (yearZhiIdx + 1) * (yearGanIdx + 1) * 13 + dayGanIdx),
    mapToClauseRange(baseId * 7 + mainOffset + (hourZhiIdx + 1) * (dayGanIdx + 1) * 3),
  ];

  // 去重
  return [...new Set(candidates)];
}

/**
 * 匹配皇极天书条文
 *
 * @param natalGua 本命卦数据
 * @param annualGua 值年卦数据
 * @param birth 出生数据
 * @returns 匹配到的条文列表（含ID、内容、置信度、个性化解读）
 */
export function matchHuangjiClauses(
  natalGua: HexagramData,
  annualGua: HexagramData,
  birth: BirthData,
): HuangjiClauseMatch[] {
  const candidateIds = generateHuangjiClauseId(natalGua, annualGua, birth);
  const guaSource = `本命卦${natalGua.name}·值年卦${annualGua.name}`;

  const matches: HuangjiClauseMatch[] = [];

  for (let i = 0; i < candidateIds.length; i++) {
    const id = candidateIds[i];
    const clause = getClauseById(id);

    // 仅接受皇极天书区间内的条文
    if (!clause || clause.id < CLAUSE_ID_MIN || clause.id > CLAUSE_ID_MAX) {
      continue;
    }

    // 置信度：第1个候选最高，递减
    const confidence = Math.max(0.5, 1.0 - i * 0.12);

    // 生成个性化上下文解读
    const contextReading = generateClauseContextReading(clause, natalGua, annualGua, birth);

    matches.push({
      clauseId: clause.id,
      clauseText: clause.clause,
      guaSource,
      confidence,
      contextReading,
      clause,
    });
  }

  // 按置信度降序排列
  return matches.sort((a, b) => b.confidence - a.confidence);
}

/**
 * 为匹配到的条文生成个性化上下文解读（2-3句）
 *
 * 将条文内容与命主的具体出生信息（时辰、年干支、五行等）进行关联，
 * 生成与命主具体信息相关的解读文本。
 */
export function generateClauseContextReading(
  clause: TiebanClause,
  natalGua: HexagramData,
  annualGua: HexagramData,
  birth: BirthData,
): string {
  const text = clause.clause;
  const parts: string[] = [];

  // ── 提取命主基本信息 ──
  const yearGan = getYearGan(birth.year);
  const yearZhi = getYearZhi(birth.year);
  const hourZhi = getHourZhi(birth.hour);
  // B3963：年干支五行查不到 ⇒ 空串（不再兜「土」；下方生克判定自然不命中）
  const yearGanElem = TIANGAN_ELEM[yearGan] ?? '';
  const yearZhiElem = DIZHI_ELEM[yearZhi] ?? '';
  // B3916：卦五行查不到 ⇒ 空串（不再按土气与年干/年支论生克）
  const natalElem = natalGua.element ?? TRIGRAM_ELEMENT[natalGua.upperTrigram] ?? '';
  const annualElem = annualGua.element ?? TRIGRAM_ELEMENT[annualGua.upperTrigram] ?? '';

  // ── 第1句：条文与命主基础信息关联 ──
  // 检查条文中是否含有时辰关键字
  let timeMatch = false;
  for (const zhi of BRANCHES) {
    if (text.includes(zhi) && zhi === hourZhi) {
      parts.push(`条文提及"${zhi}"，与命主出生时辰（${zhi}时${SHICHEN_HOURS[zhi] || ''}）吻合，此条文与命主时辰直接相应，效力尤显。`);
      timeMatch = true;
      break;
    }
  }
  if (!timeMatch) {
    parts.push(`此条文出于本命卦${natalGua.name}（${natalElem}）与值年卦${annualGua.name}（${annualElem}）交叉推演，为命主独有之象。`);
  }

  // ── 第2句：五行生克关联 ──
  const elemRelation = getElemRelation(natalElem, yearGanElem);
  parts.push(`命主年干${yearGan}属${yearGanElem}，${elemRelation}；年支${yearZhi}属${yearZhiElem}，先天根基${getFoundationAssessment(yearZhiElem, natalElem)}。`);

  // ── 第3句：条文意境与卦象配合 ──
  const moodAssessment = assessClauseMood(text);
  const guaInteraction = getGuaInteractionText(natalElem, annualElem);
  parts.push(`${guaInteraction}条文意境${moodAssessment}，与命主当前卦运相呼应。`);

  return parts.join('');
}

// ═══════════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════════

/** 五行关系描述 */
function getElemRelation(elemA: string, elemB: string): string {
  const SHENG: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  const KE: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

  if (elemA === elemB) return '与本命卦五行比和，先天根基稳固';
  if (SHENG[elemB] === elemA) return '年干生本命卦五行，先天得助力';
  if (SHENG[elemA] === elemB) return '本命卦生年干五行，早年精力外泄';
  if (KE[elemB] === elemA) return '年干克本命卦五行，早年有压力磨练';
  if (KE[elemA] === elemB) return '本命卦克年干五行，意志坚定能制外物';
  return '与本命卦五行互动平淡';
}

/** 先天根基评估 */
function getFoundationAssessment(zhiElem: string, natalElem: string): string {
  const SHENG: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  if (zhiElem === natalElem) return '与本命卦同气，根底深厚';
  if (SHENG[zhiElem] === natalElem) return '生扶本命卦，先天禀赋优良';
  return '与本命卦有生克之缘，根底有起伏';
}

/** 条文意境评估（基于关键字） */
function assessClauseMood(text: string): string {
  const positiveWords = ['吉', '利', '亨', '通', '貴', '貴人', '福', '壽', '喜', '安', '樂', '順', '昌', '盛', '榮', '明', '光', '成', '遂', '豐'];
  const negativeWords = ['凶', '凶', '厄', '困', '窮', '蹇', '剝', '喪', '死', '病', '災', '禍', '刑', '克', '傷', '憂', '愁', '殘', '敗', '散'];

  let posCount = 0;
  let negCount = 0;
  for (const w of positiveWords) if (text.includes(w)) posCount++;
  for (const w of negativeWords) if (text.includes(w)) negCount++;

  if (posCount > negCount + 1) return '偏吉';
  if (negCount > posCount + 1) return '偏凶';
  if (posCount > 0 && negCount > 0) return '吉凶参半';
  return '中性平和';
}

/** 本命卦与值年卦交互文本 */
function getGuaInteractionText(natalElem: string, annualElem: string): string {
  const SHENG: Record<string, string> = { '木': '火', '火': '土', '土': '金', '金': '水', '水': '木' };
  const KE: Record<string, string> = { '木': '土', '土': '水', '水': '火', '火': '金', '金': '木' };

  if (natalElem === annualElem) return '本命卦与值年卦五行比和，内外同气，';
  if (SHENG[annualElem] === natalElem) return '值年卦生扶本命卦，流年得助力，';
  if (SHENG[natalElem] === annualElem) return '本命卦生值年卦，主体气外泄，';
  if (KE[annualElem] === natalElem) return '值年卦克制本命卦，流年有压力，';
  if (KE[natalElem] === annualElem) return '本命卦克制值年卦，主费力可得，';
  return '本命卦与值年卦五行互动一般，';
}
