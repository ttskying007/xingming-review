/**
 * B2137 锁：心镜五七赋批二·收官（3 判据）
 * 判据：纯官无财/子卯刑挠/未丑戌刑；引语逐字+正反例+接线+收官声明。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXinjing2 } from '../../src/engine/bazi/bazi_xinjing_2.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2137 心镜五七赋批二·收官锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('日月纯官无财位反主无官贵');
    expect(corpus).toContain('卯刑子位子刑卯癸乙相生挠');
    expect(corpus).toContain('未来刑丑丑刑戌戌刑未同律');
    expect(corpus).toContain('日时身命许多般一诀千变防');
  });
  it('0.2 台账 B2137 条目+收官声明已登记', () => {
    expect(ledger).toContain('B2137（六百九十二');
    expect(ledger).toContain('心镜五七赋全篇至此收官');
  });
  it('1.1 纯官无财+子卯刑挠+未丑戌刑（正例）', () => {
    const r1 = assessXinjing2([{ gan: '庚', zhi: '戌' }, { gan: '辛', zhi: '未' }, { gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r1.hits.map((h) => h.rank)).toEqual(['纯官无财']);
    const r2 = assessXinjing2([{ gan: '庚', zhi: '午' }, { gan: '丙', zhi: '子' }, { gan: '癸', zhi: '卯' }, { gan: '壬', zhi: '子' }], '癸');
    expect(r2.hits.map((h) => h.rank)).toEqual(['子卯刑挠']);
    const r3 = assessXinjing2([{ gan: '乙', zhi: '未' }, { gan: '辛', zhi: '丑' }, { gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '子' }], '甲');
    expect(r3.hits.map((h) => h.rank)).toEqual(['未丑戌刑']);
  });
  it('1.2 反例+summary', () => {
    const r0 = assessXinjing2([{ gan: '庚', zhi: '申' }, { gan: '壬', zhi: '戌' }, { gan: '甲', zhi: '午' }, { gan: '癸', zhi: '卯' }], '甲');
    expect(r0.hits).toHaveLength(0);
    const r = assessXinjing2([{ gan: '庚', zhi: '戌' }, { gan: '辛', zhi: '未' }, { gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '午' }], '甲');
    expect(r.summary).toContain('收官');
  });
  it('1.3 接线', () => {
    expect(reportSrc).toContain('assessXinjing2');
    expect(reportSrc).toContain('B2137 心镜五七赋批二·收官');
  });
});
