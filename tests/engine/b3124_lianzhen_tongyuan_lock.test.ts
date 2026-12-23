/**
 * B3124 — 廉贞同垣段（第188篇卷三廉贞节）机判面 4 判锁
 * 语证锚：docs/gj/txt/ziwei_doushu_quanshu.txt（与擎羊陀同是非日有/破军火铃同狗倖狼心/昌曲七杀立武功/巳亥陷宫弃祖孤单）
 * 诚实登记：六甲六丙生人干支格面不装（注解自提醒有失偏颇）；
 *   禄存同宫富贵/府相左右威权=泛吉面不装；④安星律廉贪永不同宫——语料原文矛盾注记。
 * 探针定谳（1975-1995 336 盘）：与擎羊陀 52/破军火铃 25/巳亥陷宫 61/昌曲七杀 0（真盘罕见，mock 锁证）。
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
  '与擎羊陀同，是非日有',
  '破军火铃同，狗倖狼心',
  '昌曲七杀立武功',
  '巳亥陷宫弃祖孤单，巧艺僧道军旅之流',
];

describe('b3124 lianzhen tongyuan lock', () => {
  it('锁1: 语料 verbatim 4 句锚', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of QUOTES) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚（廉贞节 4 判）+诚实登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_zhuxing_rumen.ts'), 'utf-8');
    for (const q of QUOTES) expect(src).toContain(q);
    expect(src).toContain('有失偏颇'); // 诚实登记
    expect(src).toContain('语料原文矛盾注记'); // 安星律矛盾诚实面
  });

  it('锁3: 真实盘扫描命中下限（羊陀≥30/破军火铃≥10/巳亥陷宫≥30）', () => {
    let yt = 0, hl = 0, sh = 0;
    for (let y = 1975; y <= 1995; y++) {
      for (const [m, d] of [[6, 15], [10, 1], [3, 20], [8, 8]]) {
        for (const h of [0, 6, 12, 18]) {
          try {
            const c = buildChart(y, m, d, h);
            for (const n of assessZhuxingRumen(c)) {
              if (n.category !== '廉贞节') continue;
              if (n.quote.includes('与擎羊陀同')) yt++;
              if (n.quote.includes('破军火铃同')) hl++;
              if (n.quote.includes('巳亥陷宫')) sh++;
            }
          } catch { /* skip */ }
        }
      }
    }
    expect(yt).toBeGreaterThanOrEqual(30);
    expect(hl).toBeGreaterThanOrEqual(10);
    expect(sh).toBeGreaterThanOrEqual(30);
  });

  it('锁4: mock 定向触发（昌曲七杀=真盘罕见注入证）+羊陀定向', () => {
    const base = buildChart(1984, 6, 15, 12);
    const mk = (i: number, f: (p: ZiweiChart['palaces'][number]) => ZiweiChart['palaces'][number]): ZiweiChart =>
      ({ ...base, palaces: base.palaces.map((p, idx) => (idx === i ? f(p) : p)) });
    const i7 = base.palaces.findIndex((p) => p.mainStars.includes('七杀'));
    const injected = mk(i7, (p) => ({
      ...p,
      mainStars: p.mainStars.includes('廉贞') ? p.mainStars : [...p.mainStars, '廉贞'],
      auxStars: [...p.auxStars, '文昌'],
    }));
    expect(assessZhuxingRumen(injected).some((n) => n.category === '廉贞节' && n.quote.includes('昌曲七杀'))).toBe(true);
    const i0 = base.palaces.findIndex((p) => p.mainStars.includes('廉贞'));
    const injected2 = mk(i0, (p) => ({ ...p, shaStars: [...p.shaStars, '擎羊'] }));
    expect(assessZhuxingRumen(injected2).some((n) => n.category === '廉贞节' && n.quote.includes('与擎羊陀同'))).toBe(true);
  });
});
