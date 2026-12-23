/**
 * 三元择日（sanyuan）
 *
 * 三元九运，年月日时三元旺气，以六十四卦配三元龙。
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import { createBaseCandidate, getDayPillar, getHourPillar, isTianDeHe, isTianDeV2, isYueDeHe, isYueDeV2 } from './utils';
import { recommendHoursForEvent } from './event_hours';

export const sanyuanMethod: DateSelectionMethod = {
  id: 'sanyuan',
  name: '三元择日',
  description: '三元九运，年月日时三元旺气择日（B663 注：六十四卦卦气配三元龙面待实装）',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillar(year, month, day);
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    // 计算三元九运（每20年一运）
    const cycle = Math.floor((year - 1864) / 20) % 9;
    const currentYun = cycle + 1;

    // 上元一运坎水，二运坤土，三运震木
    // 中元四运巽木，五运中土，六运乾金
    // 下元七运兑金，八运艮土，九运离火
    // B3868：运数越界（>9 或 <1）不许兜底成「土」后再与日主比——缺数据不判比和加分
    const yunWuxingRaw = ['水', '土', '木', '木', '土', '金', '金', '土', '火'][currentYun - 1];
    const yunWuxing = yunWuxingRaw ?? '土';

    // 日柱五行与运五行相生加分
    const ganWuxing: Record<string, string> = {
      '甲': '木', '乙': '木', '丙': '火', '丁': '火',
      '戊': '土', '己': '土', '庚': '金', '辛': '金', '壬': '水', '癸': '水',
    };
    const dayWuxingRaw = ganWuxing[dayPillar.stem];
    const dayWuxing = dayWuxingRaw ?? '土';
    const wxResolved = !!yunWuxingRaw && !!dayWuxingRaw;

    // 生克关系
    const shengRelation = `${yunWuxing}生${dayWuxing}`;
    const keRelation = `${dayWuxing}克${yunWuxing}`;
    if (wxResolved && yunWuxing === dayWuxing) {
      score += 10;
      auspicious.push(`日干${dayPillar.stem}五行${dayWuxing}与${currentYun}运${yunWuxing}比和`);
    } else if (yunWuxing === '木' && dayWuxing === '火' || yunWuxing === '火' && dayWuxing === '土' ||
               yunWuxing === '土' && dayWuxing === '金' || yunWuxing === '金' && dayWuxing === '水' ||
               yunWuxing === '水' && dayWuxing === '木') {
      score += 15;
      auspicious.push(`日干${dayPillar.stem}得${yunWuxing}运生扶`);
    }

    // 天德/月德加分
    if (isTianDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('天德日'); }
    if (isYueDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('月德日'); }

    cand.score = Math.max(0, Math.min(100, score));
    cand.auspiciousFactors = auspicious;
    cand.inauspiciousFactors = inauspicious;
    cand.dayPillar = dayPillar;
    cand.hourPillar = getHourPillar(dayPillar.stem, 12);
    cand.recommendedHours = recommendHoursForEvent(dayPillar.stem, ctx.eventType)
      .map(({ branch, hour, timeRange, score, reason }) => ({ branch, hour, timeRange, score, reason }));
    cand.overallAnalysis = `三元择日：当前第${currentYun}运${yunWuxing}运。${auspicious.join('，')}。${inauspicious.length > 0 ? `忌：${inauspicious.join('，')}` : ''}`;
    return cand;
  },
};