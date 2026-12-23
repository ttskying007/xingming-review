/**
 * B3119 — 紫微星垣论（第233篇）机判面 3 判锁
 * 语证锚：docs/gj/txt/ziwei_doushu_quanshu.txt L17864+（紫微帝座以辅弼为佐贰…）
 * 诚实登记：五行生克义理句（水盛阳伤/木乃土栽培/金趁土肥等）无结构化判据不装；
 *   破军在子=gusui_readings 已装；贪狼寅/武曲申=qiangxian 已装。
 * 探针定谳（1975-1995 336 盘）：文曲/破军居亥 34 / 武曲居申 15 / 擎羊居酉 32 真盘触发。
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

describe('b3119 xingyuan lun lock', () => {
  it('锁1: 语料 verbatim 3 句锚', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of [
      '亥水属文曲破军之要地',
      '武曲居申而好生',
      '擎羊在酉而用杀',
    ]) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚（星垣论 category 3 判）+诚实登记（五行生克义理句）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_zhuxing_rumen.ts'), 'utf-8');
    expect(src).toContain('亥水属文曲破军之要地');
    expect(src).toContain('武曲居申而好生');
    expect(src).toContain('擎羊在酉而用杀');
    expect(src).toContain('五行生克义理句'); // 诚实登记
  });

  it('锁3: 真实盘扫描命中下限（居亥≥10/武曲申≥5/擎羊酉≥10）', () => {
    let hai = 0, shen = 0, you = 0;
    for (let y = 1975; y <= 1995; y++) {
      for (const [m, d] of [[6, 15], [10, 1], [3, 20], [8, 8]]) {
        for (const h of [0, 6, 12, 18]) {
          try {
            const c = buildChart(y, m, d, h);
            for (const n of assessZhuxingRumen(c)) {
              if (n.category === '星垣论' && n.quote.includes('亥水属')) hai++;
              if (n.category === '星垣论' && n.quote.includes('武曲居申')) shen++;
              if (n.category === '星垣论' && n.quote.includes('擎羊在酉')) you++;
            }
          } catch { /* skip */ }
        }
      }
    }
    expect(hai).toBeGreaterThanOrEqual(10);
    expect(shen).toBeGreaterThanOrEqual(5);
    expect(you).toBeGreaterThanOrEqual(10);
  });

  it('锁4: mock 定向触发（擎羊入酉宫→擎羊在酉）', () => {
    const base = buildChart(1984, 6, 15, 12);
    const youIdx = base.palaces.findIndex((p) => p.dizhi === '酉');
    expect(youIdx).toBeGreaterThanOrEqual(0);
    const injected: ZiweiChart = { ...base, palaces: base.palaces.map((p, i) =>
      i === youIdx ? { ...p, shaStars: p.shaStars.includes('擎羊') ? p.shaStars : [...p.shaStars, '擎羊'] } : p) };
    expect(assessZhuxingRumen(injected).some((n) => n.category === '星垣论' && n.quote.includes('擎羊在酉'))).toBe(true);
  });
});
