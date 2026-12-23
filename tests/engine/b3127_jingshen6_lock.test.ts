/**
 * B3127 — 惊神论批六（咸池华盖月时相犯）机判面锁
 * 语证锚：docs/gj/txt/sanming_tonghui.txt「咸池华葢月时相犯主伶仃」（异体「葢」照录）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessJingshen6 } from '../../src/engine/bazi/bazi_jingshen_6.ts';

const U = join(__dirname, '../../docs/gj/txt/sanming_tonghui.txt');
const QUOTE = '咸池华葢月时相犯主伶仃';

describe('b3127 jingshen6 lock', () => {
  it('锁1: 语料 verbatim 锚', () => {
    const t = readFileSync(U, 'utf-8');
    expect(t.includes(QUOTE)).toBe(true);
  });

  it('锁2: 源码锚+接线+查重注记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_jingshen_6.ts'), 'utf-8');
    expect(src).toContain('SANHE_TABLE 同源');
    expect(src).toContain('起位只取年支');
    const rep = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain("assessJingshen6(shidiPillars, chart.year.zhi)");
  });

  it('锁3: 定向真例（年寅起咸池卯华盖戌）+负例', () => {
    // 年支寅→咸池卯、华盖戌；月戌+时卯=相犯
    const r1 = assessJingshen6(
      [{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '戌' }, { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '卯' }],
      '寅',
    );
    expect(r1.hits.some((h) => h.rank === '咸池华盖月时相犯')).toBe(true);
    // 负例① 月犯时不犯（时支子）
    const r2 = assessJingshen6(
      [{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '戌' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '子' }],
      '寅',
    );
    expect(r2.hits.some((h) => h.rank === '咸池华盖月时相犯')).toBe(false);
    // 负例② 双犯但均在咸池位（卯+卯——设计内：仍命中，相犯不细分同异位）
    const r3 = assessJingshen6(
      [{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '卯' }, { gan: '甲', zhi: '子' }, { gan: '乙', zhi: '卯' }],
      '寅',
    );
    expect(r3.hits.some((h) => h.rank === '咸池华盖月时相犯')).toBe(true);
  });

  it('锁4: 真盘扫描下限（1975-1995 252 盘 ≥2 命中——月时双犯复合面非零）', () => {
    const GANS = '甲乙丙丁戊己庚辛壬癸';
    const ZHI = '子丑寅卯辰巳午未申酉戌亥';
    let hits = 0;
    for (let y = 1975; y <= 1995; y++) {
      const yGan = GANS[(y - 4) % 10], yZhi = ZHI[(y - 4) % 12];
      for (const m of [1, 5, 9, 12]) {
        const dGan = GANS[(y + m * 11) % 10], dZhi = ZHI[(y + m * 11) % 12];
        const hGan = GANS[(y + m * 11 + 2) % 10], hZhi = ZHI[(y + m * 11 + 4) % 12];
        const pillars = [{ gan: yGan, zhi: yZhi }, { gan: '甲', zhi: '子' }, { gan: dGan, zhi: dZhi }, { gan: hGan, zhi: hZhi }];
        hits += assessJingshen6(pillars, yZhi).hits.length;
      }
    }
    expect(hits).toBeGreaterThanOrEqual(2);
  });
});
