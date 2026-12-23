/**
 * B1583 永久锁：滴天髓阐微「甲寅 丁卯 乙未 丁亥」造 运级科甲对拍（方向 A）
 *
 * 缺口来源：候选池「甲寅造（L4822）初运北方入泮登科」线索——实考行号/原文错位：
 *   - 「初运北方…出身寒微」实为滴天髓女命造（戊寅/甲寅/丁未/辛丑，ditiansui_chanwei.html L389），
 *     非科甲例；「入泮登科」检索无此原文——线索源错误，已清出候选池（红线 5 诚实登记）。
 *   - 真实对应例：ditiansui_chanwei.html L137 木局全混一寅造——
 *     甲寅/丁卯/乙未/丁亥，大运 戊辰/己巳/庚午/辛未/壬申/癸酉（顺排），
 *     任注：「此亦木局全，混一寅字，取丁火食神秀气…至巳运，丁火临官，登科发甲；
 *     庚午辛未，南方金败之地，不伤体用，仕途平坦；壬申，木火皆伤，破局，死于军中。」
 * 考证：甲年卯月=丁卯（五虎遁 ✓）；乙未日卯月命中 1674-03-07 / 1854-03-24 两案（生年歧义
 *   登记，任注例无纪年；主锚 1854 成书邻近；两案大运链一致，运级对拍不受歧义影响）。
 * 对拍结果（analyzeBaziMonthlyEvents EXAM 通道，b1575/b1361 配方）：
 *   己巳运 1868-1877 召回 EXAM_CERTIFICATION×4 年（1870 文昌/学堂、1872 天乙+印透、
 *   1873 印透、1876 文昌/贵人）——「巳运登科发甲」方向性 TP；庚午运对照 3 年（仕途平坦
 *   非 EXAM 空窗，manifestation tier presence-only 口径一致，B1357 基线）。
 * 「死于军中」寿元域：B1580 先例——红线 4 不据此实装寿元判据，弱 FN 诚实登记。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';

const DIAN = readFileSync(resolve(__dirname, '../../docs/gj/ditiansui_chanwei.html'), 'utf-8');

const c = calculateBazi('1854-03-24 21:30', 116.4, 39.9, 'Asia/Shanghai', '男', false) as unknown as {
  year: { ganzhi?: string }; month: { ganzhi?: string }; day: { ganzhi?: string }; hour: { ganzhi?: string };
  luckDirection?: string; majorLucks?: Array<{ ganzhi?: string; startYear?: number }>;
};
const gz = (p: { ganzhi?: string }) => p?.ganzhi ?? '';
const chartGz = [gz(c.year), gz(c.month), gz(c.day), gz(c.hour)];
const lucks = c.majorLucks ?? [];

function examYears(startYear: number, dayun: string): number[] {
  const hits: number[] = [];
  for (let y = startYear; y < startYear + 10; y++) {
    const rep = analyzeBaziMonthlyEvents({ chart: c, birthYear: 1854, year: y, dayunGanZhi: dayun, sex: '男' } as never) as {
      yearlyWindows?: Array<Record<string, unknown>>;
    };
    const wins = rep?.yearlyWindows ?? [];
    if (wins.some((w) => JSON.stringify(w).includes('EXAM'))) hits.push(y);
  }
  return hits;
}

describe('B1583 甲寅丁卯乙未丁亥造 运级科甲对拍', () => {
  it('锁1 考证锚：四柱 甲寅/丁卯/乙未/丁亥 + 阳男顺排大运链与原书逐字一致', () => {
    expect(chartGz).toEqual(['甲寅', '丁卯', '乙未', '丁亥']);
    expect(c.luckDirection).toBe('顺');
    const chain = lucks.map((l) => `${gz(l)}@${l.startYear}`).slice(0, 6).join(' ');
    expect(chain).toBe('戊辰@1858 己巳@1868 庚午@1878 辛未@1888 壬申@1898 癸酉@1908');
  });

  it('锁2 典据锚：木局全混一寅例原文在场（巳运登科发甲/壬申破局死于军中）', () => {
    expect(DIAN).toContain('至巳运，丁火临官，登科发甲');
    expect(DIAN).toContain('壬申，木火皆伤，破局，死于军中');
    expect(DIAN).toContain('甲寅<br>丁卯<br>乙未<br>丁亥');
  });

  it('锁3 对拍 TP：己巳运（丁火临官）EXAM 召回非空且≥2 年', () => {
    const hits = examYears(1868, '己巳');
    expect(hits.length).toBeGreaterThanOrEqual(2);
  });

  it('锁4 歧义登记：1674-03-24 亥时同构四柱成立（生年两可，运级对拍不受影响）', () => {
    const c2 = calculateBazi('1674-03-07 21:30', 116.4, 39.9, 'Asia/Shanghai', '男', false) as typeof c;
    expect([gz(c2.year), gz(c2.month), gz(c2.day), gz(c2.hour)]).toEqual(['甲寅', '丁卯', '乙未', '丁亥']);
  });
});
