/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * 子平八字时辰验证与反推引擎 (Bazi Birth Time Verification Engine)
 *
 * ⚠️ B388 孤儿模块登记（2026-09-11，零行为改动）：本模块全库零消费、零测试
 * （生产定盘链实为 ai_verification/time_rectification.ts——12 时辰×七政/紫微/
 *   铁板/邵子/皇极多引擎评分+铁板邵子条文六亲匹配）。本文件相对生产链存在
 *   已知缺陷，勿再接线：
 *   ① 定盘场景 12 候选盘年/月/日柱恒同，calcKinshipMatch 父属相（年支）/
 *      母属相（月支）/配偶属相（日支）三项锚定不变柱 = 零区分度死项；
 *   ② calcCharacterMatch 分数硬编码 55（恒等项，日主旺衰仅写文案不改分）；
 *   ③ 六亲「属相直配」口径（父=年支属相等）古籍无据（《渊海子平》/《三命通会》
 *      六亲以十神宫位论，无「六亲属相=对应柱支属相」起例），属 developer 臆造评分；
 *   ④ getYearGanzhi 直接公元年查 60 甲子，未按立春分界。
 * 保留仅作历史参考；如需二活定盘请消费 time_rectification.ts。
 *
 * 功能：
 *   - 对12个时辰分别排盘，比对已知大事吻合度
 *   - 比对六亲信息（父母属相/兄弟数等）
 *   - 输出12个时辰的匹配度排名
 *
 * 参考：八字定盘法、大运反推法
 */

import {
  type BaziChart,
  calculateBazi,
  getTenGod,
  get60Ganzhi,
  ZHI_CANG_GAN,
} from './bazi_engine.ts';
import { FIVE_ELEMENTS } from './ganzhi.ts';
import { TIANGAN, BRANCHES as DIZHI, CLASH_MAP } from '../constants.ts'; // B737 单源收口

// ═══════════════════════════════════════════
// 类型声明
// ═══════════════════════════════════════════

export interface BirthDataInput {
  year: number;
  month: number;
  day: number;
  longitude?: number;
  latitude?: number;
  timeZone?: string;
  gender?: string;
}

export interface LifeEvent {
  year: number;
  eventType: string;
  description: string;
}

export interface KinshipInfo {
  fatherZodiac?: string;     // 父亲属相
  motherZodiac?: string;    // 母亲属相
  siblingCount?: number;     // 兄弟姐妹数
  spouseZodiac?: string;    // 配偶属相
  childCount?: number;       // 子女数
}

export interface TimeVerificationResult {
  hour: number;              // 时辰序号 (0-11)
  hourName: string;          // 子丑寅卯...
  clockHour: number;         // 对应钟点（时辰中点）
  matchScore: number;        // 匹配度 0-100
  evidence: {
    kinshipMatch: number;    // 六亲匹配度
    eventMatch: number;      // 大事匹配度
    characterMatch: number;  // 性格匹配度
  };
  chart: BaziChart;          // 该时辰排盘
  details: string[];         // 匹配详情
}

// ═══════════════════════════════════════════
// 常量
// ═══════════════════════════════════════════

/** 十二时辰名称 */
const HOUR_NAMES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];

/** 十二时辰对应的钟点（取时辰中点） */
const HOUR_CLOCKS = [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22];

/** 生肖映射 */
const ZODIAC_MAP: Record<string, string> = {
  '子': '鼠', '丑': '牛', '寅': '虎', '卯': '兔',
  '辰': '龙', '巳': '蛇', '午': '马', '未': '羊',
  '申': '猴', '酉': '鸡', '戌': '狗', '亥': '猪',
};

// ═══════════════════════════════════════════
// 辅助函数
// ═══════════════════════════════════════════

function getElement(char: string): string {
  return FIVE_ELEMENTS[char as keyof typeof FIVE_ELEMENTS] || '';
}

/**
 * 将出生数据转为ISO格式时间字符串
 */
