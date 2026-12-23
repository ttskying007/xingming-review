/**
 * B1951 锁：六神篇第 1 批（三命通会·六神篇 14 条定性判据，flat @391203~392121）
 * 语证（《三命通会》六神篇正文）：正官佩印不如乘马/七煞用财岂宜得禄/印逢财而罢职/财逢印以迁官/
 * 命当夭折食神孑立逢枭/运至凶危羊刃重逢破局/争正官不可无伤/归七煞最嫌有制/
 * 官居煞地难守其官煞在官乡岂能变煞/贪财坏印擢高科印分轻重/遇比用财纒万贯比得资扶/运到旺乡身反弱/财逢劫处祸犹轻
 * 实装：src/engine/bazi/bazi_liushen_pian.ts assessLiuShenPian（14 判据，定性注记不评总分，运类语义诚实标注「运未见」）
 * 接线：bazi_comprehensive_report.ts huaqiNotes（B1837 论正官 push 之后）
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessLiuShenPian } from '../../src/engine/bazi/bazi_liushen_pian.ts';

const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8')
  .split(String.fromCharCode(13)).join('').split(String.fromCharCode(10)).join('').split(' ').join('');

type P = { gan: string; zhi: string };

const CASES: Array<[string, P[], string, string, string]> = [
  ['guan-pei-yin', [{ gan: '癸', zhi: '酉' }, { gan: '辛', zhi: '酉' }, { gan: '甲', zhi: '寅' }, { gan: '癸', zhi: '酉' }], '甲', '酉', '正官佩印不如乘马'],
  ['sha-cai', [{ gan: '庚', zhi: '申' }, { gan: '庚', zhi: '申' }, { gan: '甲', zhi: '戌' }, { gan: '戊', zhi: '辰' }], '甲', '申', '七煞用财岂宜得禄'],
  ['yin-feng-cai', [{ gan: '庚', zhi: '丑' }, { gan: '丁', zhi: '卯' }, { gan: '癸', zhi: '卯' }, { gan: '丁', zhi: '未' }], '癸', '卯', '印逢财而罢职'],
  ['cai-feng-yin', [{ gan: '壬', zhi: '辰' }, { gan: '己', zhi: '丑' }, { gan: '甲', zhi: '子' }, { gan: '癸', zhi: '未' }], '甲', '丑', '财逢印以迁官'],
  ['shi-feng-xiao', [{ gan: '庚', zhi: '午' }, { gan: '壬', zhi: '申' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '子' }], '甲', '申', '食神孑立逢枭'],
  ['yang-ren', [{ gan: '己', zhi: '卯' }, { gan: '己', zhi: '巳' }, { gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '丑' }], '甲', '巳', '羊刃重逢破局'],
  ['zheng-guan', [{ gan: '乙', zhi: '丑' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '戌' }, { gan: '辛', zhi: '未' }], '甲', '亥', '争正官不可无伤'],
  ['gui-sha', [{ gan: '甲', zhi: '巳' }, { gan: '庚', zhi: '辰' }, { gan: '甲', zhi: '申' }, { gan: '甲', zhi: '戌' }], '甲', '辰', '归七煞最嫌有制'],
  ['guan-sha-hun', [{ gan: '辛', zhi: '未' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '子' }, { gan: '辛', zhi: '未' }], '甲', '午', '官居煞地难守其官'],
  ['sha-guan-xiang', [{ gan: '庚', zhi: '午' }, { gan: '辛', zhi: '未' }, { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '午' }], '甲', '酉', '煞在官乡岂能变煞'],
  ['tan-cai-huai-yin', [{ gan: '癸', zhi: '丑' }, { gan: '庚', zhi: '申' }, { gan: '甲', zhi: '子' }, { gan: '癸', zhi: '酉' }], '甲', '申', '贪财坏印擢高科'],
  ['bi-yong-cai', [{ gan: '庚', zhi: '申' }, { gan: '戊', zhi: '子' }, { gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }], '甲', '子', '遇比用财纒万贯'],
  ['yun-wang', [{ gan: '丙', zhi: '午' }, { gan: '丁', zhi: '巳' }, { gan: '癸', zhi: '卯' }, { gan: '丙', zhi: '午' }], '癸', '巳', '运到旺乡身反弱'],
  ['cai-feng-jie', [{ gan: '丙', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '癸', zhi: '未' }, { gan: '壬', zhi: '戌' }], '癸', '卯', '财逢劫处祸犹轻'],
];

describe('B1951 六神篇第 1 批锁', () => {
  it('0.1 语料锚点（14 条引语逐字在 flat 语料）', () => {
    expect(flat).toContain('正官佩印不如乘马');
    expect(flat).toContain('七煞用财岂宜得禄');
    expect(flat).toContain('印逢财而罢职财逢印以迁官');
    expect(flat).toContain('命当夭折食神孑立逢枭');
    expect(flat).toContain('运至凶危羊刃重逢破局');
    expect(flat).toContain('争正官不可无伤');
    expect(flat).toContain('归七煞最嫌有制');
    expect(flat).toContain('官居煞地难守其官煞在官乡岂能变煞');
    expect(flat).toContain('贪财坏印擢高科印分轻重');
    expect(flat).toContain('遇比用财纒万贯比得资扶');
    expect(flat).toContain('运到旺乡身反弱');
    expect(flat).toContain('财逢刼处祸犹轻'); // 语料原字「刼」（B1949 椁/椁教训同源）
  });

  it('0.2 14 用例各中期望主 rank', () => {
    for (const [name, p, dg, mz, exp] of CASES) {
      const r = assessLiuShenPian(p, dg, mz);
      expect(r.hits.map((h) => h.rank), name).toContain(exp);
    }
  });

  it('0.3 诚实标注：运类 verdict 含「运未见」', () => {
    const r = assessLiuShenPian(CASES[0][1], '甲', '酉');
    const h = r.hits.find((x) => x.rank === '正官佩印不如乘马');
    expect(h?.verdict).toContain('运未见');
  });

  it('0.4 定性注记：无根日主不从（比劫透干豁免「从财从煞未成」）', () => {
    // 甲巳/庚辰/甲申/甲戌：caiShaAll≥3 无根，但比透 3 → ⑬ 豁免，仍中 ⑧
    const r = assessLiuShenPian(CASES[7][1], '甲', '辰');
    expect(r.hits.map((h) => h.rank)).toContain('归七煞最嫌有制');
    expect(r.hits.map((h) => h.rank)).not.toContain('运到旺乡身反弱');
  });

  it('0.5 summary 与接线在 comprehensive_report', () => {
    const r = assessLiuShenPian(CASES[0][1], '甲', '酉');
    expect(r.summary).toContain('六神篇');
    expect(r.summary).toContain('定性注记不评总分');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain("assessLiuShenPian(shidiPillars, chart.day.gan, chart.month.zhi)");
    expect(rep).toContain('【三命通会·六神篇·${ls.rank}】');
  });

  it('0.6 台账 B1950（五百零五）B1951（五百零六）条目', () => {
    const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
    expect(ledger).toContain('B1950（五百零五');
    expect(ledger).toContain('B1951（五百零六');
  });
});
