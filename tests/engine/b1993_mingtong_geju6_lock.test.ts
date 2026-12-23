/**
 * B1993 锁：明通赋·格局六篇批——5 判据实装（东海徐子平撰易水万育吾解第九段）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu6 } from '../../src/engine/bazi/bazi_mingtong_geju6.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1993 明通赋格局六篇批锁', () => {
  it('0.1 语证：格局六篇引语逐字在语料', () => {
    expect(corpus).toContain('羊刃极喜偏官削平祸乱');
    expect(corpus).toContain('金神只宜制伏降肃奸雄');
    expect(corpus).toContain('官库财库冲开则荣封爵禄塞闭则贫乏赀财');
    expect(corpus).toContain('伤官正官伤尽则独握权高半残则必遭蹇难');
    expect(corpus).toContain('天地制合煞神不过不失而名利骤发');
  });
  it('0.2 台账 B1993 条目已登记', () => {
    expect(ledger).toContain('B1993（五百四十八');
  });
  it('1.1 羊刃喜偏官：庚日酉月刃+丙七煞透+无财（丙子 丁酉 庚申 戊寅）', () => {
    const r = assessMingTongGeJu6(
      [
        { gan: '丙', zhi: '子' },
        { gan: '丁', zhi: '酉' },
        { gan: '庚', zhi: '申' },
        { gan: '戊', zhi: '寅' },
      ],
      '庚', '酉',
    );
    expect(r.hits.find((h) => h.rank === '羊刃喜偏官')).toBeDefined();
  });
  it('1.2 金神格：甲日癸酉时+食伤制伏（甲子 丙寅 甲辰 癸酉）', () => {
    const r = assessMingTongGeJu6(
      [
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '辰' },
        { gan: '癸', zhi: '酉' },
      ],
      '甲', '寅',
    );
    expect(r.hits.find((h) => h.rank === '金神格')).toBeDefined();
  });
  it('1.3 杂气财官冲开：甲日辰月财库+戌冲辰（壬戌 戊辰 甲子 丙寅）', () => {
    const r = assessMingTongGeJu6(
      [
        { gan: '壬', zhi: '戌' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
      ],
      '甲', '辰',
    );
    expect(r.hits.find((h) => h.rank === '杂气财官冲开')).toBeDefined();
  });
  it('1.4 伤官伤尽：甲日午月伤官+无正官（丁卯 丙午 甲辰 戊辰）', () => {
    const r = assessMingTongGeJu6(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '丙', zhi: '午' },
        { gan: '甲', zhi: '辰' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '午',
    );
    expect(r.hits.find((h) => h.rank === '伤官伤尽')).toBeDefined();
  });
  it('1.5 天地制合煞：甲日庚煞+丙食一位（庚申 戊辰 甲子 丙寅）', () => {
    const r = assessMingTongGeJu6(
      [
        { gan: '庚', zhi: '申' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
      ],
      '甲', '辰',
    );
    expect(r.hits.find((h) => h.rank === '天地制合煞')).toBeDefined();
  });
  it('1.6 summary 5 条+接线', () => {
    const r = assessMingTongGeJu6(
      [
        { gan: '庚', zhi: '申' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '寅' },
      ],
      '甲', '辰',
    );
    expect(r.summary!.split('/').length).toBe(5);
    expect(reportSrc).toContain('assessMingTongGeJu6');
    expect(reportSrc).toContain('【三命通会·明通赋·格局六篇·');
  });
});
