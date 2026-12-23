/**
 * 紫白法（zibai）
 *
 * 玄空择日：年月日时紫白飞星入中顺逆飞布，配玄空飞星吉凶。
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import { createBaseCandidate, getDayPillar, getHourPillar, isTianDeHe, isTianDeV2, isYueDeHe, isYueDeV2 } from './utils';
import { recommendHoursForEvent } from './event_hours';
import { getGanzhiDayIndex } from '../bazi/ganzhi.ts' // B3004：B3003 已迁 ganzhi.ts;
import { getJulianDayFromUtc, sunApparentLongitudeDeg, findSolarLongitudeEpochUtc } from '../astro_ephemeris';

// 紫白九星
const ZIBAI_NAMES = ['一白', '二黑', '三碧', '四绿', '五黄', '六白', '七赤', '八白', '九紫'];
// 吉星
const AUSPICIOUS_STARS = ['一白', '四绿', '六白', '八白', '九紫'];
// 凶星
const INAUSPICIOUS_STARS = ['二黑', '三碧', '五黄', '七赤'];

// 时紫白：B674 诚实化——原「日干序%9+时支序」臆造公式已移除；通行法
// 以日支三元组定子时星（子午卯酉一白/辰戌丑未四绿/寅申巳亥七赤）逐时
// 逆行，待对拍原文后重建。

// 年紫白入中（1864甲子上元一白起，三元180年循环，逐年逆数）
// 锚点：1864一白 / 1865九紫 / 1924四绿 / 1984七赤 / 2026一白（index 0 = 一白）
export function getYearZiBai(year: number): number {
  const base = 1864; // 甲子年
  // 星序 1-9：1 - (year-base) mod 9（余 0 归为 9，即 1865 为九紫），转 0-based 索引
  const star1 = ((1 - (year - base)) % 9 + 9) % 9 || 9;
  return star1 - 1;
}

// 月紫白入中（子午卯酉年正月八白起，逐月逆数——B563 正锚：《玉匣记》
// 「逆寻月份顺宫流」+ 例证「未年正月五黄、二月四绿」；旧递增实现废弃）
export function getMonthZiBai(year: number, month: number): number {
  // B3979：负/越界年份的 `(year-4)%12` 会是负索引（旧写法落到 undefined ⇒ 兜 8=八白）—— 改正模
  const yearBranch = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][(((year - 4) % 12) + 12) % 12];
  const startMap: Record<string, number> = {
    '子': 8, '丑': 5, '寅': 2, '卯': 8, '辰': 5, '巳': 2,
    '午': 8, '未': 5, '申': 2, '酉': 8, '戌': 5, '亥': 2,
  };
  const start = startMap[yearBranch];
  if (start === undefined) {
    throw new Error(`月紫白计算失败：年支「${String(yearBranch)}」不在月紫白起星表内`);
  }
  return (((start - (month - 1) - 1) % 9) + 9) % 9;
}

/**
 * 【B681 日白三锚段实装】通行日白法：冬至～雨水为上元甲子日起一白、
 * 雨水～谷雨为中元甲子日起七赤、谷雨～冬至为下元甲子日起四绿，
 * 自本元首个甲子日逆数（甲子锚星、乙丑减一…）。节气日期用本仓
 * astro_ephemeris 太阳黄经真算（冬至270°/雨水330°/谷雨30°），
 * 甲子日判定同源 getGanzhiDayIndex；锚日异常退化 null（不计分）。
 */
export function getDayZiBai(year: number, month: number, day: number): number | null {
  try {
    const noonUtc = new Date(Date.UTC(year, month - 1, day, 4)); // 东八正午近似
    const jd = getJulianDayFromUtc(noonUtc);
    const sunLong = sunApparentLongitudeDeg(jd) % 360;
    // 三元区间（黄经环：冬至270→雨水330→谷雨30→冬至）：
    //   [270,330) 上元一白 / [330,360)∪[0,30) 中元七赤 / [30,270) 下元四绿
    // 锚值用 ZIBAI_NAMES 索引（一白=0/七赤=6/四绿=3，B681 自洽探针校正）
    let anchorStar: number;
    let termDeg: number;
    if (sunLong >= 270 && sunLong < 330) { anchorStar = 0; termDeg = 270; }
    else if (sunLong >= 330 || sunLong < 30) { anchorStar = 6; termDeg = 330; }
    else { anchorStar = 3; termDeg = 30; }
    // 节气日期（锚元起点）：当日在冬至后→找本年冬至前最后一个甲子？
    // 通行法：本元起点节气当日之后的第一个甲子日为本元首日。
    // 节气 UTC 时刻的公历日期：
    const termUtc = findSolarLongitudeEpochUtc(termDeg, new Date(noonUtc));
    // 强制过去：牛顿折叠可能在环绕情形（如冬至前找谷雨 30°）收敛到未来，
    // 而本元起点必在过去——若未来则回退一年重解（B681 自洽探针校正）
    if (termUtc.getTime() > noonUtc.getTime()) {
      const past = findSolarLongitudeEpochUtc(termDeg, new Date(noonUtc.getTime() - 365.25 * 86400000));
      termUtc.setTime(past.getTime());
    }
    const tY = termUtc.getUTCFullYear(), tM = termUtc.getUTCMonth() + 1, tD = termUtc.getUTCDate();
    // 若节气在未来（相对当日），向前退一个节气周期找上一元？简化：
    // 直接用日干支差：找节气后首个甲子日序，与当日序差 mod 9 逆数。
    const daySeq = getGanzhiDayIndex(year, month, day, 12);
    // 从节气日向后扫 60 日找首个甲子日（节气后首甲子）
    let jiaziJDN: number | null = null;
    const tt = new Date(Date.UTC(tY, tM - 1, tD));
    for (let i = 0; i < 60; i++) {
      const yy = tt.getUTCFullYear(), mm = tt.getUTCMonth() + 1, dd = tt.getUTCDate();
      if (getGanzhiDayIndex(yy, mm, dd, 12) % 60 === 0) { jiaziJDN = getJulianDayFromUtc(tt); break; }
      tt.setUTCDate(tt.getUTCDate() + 1);
    }
    if (jiaziJDN === null) return null;
    // 日距用儒略日差（getGanzhiDayIndex 是 mod60 序，甲子日间恒 0 不可用，B681 自洽探针校正）
    const diff = Math.round(getJulianDayFromUtc(new Date(Date.UTC(year, month - 1, day))) - jiaziJDN);
    if (diff < 0) return null; // 当日在本元首甲子之前（不应发生，防御）
    return ((((anchorStar - diff) % 9) + 9) % 9);
  } catch {
    return null;
  }
}

