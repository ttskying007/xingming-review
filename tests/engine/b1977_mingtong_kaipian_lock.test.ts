/**
 * B1977 锁：明通赋·开篇批——4 判据实装（东海徐子平撰易水万育吾解）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessMingTongKaipian } from '../../src/engine/bazi/bazi_mingtong_kaipian.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1977 明通赋开篇批锁', () => {
  it('0.1 语证：开篇引语逐字在语料', () => {
    expect(corpus).toContain('凡看命以日干为主綂三元而配合八字干支');
    expect(corpus).toContain('论运者以月支为首分四时而提起五行消长');
    expect(corpus).toContain('向官旺以成功入格局而致贵官印财食为吉平定遂良煞伤枭败为凶转用为福');
  });

  it('0.2 台账 B1977 条目已登记', () => {
    expect(ledger).toContain('B1977（五百三十二');
  });

  it('1.1 日干统三元+提纲+吉神：甲日寅月（癸卯 甲寅 甲辰 庚午）', () => {
    const r = assessMingTongKaipian(
      [
        { gan: '癸', zhi: '卯' },
        { gan: '甲', zhi: '寅' },
        { gan: '甲', zhi: '辰' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '寅',
    );
    expect(r.hits.find((h) => h.rank === '日干统三元')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '月支提纲')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '吉神平定遂良')).toBeDefined();
  });

  it('1.2 凶神转用为福：甲日酉月官煞提纲（癸巳 辛酉 甲申 丁卯）', () => {
    const r = assessMingTongKaipian(
      [
        { gan: '癸', zhi: '巳' },
        { gan: '辛', zhi: '酉' },
        { gan: '甲', zhi: '申' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '酉',
    );
    expect(r.hits.find((h) => h.rank === '月支提纲')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '凶神转用为福')).toBeDefined();
  });

  it('1.3 summary 4 条+接线', () => {
    const r = assessMingTongKaipian(
      [
        { gan: '癸', zhi: '卯' },
        { gan: '甲', zhi: '寅' },
        { gan: '甲', zhi: '辰' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '寅',
    );
    expect(r.summary!.split('/').length).toBe(4);
    expect(reportSrc).toContain('assessMingTongKaipian');
    expect(reportSrc).toContain('【三命通会·明通赋·开篇·');
  });
});
