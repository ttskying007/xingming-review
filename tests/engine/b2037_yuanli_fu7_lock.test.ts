/**
 * B2037 锁：元理赋批七——5 判据实装（龙藏亥卯财官俱败/孤鸾聪明裸形沐浴/饕食嗜杯/归禄财/财印混杂）
 * 判据教训：①归禄判据用例须禄支真在四柱（甲禄=寅，辰子戌申不触发）；②丁卯日同时命中裸形沐浴（丁卯∈身坐桃花日）与饕食（卯+巳）——多判据同批命中不互斥。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanliFu7 } from '../../src/engine/bazi/bazi_yuanli_fu7.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2037 元理赋批七锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('龙藏亥卯经商利赂丝緍');
    expect(corpus).toContain('丁巳孤鸾命遇聪眀诗女裸形沐浴日犯浊滥荒淫');
    expect(corpus).toContain('丁逢卯日遇巳土饕食之人亥乃浆神逢酉金嗜杯之客');
    expect(corpus).toContain('归禄得财而获福无财归禄必须贫');
    expect(corpus).toContain('财印混杂终为受困偏正错乱必致伤身');
  });
  it('0.2 台账 B2037 条目已登记', () => {
    expect(ledger).toContain('B2037（五百九十二');
  });
  it('1.1 龙藏亥卯（木局+财透）与财官俱败', () => {
    const r1a = assessYuanliFu7(
      [
        { gan: '戊', zhi: '亥' },
        { gan: '癸', zhi: '卯' },
        { gan: '甲', zhi: '未' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '卯',
    );
    expect(r1a.hits.find((h) => h.rank === '龙藏亥卯')).toBeDefined();
    expect(r1a.hits.find((h) => h.rank === '财官俱败')).toBeDefined();
    const r1b = assessYuanliFu7(
      [
        { gan: '辛', zhi: '丑' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '戌' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '丑',
    );
    expect(r1b.hits.find((h) => h.rank === '财官俱败')).toBeDefined();
  });
  it('1.2 孤鸾聪明与裸形沐浴', () => {
    const r2a = assessYuanliFu7(
      [
        { gan: '丙', zhi: '子' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '寅' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '子',
    );
    expect(r2a.hits.find((h) => h.rank === '孤鸾聪明')).toBeDefined();
    const r2b = assessYuanliFu7(
      [
        { gan: '丙', zhi: '寅' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '子' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '午',
    );
    expect(r2b.hits.find((h) => h.rank === '裸形沐浴')).toBeDefined();
  });
  it('1.3 饕食与嗜杯', () => {
    const r3b = assessYuanliFu7(
      [
        { gan: '癸', zhi: '巳' },
        { gan: '乙', zhi: '亥' },
        { gan: '丁', zhi: '卯' },
        { gan: '辛', zhi: '丑' },
      ],
      '丁', '亥',
    );
    expect(r3b.hits.find((h) => h.rank === '丁卯饕食')).toBeDefined();
    const r3a = assessYuanliFu7(
      [
        { gan: '癸', zhi: '酉' },
        { gan: '乙', zhi: '亥' },
        { gan: '丁', zhi: '卯' },
        { gan: '辛', zhi: '丑' },
      ],
      '丁', '亥',
    );
    expect(r3a.hits.find((h) => h.rank === '逢酉嗜杯')).toBeDefined();
  });
  it('1.4 归禄得财与无财归禄', () => {
    const r4a = assessYuanliFu7(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '戌' },
        { gan: '壬', zhi: '申' },
      ],
      '甲', '寅',
    );
    expect(r4a.hits.find((h) => h.rank === '归禄得财')).toBeDefined();
    const r4b = assessYuanliFu7(
      [
        { gan: '壬', zhi: '申' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '戌' },
        { gan: '庚', zhi: '午' },
      ],
      '甲', '寅',
    );
    expect(r4b.hits.find((h) => h.rank === '无财归禄')).toBeDefined();
  });
  it('1.5 财印混杂（先财后印不论口径）', () => {
    const r5 = assessYuanliFu7(
      [
        { gan: '癸', zhi: '丑' },
        { gan: '戊', zhi: '辰' },
        { gan: '甲', zhi: '寅' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '丑',
    );
    expect(r5.hits.find((h) => h.rank === '财印混杂')).toBeDefined();
  });
  it('1.6 summary 措辞+接线（元理赋前缀续用）', () => {
    const r = assessYuanliFu7(
      [
        { gan: '戊', zhi: '辰' },
        { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '戌' },
        { gan: '壬', zhi: '申' },
      ],
      '甲', '寅',
    );
    expect(r.summary).toContain('元理赋批七');
    expect(reportSrc).toContain('assessYuanliFu7');
  });
});
