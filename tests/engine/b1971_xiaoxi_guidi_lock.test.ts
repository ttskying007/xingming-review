/**
 * B1971 锁：消息赋·贵地批第 2 批——4 判据实装
 * 语证①：@401305「以干为禄向背定其贫富…向禄则生背禄则死」
 * 语证②：@421830「六甲生人在寅月建禄不富无差别」
 * 语证③：@421947「乙人辛多酉月生鬼旺身衰带疾侵」
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXiaoXiGuidi } from '../../src/engine/bazi/bazi_xiaoxi_guidi.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1971 消息赋贵地批锁', () => {
  it('0.1 语证：贵地批引语逐字在语料', () => {
    expect(corpus).toContain('以干为禄向背定其贫富以支为命详逆顺以循环');
    expect(corpus).toContain('六甲生人在寅月建禄不富无差别');
    expect(corpus).toContain('乙人辛多酉月生鬼旺身衰带疾侵');
  });

  it('0.2 台账 B1971 条目已登记', () => {
    expect(ledger).toContain('B1971（五百二十六');
  });

  it('1.1 向禄：甲日年支寅（戊寅 丁卯 甲申 辛未——并列中背禄因日支申冲禄）', () => {
    const r = assessXiaoXiGuidi(
      [
        { gan: '戊', zhi: '寅' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '申' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '向禄')).toBeDefined();
  });

  it('1.2 背禄：甲日日支申冲禄寅（戊辰 庚午 甲申 辛未）', () => {
    const r = assessXiaoXiGuidi(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '申' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '午',
    );
    expect(r.hits.find((h) => h.rank === '背禄')).toBeDefined();
  });

  it('1.3 建禄不富：甲日寅月（戊寅 丙寅 甲申 丙寅——三判据并列）', () => {
    const r = assessXiaoXiGuidi(
      [
        { gan: '戊', zhi: '寅' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '申' },
        { gan: '丙', zhi: '寅' },
      ],
      '甲', '寅',
    );
    expect(r.hits.find((h) => h.rank === '建禄不富')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '向禄')).toBeDefined();
  });

  it('1.4 七煞侵身带疾：乙日酉月辛煞透（辛巳 乙酉 乙丑 辛巳）', () => {
    const r = assessXiaoXiGuidi(
      [
        { gan: '辛', zhi: '巳' },
        { gan: '乙', zhi: '酉' },
        { gan: '乙', zhi: '丑' },
        { gan: '辛', zhi: '巳' },
      ],
      '乙', '酉',
    );
    expect(r.hits.find((h) => h.rank === '七煞侵身带疾')).toBeDefined();
  });

  it('1.5 summary 4 条+接线', () => {
    const r = assessXiaoXiGuidi(
      [
        { gan: '戊', zhi: '寅' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '申' },
        { gan: '丙', zhi: '寅' },
      ],
      '甲', '寅',
    );
    expect(r.summary!.split('/').length).toBe(4);
    expect(reportSrc).toContain('assessXiaoXiGuidi');
    expect(reportSrc).toContain('【三命通会·消息赋·贵地篇·');
  });
});
