/**
 * B3121 — 紫微斗数彀率（第236篇）机判面 5 判锁
 * 语证锚：docs/gj/txt/ziwei_doushu_quanshu.txt（紫微在命辅弼同垣…）
 * 诚实登记：注解提醒句（辅弼丑未同宫会破军负面/太阴文曲财宫更优/财荫迁移句武断）
 *   判从原文但注记保留提醒；诸星吉多逢凶也吉（总述）；天刑遇贪=风流彩杖已装。
 * 探针定谳（1975-1995 336 盘）：紫微在命辅弼5/财印夹命14/太阴文曲妻宫6/禄合守田财103/财荫迁移42。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { assessZhuxingRumen } from '../../src/engine/ziwei/ziwei_zhuxing_rumen.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

const U = join(__dirname, '../../docs/gj/txt/ziwei_doushu_quanshu.txt');

function buildChart(y: number, m: number, d: number, hourIdx: number, gender: 'male' | 'female' = 'male'): ZiweiChart {
  const GANS = '甲乙丙丁戊己庚辛壬癸';
  const ZHI = '子丑寅卯辰巳午未申酉戌亥';
  const gan = GANS[(y - 4) % 10];
  const ld = solarToLunarAccurate(new Date(y, m - 1, d));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: gan, yearZhi: ZHI[ld.year % 12], gender,
  });
}

const QUOTES = [
  '紫微在命辅弼同垣，其贵必矣',
  '财印夹命',
  '太阴合文曲于妻宫，翰林清异',
  '禄合守田财为烂谷堆金',
  '财荫居迁移为高商豪客',
];

describe('b3121 goulv lock', () => {
  it('锁1: 语料 verbatim 5 句锚', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of QUOTES) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚（彀率 category 5 判）+诚实登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_zhuxing_rumen.ts'), 'utf-8');
    for (const q of QUOTES) expect(src).toContain(q);
    expect(src).toContain('注解提醒'); // 诚实登记
  });

  it('锁3: 真实盘扫描命中下限（紫府辅弼≥3/财印夹≥5/禄合田财≥30/财荫迁≥15）', () => {
    let zwfz = 0, cyj = 0, lh = 0, cqy = 0;
    for (let y = 1975; y <= 1995; y++) {
      for (const [m, d] of [[6, 15], [10, 1], [3, 20], [8, 8]]) {
        for (const h of [0, 6, 12, 18]) {
          try {
            const c = buildChart(y, m, d, h);
            for (const n of assessZhuxingRumen(c)) {
              if (n.category !== '彀率') continue;
              if (n.quote.includes('紫微在命')) zwfz++;
              if (n.quote.includes('财印夹命')) cyj++;
              if (n.quote.includes('禄合守田')) lh++;
              if (n.quote.includes('财荫居迁')) cqy++;
            }
          } catch { /* skip */ }
        }
      }
    }
    expect(zwfz).toBeGreaterThanOrEqual(3);
    expect(cyj).toBeGreaterThanOrEqual(5);
    expect(lh).toBeGreaterThanOrEqual(30);
    expect(cqy).toBeGreaterThanOrEqual(15);
  });

  it('锁4: mock 定向触发（武曲天相夹命）', () => {
    const base = buildChart(1984, 6, 15, 12);
    const mingIdx = base.mingGong;
    const prevIdx = (mingIdx + 11) % 12;
    const nextIdx = (mingIdx + 1) % 12;
    const injected: ZiweiChart = {
      ...base,
      palaces: base.palaces.map((p, i) => {
        if (i === prevIdx && !p.mainStars.includes('武曲')) return { ...p, mainStars: [...p.mainStars, '武曲'] };
        if (i === nextIdx && !p.mainStars.includes('天相')) return { ...p, mainStars: [...p.mainStars, '天相'] };
        return p;
      }),
    };
    expect(assessZhuxingRumen(injected).some((n) => n.category === '彀率' && n.quote.includes('财印夹命'))).toBe(true);
  });
});
