/**
 * B2117 锁：元机赋批一（4 判据）
 * 判据：年冲月令/日时对冲/日通月气/金神制伏；引语逐字+正反例+接线。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanji1 } from '../../src/engine/bazi/bazi_yuanji_1.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2117 元机赋批一锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('年冲月令离祖成家');
    expect(corpus).toContain('时日对冲伤妻尅子');
    expect(corpus).toContain('日通月气得祖安身');
    expect(corpus).toContain('金神最宜制伏');
  });
  it('0.2 台账 B2117 条目已登记', () => {
    expect(ledger).toContain('B2117（六百七十二');
  });
  it('1.1 年冲月令+日时对冲+日通月气（正例）', () => {
    const r1 = assessYuanji1([{ gan: '庚', zhi: '午' }, { gan: '壬', zhi: '子' }, { gan: '庚', zhi: '申' }, { gan: '戊', zhi: '辰' }], '庚');
    expect(r1.hits.map((h) => h.rank)).toEqual(['年冲月令']);
    const r2 = assessYuanji1([{ gan: '庚', zhi: '戌' }, { gan: '己', zhi: '卯' }, { gan: '庚', zhi: '寅' }, { gan: '甲', zhi: '申' }], '庚');
    expect(r2.hits.map((h) => h.rank)).toEqual(['日时对冲']);
    const r3 = assessYuanji1([{ gan: '庚', zhi: '辰' }, { gan: '乙', zhi: '酉' }, { gan: '庚', zhi: '申' }, { gan: '戊', zhi: '辰' }], '庚');
    expect(r3.hits.map((h) => h.rank)).toEqual(['日通月气']);
  });
  it('1.2 金神制伏（③共振合法）+反例', () => {
    const r4 = assessYuanji1([{ gan: '庚', zhi: '辰' }, { gan: '丁', zhi: '酉' }, { gan: '辛', zhi: '巳' }, { gan: '乙', zhi: '丑' }], '辛');
    expect(r4.hits.map((h) => h.rank).sort()).toEqual(['日通月气', '金神制伏']);
    const r0 = assessYuanji1([{ gan: '庚', zhi: '子' }, { gan: '戊', zhi: '子' }, { gan: '丁', zhi: '巳' }, { gan: '甲', zhi: '辰' }], '丁');
    expect(r0.hits).toHaveLength(0);
  });
  it('1.3 summary+接线', () => {
    const r = assessYuanji1([{ gan: '庚', zhi: '午' }, { gan: '壬', zhi: '子' }, { gan: '庚', zhi: '申' }, { gan: '戊', zhi: '辰' }], '庚');
    expect(r.summary).toContain('元机赋批一');
    expect(reportSrc).toContain('assessYuanji1');
    expect(reportSrc).toContain('B2117 元机赋批一');
  });
});
