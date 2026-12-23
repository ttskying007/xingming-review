/**
 * B1997 锁：明通赋·格局八篇批——5 判据实装（官印相函/禄马同居/印绶逢煞/建禄三吉/去留舒配）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongGeJu8 } from '../../src/engine/bazi/bazi_mingtong_geju8.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1997 明通赋格局八篇批锁', () => {
  it('0.1 语证：格局八篇引语逐字在语料', () => {
    expect(corpus).toContain('惟官印最宜相防德政加封');
    expect(corpus).toContain('有禄马极喜同居官能称职');
    expect(corpus).toContain('印绶逢煞则发逢合则晦逢财则灾破合去财亦发');
    expect(corpus).toContain('建禄遇官则贵遇财则富遇印则秀败财破印尤吉');
    expect(corpus).toContain('官煞两停喜者存之憎者去之');
  });
  it('0.2 台账 B1997 条目已登记', () => {
    expect(ledger).toContain('B1997（五百五十二');
  });
  it('1.1 官印相函：甲日辛官+癸印+无财（辛未 癸酉 甲子 丁卯）', () => {
    const r = assessMingTongGeJu8(
      [
        { gan: '辛', zhi: '未' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '子' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '酉',
    );
    expect(r.hits.find((h) => h.rank === '官印相函')).toBeDefined();
  });
  it('1.2 印绶逢煞：壬日申月偏印+戊煞透+无财（庚戌 戊申 壬子 庚子）', () => {
    const r = assessMingTongGeJu8(
      [
        { gan: '庚', zhi: '戌' },
        { gan: '戊', zhi: '申' },
        { gan: '壬', zhi: '子' },
        { gan: '庚', zhi: '子' },
      ],
      '壬', '申',
    );
    expect(r.hits.find((h) => h.rank === '印绶逢煞')).toBeDefined();
  });
  it('1.3 建禄三吉：甲日寅月+辛官透+无比劫（辛未 丙寅 甲辰 癸酉）', () => {
    const r = assessMingTongGeJu8(
      [
        { gan: '辛', zhi: '未' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '辰' },
        { gan: '癸', zhi: '酉' },
      ],
      '甲', '寅',
    );
    expect(r.hits.find((h) => h.rank === '建禄三吉')).toBeDefined();
  });
  it('1.4 去留舒配：甲日辛官+庚煞两透+乙合庚（辛未 庚午 甲辰 乙丑）', () => {
    const r = assessMingTongGeJu8(
      [
        { gan: '辛', zhi: '未' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '辰' },
        { gan: '乙', zhi: '丑' },
      ],
      '甲', '午',
    );
    expect(r.hits.find((h) => h.rank === '去留舒配')).toBeDefined();
  });
  it('1.5 summary 5 条+接线', () => {
    const r = assessMingTongGeJu8(
      [
        { gan: '辛', zhi: '未' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '辰' },
        { gan: '乙', zhi: '丑' },
      ],
      '甲', '午',
    );
    expect(r.summary!.split('/').length).toBe(5);
    expect(reportSrc).toContain('assessMingTongGeJu8');
    expect(reportSrc).toContain('【三命通会·明通赋·格局八篇·');
  });
});
