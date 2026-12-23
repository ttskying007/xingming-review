/**
 * B2017 锁：继善篇批二——5 判据实装（小人亦有印官/君子亦犯煞刃/甲巳中正/丁壬淫讹/丙辛威权）
 * 判据教训：①羊刃=阳干刃支现于柱（REN 表）；②君子格成=官印双全或食神制煞；③生旺判定含长生月（火寅/金巳/水申/木亥——首版火组漏寅致丙辛威权不触发）；④丁壬「太过」=壬透≥3。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJishanPian2 } from '../../src/engine/bazi/bazi_jishan_pian2.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2017 继善篇批二锁', () => {
  it('0.1 语证：继善篇引语逐字在语料', () => {
    expect(corpus).toContain('小人命内亦有正印官星');
    expect(corpus).toContain('君子格中也犯七煞羊刃');
    expect(corpus).toContain('甲逢巳而生旺定怀中正之心');
    expect(corpus).toContain('丁遇壬而太过必犯淫讹之乱');
    expect(corpus).toContain('丙合辛生镇掌威权之职');
  });
  it('0.2 台账 B2017 条目已登记', () => {
    expect(ledger).toContain('B2017（五百七十二');
  });
  it('1.1 小人亦有印官：癸印辛官透+庚煞→触发；去煞换戊→不触发', () => {
    const r1 = assessJishanPian2(
      [
        { gan: '辛', zhi: '未' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '酉',
    );
    expect(r1.hits.find((h) => h.rank === '小人亦有印官')).toBeDefined();
    const r1b = assessJishanPian2(
      [
        { gan: '辛', zhi: '未' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '子' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '酉',
    );
    expect(r1b.hits.find((h) => h.rank === '小人亦有印官')).toBeUndefined();
  });
  it('1.2 君子亦犯煞刃：庚煞+丙食制+寅月成格→触发', () => {
    const r2 = assessJishanPian2(
      [
        { gan: '庚', zhi: '申' },
        { gan: '丙', zhi: '子' },
        { gan: '甲', zhi: '寅' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '寅',
    );
    expect(r2.hits.find((h) => h.rank === '君子亦犯煞刃')).toBeDefined();
  });
  it('1.3 甲巳中正：甲日己透+寅月得令→触发', () => {
    const r3 = assessJishanPian2(
      [
        { gan: '己', zhi: '亥' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '寅' },
        { gan: '甲', zhi: '戌' },
      ],
      '甲', '寅',
    );
    expect(r3.hits.find((h) => h.rank === '甲巳中正')).toBeDefined();
  });
  it('1.4 丁壬淫讹：丁日壬透3位→触发', () => {
    const r4 = assessJishanPian2(
      [
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '寅' },
        { gan: '丁', zhi: '卯' },
        { gan: '壬', zhi: '寅' },
      ],
      '丁', '寅',
    );
    expect(r4.hits.find((h) => h.rank === '丁壬淫讹')).toBeDefined();
  });
  it('1.5 丙辛威权：丙日辛透+寅月长生得令→触发', () => {
    const r5 = assessJishanPian2(
      [
        { gan: '辛', zhi: '卯' },
        { gan: '庚', zhi: '寅' },
        { gan: '丙', zhi: '戌' },
        { gan: '戊', zhi: '戌' },
      ],
      '丙', '寅',
    );
    expect(r5.hits.find((h) => h.rank === '丙辛威权')).toBeDefined();
  });
  it('1.6 summary 措辞+接线', () => {
    const r = assessJishanPian2(
      [
        { gan: '辛', zhi: '未' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '酉',
    );
    expect(r.summary).toContain('继善篇批二');
    expect(reportSrc).toContain('assessJishanPian2');
    expect(reportSrc).toContain('【三命通会·继善篇·');
  });
});