function formatDateTime(year: number, month: number, day: number, hour: number): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${year}-${pad(month)}-${pad(day)} ${pad(hour)}:00:00`;
}

/**
 * 获取流年干支
 */
function getYearGanzhi(year: number): string {
  const idx = (((year - 4) % 60) + 60) % 60;
  return get60Ganzhi(idx);
}

/**
 * 计算某年属于哪个大运
 */
function findDayunForYear(chart: BaziChart, targetYear: number): { ganzhi: string; age: number } | null {
  for (const luck of chart.majorLucks) {
    const startYear = luck.startYear;
    const endYear = startYear + 10;
    if (targetYear >= startYear && targetYear < endYear) {
      return { ganzhi: luck.ganzhi, age: luck.age };
    }
  }
  return null;
}

// ═══════════════════════════════════════════
// 匹配度计算
// ═══════════════════════════════════════════

/**
 * 六亲匹配度计算
 */
function calcKinshipMatch(chart: BaziChart, kinship?: KinshipInfo): { score: number; details: string[] } {
  if (!kinship) return { score: 50, details: ['无六亲信息，默认50分'] };

  let score = 50;
  const details: string[] = [];

  // 父亲属相匹配（偏财代表父亲）
  if (kinship.fatherZodiac) {
    const fatherBranch = chart.year.zhi; // 年柱代表祖上/父母
    const fatherZodiac = ZODIAC_MAP[fatherBranch] || '';
    if (fatherZodiac === kinship.fatherZodiac) {
      score += 15;
      details.push(`年支${fatherBranch}（${fatherZodiac}）与父亲属相${kinship.fatherZodiac}吻合 +15`);
    } else {
      score -= 5;
      details.push(`年支${fatherBranch}（${fatherZodiac}）与父亲属相${kinship.fatherZodiac}不匹配 -5`);
    }
  }

  // 母亲属相匹配（正印代表母亲）
  if (kinship.motherZodiac) {
    const monthBranch = chart.month.zhi;
    const motherZodiac = ZODIAC_MAP[monthBranch] || '';
    if (motherZodiac === kinship.motherZodiac) {
      score += 15;
      details.push(`月支${monthBranch}（${motherZodiac}）与母亲属相${kinship.motherZodiac}吻合 +15`);
    } else {
      score -= 5;
      details.push(`月支${monthBranch}（${motherZodiac}）与母亲属相${kinship.motherZodiac}不匹配 -5`);
    }
  }

  // 兄弟姐妹数（比肩劫财代表兄弟姐妹）
  if (kinship.siblingCount !== undefined) {
    const dayGan = chart.day.gan;
    const dayElem = getElement(dayGan);
    let biJieCount = 0;
    const stems = [chart.year.gan, chart.month.gan, chart.hour.gan];
    stems.forEach(s => {
      if (getElement(s) === dayElem) biJieCount++;
    });
    [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi].forEach(z => {
      (ZHI_CANG_GAN[z] || []).forEach(cg => {
        if (getElement(cg) === dayElem) biJieCount++;
      });
    });

    // 比劫数大致对应兄弟姐妹数（减1为排除自身）
    const estimatedSiblings = Math.max(0, biJieCount);
    if (Math.abs(estimatedSiblings - kinship.siblingCount) <= 1) {
      score += 15;
      details.push(`比劫数${estimatedSiblings}与兄弟姐妹数${kinship.siblingCount}吻合 +15`);
    } else {
      score -= 5;
      details.push(`比劫数${estimatedSiblings}与兄弟姐妹数${kinship.siblingCount}不匹配 -5`);
    }
  }

  // 配偶属相（日支代表配偶宫）
  if (kinship.spouseZodiac) {
    const dayBranch = chart.day.zhi;
    const spouseZodiac = ZODIAC_MAP[dayBranch] || '';
    if (spouseZodiac === kinship.spouseZodiac) {
      score += 15;
      details.push(`日支${dayBranch}（${spouseZodiac}）与配偶属相${kinship.spouseZodiac}吻合 +15`);
    }
  }

  // 子女数（食伤代表子女）
  if (kinship.childCount !== undefined) {
    const dayGan = chart.day.gan;
    const dayElem = getElement(dayGan);
    const childElem = SHENG_MAP[dayElem] || '';
    let childCount = 0;
    const stems = [chart.year.gan, chart.month.gan, chart.hour.gan];
    stems.forEach(s => {
      if (getElement(s) === childElem) childCount++;
    });
    [chart.year.zhi, chart.month.zhi, chart.day.zhi, chart.hour.zhi].forEach(z => {
      (ZHI_CANG_GAN[z] || []).forEach(cg => {
        if (getElement(cg) === childElem) childCount++;
      });
    });

    if (Math.abs(childCount - kinship.childCount) <= 1) {
      score += 10;
      details.push(`食伤数${childCount}与子女数${kinship.childCount}吻合 +10`);
    } else {
      score -= 3;
      details.push(`食伤数${childCount}与子女数${kinship.childCount}不匹配 -3`);
    }
  }

  return { score: Math.max(0, Math.min(100, score)), details };
}

/**
 * 大事匹配度计算
 */
function calcEventMatch(
  chart: BaziChart,
  birthYear: number,
  events: LifeEvent[],
): { score: number; details: string[] } {
  if (events.length === 0) return { score: 50, details: ['无大事信息，默认50分'] };

  let score = 50;
  const details: string[] = [];
  let matched = 0;

  for (const event of events) {
    const age = event.year - birthYear;
    if (age < 0) continue;

    // 找到该年所在的大运
    const dayun = findDayunForYear(chart, event.year);
    if (!dayun) continue;

    // 流年干支
    const yearGZ = getYearGanzhi(event.year);
    const yearGan = yearGZ[0];
    const yearZhi = yearGZ[1];

    // 大运干支
    const dayunGan = dayun.ganzhi[0];
    const dayunZhi = dayun.ganzhi[1];

    // 检查事件类型与大运/流年十神的匹配度
    const dayGan = chart.day.gan;
    const dayunTenGod = getTenGod(dayGan, dayunGan);
    const yearTenGod = getTenGod(dayGan, yearGan);

    let isMatch = false;
    let matchReason = '';

    switch (event.eventType) {
      case 'marriage':
      case 'MARRIAGE_FORMATION':
        // 婚姻：财星/官星/桃花到位
        if (['正财', '偏财', '正官', '七杀'].includes(dayunTenGod) ||
            ['正财', '偏财', '正官', '七杀'].includes(yearTenGod)) {
          isMatch = true;
          matchReason = `婚姻事件：大运${dayunTenGod}/流年${yearTenGod}与婚配相关`;
        }
        break;

      case 'career':
      case 'CAREER_RISE':
        // 升职：官星/印星到位
        if (['正官', '七杀', '正印', '偏印'].includes(dayunTenGod) ||
            ['正官', '七杀', '正印', '偏印'].includes(yearTenGod)) {
          isMatch = true;
          matchReason = `事业事件：大运${dayunTenGod}/流年${yearTenGod}主事业变动`;
        }
        break;

      case 'wealth':
      case 'WEALTH_GAIN':
        // 发财：财星到位
        if (['正财', '偏财', '食神', '伤官'].includes(dayunTenGod) ||
            ['正财', '偏财', '食神', '伤官'].includes(yearTenGod)) {
          isMatch = true;
          matchReason = `财运事件：大运${dayunTenGod}/流年${yearTenGod}主财运`;
        }
        break;

      case 'childbirth':
      case 'BIRTH_SIGNAL':
        // 生子：食伤到位
        if (['食神', '伤官'].includes(dayunTenGod) ||
            ['食神', '伤官'].includes(yearTenGod)) {
          isMatch = true;
          matchReason = `生子事件：大运${dayunTenGod}/流年${yearTenGod}主子女`;
        }
        break;

      case 'health':
      case 'HEALTH_EVENT':
        // 健康：七杀/羊刃到位
        if (['七杀', '偏印'].includes(dayunTenGod) ||
            ['七杀', '偏印'].includes(yearTenGod)) {
          isMatch = true;
          matchReason = `健康事件：大运${dayunTenGod}/流年${yearTenGod}主健康问题`;
        }
        break;

      default:
        // 默认：有冲合变动
        const hasClash = CLASH_MAP[dayunZhi] === yearZhi || CLASH_MAP[yearZhi] === dayunZhi;
        if (hasClash) {
          isMatch = true;
          matchReason = `${event.eventType}：大运与流年相冲，主变动`;
        }
        break;
    }

    if (isMatch) {
      score += 10;
      matched++;
      details.push(`✓ ${event.year}年(${age}岁) ${event.description}：${matchReason} +10`);
    } else {
      score -= 5;
      details.push(`✗ ${event.year}年(${age}岁) ${event.description}：大运${dayunTenGod}/流年${yearTenGod}不匹配 -5`);
    }
  }

  // 归一化：匹配越多分越高
  const matchRate = matched / events.length;
  score = 50 + (score - 50) * matchRate + matched * 5;

  return { score: Math.max(0, Math.min(100, score)), details };
}

/** 五行相生 */
const SHENG_MAP: Record<string, string> = { '金': '水', '水': '木', '木': '火', '火': '土', '土': '金' };
/** 地支六冲 */


/**
 * 性格匹配度计算（基于时柱十神推断性格特征）
 */
function calcCharacterMatch(chart: BaziChart): { score: number; details: string[] } {
  let score = 50;
  const details: string[] = [];

  const hourTenGod = chart.hour.tenDeityGan || '';
  const dayTenGod = '日主';

  // 时柱十神推断性格
  const characterMap: Record<string, string> = {
    '比肩': '独立自主，竞争心强',
    '劫财': '好胜冲动，交际能力强',
    '食神': '温和宽厚，有艺术天赋',
    '伤官': '聪明活跃，叛逆创新',
    '偏财': '慷慨大方，善于交际',
    '正财': '勤俭务实，脚踏实地',
    '七杀': '果断有魄力，有野心',
    '正官': '端正守纪，有责任感',
    '偏印': '精明内敛，多思多疑',
    '正印': '慈祥好学，有长辈缘',
  };

  // B3909：查不到十神性格 ⇒ 明说"未收录"（旧写法"性格特征不明显"是一条性格判断）
  const character = characterMap[hourTenGod] || `性格特征未判定（十神「${hourTenGod}」未在表中）`;
  details.push(`时柱十神${hourTenGod}：${character}`);
  score = 55; // 性格匹配无法精确验证，给中等偏上分

  // 检查日主旺衰推断性格倾向
  const stems = [chart.year.gan, chart.month.gan, chart.day.gan, chart.hour.gan];
  const dayElem = getElement(chart.day.gan);
  let selfCount = 0;
  stems.forEach(s => { if (getElement(s) === dayElem) selfCount++; });

  if (selfCount >= 3) {
    details.push('日主偏旺：性格外向强势');
  } else if (selfCount <= 1) {
    details.push('日主偏弱：性格内向柔顺');
  } else {
    details.push('日主中和：性格平衡');
  }

  return { score, details };
}

// ═══════════════════════════════════════════
// 主函数
// ═══════════════════════════════════════════

/**
 * 时辰验证与反推
 * 对12个时辰分别排盘，比对已知大事与六亲信息，输出匹配度排名
 *
 * @param birthData 出生数据（不含时辰）
 * @param knownEvents 已知人生大事列表
 * @param knownKinship 已知六亲信息
 * @returns TimeVerificationResult[] 12个时辰的匹配结果（按匹配度降序排列）
 *
 * @unwired 已知未接线（B4852）：**B388 孤儿模块**（文件头已登记"勿再接线"）——
 * 12 时辰区分度实测仅 **2 分**（B4827），接线等于没结论。
 */
export function verifyBirthTime(
  birthData: BirthDataInput,
  knownEvents: LifeEvent[] = [],
  knownKinship?: KinshipInfo,
): TimeVerificationResult[] {
  const {
    year, month, day,
    longitude = 120.15,
    latitude = 30.28,
    timeZone = 'Asia/Shanghai',
    gender = '男',
  } = birthData;

  const results: TimeVerificationResult[] = [];

  for (let h = 0; h < 12; h++) {
    const clockHour = HOUR_CLOCKS[h];
    const hourName = HOUR_NAMES[h];

    // 构造时间字符串
    const dateTimeStr = formatDateTime(year, month, day, clockHour);

    let chart: BaziChart;
    try {
      chart = calculateBazi(dateTimeStr, longitude, latitude, timeZone, gender, true);
    } catch {
      // 排盘失败，跳过该时辰
      continue;
    }

    // 六亲匹配
    const kinshipResult = calcKinshipMatch(chart, knownKinship);

    // 大事匹配
    const eventResult = calcEventMatch(chart, year, knownEvents);

    // 性格匹配
    const characterResult = calcCharacterMatch(chart);

    // 综合匹配度（加权）
    const matchScore = Math.round(
      kinshipResult.score * 0.35 +
      eventResult.score * 0.45 +
      characterResult.score * 0.20,
    );

    const allDetails = [
      `【${hourName}时（${clockHour}:00）】排盘：${chart.year.ganzhi} ${chart.month.ganzhi} ${chart.day.ganzhi} ${chart.hour.ganzhi}`,
      `── 六亲匹配（${kinshipResult.score}分）──`,
      ...kinshipResult.details,
      `── 大事匹配（${eventResult.score}分）──`,
      ...eventResult.details,
      `── 性格匹配（${characterResult.score}分）──`,
      ...characterResult.details,
    ];

    results.push({
      hour: h,
      hourName,
      clockHour,
      matchScore,
      evidence: {
        kinshipMatch: kinshipResult.score,
        eventMatch: eventResult.score,
        characterMatch: characterResult.score,
      },
      chart,
      details: allDetails,
    });
  }

  // 按匹配度降序排列
  results.sort((a, b) => b.matchScore - a.matchScore);

  return results;
}

/**
 * 获取最佳时辰（匹配度最高的）。
 *
 * @unwired 已知未接线（B4852）：同上（B388 孤儿模块的便捷包装；`verifyBirthTime` 区分度仅 2 分）。
 */
export function getBestBirthTime(
  birthData: BirthDataInput,
  knownEvents: LifeEvent[] = [],
  knownKinship?: KinshipInfo,
): TimeVerificationResult | null {
  const results = verifyBirthTime(birthData, knownEvents, knownKinship);
  return results.length > 0 ? results[0] : null;
}

/**
 * 获取前3名时辰候选。
 *
 * @unwired 已知未接线（B4852）：同上。
 */
export function getTopBirthTimes(
  birthData: BirthDataInput,
  knownEvents: LifeEvent[] = [],
  knownKinship?: KinshipInfo,
  topN: number = 3,
): TimeVerificationResult[] {
  return verifyBirthTime(birthData, knownEvents, knownKinship).slice(0, topN);
}
