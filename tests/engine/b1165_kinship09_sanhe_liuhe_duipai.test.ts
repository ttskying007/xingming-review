/**
 * B1165 永久锁：bazi_kinship_09 岁运与命局三合六合·孕产之庆（BIRTH_SIGNAL 0.35）。
 *
 * 古籍依据（语料实文）：
 *  - 《三命通会》引《五行要论》：「凡大小二运与岁命三合六合者主有孕生男女之庆」（流年支与原局四支
 *    三合/半合/六合 → 孕产之庆；半合需含仲神子午卯酉，子平真诠口径）。
 *  - 《三命指迷》：「时为子息之宫」（时支=子息宫，纳入原局四支参与引动）。
 *
 * 真值对拍（语证=维基带注，B1164 入库案例 C/D）：
 *  - 毛泽东（癸巳甲子丁酉甲辰）：1936 丙子（子辰半合·仲神子）→ 李敏 ✅；1940 庚辰（辰酉六合·子息宫
 *    时支辰引动）→ 李讷 ✅；1922 仍由 kinship_08 丁壬合命中。真值覆盖 1/5 → 3/5（B1164→B1165）。
 *  - 鲁迅（辛巳丁酉壬戌）：1929 己巳（巳酉半合·仲神酉，年月二支引动）→ 周海婴 ✅（时辰端点无关）。
 *  - 诚实定量：毛例 1918-1943 双规则并集 FP≈15 年（0.5/0.35 概率信号加权，融合层按置信度消费）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { calculateBazi } from '../../src/engine/bazi/bazi_engine.ts';
import { analyzeBaziMonthlyEvents } from '../../src/engine/bazi/bazi_monthly_event_engine.ts';
import { KINSHIP_EVENT_RULES } from '../../src/engine/bazi/event_rules_kinship.ts';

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

const YEARS_MAO = Array.from({ length: 26 }, (_, i) => 1918 + i);
const YEARS_LU = Array.from({ length: 9 }, (_, i) => 1928 + i);

describe('B1165 kinship_09 三合六合孕产信号·真值对拍', () => {
  it('① 规则注册与源文锚点：kinship_09 存在，BIRTH_SIGNAL 0.35，引《五行要论》', () => {
    const r = KINSHIP_EVENT_RULES.find((x) => x.id === 'bazi_kinship_09');
    expect(r, 'kinship_09 应已注册').toBeDefined();
    expect(r!.eventType).toBe('BIRTH_SIGNAL');
    expect(r!.baseProbability).toBe(0.35);
    expect(r!.source).toContain('五行要论');
    expect(r!.source).toContain('三合六合');
  });

  it('② 毛泽东盘：1936 丙子（子辰半合）与 1940 庚辰（辰酉六合）触发——李敏/李讷生年真值命中', () => {
    const y09 = ruleHitYears('bazi_kinship_09', '1893-12-26 08:00', 112.53, 27.91, YEARS_MAO);
    expect(y09).toContain(1936);
    expect(y09).toContain(1940);
    expect(y09).not.toContain(1923); // 癸亥年：亥与原局（巳子酉辰）无三合六合——如实负例
  });

  it('③ 鲁迅盘：1929 己巳（巳酉半合·仲神酉）双时辰端点均触发——周海婴生年真值命中', () => {
    const a = ruleHitYears('bazi_kinship_09', '1881-09-25 00:00', 120.58, 30.0, YEARS_LU);
    const b = ruleHitYears('bazi_kinship_09', '1881-09-25 12:00', 120.58, 30.0, YEARS_LU);
    expect(a).toContain(1929);
    expect(b).toContain(1929);
  });

  it('④ 语证存档锁：真实命例事件清单已更新 B1165 覆盖（1936/1940/1929）', () => {
    const led = readFileSync(new URL('../../docs/真实命例事件清单.md', import.meta.url), 'utf-8');
    expect(led).toContain('B1165');
    expect(led).toContain('子辰半合');
    expect(led).toContain('辰酉六合');
    expect(led).toContain('巳酉半合');
  });
});
