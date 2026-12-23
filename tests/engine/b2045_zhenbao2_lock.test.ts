/**
 * B2045 锁：真宝赋批二——5 判据实装（岁德扶干/二德配官/财星德秀/顽石产玉/伤官煞刃印）
 * 判据教训：①①d 反例须避开刃支（甲刃=卯——月支卯使 renIn 成立仍命中「岁德扶干」）；②二德反例用壬伤官透否决；③德秀反例用庚制伏透否决。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZhenbao2 } from '../../src/engine/bazi/bazi_zhenbao_2.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2045 真宝赋批二锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('歳徳扶干喜财星而嫌制伏印星在运会羊刃而掌兵刑');
    expect(corpus).toContain('二徳配官王陵为汉朝之相');
    expect(corpus).toContain('财星徳秀谢安为晋代之公');
    expect(corpus).toContain('伤官多而见官顽石产玉原有官而再见灾祸连绵');
    expect(corpus).toContain('伤官如带煞刃出将相而入公侯');
  });
  it('0.2 台账 B2045 条目已登记', () => {
    expect(ledger).toContain('B2045（六百');
  });
  it('1.1 岁德扶干（财生煞/印化煞/刃扶身三支线+反例）', () => {
    const r1a = assessZhenbao2(
      [
        { gan: '庚', zhi: '申' },
        { gan: '丙', zhi: '子' },
        { gan: '甲', zhi: '辰' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '子',
    );
    expect(r1a.hits.find((h) => h.rank === '岁德扶干')).toBeDefined();
    const r1b = assessZhenbao2(
      [
        { gan: '庚', zhi: '申' },
        { gan: '丙', zhi: '子' },
        { gan: '甲', zhi: '辰' },
        { gan: '癸', zhi: '酉' },
      ],
      '甲', '子',
    );
    expect(r1b.hits.find((h) => h.rank === '岁德扶干')).toBeDefined();
    const r1d = assessZhenbao2(
      [
        { gan: '庚', zhi: '午' },
        { gan: '丁', zhi: '丑' },
        { gan: '甲', zhi: '辰' },
        { gan: '乙', zhi: '未' },
      ],
      '甲', '丑',
    );
    expect(r1d.hits.find((h) => h.rank === '岁德扶干')).toBeUndefined();
  });
  it('1.2 二德配官（伤官忌反例）', () => {
    const r2 = assessZhenbao2(
      [
        { gan: '甲', zhi: '午' },
        { gan: '丙', zhi: '戌' },
        { gan: '辛', zhi: '丑' },
        { gan: '戊', zhi: '子' },
      ],
      '辛', '戌',
    );
    expect(r2.hits.find((h) => h.rank === '二德配官')).toBeDefined();
    const r2b = assessZhenbao2(
      [
        { gan: '壬', zhi: '午' },
        { gan: '丙', zhi: '戌' },
        { gan: '辛', zhi: '丑' },
        { gan: '甲', zhi: '子' },
      ],
      '辛', '戌',
    );
    expect(r2b.hits.find((h) => h.rank === '二德配官')).toBeUndefined();
  });
  it('1.3 财星德秀（庚制伏反例）', () => {
    const r3 = assessZhenbao2(
      [
        { gan: '乙', zhi: '卯' },
        { gan: '戊', zhi: '寅' },
        { gan: '戊', zhi: '午' },
        { gan: '癸', zhi: '丑' },
      ],
      '戊', '寅',
    );
    expect(r3.hits.find((h) => h.rank === '财星德秀')).toBeDefined();
    const r3b = assessZhenbao2(
      [
        { gan: '庚', zhi: '申' },
        { gan: '戊', zhi: '寅' },
        { gan: '戊', zhi: '午' },
        { gan: '癸', zhi: '丑' },
      ],
      '戊', '寅',
    );
    expect(r3b.hits.find((h) => h.rank === '财星德秀')).toBeUndefined();
  });
  it('1.4 伤官多见官与再见官灾（二分支）', () => {
    const r4a = assessZhenbao2(
      [
        { gan: '辛', zhi: '未' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '戌' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '卯',
    );
    expect(r4a.hits.find((h) => h.rank === '伤官多见官')).toBeDefined();
    const r4b = assessZhenbao2(
      [
        { gan: '辛', zhi: '未' },
        { gan: '辛', zhi: '卯' },
        { gan: '甲', zhi: '戌' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '卯',
    );
    expect(r4b.hits.find((h) => h.rank === '再见官灾')).toBeDefined();
  });
  it('1.5 伤官煞刃印', () => {
    const r5 = assessZhenbao2(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '戌' },
        { gan: '癸', zhi: '酉' },
      ],
      '甲', '卯',
    );
    expect(r5.hits.find((h) => h.rank === '伤官煞刃印')).toBeDefined();
  });
  it('1.6 summary 措辞+接线（真宝赋前缀续用）', () => {
    const r = assessZhenbao2(
      [
        { gan: '庚', zhi: '申' },
        { gan: '丙', zhi: '子' },
        { gan: '甲', zhi: '辰' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '子',
    );
    expect(r.summary).toContain('真宝赋批二');
    expect(reportSrc).toContain('assessZhenbao2');
  });
});
