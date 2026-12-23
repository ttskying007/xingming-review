/**
 * 天星法（tianxing）
 *
 * 七政四余天星择日：太阳到山到向、真实天体轨迹，《天步真原》等。
 * 以太阳位置为核心，配合五星四余吉凶。
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import { createBaseCandidate, getDayPillar, getHourPillar } from './utils';
import { recommendHoursForEvent } from './event_hours';
import { getJulianDayFromUtc, calculateHighPrecisionOrbitalPositions } from '../astro_ephemeris';

// 太阳到山到向（二十四节气对应太阳位置）
const SUN_POSITION: Record<number, string> = {
  1: '子', 2: '亥', 3: '戌', 4: '酉', 5: '申', 6: '未',
  7: '午', 8: '巳', 9: '辰', 10: '卯', 11: '寅', 12: '丑',
};

export const tianxingMethod: DateSelectionMethod = {
  id: 'tianxing',
  name: '天星法',
  description: '七政四余天星择日，太阳到山到向、真实天体轨迹，《天步真原》',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillar(year, month, day);
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    // 太阳到山
    // B3921：月份越界（0/13/NaN）⇒ **不作太阳到山判定**。
    // 旧写法 `?? '子'` 会让"太阳在子山"成立 ⇒ 坐子山 +25 分、向子山 +20 分，凭空加分。
    const sunPos = SUN_POSITION[month] ?? '';
    if (!sunPos) inauspicious.push('月份越界，太阳到山/到向/三合三项不作判定');
    if (sunPos && sunPos === ctx.sitting) {
      score += 25;
      auspicious.push(`太阳到山（${ctx.sitting}）`);
    }
    // 太阳到向
    if (sunPos && sunPos === ctx.facing) {
      score += 20;
      auspicious.push(`太阳到向（${ctx.facing}）`);
    }

    // 太阳到方（三合方）
    const sanheMap: Record<string, string[]> = {
      '申': ['子', '辰'], '子': ['申', '辰'], '辰': ['申', '子'],
      '亥': ['卯', '未'], '卯': ['亥', '未'], '未': ['亥', '卯'],
      '寅': ['午', '戌'], '午': ['寅', '戌'], '戌': ['寅', '午'],
      '巳': ['酉', '丑'], '酉': ['巳', '丑'], '丑': ['巳', '酉'],
    };
    const sanheSet = sunPos ? (sanheMap[sunPos] ?? []) : [];
    if (sanheSet.includes(ctx.sitting)) {
      score += 10;
      auspicious.push(`太阳三合到山`);
    }

    // 太阴到山：B682 重建（真bug32 消账）——接本仓七政月位置引擎
    // （Meeus Ch.47 全60项，B403 TT化，对拍在案）真月亮黄经，对照
    // 天盘二十四山（子山0°起，每山15°）。太阴到山为天星择日正法吉
    // 因素，B654 ±15 档内取 +10；天文异常退化不计分。
    const MOUNTS_24 = ['子','癸','丑','艮','寅','甲','卯','乙','辰','巽','巳','丙','午','丁','未','坤','申','庚','酉','辛','戌','乾','亥','壬'];
    try {
      const jd = getJulianDayFromUtc(new Date(Date.UTC(year, month - 1, day, 4)));
      const moonLong = calculateHighPrecisionOrbitalPositions(jd)['太阴']?.longitude;
      if (typeof moonLong === 'number' && Number.isFinite(moonLong)) {
        const mount = MOUNTS_24[Math.round((((moonLong % 360) + 360) % 360) / 15) % 24];
        if (mount === ctx.sitting) {
          score += 10;
          auspicious.push(`太阴到山（${mount}）`);
        }
      }
    } catch { /* 天文计算异常退化不计分 */ }
    void day;

    cand.score = Math.max(0, Math.min(100, score));
    cand.auspiciousFactors = auspicious;
    cand.inauspiciousFactors = inauspicious;
    cand.dayPillar = dayPillar;
    cand.hourPillar = getHourPillar(dayPillar.stem, 12);
    cand.recommendedHours = recommendHoursForEvent(dayPillar.stem, ctx.eventType)
      .map(({ branch, hour, timeRange, score, reason }) => ({ branch, hour, timeRange, score, reason }));
    cand.overallAnalysis = `天星法：太阳在${sunPos}。${auspicious.join('，')}。${inauspicious.length > 0 ? `忌：${inauspicious.join('，')}` : ''}`;
    return cand;
  },
};