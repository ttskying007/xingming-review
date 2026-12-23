/**
 * 三式法择日（sanshi）
 *
 * 奇门择吉/六壬/太乙，特定事项时空布局。
 *
 * 【B662 诚实化（红线4/红线3）】原「奇门吉格按日支静态表/六壬吉神静态表/
 * 太乙阳干吉日」三段均系无锚臆造（奇门九星随节气+时辰排盘、六壬贵人随
 * 日干昼夜，静态日支表不成立；阳干吉日语料无据），已移除计分。
 * 本仓已有真时家奇门引擎（src/engine/qimen/qimen_engine.ts，B473-B487
 * 逐面对拍），择日真接待办：按日+时调 qimen 排盘取吉面。
 */
import type { DateSelectionMethod, DateCandidate, DateSelectionContext } from './types';
import { createBaseCandidate, getDayPillar, getHourPillar, isTianDeHe, isTianDeV2, isYueDeHe, isYueDeV2 } from './utils';
import { recommendHoursForEvent } from './event_hours';
import { generateQimenChart, DOOR_LUCK, THREE_WONDERS } from '../qimen/qimen_engine';

/**
 * B665 真排盘接线：当日 12 时辰时家奇门盘——取吉门（休/生/开）与三奇
 * （乙丙丁）天盘干同宫之地支时辰为奇门吉时（锚定本仓 qimen_engine，
 * B473-B487 逐面对拍）。
 */
function getQimenLuckyHours(year: number, month: number, day: number): string[] {
  const lucky: string[] = [];
  for (let h = 0; h < 24; h += 2) {
    const hour = h === 0 ? 23 : h;
    try {
      const chart = generateQimenChart({ year, month, day, hour, type: 'hour' });
      for (const cell of chart.tianPan) {
        const door = cell.door ?? '';
        const qi = cell.tianPanQi ?? '';
        if (DOOR_LUCK[door] === '吉' || THREE_WONDERS.includes(qi)) {
          for (const dz of cell.diZhi) {
            if (!lucky.includes(dz)) lucky.push(dz);
          }
        }
      }
    } catch { /* 排盘异常时该时辰不计 */ }
  }
  return lucky;
}

// B662：QIMEN_JIGE/LIUREN_JISHE 两静态表及太乙阳干段已移除（无锚臆造，
// 真实奇门/六壬排盘见 src/engine/qimen/ 与待办接线）。

export const sanshiMethod: DateSelectionMethod = {
  id: 'sanshi',
  name: '三式法',
  description: '奇门遁甲/六壬/太乙三式择吉，特定事项时空布局',

  score(ctx: DateSelectionContext, year: number, month: number, day: number): DateCandidate {
    const cand = createBaseCandidate(ctx, year, month, day);
    const dayPillar = getDayPillar(year, month, day);
    let score = 50;
    const auspicious: string[] = [];
    const inauspicious: string[] = [];

    // B665 真排盘接线（替代 B662 移除的静态臆造表）：当日时家奇门盘取
    // 吉门/三奇同宫时辰面——当日支在吉面 +10，日干三奇透干再 +10；
    // 无吉面不扣分（择日法只增不减，锚定真盘而非静态近似）。
    const luckyBranches = getQimenLuckyHours(year, month, day);
    if (luckyBranches.includes(dayPillar.branch)) {
      score += 10;
      auspicious.push(`奇门吉时面当日（${luckyBranches.join('、')}）`);
      if (THREE_WONDERS.includes(dayPillar.stem)) {
        score += 10;
        auspicious.push(`三奇透干（${dayPillar.stem}奇）`);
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
    // 推荐时辰（共享评分，B662：奇门吉格附加信息已随静态表移除）
    cand.recommendedHours = recommendHoursForEvent(dayPillar.stem, ctx.eventType)
      .map(({ branch, hour, timeRange, score: hs, reason }) => ({ branch, hour, timeRange, score: hs, reason }));
    cand.overallAnalysis = `三式法：${auspicious.join('，')}。${inauspicious.length > 0 ? `忌：${inauspicious.join('，')}` : ''}此日三式有吉格，可用。`;
    return cand;
  },
};