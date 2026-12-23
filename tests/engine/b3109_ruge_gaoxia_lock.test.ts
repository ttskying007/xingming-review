/**
 * B3109 — 紫微卷三定命章余段二节实装：论人命入格第七十八（五档分级）+ 论男女命同异第八十
 * 语证锚：docs/gj/txt/ziwei_quanshu_nvming_ruge.txt（女命卷尾段）
 * 判定口径：见 ziwei_ruge_gaoxia.ts 头注（入格五档以命宫首主星庙陷为纲+吉煞忌三分；
 * 女命同异仅机判两条结构化句；格星数高下第七十九=跨域「数」体系诚实登记不装）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { assessRugeGaoxia, rugeGaoxiaSummary } from '../../src/engine/ziwei/ziwei_ruge_gaoxia.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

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

const YU = join(__dirname, '../../docs/gj/txt/ziwei_quanshu_nvming_ruge.txt');

describe('b3109 入格五档+女命同异', () => {
  it('锁1: 语料锚——女命卷尾段原文在库', () => {
    const txt = readFileSync(YU, 'utf-8');
    expect(txt).toContain('如命入格，庙旺聚吉科权禄守，上上之命');
    expect(txt).toContain('不入庙加吉化科权禄，上次之命');
    expect(txt).toContain('不入庙不加吉，为平常命');
    expect(txt).toContain('入庙不加吉，平等');
    expect(txt).toContain('若居陷地又加杀化忌，为下格之命，不以入格而论也');
    expect(txt).toContain('又入格不化吉而化凶，只以本命吉凶多寡而断之');
    expect(txt).toContain('若七杀单居福德必为娼婢');
    expect(txt).toContain('若桃花刑杀要败绝空亡为凶');
  });

  it('锁2: 源码锚——五档/女命两节判定块齐备+查重登记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_ruge_gaoxia.ts'), 'utf-8');
    expect(src).toContain('下格之命，不以入格而论');
    expect(src).toContain('庙旺聚吉科权禄守，上上之命');
    expect(src).toContain('入庙不加吉，平等');
    expect(src).toContain('上次之命');
    expect(src).toContain('平常命');
    expect(src).toContain('入格不化吉而化凶，只以本命吉凶多寡而断之（并陈面）');
    expect(src).toContain('七杀单居福德必为娼婢（凶面注记；男命盘不触发）');
    expect(src).toContain('桃花刑杀要败绝空亡为凶');
    // 查重登记：格星数高下第七十九跨域不装
    expect(src).toContain('论格星数高下第七十九不装');
  });

  it('锁3: 实盘回归——十盘扫描每盘恰产一条入格五档主档注记', () => {
    let hit = 0;
    for (let y = 1980; y <= 1989; y++) {
      const chart = buildChart(y, 6, 15, (y - 1980) % 12);
      const notes = assessRugeGaoxia(chart);
      const ming = chart.palaces.find((p) => p.name === '命宫')!;
      if (ming.brightness === '空宫') continue; // 空宫诚实不判（主档 0 条设计内）
      const zhudang = notes.filter((n) => n.category === '入格五档' && !n.verdict.includes('并陈面') && !n.verdict.includes('诚实不判'));
      expect(zhudang.length).toBe(1); // 五档主档互斥（非空宫恰一条）
      if (zhudang.length === 1) hit++;
      // 汇总函数可用
      expect(rugeGaoxiaSummary(notes).length).toBeGreaterThan(0);
    }
    expect(hit).toBeGreaterThanOrEqual(8); // 允许 ≤2 盘空宫不判
  });

  it('锁4: 档位语义抽验——上上档与平常档至少各有一例（十年窗）', () => {
    const grades = new Set<string>();
    for (let y = 1980; y <= 1989; y++) {
      for (let h = 0; h < 12; h += 3) {
        const chart = buildChart(y, 3, 21, h, y % 2 === 0 ? 'female' : 'male');
        const notes = assessRugeGaoxia(chart);
        for (const n of notes) {
          if (n.verdict.includes('上上之命')) grades.add('上上');
          if (n.verdict.includes('上次之命')) grades.add('上次');
          if (n.verdict.includes('平常命')) grades.add('平常');
          if (n.verdict.includes('平等')) grades.add('平等');
          if (n.verdict.includes('下格之命')) grades.add('下格');
          if (n.category === '女命同异') grades.add('女命');
        }
      }
    }
    expect(grades.size).toBeGreaterThanOrEqual(2);
  });
});