/**
 * 【B681 时白日支三元组实装】通行时白法：子午卯酉日子时一白、
 * 辰戌丑未日子时四绿、寅申巳亥日子时七赤，逐时逆行（丑时减一…）。
 */
export function getHourZiBai(dayBranch: string, hourBranch: string): number {
  const sub = ['子', '午', '卯', '酉'];
  const chen = ['辰', '戌', '丑', '未'];
  const ziStar = sub.includes(dayBranch) ? 0 : chen.includes(dayBranch) ? 3 : 6;
  const hIdx = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'].indexOf(hourBranch);
  return (((ziStar - hIdx) % 9) + 9) % 9;
}

export const zibaiMethod: DateSelectionMethod = {
  id: 'zibai',
  name: '紫白法',
  description: '玄空择日：年月日时紫白飞星入中顺逆飞布，配玄空飞星吉凶',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillar(year, month, day);
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    // 年紫白
    const yearZB = getYearZiBai(year);
    const yearStar = ZIBAI_NAMES[yearZB];
    if (AUSPICIOUS_STARS.includes(yearStar)) {
      score += 8;
      auspicious.push(`年紫白${yearStar}入中（吉）`);
    } else {
      score -= 5;
      inauspicious.push(`年紫白${yearStar}入中（凶）`);
    }

    // 月紫白
    const monthZB = getMonthZiBai(year, month);
    const monthStar = ZIBAI_NAMES[monthZB];
    if (AUSPICIOUS_STARS.includes(monthStar)) {
      score += 10;
      auspicious.push(`月紫白${monthStar}入中（吉）`);
    } else if (monthStar === '五黄') {
      score -= 15;
      inauspicious.push('月五黄入中，大凶');
    }

    // 日紫白：B681 三锚段实装（冬至后甲子一白/雨水后甲子七赤/谷雨后
    // 甲子四绿，astro_ephemeris 真节气+同源甲子序，锚日异常退化不计分）
    const dayZB = getDayZiBai(year, month, day);
    if (dayZB !== null) {
      const dayStar = ZIBAI_NAMES[dayZB];
      if (AUSPICIOUS_STARS.includes(dayStar)) {
        score += 10;
        auspicious.push(`日紫白${dayStar}（吉）`);
      } else if (dayStar === '五黄') {
        score -= 15;
        inauspicious.push('日五黄（大凶）');
      }
    }

    // 天德/月德
    if (isTianDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('天德日'); }
    if (isYueDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('月德日'); }

    cand.score = Math.max(0, Math.min(100, score));
    cand.auspiciousFactors = auspicious;
    cand.inauspiciousFactors = inauspicious;
    cand.dayPillar = dayPillar;
    cand.hourPillar = getHourPillar(dayPillar.stem, 12);
    // 推荐时辰（共享评分 + B681 时白日支三元组真法附注）
    cand.recommendedHours = recommendHoursForEvent(dayPillar.stem, ctx.eventType)
      .map((h) => {
        const star = ZIBAI_NAMES[getHourZiBai(dayPillar.branch, h.branch)];
        return {
          branch: h.branch, hour: h.hour, timeRange: h.timeRange, score: h.score,
          reason: `${h.reason ?? ''}${AUSPICIOUS_STARS.includes(star) ? `；时紫白${star}（吉）` : star === '五黄' ? '；时紫白五黄（忌）' : ''}`,
        };
      });
    cand.overallAnalysis = `紫白法：年${yearStar}入中，月${monthStar}入中（日/时紫白待重建，B674）。${auspicious.join('，')}。${inauspicious.length > 0 ? `忌：${inauspicious.join('，')}` : ''}`;
    return cand;
  },
};