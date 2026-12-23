/**
 * B1580 现代名人例入池：英皇乔治五世造（千里命稿 L3453-3456）四柱考+流年锚锁。
 *
 * 考证结论（诚实登记）：
 *  - 引擎验证 1865-06-03（伦敦 GMT）：年月日三柱 乙丑/辛巳/甲辰 与原文全合 ✓；
 *    时柱两可：官方生时 01:18 → 乙丑时；原文排甲子时（子时末/夜子时归本日口径）。
 *    原文「子辰水局」依赖甲子时——时柱歧义影响水局判据，登记不改判据。
 *  - 原文大运列表（癸丑壬子辛亥…）与月柱辛巳不衔接（非 ±1 相邻逆排），登记排盘疑点。
 *  - 流年锚：1910 庚戌即位年 CAREER_RISE 在场；1935 乙亥（银禧庆典+崩年干支）
 *    EXAM_CERTIFICATION（文昌/学堂/贵人）与 HEALTH_EVENT（驿马动）在场——银禧荣誉 EXAM
 *    合理 TP 候选；崩（1936-01-20 立春前属乙亥）仅驿马弱提示，健康域部分召回诚实登记，
 *    寿元判据红线 4 不轻率实装。
 */
import { describe, it, expect } from 'vitest';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';

const chartOf = (time: string) => calculateBazi(`1865-06-03 ${time}`, -0.12, 51.5, 'Europe/London', '男', false);

function windows(time: string, year: number, dayun: string) {
  const c = chartOf(time);
  const r = analyzeBaziMonthlyEvents({ chart: c, birthYear: 1865, year, dayunGanZhi: dayun, sex: 'male' } as never) as unknown as {
    yearlyWindows: Array<{ eventType: string; evidence: string[] }>;
  };
  return r.yearlyWindows;
}

describe('B1580 乔治五世造锚锁', () => {
  it('锁1 四柱考：年月日三柱 乙丑/辛巳/甲辰 与原文全合（官方时 01:18）', () => {
    const c = chartOf('01:18');
    expect(c.year.ganzhi).toBe('乙丑');
    expect(c.month.ganzhi).toBe('辛巳');
    expect(c.day.ganzhi).toBe('甲辰');
    expect(c.hour.ganzhi).toBe('乙丑'); // 官方 01:18 属丑时（原文甲子时为夜子时口径，两可登记）
  });

  it('锁2 时柱两可：子时末 00:40 → 甲子时（原文排法可复现）', () => {
    expect(chartOf('00:40').hour.ganzhi).toBe('甲子');
  });

  it('锁3 流年锚 1910 庚戌即位：CAREER_RISE 在场', () => {
    expect(windows('00:40', 1910, '己酉').some(w => w.eventType === 'CAREER_RISE')).toBe(true);
  });

  it('锁4 流年锚 1935 乙亥：EXAM_CERTIFICATION（银禧荣誉）+ HEALTH_EVENT（驿马动）在场', () => {
    const ws = windows('00:40', 1935, '丁未');
    expect(ws.some(w => w.eventType === 'EXAM_CERTIFICATION' && w.evidence.some(s => s.includes('文昌')))).toBe(true);
    expect(ws.some(w => w.eventType === 'HEALTH_EVENT' && w.evidence.some(s => s.includes('驿马')))).toBe(true);
  });
});
