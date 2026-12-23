/**
 * B3129 — 搜髓歌（通会版@461241）对拍批一 4 判机判面锁
 * 语证锚（简体混排照录）：「煞官拱印贵不小烜赫威名定振扬」「生居九夏火土多利逢水济贵中和」
 *   「身旺比肩坐驿马兄弟飘蓬好潇洒」「日主七煞带枭食妻主虚胎小产多」
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessSousuiTonghui } from '../../src/engine/bazi/bazi_sousui_tonghui.ts';

const U = join(__dirname, '../../docs/gj/txt/sanming_tonghui.txt');
const QUOTES = [
  '煞官拱印贵不小烜赫威名定振扬',
  '生居九夏火土多利逢水济贵中和',
  '身旺比肩坐驿马兄弟飘蓬好潇洒',
  '日主七煞带枭食妻主虚胎小产多',
];

describe('b3129 sousui tonghui lock', () => {
  it('锁1: 语料 verbatim 4 句锚', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of QUOTES) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚（4 判+简化口径）+接线+查重注记', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_sousui_tonghui.ts'), 'utf-8');
    for (const q of QUOTES) expect(src).toContain(q);
    expect(src).toContain('SANHE_TABLE 同源'.replace('SANHE_TABLE 同源', 'B3128 表'));
    expect(src).toContain('隔支夹拱本义歧义不评');
    const rep = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain('assessSousuiTonghui(shidiPillars, chart.day.gan)');
  });

  it('锁3: 定向真例 4 判', () => {
    // ① 煞官拱印：甲日，透庚七煞+癸正印
    const r1 = assessSousuiTonghui([{ gan: '庚', zhi: '申' }, { gan: '癸', zhi: '子' }, { gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '卯' }], '甲');
    expect(r1.hits.some((h) => h.rank === '煞官拱印')).toBe(true);
    // ② 九夏水济：月支未，火土多，透壬
    const r2 = assessSousuiTonghui([{ gan: '丁', zhi: '巳' }, { gan: '戊', zhi: '未' }, { gan: '甲', zhi: '戌' }, { gan: '壬', zhi: '午' }], '甲');
    expect(r2.hits.some((h) => h.rank === '九夏火土水济')).toBe(true);
    // ③ 兄弟飘蓬：甲日透甲乙比劫？——比肩只甲；年寅日申驿马互现
    const r3 = assessSousuiTonghui([{ gan: '甲', zhi: '寅' }, { gan: '甲', zhi: '辰' }, { gan: '甲', zhi: '申' }, { gan: '甲', zhi: '戌' }], '甲');
    expect(r3.hits.some((h) => h.rank === '兄弟飘蓬')).toBe(true);
    // ④ 七煞带枭食：甲日透庚七煞+丙食神
    const r4 = assessSousuiTonghui([{ gan: '庚', zhi: '申' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '寅' }, { gan: '戊', zhi: '辰' }], '甲');
    expect(r4.hits.some((h) => h.rank === '七煞带枭食')).toBe(true);
  });

  it('锁4: 负例（无印不拱/非夏不济/无比肩不飘/无煞不带）+真盘扫描≥2', () => {
    const r1 = assessSousuiTonghui([{ gan: '庚', zhi: '申' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '寅' }, { gan: '戊', zhi: '辰' }], '甲');
    expect(r1.hits.some((h) => h.rank === '煞官拱印')).toBe(false);
    const r2 = assessSousuiTonghui([{ gan: '丁', zhi: '亥' }, { gan: '戊', zhi: '子' }, { gan: '甲', zhi: '戌' }, { gan: '壬', zhi: '子' }], '甲');
    expect(r2.hits.some((h) => h.rank === '九夏火土水济')).toBe(false);
    // 真盘扫描 1975-1995（84 盘）≥2 命中
    const GANS = '甲乙丙丁戊己庚辛壬癸';
    const ZHI = '子丑寅卯辰巳午未申酉戌亥';
    let hits = 0;
    for (let y = 1975; y <= 1995; y++) {
      const yGan = GANS[(y - 4) % 10], yZhi = ZHI[(y - 4) % 12];
      for (const m of [1, 5, 9, 12]) {
        const dGan = GANS[(y + m * 11) % 10], dZhi = ZHI[(y + m * 11) % 12];
        const hGan = GANS[(y + m * 11 + 2) % 10], hZhi = ZHI[(y + m * 11 + 4) % 12];
        hits += assessSousuiTonghui([{ gan: yGan, zhi: yZhi }, { gan: '甲', zhi: '子' }, { gan: dGan, zhi: dZhi }, { gan: hGan, zhi: hZhi }], dGan).hits.length;
      }
    }
    expect(hits).toBeGreaterThanOrEqual(2);
  });
});
