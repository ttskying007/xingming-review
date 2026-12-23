import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { detectLiunianTanlangXianTrigger } from '../../src/engine/ziwei/ziwei_dayun_enhanced.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2776 — 流年贪狼入限吉凶诀锁（台账 六百三十七）
 * 语证锚（docs/gj/txt/ziwei_doushu_quanshu.txt L1877-1891 贪狼入限吉凶诀）：
 *   ①「北斗贪狼入限来，若还入庙事和谐，科权仕路多成就，必主当年发横财」；
 *   ②「贪狼主限四库临，更喜人生四墓生，若见火星多横发，自然富贵冠乡邻」；
 *   ③「限至贪狼陷不良，只宜节欲息灾伤，赌荡风流去财宝，吉曜三方可免灾」；
 *   ④「女限贪狼事不良，宜怀六甲免灾殃，若无吉曜来相会，须知一命入泉乡」。
 * 黄金锚（探针实测）：
 *   庙+科权 = 2000-01-15 丑时己辰盘 贪狼@丑(庙)+甲干（武曲化科入命）；
 *   四库火贪 = 1975-02-11 巳时甲子盘 贪狼@未+火星；
 *   陷宫缓冲 = 1990-06-14 巳时庚午盘 贪狼@亥(陷)+甲干（三方会吉曜→缓冲句）；
 *   女命门控 = 1996-07-26 子时丙子女盘 贪狼@卯(旺)（有吉曜会→女命句不触发）。
 */

function buildChart(y: number, m: number, d: number, gan: string, zhi: string, hourIdx: number, female = false): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: zhi, gender: female ? 'female' : 'male',
  });
}

describe('B2776 流年贪狼入限吉凶诀', () => {
  it('锁1：入庙基吉句（丑库庙 贪狼@丑）', () => {
    const c = buildChart(2000, 1, 15, '己', '辰', 1);
    expect(c.palaces[1].mainStars).toContain('贪狼'); // 丑宫(1)
    const tags = detectLiunianTanlangXianTrigger('丑', '庚', c);
    const base = tags.find((t) => t.includes('入庙守限'));
    expect(base).toBeTruthy();
    expect(base).toContain('北斗贪狼入限来');
    expect(base).toContain('若还入庙事和谐');
  });

  it('锁2：入庙+科权仕路句（同盘甲干 武曲化科入命）', () => {
    const c = buildChart(2000, 1, 15, '己', '辰', 1);
    const tags = detectLiunianTanlangXianTrigger('丑', '甲', c);
    const ke = tags.find((t) => t.includes('科权仕路多成就'));
    expect(ke).toBeTruthy();
    expect(ke).toContain('武曲化科'); // 甲干科=武曲
    expect(ke).toContain('必主当年发横财');
  });

  it('锁3：四库临+火贪横发句（1975 甲子盘 贪狼@未+火星）', () => {
    const c = buildChart(1975, 2, 11, '甲', '子', 5);
    const tfIdx = c.palaces.findIndex((p) => p.mainStars.includes('贪狼'));
    expect(tfIdx).toBeGreaterThanOrEqual(0);
    const p: any = c.palaces[tfIdx];
    expect([...p.mainStars, ...p.shaStars]).toContain('火星');
    const tags = detectLiunianTanlangXianTrigger('未', '甲', c);
    const hengfa = tags.find((t) => t.includes('四库临'));
    expect(hengfa).toBeTruthy();
    expect(hengfa).toContain('若见火星多横发');
    expect(hengfa).toContain('自然富贵冠乡邻');
  });

  it('锁4：非四库+火星不套四库句（1996 女盘 贪狼@卯+火星 回归）', () => {
    const c = buildChart(1996, 7, 26, '丙', '子', 1, true);
    const tags = detectLiunianTanlangXianTrigger('卯', '甲', c);
    expect(tags.some((t) => t.includes('四库临'))).toBe(false); // 卯非辰戌丑未
  });

  it('锁5：陷宫凶句+吉曜缓冲（庚午盘 贪狼@亥陷）', () => {
    const c = buildChart(1990, 6, 14, '庚', '午', 5);
    const tags = detectLiunianTanlangXianTrigger('亥', '甲', c);
    const xian = tags.find((t) => t.includes('限至贪狼陷不良'));
    expect(xian).toBeTruthy();
    expect(xian).toContain('只宜节欲息灾伤');
    expect(xian).toContain('赌荡风流去财宝');
    expect(xian).toContain('吉曜三方可免灾'); // 三方会吉曜→缓冲句
  });

  it('锁6：女命门控——贪狼守限有吉曜会→不套入泉乡句；源码锚+接线', () => {
    const c = buildChart(1996, 7, 26, '丙', '子', 1, true);
    const tags = detectLiunianTanlangXianTrigger('卯', '甲', c);
    expect(tags.some((t) => t.includes('入泉乡'))).toBe(false);
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_dayun_enhanced.ts'), 'utf-8');
    expect(src).toContain('B2776：流年贪狼入限吉凶诀注记');
    expect(src).toContain('detectLiunianTanlangXianTrigger(zhi, gan, chart)'); // 接线
  });
});
