/**
 * B3151 — 火星/铃星卷一歌曰残余 6 支补装锁
 * 语证：《紫微斗数全书》卷一 问火星所主若何·希夷先生歌曰（wikisource）——「性气亦沉毒，
 *   刚强出众人，毛发多异类，唇齿有伤痕」「女人旺地洁，陷地主邪淫，刑夫又克子，下贱劳碌人」；
 *   问铃星所主若何·希夷先生歌曰——「值人身命者，性格亦沉吟，形貌多异类，威势有声名」
 *   「此星大杀将，其恶不可禁，一生有凶祸，聚实为虚情」「女人无吉曜，刑克少六亲，终身不
 *   贞洁，寿夭仍困贫」「若逢居旺地，富贵不可论」。B2859 已装 8 支，本批补 6 支。
 * 诚实登记不装 2 句：「此星东南利不利西北生」（出生方位域无输入源）／「僧道多飘荡不守
 *   规戒心还俗定无疑」（出家域）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianHuolingGeYueTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number, gender: 'male' | 'female' = 'male') {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender,
  });
}

describe('B3151 火星铃星歌曰残余族', () => {
  it('锁1：源码锚——6 支语证句+诚实登记 2 句', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('性气亦沉毒刚强出众人毛发多异类唇齿有伤痕）');
    expect(src).toContain('女人旺地洁）');
    expect(src).toContain('陷地主邪淫刑夫又克子下贱劳碌人）');
    expect(src).toContain('性格亦沉吟形貌多异类威势有声名');
    expect(src).toContain('其恶不可禁一生有凶祸聚实为虚情');
    expect(src).toContain('若逢居旺地富贵不可论）');
    expect(src).toContain('女人无吉曜刑克少六亲终身不贞洁寿夭仍困贫）');
    expect(src).toContain('出生方位域无输入源');
  });

  it('锁2：真盘命中——1986 丙寅女命@丑(hour0)火星庙洁', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0, 'female');
    const tags = detectLiunianHuolingGeYueTrigger('丑', chart);
    expect(tags.some((t) => t.includes('女人旺地洁'))).toBe(true);
    expect(tags.some((t) => t.includes('性气亦沉毒'))).toBe(true);
  });

  it('锁3：真盘命中——1986 丙寅女命@卯(hour2)火星陷地邪淫刑夫克子', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 2, 'female');
    const tags = detectLiunianHuolingGeYueTrigger('卯', chart);
    expect(tags.some((t) => t.includes('刑夫又克子'))).toBe(true);
  });

  it('锁4：真盘命中——1986 丙寅@卯(hour0)铃星总注；@亥(hour8)铃星旺地富贵不可论；女命@未(hour4)无吉曜刑克', () => {
    const chart = buildChart(1986, 2, 8, '丙', '寅', 0);
    expect(detectLiunianHuolingGeYueTrigger('卯', chart).some((t) => t.includes('性格亦沉吟'))).toBe(true);
    const chart8 = buildChart(1986, 2, 8, '丙', '寅', 8);
    expect(detectLiunianHuolingGeYueTrigger('亥', chart8).some((t) => t.includes('富贵不可论'))).toBe(true);
    const chartF = buildChart(1986, 2, 8, '丙', '寅', 4, 'female');
    expect(detectLiunianHuolingGeYueTrigger('未', chartF).some((t) => t.includes('刑克少六亲'))).toBe(true);
  });
});
