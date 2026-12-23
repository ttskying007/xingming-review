/**
 * 洪范五行择日（hongfan）
 *
 * 坐山洪范五行、山运推算、日课纳音五行。
 * 以洪范五行论山运，纳音五行论日课，生克定吉凶。
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import { createBaseCandidate, getDayPillar, getHourPillar, isTianDeHe, isTianDeV2, isYueDeHe, isYueDeV2, getNaYin } from './utils';
import { recommendHoursForEvent } from './event_hours';

// 洪范五行（二十四山）——协纪辨方书 L173 明文逐字（B661 修复，真bug27：
// 原表与 doushou 表互抄系斗首体系，11/24 山错位）：
// 「甲寅辰巽戌坎辛申八山属水离壬丙乙四山属火震艮已三山属木
//   乾亥兌丁四山属金丑癸坤庚未五山属土」（坎=子、离=午、震=卯、兌=酉）
export const HONGFAN_WUXING: Record<string, string> = {
  '甲': '水', '寅': '水', '辰': '水', '巽': '水', '戌': '水', '子': '水',
  '辛': '水', '申': '水',
  '午': '火', '壬': '火', '丙': '火', '乙': '火',
  '卯': '木', '艮': '木', '巳': '木',
  '乾': '金', '亥': '金', '酉': '金', '丁': '金',
  '丑': '土', '癸': '土', '坤': '土', '庚': '土', '未': '土',
};

export const hongfanMethod: DateSelectionMethod = {
  id: 'hongfan',
  name: '洪范五行',
  description: '坐山洪范五行、山运推算、日课纳音五行生克',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillar(year, month, day);
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    // B3957: 洪范五行缺表 => 空串（旧写法按土参与纳音生克/比和加减分）
    const hongfanWuxing = HONGFAN_WUXING[ctx.sitting] ?? '';
    const nayin = getNaYin(dayPillar.stem, dayPillar.branch);

    // 纳音五行提取
    // B3957: 纳音五行未知 => 空串（旧写法末尾再兜一次 `: '土'`）
    const nayinWuxing = !nayin ? ''
      : nayin.endsWith('金') ? '金' : nayin.endsWith('木') ? '木'
      : nayin.endsWith('水') ? '水' : nayin.endsWith('火') ? '火'
      : nayin.endsWith('土') ? '土' : '';

    // B3957: 任一五行未解析 => 纳音生克整段不跑（旧写法按土判"生扶/比和"）
    if (
      hongfanWuxing && nayinWuxing && (
      (hongfanWuxing === '木' && nayinWuxing === '水') ||
      (hongfanWuxing === '火' && nayinWuxing === '木') ||
      (hongfanWuxing === '土' && nayinWuxing === '火') ||
      (hongfanWuxing === '金' && nayinWuxing === '土') ||
      (hongfanWuxing === '水' && nayinWuxing === '金')
      )
    ) {
      score += 18;
      auspicious.push(`纳音${nayin}生扶坐山${ctx.sitting}洪范${hongfanWuxing}`);
    }

    // 纳音与坐山比和（B3957：两侧都可能为空串，必须显式判）
    if (hongfanWuxing && nayinWuxing && hongfanWuxing === nayinWuxing) {
      score += 10;
      auspicious.push(`纳音${nayin}与坐山洪范五行比和`);
    }

    // 天德/月德
    if (isTianDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('天德日'); }
    if (isYueDeV2(dayPillar.stem, dayPillar.branch, month)) { score += 8; auspicious.push('月德日'); }

    cand.score = Math.max(0, Math.min(100, score));
    cand.auspiciousFactors = auspicious;
    cand.inauspiciousFactors = inauspicious;
    cand.dayPillar = dayPillar;
    cand.hourPillar = getHourPillar(dayPillar.stem, 12);
    // 推荐时辰（共享评分：十二时辰神煞 + 事件时段约束 + 日干时干生克）
    cand.recommendedHours = recommendHoursForEvent(dayPillar.stem, ctx.eventType)
      .map(({ branch, hour, timeRange, score, reason }) => ({ branch, hour, timeRange, score, reason }));
    cand.overallAnalysis = `洪范五行：坐山${ctx.sitting}洪范${hongfanWuxing}，日课纳音${nayin}。${auspicious.join('，')}。${inauspicious.length > 0 ? `忌：${inauspicious.join('，')}` : ''}`;
    return cand;
  },
};