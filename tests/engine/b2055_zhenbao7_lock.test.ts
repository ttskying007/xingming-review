/**
 * B2055 锁：真宝赋批七——5 判据实装（时上三奇/坤坎卦/时离岁巽/食神带刃结局/食神带刃坐官）
 * 判据教训：①食神带刃结局与坐官可共振（r4 例：丙透+寅午戌全+刃卯+日支戌? 戌藏辛=正官——共振合法）；②坐官反例须日支藏干无正官（甲日藏辛才算）；③时离岁巽例月支巳会被「巽居月令则非」排除——用卯月。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessZhenbao7 } from '../../src/engine/bazi/bazi_zhenbao_7.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2055 真宝赋批七锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('时辛亥而日逢丁乃时三竒而科名早中');
    expect(corpus).toContain('月建申而歳时遇子为坤坎顺而将相可期');
    expect(corpus).toContain('时离歳巽日隂金透甲乙为三台之贵');
    expect(corpus).toContain('食神带刃结局而位至三公');
    expect(corpus).toContain('食神带刃坐官而勲髙一品');
  });
  it('0.2 台账 B2055 条目已登记', () => {
    expect(ledger).toContain('B2055（六百一十');
  });
  it('1.1 时上三奇（丁日辛亥时）', () => {
    const r1 = assessZhenbao7(
      [
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '寅' },
        { gan: '丁', zhi: '卯' },
        { gan: '辛', zhi: '亥' },
      ],
      '丁', '寅',
    );
    expect(r1.hits.find((h) => h.rank === '时上三奇')).toBeDefined();
  });
  it('1.2 坤坎卦（月申+岁时子+日支非子）', () => {
    const r2 = assessZhenbao7(
      [
        { gan: '甲', zhi: '子' },
        { gan: '壬', zhi: '申' },
        { gan: '戊', zhi: '辰' },
        { gan: '壬', zhi: '子' },
      ],
      '戊', '申',
    );
    expect(r2.hits.find((h) => h.rank === '坤坎卦')).toBeDefined();
    const r2b = assessZhenbao7(
      [
        { gan: '甲', zhi: '子' },
        { gan: '壬', zhi: '申' },
        { gan: '戊', zhi: '子' },
        { gan: '壬', zhi: '子' },
      ],
      '戊', '申',
    );
    expect(r2b.hits.find((h) => h.rank === '坤坎卦')).toBeUndefined();
  });
  it('1.3 时离岁巽（时午+岁巳+辛日+甲乙透+月非巳）', () => {
    const r3 = assessZhenbao7(
      [
        { gan: '甲', zhi: '巳' },
        { gan: '己', zhi: '卯' },
        { gan: '辛', zhi: '未' },
        { gan: '丙', zhi: '午' },
      ],
      '辛', '卯',
    );
    expect(r3.hits.find((h) => h.rank === '时离岁巽')).toBeDefined();
  });
  it('1.4 食神带刃结局（食神透+三合局全+刃支）', () => {
    const r4 = assessZhenbao7(
      [
        { gan: '丙', zhi: '寅' },
        { gan: '丁', zhi: '午' },
        { gan: '甲', zhi: '戌' },
        { gan: '丁', zhi: '卯' },
      ],
      '甲', '午',
    );
    expect(r4.hits.find((h) => h.rank === '食神带刃结局')).toBeDefined();
    const r4b = assessZhenbao7(
      [
        { gan: '丙', zhi: '寅' },
        { gan: '丁', zhi: '午' },
        { gan: '甲', zhi: '戌' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '午',
    );
    expect(r4b.hits.find((h) => h.rank === '食神带刃结局')).toBeUndefined();
  });
  it('1.5 食神带刃坐官（日支藏正官+刃支+食神透）', () => {
    const r5 = assessZhenbao7(
      [
        { gan: '丙', zhi: '子' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '酉' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '卯',
    );
    expect(r5.hits.find((h) => h.rank === '食神带刃坐官')).toBeDefined();
    const r5b = assessZhenbao7(
      [
        { gan: '丙', zhi: '子' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '午' },
        { gan: '戊', zhi: '辰' },
      ],
      '甲', '卯',
    );
    expect(r5b.hits.find((h) => h.rank === '食神带刃坐官')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线（真宝赋前缀续用）', () => {
    const r = assessZhenbao7(
      [
        { gan: '壬', zhi: '子' },
        { gan: '壬', zhi: '寅' },
        { gan: '丁', zhi: '卯' },
        { gan: '辛', zhi: '亥' },
      ],
      '丁', '寅',
    );
    expect(r.summary).toContain('真宝赋批七');
    expect(reportSrc).toContain('assessZhenbao7');
    expect(reportSrc).toContain('B2055 真宝赋批七');
  });
});
