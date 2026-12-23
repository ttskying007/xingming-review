/**
 * B1957 锁：憎爱赋第 1 批——6 条定性判据实装（flat @399760~401191）
 *
 * 语证（sanming_tonghui.txt 憎爱赋正文，六神篇之后、消息赋之前）：
 * 「富莫富于纯粹贫莫贫于战争贵莫贵于秀实贱莫贱于反伤…日干旺而灾咎寡财命衰而惆怅多」
 *
 * 判据口径（赋体定性注记不评总分）：
 * ①富莫富于纯粹=一气成象（日主五行计数≥4 且无克对双方≥2 的交战）；
 * ②贵莫贵于秀实=天乙贵人在支+禄位在局；
 * ③日干旺而灾咎寡=通根+月令主气同五行或生扶+四柱无六冲；
 * ④财命衰而惆怅多=身弱（无根+月不生扶）财全柱≥3；
 * ⑤贫莫贫于战争=金木/水火/木土克对双方各≥2；
 * ⑥贱莫贱于反伤=伤官透+官/煞透（官被反制）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZengAiFu } from '../../src/engine/bazi/bazi_zengai_fu.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1957 憎爱赋第 1 批锁', () => {
  it('0.1 语证：憎爱赋引语逐字在语料（六神篇后、消息赋前）', () => {
    const i = corpus.indexOf('憎爱赋');
    expect(i).toBeGreaterThan(0);
    const seg = corpus.slice(i, i + 1500);
    expect(seg).toContain('富莫富于纯粹贫莫贫于战争贵莫贵于秀实贱莫贱于反伤');
    expect(seg).toContain('日干旺而灾咎寡财命衰而惆怅多');
  });

  it('0.2 台账 B1957 条目已登记', () => {
    expect(ledger).toContain('B1957（五百一十二');
  });

  it('1.1 富莫富于纯粹：木一气成象（癸卯 乙亥 甲卯 乙未）', () => {
    const r = assessZengAiFu(
      [
        { gan: '癸', zhi: '卯' },
        { gan: '乙', zhi: '亥' },
        { gan: '甲', zhi: '卯' },
        { gan: '乙', zhi: '未' },
      ],
      '甲', '亥',
    );
    expect(r.hits.find((h) => h.rank === '富莫富于纯粹')).toBeDefined();
  });

  it('1.2 贵莫贵于秀实：甲日贵人丑未+禄寅在局（辛丑 丁卯 甲寅 辛未）', () => {
    const r = assessZengAiFu(
      [
        { gan: '辛', zhi: '丑' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '寅' },
        { gan: '辛', zhi: '未' },
      ],
      '甲', '卯',
    );
    expect(r.hits.find((h) => h.rank === '贵莫贵于秀实')).toBeDefined();
  });

  it('1.3 日干旺而灾咎寡：壬水通根申+月亥比肩得令+无冲（癸亥 癸亥 壬申 壬子）', () => {
    const r = assessZengAiFu(
      [
        { gan: '癸', zhi: '亥' },
        { gan: '癸', zhi: '亥' },
        { gan: '壬', zhi: '申' },
        { gan: '壬', zhi: '子' },
      ],
      '壬', '亥',
    );
    expect(r.hits.find((h) => h.rank === '日干旺而灾咎寡')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '富莫富于纯粹')).toBeDefined();
  });

  it('1.4 财命衰而惆怅多：壬身弱+财全柱≥3（戊戌 戊未 壬午 丙午）——月支须无生我藏干', () => {
    const r = assessZengAiFu(
      [
        { gan: '戊', zhi: '戌' },
        { gan: '戊', zhi: '未' },
        { gan: '壬', zhi: '午' },
        { gan: '丙', zhi: '午' },
      ],
      '壬', '未',
    );
    expect(r.hits.find((h) => h.rank === '财命衰而惆怅多')).toBeDefined();
  });

  it('1.5 贫莫贫于战争：金木交战（庚申 辛酉 甲卯 乙寅）', () => {
    const r = assessZengAiFu(
      [
        { gan: '庚', zhi: '申' },
        { gan: '辛', zhi: '酉' },
        { gan: '甲', zhi: '卯' },
        { gan: '乙', zhi: '寅' },
      ],
      '甲', '酉',
    );
    expect(r.hits.find((h) => h.rank === '贫莫贫于战争')).toBeDefined();
    expect(r.hits.find((h) => h.rank === '富莫富于纯粹')).toBeUndefined();
  });

  it('1.6 贱莫贱于反伤：伤官丁透+官辛透（丁卯 辛午 甲戌 壬申）', () => {
    const r = assessZengAiFu(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '辛', zhi: '午' },
        { gan: '甲', zhi: '戌' },
        { gan: '壬', zhi: '申' },
      ],
      '甲', '午',
    );
    expect(r.hits.find((h) => h.rank === '贱莫贱于反伤')).toBeDefined();
  });

  it('1.7 冲局豁免：子午冲在局则「灾咎寡」不中', () => {
    const r = assessZengAiFu(
      [
        { gan: '癸', zhi: '亥' },
        { gan: '戊', zhi: '子' },
        { gan: '壬', zhi: '申' },
        { gan: '丙', zhi: '午' },
      ],
      '壬', '亥',
    );
    expect(r.hits.find((h) => h.rank === '日干旺而灾咎寡')).toBeUndefined();
  });

  it('1.8 summary 六条收录', () => {
    const r = assessZengAiFu(
      [
        { gan: '癸', zhi: '卯' },
        { gan: '乙', zhi: '亥' },
        { gan: '甲', zhi: '卯' },
        { gan: '乙', zhi: '未' },
      ],
      '甲', '亥',
    );
    expect(r.summary).toContain('富莫富于纯粹');
    expect(r.summary).toContain('财命衰而惆怅多');
    expect(r.summary!.split('/').length).toBe(6);
  });

  it('1.9 接线在 bazi_comprehensive_report（【三命通会·憎爱赋·】前缀）', () => {
    expect(reportSrc).toContain('assessZengAiFu');
    expect(reportSrc).toContain('【三命通会·憎爱赋·');
  });
});
