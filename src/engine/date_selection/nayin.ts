/**
 * 纳音/双山/八卦五行法（nayin）
 *
 * 纳音五行、双山同宫、八卦五行综合择日。
 * 以纳音定日课格局，双山定方位吉凶，八卦定气运。
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import { createBaseCandidate, getDayPillar, getHourPillar, isTianDeHe, isTianDeV2, isYueDeHe, isYueDeV2, getNaYin, GAN_WUXING, ZHI_WUXING } from './utils';
import { recommendHoursForEvent } from './event_hours';

// 双山五行（二十四山配对）
const SHUANGSHAN_WUXING: Record<string, string> = {
  '壬': '火', '子': '火', '癸': '火', '丑': '土', '艮': '木', '寅': '木',
  '甲': '木', '卯': '木', '乙': '木', '辰': '金', '巽': '金', '巳': '金',
  '丙': '金', '午': '金', '丁': '金', '未': '水', '坤': '水', '申': '水',
  '庚': '水', '酉': '水', '辛': '水', '戌': '火', '乾': '火', '亥': '火',
};

// 八卦五行
const BAGUA_WUXING: Record<string, string> = {
  '乾': '金', '兑': '金', '离': '火', '震': '木',
  '巽': '木', '坎': '水', '艮': '土', '坤': '土',
};

export const nayinMethod: DateSelectionMethod = {
  id: 'nayin',
  name: '纳音/双山/八卦五行法',
  description: '纳音五行、双山同宫、八卦五行综合择日',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillar(year, month, day);
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    const nayin = getNaYin(dayPillar.stem, dayPillar.branch);
    // B3957: 纳音查不到（空串/表外）=> 五行未解析（旧写法末尾 `: '土'` 让未知纳音按土参与比和 +10）
    const nayinWuxing = !nayin ? ''
      : nayin.endsWith('金') ? '金' : nayin.endsWith('木') ? '木'
      : nayin.endsWith('水') ? '水' : nayin.endsWith('火') ? '火'
      : nayin.endsWith('土') ? '土' : '';

    // 纳音与坐山生克
    // B3957: 双山五行与纳音五行都可能缺表 => 一律空串，比较自然不成立
    const shuangshanWuxing = SHUANGSHAN_WUXING[ctx.sitting] ?? '';
    if (nayinWuxing && shuangshanWuxing && nayinWuxing === shuangshanWuxing) {
      score += 10;
      auspicious.push(`纳音${nayin}与双山五行比和`);
    }

    // 日干双山五行生扶
    // B3868：两侧各自兜底成「土」⇒ 缺数据判「比和 +8」。先判解析成功
    const dayShuangshanRaw = SHUANGSHAN_WUXING[dayPillar.branch];
    const dayStemWuxingRaw = GAN_WUXING[dayPillar.stem];
    // B3957: 已设防分支里也改空串（B3955 同口径：让 `wxResolved` 自解释）
    const dayShuangshan = dayShuangshanRaw ?? '';
    const dayStemWuxing = dayStemWuxingRaw ?? '';
    const wxResolved = !!dayShuangshanRaw && !!dayStemWuxingRaw;
    if (wxResolved && dayStemWuxing === dayShuangshan) {
      score += 8;
      auspicious.push(`日干与日支双山五行比和`);
    }

    // 八卦纳甲（日干对应八卦）
    const baguaNaJia: Record<string, string> = {
      '甲': '乾', '乙': '坤', '丙': '艮', '丁': '兑',
      '戊': '坎', '己': '离', '庚': '震', '辛': '巽',
      '壬': '乾', '癸': '坤',
    };
    // B3957: 纳甲卦/卦五行缺表 => 空串（旧写法落 乾/金 => 未知日干也判「与双山比和 +8」）
    const gua = baguaNaJia[dayPillar.stem] ?? '';
    const guaWuxing = gua ? BAGUA_WUXING[gua] ?? '' : '';
    if (guaWuxing && shuangshanWuxing && guaWuxing === shuangshanWuxing) {
      score += 8;
      auspicious.push(`日干纳甲${gua}卦与双山五行比和`);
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
    cand.overallAnalysis = `纳音双山法：纳音${nayin}，双山${shuangshanWuxing}。${auspicious.join('，')}。${inauspicious.length > 0 ? `忌：${inauspicious.join('，')}` : ''}`;
    return cand;
  },
};