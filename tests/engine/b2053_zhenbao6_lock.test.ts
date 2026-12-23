/**
 * B2053 锁：真宝赋批六——5 判据实装（财资七煞/金神带煞/岁德逢财/月煞印时伤官/丙时入亥）
 * 判据教训：①金神支=丑巳酉（乙丑/己巳/癸酉取支）——财资七煞例岁丑+时酉=金神2见合法共振；②岁德带刃例：刃支（甲卯）出现即带刃分支，逢财例须避开刃支（月支寅）；③月煞印时伤官例：月柱支须申（藏庚煞），monthZhi 参数与 zhis[1] 须一致。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZhenbao6 } from '../../src/engine/bazi/bazi_zhenbao_6.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2053 真宝赋批六锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('财资七煞子仪司将相之髙权');
    expect(corpus).toContain('金神带煞冠凖擅庙堂之大噐');
    expect(corpus).toContain('歳徳逢财煞栽根早登显仕更加印刃无妬合预擢髙科');
    expect(corpus).toContain('月煞印而时伤官受凤阁龙楼之厚宠');
    expect(corpus).toContain('日丙火而时入亥宫丽乎天而文眀四海');
  });
  it('0.2 台账 B2053 条目已登记', () => {
    expect(ledger).toContain('B2053（六百零八');
  });
  it('1.1 财资七煞（财煞印连环+日坐长生）', () => {
    const r1 = assessZhenbao6(
      [
        { gan: '己', zhi: '丑' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '亥' },
        { gan: '癸', zhi: '酉' },
      ],
      '甲', '午',
    );
    expect(r1.hits.find((h) => h.rank === '财资七煞')).toBeDefined();
    const r1b = assessZhenbao6(
      [
        { gan: '己', zhi: '丑' },
        { gan: '庚', zhi: '午' },
        { gan: '甲', zhi: '辰' },
        { gan: '癸', zhi: '酉' },
      ],
      '甲', '午',
    );
    expect(r1b.hits.find((h) => h.rank === '财资七煞')).toBeUndefined();
  });
  it('1.2 金神带煞（金神支二见+七煞透）', () => {
    const r2 = assessZhenbao6(
      [
        { gan: '壬', zhi: '丑' },
        { gan: '壬', zhi: '子' },
        { gan: '丙', zhi: '申' },
        { gan: '庚', zhi: '酉' },
      ],
      '丙', '子',
    );
    expect(r2.hits.find((h) => h.rank === '金神带煞')).toBeDefined();
  });
  it('1.3 岁德逢财/岁德带刃（二分支）', () => {
    const r3a = assessZhenbao6(
      [
        { gan: '庚', zhi: '子' },
        { gan: '丁', zhi: '寅' },
        { gan: '甲', zhi: '戌' },
        { gan: '戊', zhi: '丑' },
      ],
      '甲', '寅',
    );
    expect(r3a.hits.find((h) => h.rank === '岁德逢财')).toBeDefined();
    const r3b = assessZhenbao6(
      [
        { gan: '庚', zhi: '子' },
        { gan: '丁', zhi: '丑' },
        { gan: '甲', zhi: '戌' },
        { gan: '戊', zhi: '卯' },
      ],
      '甲', '丑',
    );
    expect(r3b.hits.find((h) => h.rank === '岁德带刃')).toBeDefined();
  });
  it('1.4 月煞印时伤官（月柱支藏煞+岁干印+时透伤官）', () => {
    const r4 = assessZhenbao6(
      [
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '申' },
        { gan: '甲', zhi: '辰' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '申',
    );
    expect(r4.hits.find((h) => h.rank === '月煞印时伤官')).toBeDefined();
  });
  it('1.5 丙时入亥', () => {
    const r5 = assessZhenbao6(
      [
        { gan: '戊', zhi: '子' },
        { gan: '癸', zhi: '巳' },
        { gan: '丙', zhi: '寅' },
        { gan: '辛', zhi: '亥' },
      ],
      '丙', '巳',
    );
    expect(r5.hits.find((h) => h.rank === '丙时入亥')).toBeDefined();
  });
  it('1.6 summary 措辞+接线（真宝赋前缀续用）', () => {
    const r = assessZhenbao6(
      [
        { gan: '戊', zhi: '子' },
        { gan: '癸', zhi: '巳' },
        { gan: '丙', zhi: '寅' },
        { gan: '辛', zhi: '亥' },
      ],
      '丙', '巳',
    );
    expect(r.summary).toContain('真宝赋批六');
    expect(reportSrc).toContain('assessZhenbao6');
    expect(reportSrc).toContain('B2053 真宝赋批六');
  });
});
