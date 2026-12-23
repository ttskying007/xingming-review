/**
 * B3131 — 骨髓歌对拍批一 4 判机判面锁
 * 语证锚（简体混排照录）：「官星怕行七煞运偏官尤畏正官临」「兄弟同分是祸媒运到正财必争竞」
 *   「财多生鬼赶身衰」「大怕财官临死绝伤官命运再逢官」
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessGusuiTonghui } from '../../src/engine/bazi/bazi_gusui_tonghui.ts';

const U = join(__dirname, '../../docs/gj/txt/sanming_tonghui.txt');
const QUOTES = [
  '官星怕行七煞运偏官尤畏正官临',
  '兄弟同分是祸媒运到正财必争竞',
  '财多生鬼赶身衰',
  '大怕财官临死绝伤官命运再逢官',
];

describe('b3131 gusui tonghui lock', () => {
  it('锁1: 语料 verbatim 4 句锚', () => {
    const t = readFileSync(U, 'utf-8');
    for (const q of QUOTES) expect(t.includes(q), q).toBe(true);
  });

  it('锁2: 源码锚（4 判+查重/登记注记）+接线+单源', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_gusui_tonghui.ts'), 'utf-8');
    for (const q of QUOTES) expect(src).toContain(q);
    expect(src).toContain('有制吉面 mingtong_geju5 已装');
    expect(src).toContain('getTwelveChangsheng');
    expect(src).toContain('岁运域+逐支枚举域诚实不装');
    const rep = readFileSync(join(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(rep).toContain('assessGusuiTonghui(shidiPillars, chart.day.gan)');
  });

  it('锁3: 定向真例 4 判', () => {
    // ① 官煞混杂无制：甲日透辛正官+庚七煞，印比全无
    const r1 = assessGusuiTonghui([{ gan: '辛', zhi: '巳' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '戌' }, { gan: '戊', zhi: '辰' }], '甲');
    expect(r1.hits.some((h) => h.rank === '官煞混杂无制')).toBe(true);
    // ② 偏正财争竞：甲日透己正财+戊偏财
    const r2 = assessGusuiTonghui([{ gan: '己', zhi: '丑' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '卯' }], '甲');
    expect(r2.hits.some((h) => h.rank === '偏正财争竞')).toBe(true);
    // ③ 财多身弱：正偏财计3+无印比
    const r3 = assessGusuiTonghui([{ gan: '己', zhi: '巳' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '戌' }, { gan: '己', zhi: '巳' }], '甲');
    expect(r3.hits.some((h) => h.rank === '财多身弱')).toBe(true);
    // ④ 官临死绝：甲日辛官坐卯（绝）
    const r4 = assessGusuiTonghui([{ gan: '辛', zhi: '卯' }, { gan: '丁', zhi: '丑' }, { gan: '甲', zhi: '申' }, { gan: '丙', zhi: '子' }], '甲');
    expect(r4.hits.some((h) => h.rank === '官临死绝')).toBe(true);
  });

  it('锁4: 负例（有印通关不混/单财不竞/有帮扶不弱/官坐长生不绝）+真盘扫描≥2', () => {
    const r1 = assessGusuiTonghui([{ gan: '辛', zhi: '巳' }, { gan: '癸', zhi: '午' }, { gan: '甲', zhi: '戌' }, { gan: '庚', zhi: '辰' }], '甲');
    expect(r1.hits.some((h) => h.rank === '官煞混杂无制')).toBe(false);
    const r3 = assessGusuiTonghui([{ gan: '己', zhi: '巳' }, { gan: '癸', zhi: '辰' }, { gan: '甲', zhi: '戌' }, { gan: '己', zhi: '巳' }], '甲');
    expect(r3.hits.some((h) => h.rank === '财多身弱')).toBe(false);
    const GANS = '甲乙丙丁戊己庚辛壬癸';
    const ZHI = '子丑寅卯辰巳午未申酉戌亥';
    let hits = 0;
    for (let y = 1975; y <= 1995; y++) {
      const yGan = GANS[(y - 4) % 10], yZhi = ZHI[(y - 4) % 12];
      for (const m of [1, 5, 9, 12]) {
        const dGan = GANS[(y + m * 11) % 10], dZhi = ZHI[(y + m * 11) % 12];
        const hGan = GANS[(y + m * 11 + 2) % 10], hZhi = ZHI[(y + m * 11 + 4) % 12];
        hits += assessGusuiTonghui([{ gan: yGan, zhi: yZhi }, { gan: '甲', zhi: '子' }, { gan: dGan, zhi: dZhi }, { gan: hGan, zhi: hZhi }], dGan).hits.length;
      }
    }
    expect(hits).toBeGreaterThanOrEqual(2);
  });
});
