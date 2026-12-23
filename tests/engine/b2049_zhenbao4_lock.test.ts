/**
 * B2049 锁：真宝赋批四——5 判据实装（木火气散/云龙风虎/飞禄资印/庚坐煞印/虎啸风生）
 * 判据教训：①庚见壬癸实为食伤非印——原文「坐煞印」按字面登记并在 verdict 诚实注明语境存疑；②飞天禄马简化口径=时支子+支内亥/丑≥1（倒冲象）；③r1b 甲日丙+癸印例同时命中云龙相从（亥月壬癸透）为合法共振。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZhenbao4 } from '../../src/engine/bazi/bazi_zhenbao_4.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
const engineSrc = readFileSync('src/engine/bazi/bazi_zhenbao_4.ts', 'utf-8');

describe('B2049 真宝赋批四锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('木火衰盛不均功名蹭蹬而夭折无疑');
    expect(corpus).toContain('云龙风虎若相从拟作圣朝之大噐');
    expect(corpus).toContain('飞禄倒冲资印绶必为昭代之名公');
    expect(corpus).toContain('庚遇壬癸坐煞印而周瑜位重');
    expect(corpus).toContain('庚辛重而时见巳亥虎啸风生得戊巳以相资官居极品');
  });
  it('0.2 台账 B2049 条目已登记', () => {
    expect(ledger).toContain('B2049（六百零四');
  });
  it('1.1 木火气散（二分支）', () => {
    const r1a = assessZhenbao4(
      [
        { gan: '丙', zhi: '午' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '戌' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '卯',
    );
    expect(r1a.hits.find((h) => h.rank === '木火气散')).toBeDefined();
    const r1b = assessZhenbao4(
      [
        { gan: '丙', zhi: '午' },
        { gan: '癸', zhi: '卯' },
        { gan: '甲', zhi: '戌' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '卯',
    );
    expect(r1b.hits.find((h) => h.rank === '木火得济')).toBeDefined();
  });
  it('1.2 云龙风虎（二分支+月令否决）', () => {
    const r2a = assessZhenbao4(
      [
        { gan: '壬', zhi: '申' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '辰' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '亥',
    );
    expect(r2a.hits.find((h) => h.rank === '云龙相从')).toBeDefined();
    const r2b = assessZhenbao4(
      [
        { gan: '壬', zhi: '申' },
        { gan: '戊', zhi: '戌' },
        { gan: '甲', zhi: '辰' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '戌',
    );
    expect(r2b.hits.find((h) => h.rank === '云龙相从')).toBeUndefined();
  });
  it('1.3 飞天禄马（二分支）', () => {
    const r3a = assessZhenbao4(
      [
        { gan: '癸', zhi: '亥' },
        { gan: '戊', zhi: '丑' },
        { gan: '庚', zhi: '辰' },
        { gan: '戊', zhi: '子' },
      ],
      '庚', '丑',
    );
    expect(r3a.hits.find((h) => h.rank === '飞禄资印')).toBeDefined();
    const r3b = assessZhenbao4(
      [
        { gan: '丁', zhi: '亥' },
        { gan: '戊', zhi: '丑' },
        { gan: '庚', zhi: '辰' },
        { gan: '戊', zhi: '子' },
      ],
      '庚', '丑',
    );
    expect(r3b.hits.find((h) => h.rank === '飞禄官煞')).toBeDefined();
  });
  it('1.4 庚坐煞印（壬癸语境存疑注记落锁）', () => {
    const r4 = assessZhenbao4(
      [
        { gan: '壬', zhi: '子' },
        { gan: '癸', zhi: '丑' },
        { gan: '庚', zhi: '午' },
        { gan: '戊', zhi: '寅' },
      ],
      '庚', '丑',
    );
    const h = r4.hits.find((x) => x.rank === '庚坐煞印');
    expect(h).toBeDefined();
    expect(h!.verdict).toContain('语境存疑');
  });
  it('1.5 庚辛虎啸（二分支）', () => {
    const r5a = assessZhenbao4(
      [
        { gan: '庚', zhi: '辰' },
        { gan: '戊', zhi: '申' },
        { gan: '辛', zhi: '丑' },
        { gan: '癸', zhi: '巳' },
      ],
      '辛', '申',
    );
    expect(r5a.hits.find((h) => h.rank === '虎啸得资')).toBeDefined();
    const r5b = assessZhenbao4(
      [
        { gan: '庚', zhi: '辰' },
        { gan: '壬', zhi: '申' },
        { gan: '辛', zhi: '丑' },
        { gan: '癸', zhi: '巳' },
      ],
      '辛', '申',
    );
    expect(r5b.hits.find((h) => h.rank === '虎啸风生')).toBeDefined();
  });
  it('1.6 summary 措辞+接线（真宝赋前缀续用）', () => {
    const r = assessZhenbao4(
      [
        { gan: '壬', zhi: '申' },
        { gan: '癸', zhi: '酉' },
        { gan: '甲', zhi: '辰' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '亥',
    );
    expect(r.summary).toContain('真宝赋批四');
    expect(reportSrc).toContain('assessZhenbao4');
    expect(engineSrc).toContain('Q4');
  });
});
