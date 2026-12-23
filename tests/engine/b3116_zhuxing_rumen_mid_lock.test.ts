/**
 * B3116 — 诸星入门断中段收尾锁（B3115 同模块并列增补 3 判，总 16）
 * 语证锚：docs/gj/txt/ziwei_doushu_quanshu.txt（紫微天府全依辅弼~帝遇凶徒段）
 * 诚实登记：中段其余句（辅弼夹帝/君臣庆会/禄文拱命等）对拍均已在库不重复；
 *   荫福聚会照面 ziwei_baizi_qianjin 已装。
 * 探针定谳（1975-1995 采样 336 盘）：日月守不如照 53 / 禄居奴仆 75 / 帝遇凶徒 119 真盘触发。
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

describe('b3116 zhuxing rumen mid lock', () => {
  it('锁1: 语料 verbatim 3 句锚（中段收尾）', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of [
      '日月守不如照合，荫福聚不怕凶危',
      '禄居奴仆，纵有官也奔驰',
      '帝遇凶徒，虽获吉而无道',
    ]) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚（16 判）+诚实登记（中段已在库清单）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_zhuxing_rumen.ts'), 'utf-8');
    expect(src).toContain('日月守不如照合');
    expect(src).toContain('禄居奴仆');
    expect(src).toContain('帝遇凶徒');
    expect(src).toContain('荫福聚会照面'); // 诚实登记（baizi_qianjin 已装）
  });

  it('锁3: 真实盘扫描命中下限（日月守≥20/禄居奴仆≥30/帝遇凶徒≥50）', () => {
    let riYue = 0, luNu = 0, diXiong = 0;
    for (let y = 1975; y <= 1995; y++) {
      for (const [m, d] of [[6, 15], [10, 1], [3, 20], [8, 8]]) {
        for (const h of [0, 6, 12, 18]) {
          try {
            const c = buildChart(y, m, d, h);
            for (const n of assessZhuxingRumen(c)) {
              if (n.quote.includes('日月守不如')) riYue++;
              if (n.quote.includes('禄居奴仆')) luNu++;
              if (n.quote.includes('帝遇凶徒')) diXiong++;
            }
          } catch { /* skip */ }
        }
      }
    }
    expect(riYue).toBeGreaterThanOrEqual(20);
    expect(luNu).toBeGreaterThanOrEqual(30);
    expect(diXiong).toBeGreaterThanOrEqual(50);
  });

  it('锁4: mock 定向触发（帝遇凶徒=紫微+擎羊同宫；禄居奴仆=禄存入交友）', () => {
    const base = buildChart(1984, 6, 15, 12);
    // mock A：紫微宫塞擎羊 → 帝遇凶徒
    const ziweiIdx = base.palaces.findIndex((p) => p.mainStars.includes('紫微'));
    if (ziweiIdx >= 0) {
      const m1: ZiweiChart = { ...base, palaces: base.palaces.map((p, i) => i === ziweiIdx ? { ...p, shaStars: p.shaStars.includes('擎羊') ? p.shaStars : [...p.shaStars, '擎羊'] } : p) };
      expect(assessZhuxingRumen(m1).some((n) => n.quote.includes('帝遇凶徒'))).toBe(true);
    }
    // mock B：交友宫塞禄存 → 禄居奴仆
    const jyIdx = base.palaces.findIndex((p) => p.name === '交友');
    if (jyIdx >= 0) {
      const m2: ZiweiChart = { ...base, palaces: base.palaces.map((p, i) => i === jyIdx ? { ...p, auxStars: p.auxStars.includes('禄存') ? p.auxStars : [...p.auxStars, '禄存'] } : p) };
      expect(assessZhuxingRumen(m2).some((n) => n.quote.includes('禄居奴仆'))).toBe(true);
    }
  });
});
