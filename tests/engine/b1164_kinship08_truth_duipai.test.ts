/**
 * B1164 永久锁：bazi_kinship_08（子女星引动·添丁信号）真实命例对拍 + 源文口径修正；
 * B1240 补男命官杀透干分支（女命食伤口径不变，语证《三命通会·论子息》男命以官杀为子）；
 * B1241 补行运临官帝旺分支（语证《三命通会·论行运》「到临官帝旺主……发福进财生子骨肉之庆」，
 * 子星临官/帝旺支由 CHANGSHENG_START 单源 B741 步进 3/4 推得）。
 *
 * 语证（维基百科带注原文，curl 实抓 2026-09-20）：
 *  - 毛泽东 1893-12-26 湖南湘潭韶山冲；子：毛岸英 1922-10-24 长沙湘雅、
 *    毛岸青 1923-11-23 长沙湘雅、毛岸龙 1927-04-04 武昌（另一说2月）、
 *    李敏 1936（仅年份已核）、李讷 1940-08-03 延安。
 *  - 鲁迅 1881-09-25 绍兴（光緒七年八月初三）；子：周海婴 1929-09-27 上海福民医院。
 *
 * 修正（源文对齐）：原实现加「原局食伤透干」硬门——两例真值召回为 0，且所引
 * 《三命通会》源文「流年食伤透出或合动子女星主添丁」无此门；行运篇径以
 * 「行运临官帝旺发福生子」论添丁于行运层面。修正后流年干为食伤或合日主即信号，
 * 原局透干降为证据加持（诚实化：getEvidence 条件输出）。
 *
 * B1240 男命官杀分支后对拍（诚实定量）：毛例触发 {1918,1919,1922,1923,1928,1929,1932,1933,1938,1939,1942,1943}，
 * 真值 {1922,1923,1927,1936,1940} → B1240 后 TP=2/FN=3/FP=10；B1241 后（流年支临官帝旺并入）
 * 触发 {1918,1919,1922,1923,1924,1928,1929,1932,1933,1935,1936,1938,1939,1942,1943} → TP=3 / FN=2(1927/1940) / FP=12；鲁迅 TP=1 / FN=0 / FP=4。0.5 概率信号规则，
 * 弱精度为经典判据固有噪声（B380 定性），进一步收紧需新增古籍语证（不臆造）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';

function k08HitYears(birth: string, lon: number, lat: number, years: number[]): number[] {
  const chart = calculateBazi(birth, lon, lat, 'Asia/Shanghai', '男', false) as never;
  const hits: number[] = [];
  for (const year of years) {
    const r = analyzeBaziMonthlyEvents({ chart, birthYear: Number(birth.slice(0, 4)), year, dayunGanZhi: '', sex: '男' }) as {
      yearlyWindows?: Array<{ ruleId?: string; match?: { ruleId?: string }; rule?: { id?: string } }>;
    };
    const wins = r.yearlyWindows ?? [];
    const has = wins.some((w) =>
      w.ruleId === 'bazi_kinship_08' || w.match?.ruleId === 'bazi_kinship_08' || w.rule?.id === 'bazi_kinship_08' ||
      JSON.stringify(w).includes('bazi_kinship_08'));
    if (has) hits.push(year);
  }
  return hits;
}

describe('B1164 kinship_08 真实命例对拍（毛泽东/鲁迅）', () => {
  it('① 毛泽东盘 癸巳甲子丁酉甲辰：1922 壬戌（丁壬合动子女星）触发 BIRTH 信号', () => {
    const years = k08HitYears('1893-12-26 08:00', 112.53, 27.91, [1918, 1919, 1922, 1923, 1928, 1936]);
    expect(years).toContain(1922); // 岸英生年（丁壬合动）
    expect(years).toContain(1923); // B1240：癸=丁之七杀透干，男命子女星（《三命通会·论子息》男命以官杀为子）——岸青生年召回
    expect(years).toContain(1936); // B1241：子=癸之临官地（《三命通会·论行运》临官帝旺主生子）——李敏生年召回
    expect(years).not.toContain(1927); // 丁卯：官杀不透干且卯非临官帝旺地——FN 诚实登记（岸龙生年，另有生月争议）
  });

  it('② 时辰端点无关性：鲁迅盘时辰不详（子时/午时端点）触发集一致（判据仅依赖年月日柱）', () => {
    const a = k08HitYears('1881-09-25 00:00', 120.58, 30.0, [1928, 1929, 1930, 1931, 1932, 1933, 1934, 1935, 1936]);
    const b = k08HitYears('1881-09-25 12:00', 120.58, 30.0, [1928, 1929, 1930, 1931, 1932, 1933, 1934, 1935, 1936]);
    expect(a).toEqual(b);
    // B1240：1929 己巳，壬日主己=正官透干=男命子女星——海婴生年召回
    expect(a).toContain(1929);
  });

  it('③ 语证存档：真实命例事件清单含毛泽东/鲁迅案例（含引注日期）', () => {
    const led = readFileSync(new URL('../../docs/真实命例事件清单.md', import.meta.url), 'utf-8');
    expect(led).toContain('1893-12-26');
    expect(led).toContain('1922-10-24');
    expect(led).toContain('1923-11-23');
    expect(led).toContain('1929-09-27');
    expect(led).toContain('1940-08-03');
  });
});
