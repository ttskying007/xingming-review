/**
 * B1959 锁：憎爱赋·性情篇第 2 批——8 判据实装（flat @400358 段）
 *
 * 语证：「或问人之性情贤愚善恶先推贵煞旺衰…心高者魁罡为祸性顺者六合为祥
 * 观幽闲潇洒之人遇华葢孤虚之宿好恃势霸道之辈犯偏官刼刃之权刼刄生鄙吝之悭…
 * 谋畧多因于壬癸威猛必本于丙丁甲乙顺而仁慈大量庚辛亏而果断无刚」
 *
 * 判据：魁罡四日/六合对≥2/华盖入局/煞透+羊刃/日主五行性情（水智火威木仁金断）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZengAiXingqing } from '../../src/engine/bazi/bazi_zengai_xingqing.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1959 憎爱赋性情篇锁', () => {
  it('0.1 语证：性情篇引语逐字在语料', () => {
    expect(corpus).toContain('心高者魁罡为祸性顺者六合为祥观幽闲潇洒之人遇华葢孤虚之宿');
    expect(corpus).toContain('谋畧多因于壬癸威猛必本于丙丁甲乙顺而仁慈大量庚辛亏而果断无刚');
  });

  it('0.2 台账 B1959 条目已登记', () => {
    expect(ledger).toContain('B1959（五百一十四');
  });

  it('1.1 魁罡日：庚辰日主+金性情（庚午 戊子 庚辰 壬午）', () => {
    const r = assessZengAiXingqing(
      [
        { gan: '庚', zhi: '午' },
        { gan: '戊', zhi: '子' },
        { gan: '庚', zhi: '辰' },
        { gan: '壬', zhi: '午' },
      ],
      '庚', '子',
    );
    expect(r.hits.find((h) => h.rank === '心高者魁罡为祸')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '庚辛亏而果断无刚')).toBeDefined();
  });

  it('1.2 六合 2 组+戊土煞刃（甲子 丙丑 戊午 庚未）', () => {
    const r = assessZengAiXingqing(
      [
        { gan: '甲', zhi: '子' },
        { gan: '丙', zhi: '丑' },
        { gan: '戊', zhi: '午' },
        { gan: '庚', zhi: '未' },
      ],
      '戊', '子',
    );
    expect(r.hits.find((h) => h.rank === '性顺者六合为祥')).toBeDefined();
    // 戊日煞=甲透年干+刃午坐日支 → 恃势霸道
    expect(r.hits.find((h) => h.rank === '恃势霸道犯偏官刼刃')).toBeDefined();
  });

  it('1.3 甲日华盖+煞刃+木性情（庚午 丁卯 甲辰 辛未）', () => {
    const r = assessZengAiXingqing(
      [
        { gan: '庚', zhi: '午' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '辰' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '幽闲潇洒遇华葢')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '恃势霸道犯偏官刼刃')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '甲乙顺而仁慈大量')).toBeDefined();
  });

  it('1.4 水日主谋畧（壬子 壬子 壬辰 庚子）', () => {
    const r = assessZengAiXingqing(
      [
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '辰' },
        { gan: '庚', zhi: '子' },
      ],
      '壬', '子',
    );
    expect(r.hits.find((h) => h.rank === '谋畧多因于壬癸')).toBeDefined();
    // 壬辰日=魁罡
    expect(r.hits.find((h) => h.rank === '心高者魁罡为祸')).toBeDefined();
  });

  it('1.5 火日主威猛：丙日壬煞透+午刃+戌华盖（丙寅 壬辰 丙午 戊戌）', () => {
    const r = assessZengAiXingqing(
      [
        { gan: '丙', zhi: '寅' },
        { gan: '壬', zhi: '辰' },
        { gan: '丙', zhi: '午' },
        { gan: '戊', zhi: '戌' },
      ],
      '丙', '午',
    );
    expect(r.hits.find((h) => h.rank === '威猛必本于丙丁')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '恃势霸道犯偏官刼刃')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '幽闲潇洒遇华葢')).toBeDefined();
  });

  it('1.6 summary 8 条收录+接线', () => {
    const r = assessZengAiXingqing(
      [
        { gan: '庚', zhi: '午' },
        { gan: '戊', zhi: '子' },
        { gan: '庚', zhi: '辰' },
        { gan: '壬', zhi: '午' },
      ],
      '庚', '子',
    );
    expect(r.summary!.split('/').length).toBe(8);
    expect(reportSrc).toContain('assessZengAiXingqing');
    expect(reportSrc).toContain('【三命通会·憎爱赋·性情篇·');
  });
});
