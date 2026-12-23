/**
 * B2021 锁：继善篇批四——5 判据实装（木火通明/水归冬旺/木在春生/土临卯位/金木交争）
 * 判据教训：①木火通明=木日+支火≥2（叠逢）；②冬旺/春生以月令三合季判定；③土临卯位=土日+支卯现（不限日支）；④金木交争=金日木透或木日金透+六冲对（卯酉/寅申/辰戌/丑未/巳亥/子午）；⑤无刑冲对照不触发（r5b 正确为空）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJishanPian4 } from '../../src/engine/bazi/bazi_jishan_pian4.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2021 继善篇批四锁', () => {
  it('0.1 语证：继善篇引语逐字在语料', () => {
    expect(corpus).toContain('一木叠逢火位名为气防之文');
    expect(corpus).toContain('水归冬旺生平乐自无忧');
    expect(corpus).toContain('木在春生处世安然必夀');
    expect(corpus).toContain('土临卯位未中年便欲灰心');
    expect(corpus).toContain('金木交争刑战仁义俱无');
  });
  it('0.2 台账 B2021 条目已登记', () => {
    expect(ledger).toContain('B2021（五百七十六');
  });
  it('1.1 木火通明：甲日+支火2见→触发', () => {
    const r1 = assessJishanPian4(
      [
        { gan: '丙', zhi: '午' },
        { gan: '丁', zhi: '巳' },
        { gan: '甲', zhi: '戌' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '午',
    );
    expect(r1.hits.find((h) => h.rank === '木火通明')).toBeDefined();
  });
  it('1.2 水归冬旺：壬日+子月→触发', () => {
    const r2 = assessJishanPian4(
      [
        { gan: '壬', zhi: '子' },
        { gan: '癸', zhi: '亥' },
        { gan: '壬', zhi: '申' },
        { gan: '庚', zhi: '子' },
      ],
      '壬', '子',
    );
    expect(r2.hits.find((h) => h.rank === '水归冬旺')).toBeDefined();
  });
  it('1.3 木在春生：甲日+寅月→触发', () => {
    const r3 = assessJishanPian4(
      [
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '戌' },
        { gan: '甲', zhi: '戌' },
      ],
      '甲', '寅',
    );
    expect(r3.hits.find((h) => h.rank === '木在春生')).toBeDefined();
  });
  it('1.4 土临卯位：戊日+卯现→触发', () => {
    const r4 = assessJishanPian4(
      [
        { gan: '乙', zhi: '卯' },
        { gan: '己', zhi: '卯' },
        { gan: '戊', zhi: '戌' },
        { gan: '辛', zhi: '酉' },
      ],
      '戊', '卯',
    );
    expect(r4.hits.find((h) => h.rank === '土临卯位')).toBeDefined();
  });
  it('1.5 金木交争：庚日乙透+卯酉冲→触发；无冲对照→不触发', () => {
    const r5 = assessJishanPian4(
      [
        { gan: '乙', zhi: '酉' },
        { gan: '己', zhi: '卯' },
        { gan: '庚', zhi: '申' },
        { gan: '辛', zhi: '巳' },
      ],
      '庚', '卯',
    );
    expect(r5.hits.find((h) => h.rank === '金木交争')).toBeDefined();
    const r5b = assessJishanPian4(
      [
        { gan: '乙', zhi: '丑' },
        { gan: '己', zhi: '丑' },
        { gan: '庚', zhi: '申' },
        { gan: '辛', zhi: '巳' },
      ],
      '庚', '丑',
    );
    expect(r5b.hits.find((h) => h.rank === '金木交争')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线', () => {
    const r = assessJishanPian4(
      [
        { gan: '丙', zhi: '午' },
        { gan: '丁', zhi: '巳' },
        { gan: '甲', zhi: '戌' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '午',
    );
    expect(r.summary).toContain('继善篇批四');
    expect(reportSrc).toContain('assessJishanPian4');
    expect(reportSrc).toContain('【三命通会·继善篇·');
  });
});
