/**
 * 三合择日（sanhe）
 *
 * 以坐山三合局为核心，补龙扶山，取三合六合日。
 * 适用于阴宅安葬、阳宅动土。
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import {
  createBaseCandidate, getDayPillar, getHourPillar,
  isSanSha, isSuiPo, isTianDeHe, isTianDeV2, isYueDeHe, isYueDeV2,
  LIU_HE, SAN_HE,
} from './utils';
import { recommendHoursForEvent } from './event_hours';

export const sanheMethod: DateSelectionMethod = {
  id: 'sanhe',
  name: '三合择日',
  description: '以坐山三合局为核心，取三合六合日，补龙扶山，忌三煞太岁',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillar(year, month, day);
    // B4543：三煞按**年支**定煞方（申子辰年煞巳午未…），需要 yearBranch
    const yearBranch = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'][(year - 4) % 12];
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    // 三合加分：日支与坐山三合
    const sanheSet = SAN_HE[ctx.sitting] ?? [];
    if (sanheSet.includes(dayPillar.branch)) {
      score += 20;
      auspicious.push(`日支${dayPillar.branch}与坐山${ctx.sitting}三合`);
    }

    // 六合加分
    if (LIU_HE[ctx.sitting] === dayPillar.branch) {
      score += 15;
      auspicious.push(`日支${dayPillar.branch}与坐山${ctx.sitting}六合`);
    }

    // 三煞减分（B4543）：年支三合定煞方，坐山落煞方才犯（原文 zr_xj_012）
    if (isSanSha(ctx.sitting, yearBranch)) {
      score -= 30;
      inauspicious.push(`坐山落${yearBranch}年三煞方`);
    }

    // 岁破减分（B4544）：坐山 = 太岁所冲之辰（原文 zr_xj_010「岁破者太岁所冲之辰也，其地不可兴造」）
    if (isSuiPo(ctx.sitting, year)) {
      score -= 25;
      inauspicious.push('坐山犯岁破（正对太岁）');
    }

    // 天德/月德加分
    if (isTianDeV2(dayPillar.stem, dayPillar.branch, month)) {
      score += 10;
      auspicious.push('天德日');
    }
    if (isYueDeV2(dayPillar.stem, dayPillar.branch, month)) {
      score += 8;
      auspicious.push('月德日');
    }

    cand.score = Math.max(0, Math.min(100, score));
    cand.auspiciousFactors = auspicious;
    cand.inauspiciousFactors = inauspicious;
    cand.dayPillar = dayPillar;
    cand.hourPillar = getHourPillar(dayPillar.stem, 12);

    // 推荐时辰（共享评分：十二时辰神煞 + 事件时段约束 + 日干时干生克）
    cand.recommendedHours = recommendHoursForEvent(dayPillar.stem, ctx.eventType)
      .map(({ branch, hour, timeRange, score, reason }) => ({ branch, hour, timeRange, score, reason }));

    if (auspicious.length > 0) {
      cand.overallAnalysis = `三合择日：${auspicious.join('，')}。${inauspicious.length > 0 ? `忌：${inauspicious.join('，')}。` : ''}此日三合局成，扶山补龙，可用。`;
    } else {
      cand.overallAnalysis = `三合择日：此日与坐山无三合六合，${inauspicious.length > 0 ? `忌：${inauspicious.join('，')}` : '平平'}。`;
    }

    return cand;
  },
};