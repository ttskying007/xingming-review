/**
 * B3130 — 搜髓歌对拍批二 4 判机判面锁（女命域+美日列举）
 * 语证锚（简体混排照录）：「女人枭食非为吉产难惊人病亦危」「女命官旺兼财旺招得贤夫更好儿」
 *   「女命若也伤官旺坐下伤官会骂夫朝暮喃喃口不绝」「乙巳庚午与辛未日干带之最为美」
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessSousuiTonghui2 } from '../../src/engine/bazi/bazi_sousui_tonghui2.ts';

const U = join(__dirname, '../../docs/gj/txt/sanming_tonghui.txt');
const QUOTES = [
  '女人枭食非为吉产难惊人病亦危',
  '女命官旺兼财旺招得贤夫更好儿',
  '女命若也伤官旺坐下伤官会骂夫朝暮喃喃口不绝',
  '乙巳庚午与辛未日干带之最为美',
];

describe('b3130 sousui tonghui2 lock', () => {
  it('锁1: 语料 verbatim 4 句锚', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of QUOTES) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚（4 判+查重注记）+接线（gender 传导）', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_sousui_tonghui2.ts'), 'utf-8');
    for (const q of QUOTES) expect(src).toContain(q);
    expect(src).toContain('男命句 B2161 已装另判');
    expect(src).toContain('月令扶抑歧义不细分');
    const rep = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain("assessSousuiTonghui2(shidiPillars, chart.day.gan, birthData?.gender === '女')");
    expect(rep).toContain('generateDayMasterReport(baziChart, birthData)');
  });

  it('锁3: 定向真例 4 判（女命 3+美日 1）', () => {
    // ① 女命枭食：乙日，透癸偏印+丁食神
    const r1 = assessSousuiTonghui2([{ gan: '癸', zhi: '亥' }, { gan: '丁', zhi: '丑' }, { gan: '乙', zhi: '卯' }, { gan: '戊', zhi: '寅' }], '乙', true);
    expect(r1.hits.some((h) => h.rank === '女命枭食')).toBe(true);
    // ② 女命官财两旺：乙日透庚正官+戊正财
    const r2 = assessSousuiTonghui2([{ gan: '戊', zhi: '子' }, { gan: '庚', zhi: '申' }, { gan: '乙', zhi: '卯' }, { gan: '丙', zhi: '戌' }], '乙', true);
    expect(r2.hits.some((h) => h.rank === '女命官财两旺')).toBe(true);
    // ③ 女命伤官：乙日透丙伤官
    const r3 = assessSousuiTonghui2([{ gan: '丙', zhi: '子' }, { gan: '戊', zhi: '寅' }, { gan: '乙', zhi: '卯' }, { gan: '己', zhi: '卯' }], '乙', true);
    expect(r3.hits.some((h) => h.rank === '女命伤官')).toBe(true);
    // ④ 美日列举：日柱乙巳
    const r4 = assessSousuiTonghui2([{ gan: '丁', zhi: '丑' }, { gan: '癸', zhi: '卯' }, { gan: '乙', zhi: '巳' }, { gan: '己', zhi: '卯' }], '乙', false);
    expect(r4.hits.some((h) => h.rank === '搜髓美日')).toBe(true);
    // 男命面：同盘 female=false 女命 3 判不触发
    const r5 = assessSousuiTonghui2([{ gan: '癸', zhi: '亥' }, { gan: '丁', zhi: '丑' }, { gan: '乙', zhi: '卯' }, { gan: '戊', zhi: '寅' }], '乙', false);
    expect(r5.hits.some((h) => h.rank === '女命枭食')).toBe(false);
  });

  it('锁4: 负例+真盘扫描≥2', () => {
    const r = assessSousuiTonghui2([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '午' }], '甲', true);
    expect(r.hits.length).toBe(0);
    const GANS = '甲乙丙丁戊己庚辛壬癸';
    const ZHI = '子丑寅卯辰巳午未申酉戌亥';
    let hits = 0;
    for (let y = 1975; y <= 1995; y++) {
      const yGan = GANS[(y - 4) % 10], yZhi = ZHI[(y - 4) % 12];
      for (const m of [1, 5, 9, 12]) {
        const dGan = GANS[(y + m * 11) % 10], dZhi = ZHI[(y + m * 11) % 12];
        const hGan = GANS[(y + m * 11 + 2) % 10], hZhi = ZHI[(y + m * 11 + 4) % 12];
        hits += assessSousuiTonghui2([{ gan: yGan, zhi: yZhi }, { gan: '甲', zhi: '子' }, { gan: dGan, zhi: dZhi }, { gan: hGan, zhi: hZhi }], dGan, true).hits.length;
      }
    }
    expect(hits).toBeGreaterThanOrEqual(2);
  });
});
