/**
 * B2003 锁：明通赋·格局十一篇批——5 判据实装（纯格四式/全印/全冲/衰受众枭/食神逢枭）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu11 } from '../../src/engine/bazi/bazi_mingtong_geju11.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2003 明通赋格局十一篇批锁', () => {
  it('0.1 语证：格局十一篇引语逐字在语料', () => {
    expect(corpus).toContain('若也纯官纯煞纯马纯财身旺无杂则官居极品');
    expect(corpus).toContain('全印全冲全制全食命强无破则禄受千钟');
    expect(corpus).toContain('衰受众枭乃是寄食长工絶逢重食宜作屠行牙侩');
    expect(corpus).toContain('身弱有生必发忌财马以相伤');
    expect(corpus).toContain('食神逢枭则夭喜财星而生救');
  });
  it('0.2 台账 B2003 条目已登记', () => {
    expect(ledger).toContain('B2003（五百五十八');
  });
  it('1.1 纯煞：乙日四柱干支藏尽辛（辛酉 辛酉 乙酉 辛酉）', () => {
    const r = assessMingTongGeJu11(
      [
        { gan: '辛', zhi: '酉' },
        { gan: '辛', zhi: '酉' },
        { gan: '乙', zhi: '酉' },
        { gan: '辛', zhi: '酉' },
      ],
      '乙', '酉',
    );
    expect(r.hits.find((h) => h.rank === '纯煞')).toBeDefined();
  });
  it('1.2 全印：甲日四支全子+干无财（癸子 癸子 甲子 壬子）', () => {
    const r = assessMingTongGeJu11(
      [
        { gan: '癸', zhi: '子' },
        { gan: '癸', zhi: '子' },
        { gan: '甲', zhi: '子' },
        { gan: '壬', zhi: '子' },
      ],
      '甲', '子',
    );
    expect(r.hits.find((h) => h.rank === '全印')).toBeDefined();
  });
  it('1.3 全冲：命例四柱纯亥（辛亥 己亥 辛亥 己亥）', () => {
    const r = assessMingTongGeJu11(
      [
        { gan: '辛', zhi: '亥' },
        { gan: '己', zhi: '亥' },
        { gan: '辛', zhi: '亥' },
        { gan: '己', zhi: '亥' },
      ],
      '辛', '亥',
    );
    expect(r.hits.find((h) => h.rank === '全冲')).toBeDefined();
  });
  it('1.4 衰受众枭：壬日干无帮扶+庚枭三位（庚辰 庚辰 壬戌 戊辰）', () => {
    const r = assessMingTongGeJu11(
      [
        { gan: '庚', zhi: '辰' },
        { gan: '庚', zhi: '辰' },
        { gan: '壬', zhi: '戌' },
        { gan: '戊', zhi: '辰' },
      ],
      '壬', '辰',
    );
    expect(r.hits.find((h) => h.rank === '衰受众枭')).toBeDefined();
  });
  it('1.5 食神逢枭有救：甲日巳月食神+壬枭+戊财（壬申 戊巳 甲子 庚午）', () => {
    const r = assessMingTongGeJu11(
      [
        { gan: '壬', zhi: '申' },
        { gan: '戊', zhi: '巳' },
        { gan: '甲', zhi: '子' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '巳',
    );
    expect(r.hits.find((h) => h.rank === '食神逢枭')).toBeDefined();
  });
  it('1.6 summary 8 条+接线', () => {
    const r = assessMingTongGeJu11(
      [
        { gan: '辛', zhi: '酉' },
        { gan: '辛', zhi: '酉' },
        { gan: '乙', zhi: '酉' },
        { gan: '辛', zhi: '酉' },
      ],
      '乙', '酉',
    );
    expect(r.summary!.split('/').length).toBe(8);
    expect(reportSrc).toContain('assessMingTongGeJu11');
    expect(reportSrc).toContain('【三命通会·明通赋·格局十一篇·');
  });
});
