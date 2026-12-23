/**
 * B2139 锁：造化论批一（4 判据）
 * 判据：官印相生/六合増业/空亡寡宿/日空寡妻；引语逐字+正反例+接线+收官句。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZaohua1 } from '../../src/engine/bazi/bazi_zaohua_1.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2139 造化论批一锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('印旺官生必秉钧衡之任');
    expect(corpus).toContain('六合正逢家富又能増业');
    expect(corpus).toContain('空亡亲于寡宿孤独躘踵');
    expect(corpus).toContain('日逢空寡其妻多致生离');
    expect(corpus).toContain('名曰造防岂云小补');
  });
  it('0.2 台账 B2139 条目已登记', () => {
    expect(ledger).toContain('B2139（六百九十四');
  });
  it('1.1 官印相生+六合増业（正例）', () => {
    const r1 = assessZaohua1([{ gan: '庚', zhi: '戌' }, { gan: '壬', zhi: '申' }, { gan: '甲', zhi: '子' }, { gan: '癸', zhi: '酉' }], '甲');
    expect(r1.hits.map((h) => h.rank)).toEqual(['官印相生']);
    const r2 = assessZaohua1([{ gan: '庚', zhi: '午' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '子' }], '甲');
    expect(r2.hits.map((h) => h.rank)).toEqual(['六合増业']);
  });
  it('1.2 空亡寡宿+日空寡妻（正例）', () => {
    const r3 = assessZaohua1([{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r3.hits.map((h) => h.rank)).toEqual(['空亡寡宿']);
    const r4 = assessZaohua1([{ gan: '戊', zhi: '申' }, { gan: '壬', zhi: '申' }, { gan: '己', zhi: '未' }, { gan: '丙', zhi: '子' }], '己');
    expect(r4.hits.map((h) => h.rank)).toEqual(['日空寡妻']);
  });
  it('1.3 反例+summary', () => {
    const r0 = assessZaohua1([{ gan: '庚', zhi: '申' }, { gan: '戊', zhi: '戌' }, { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '寅' }], '甲');
    expect(r0.hits).toHaveLength(0);
    const r = assessZaohua1([{ gan: '庚', zhi: '戌' }, { gan: '壬', zhi: '申' }, { gan: '甲', zhi: '子' }, { gan: '癸', zhi: '酉' }], '甲');
    expect(r.summary).toContain('造化论批一');
  });
  it('1.4 接线', () => {
    expect(reportSrc).toContain('assessZaohua1');
    expect(reportSrc).toContain('B2139 造化论批一');
  });
});
