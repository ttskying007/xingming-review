/**
 * B1166 永久锁：solarToLunarAccurate 诚实守卫 + bazi_kinship_10 母星入墓真值对拍。
 *
 * ① 守卫缺陷修复：查表数据 1900-2100，此前对早于 1900-01-31 的日期静默返回垃圾值
 *   （实测 1893-12-26 → {year:1900, day:-2226}），下游紫微等农历引擎产出无效盘。改为抛 RangeError。
 * ② 母星入墓规则（B1166 实装）：《三命通会》·论印绶忌「死墓辰戌」；十二长生墓支由
 *   CHANGSHENG_START（B741 单源）推得。对拍真值：毛泽东丁日主正印甲木墓于未 → 1919 己未年
 *   母文素勤卒（维基带注核证 1919-10-05）✅；父毛贻昌 1920-01-23 卒由 kinship_01/02/03 家族命中。
 * ③ 诚实定量：毛例 1894-1923 窗口 kinship_10 FP=2（1895/1907 皆未年）；鲁迅盘 1940 庚辰 FP
 *   （母鲁瑞实 1943 卒，1943 癸未不触发）——0.4 概率信号，融合层按置信度消费。
 * ④ 墓支手算核验：甲未/乙戌/丙戌/丁丑/庚丑/辛辰/壬辰/癸未（阳顺阴逆第 8 步）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';
import { KINSHIP_EVENT_RULES } from '../../src/engine/bazi/event_rules_kinship.ts';

describe('B1166 solarToLunarAccurate 诚实守卫', () => {
  it('① 早于 1857-01-26 抛 RangeError（B1188 扩展 1857-1899 后毛 1893 已在表内且农历正确；守卫边界同步下移）', () => {
    // B1188 后 1893-12-26 在表内：光绪十九年十一月十九
    const mao = solarToLunarAccurate(new Date(1893, 11, 26));
    expect(mao).toEqual({ year: 1893, month: 11, day: 19, isLeap: false });
    expect(() => solarToLunarAccurate(new Date(1899, 11, 31))).not.toThrow(RangeError);
    // 新边界：1857-01-26（农历 1857 正月初一）之前仍抛错
    expect(() => solarToLunarAccurate(new Date(1856, 11, 31))).toThrow(RangeError);
  });
  it('② 边界 1900-01-31 = 农历 1900 正月初一（守卫不误伤）', () => {
    const lu = solarToLunarAccurate(new Date(1900, 0, 31));
    expect(lu).toEqual({ year: 1900, month: 1, day: 1, isLeap: false });
  });
});

function ruleHitYears(ruleId: string, birth: string, lon: number, lat: number, years: number[]): number[] {
  const chart = calculateBazi(birth, lon, lat, 'Asia/Shanghai', '男', false) as never;
  const hits: number[] = [];
  for (const year of years) {
    const r = analyzeBaziMonthlyEvents({ chart, birthYear: Number(birth.slice(0, 4)), year, dayunGanZhi: '', sex: '男' }) as {
      yearlyWindows?: Array<Record<string, unknown>>;
    };
    if ((r.yearlyWindows ?? []).some((w) => JSON.stringify(w).includes(ruleId))) hits.push(year);
  }
  return hits;
}

describe('B1166 kinship_10 母星入墓·真值对拍', () => {
  const YEARS = Array.from({ length: 30 }, (_, i) => 1894 + i);

  it('③ 规则注册与源文锚点：kinship_10 存在，PARENT_EVENT 0.4，引三命通会死墓口径', () => {
    const r = KINSHIP_EVENT_RULES.find((x) => x.id === 'bazi_kinship_10');
    expect(r, 'kinship_10 应已注册').toBeDefined();
    expect(r!.eventType).toBe('PARENT_EVENT');
    expect(r!.baseProbability).toBe(0.4);
    expect(r!.source).toContain('死墓');
    expect(KINSHIP_EVENT_RULES.find((x) => x.id === 'bazi_kinship_09')).toBeDefined();
  });

  it('④ 毛泽东盘：1919 己未触发（丁日主正印甲木墓于未）——母文素勤卒年真值命中', () => {
    const y10 = ruleHitYears('bazi_kinship_10', '1893-12-26 08:00', 112.53, 27.91, YEARS);
    expect(y10).toContain(1919);
    expect(y10).not.toContain(1920); // 庚申年非未——父卒年由 kinship_01/02/03 家族负责
  });

  it('⑤ 语证存档锁：清单/台账已更新 B1166（守卫缺陷+1919 真值+FP 定量）', () => {
    const led = readFileSync(new URL('../../docs/问题发现台账.md', import.meta.url), 'utf-8');
    expect(led).toContain('B1166');
    const cases = readFileSync(new URL('../../docs/真实命例事件清单.md', import.meta.url), 'utf-8');
    expect(cases).toContain('1919-10-05');
    expect(cases).toContain('1920-01-23');
  });
});
