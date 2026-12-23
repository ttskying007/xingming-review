/**
 * B1995 锁：明通赋·格局七篇批——2 判据实装（阳德阴贵/天罡地魁）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu7 } from '../../src/engine/bazi/bazi_mingtong_geju7.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1995 明通赋格局七篇批锁', () => {
  it('0.1 语证：格局七篇引语逐字在语料', () => {
    expect(corpus).toContain('阳德阴贵旺则荣显而弱可保名');
    expect(corpus).toContain('天罡地魁衰则贫寒而强当絶世');
  });
  it('0.2 台账 B1995 条目已登记', () => {
    expect(ledger).toContain('B1995（五百五十');
  });
  it('1.1 阳德阴贵：庚日辰月天德月德壬透年干（壬申 戊辰 庚辰 己卯）', () => {
    const r = assessMingTongGeJu7(
      [
        { gan: '壬', zhi: '申' },
        { gan: '戊', zhi: '辰' },
        { gan: '庚', zhi: '辰' },
        { gan: '己', zhi: '卯' },
      ],
      '庚', '辰',
    );
    expect(r.hits.find((h) => h.rank.startsWith('阳德阴贵'))).toBeDefined();
  });
  it('1.2 天罡地魁：庚辰日+申月身强+无财官（戊申 壬申 庚辰 癸未）', () => {
    const r = assessMingTongGeJu7(
      [
        { gan: '戊', zhi: '申' },
        { gan: '壬', zhi: '申' },
        { gan: '庚', zhi: '辰' },
        { gan: '癸', zhi: '未' },
      ],
      '庚', '申',
    );
    expect(r.hits.find((h) => h.rank === '天罡地魁')).toBeDefined();
  });
  it('1.3 罡魁忌财官：庚辰日+官透不触发（丁亥 丁未 庚辰 己卯）', () => {
    const r = assessMingTongGeJu7(
      [
        { gan: '丁', zhi: '亥' },
        { gan: '丁', zhi: '未' },
        { gan: '庚', zhi: '辰' },
        { gan: '己', zhi: '卯' },
      ],
      '庚', '未',
    );
    expect(r.hits.find((h) => h.rank === '天罡地魁')).toBeUndefined();
  });
  it('1.4 summary 2 条+接线', () => {
    const r = assessMingTongGeJu7(
      [
        { gan: '壬', zhi: '申' },
        { gan: '戊', zhi: '辰' },
        { gan: '庚', zhi: '辰' },
        { gan: '己', zhi: '卯' },
      ],
      '庚', '辰',
    );
    expect(r.summary!.split('/').length).toBe(2);
    expect(reportSrc).toContain('assessMingTongGeJu7');
    expect(reportSrc).toContain('【三命通会·明通赋·格局七篇·');
  });
});
