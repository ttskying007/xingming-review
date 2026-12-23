/**
 * B3122 — 紫微太微赋（第230篇第一节点）机判面 4 判锁
 * 语证锚：docs/gj/txt/ziwei_doushu_quanshu.txt（帝居动则列宿奔驰，贪守空而财源不聚…）
 * 诚实登记：义理总述句（斗数至玄至微/星有同躔数有分定等）不装；
 *   禄逢冲破/生逢败地/绝处逢生（dayun_enhanced 流年域）/辅弼夹帝/桃花犯主已装不重复。
 * 探针定谳（1975-1995 336 盘）：贪守空 150/金星财库 107/马遇空亡 156/帝居动 24。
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
  '贪守空而财源不聚',
  '金星专司财库，最怕空亡',
  '马遇空亡，终身奔走',
  '帝居动则列宿奔驰',
];

describe('b3122 taiwei fu lock', () => {
  it('锁1: 语料 verbatim 4 句锚', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of QUOTES) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚（太微赋 category 4 判）+诚实登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_zhuxing_rumen.ts'), 'utf-8');
    for (const q of QUOTES) expect(src).toContain(q);
    expect(src).toContain('义理总述句'); // 诚实登记
  });

  it('锁3: 真实盘扫描命中下限（贪守空≥50/武曲空≥30/马空≥50/帝马≥8）', () => {
    let tan = 0, wu = 0, ma = 0, di = 0;
    for (let y = 1975; y <= 1995; y++) {
      for (const [m, d] of [[6, 15], [10, 1], [3, 20], [8, 8]]) {
        for (const h of [0, 6, 12, 18]) {
          try {
            const c = buildChart(y, m, d, h);
            for (const n of assessZhuxingRumen(c)) {
              if (n.category !== '太微赋') continue;
              if (n.quote.includes('贪守空')) tan++;
              if (n.quote.includes('金星专司')) wu++;
              if (n.quote.includes('马遇空亡')) ma++;
              if (n.quote.includes('帝居动')) di++;
            }
          } catch { /* skip */ }
        }
      }
    }
    expect(tan).toBeGreaterThanOrEqual(50);
    expect(wu).toBeGreaterThanOrEqual(30);
    expect(ma).toBeGreaterThanOrEqual(50);
    expect(di).toBeGreaterThanOrEqual(8);
  });

  it('锁4: mock 定向触发（天马+截空入同一宫→马遇空亡）', () => {
    const base = buildChart(1984, 6, 15, 12);
    const anyIdx = 3;
    const injected: ZiweiChart = { ...base, palaces: base.palaces.map((p, i) =>
      i === anyIdx ? {
        ...p,
        auxStars: p.auxStars.includes('天马') ? p.auxStars : [...p.auxStars, '天马'],
        miscStars: p.miscStars.includes('截空') ? p.miscStars : [...p.miscStars, '截空'],
      } : p) };
    expect(assessZhuxingRumen(injected).some((n) => n.category === '太微赋' && n.quote.includes('马遇空亡'))).toBe(true);
  });
});
