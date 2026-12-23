/**
 * B2027 锁：元理赋批二——5 判据实装（酉卯午财煞/归禄相停/晦火无光/盗木困顿/炼金漂木）
 * 判据教训：①酉卯午=辛日+卯午支并现；②归禄相停=禄支现任柱+透干无官杀+身强（与 guilu_ge 禄=时支不同语境）；③晦火无光=火日+土≥2+无木透（③b 有木透对照不触发）；④盗木困顿=木日+火≥2（干支合计）；⑤阳金炼过=庚日+火≥2+无土；隂木归垣=乙日+亥+失令（辰月木有余气不算失令——r5b 误判用例已换酉月）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanliFu2 } from '../../src/engine/bazi/bazi_yuanli_fu2.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2027 元理赋批二锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('酉破卯卯破午财官双美');
    expect(corpus).toContain('享福五行归禄眉夀八字相停');
    expect(corpus).toContain('晦火无光于稼穑');
    expect(corpus).toContain('盗木多困于丙丁');
    expect(corpus).toContain('阳金得炼太过变革奔波隂木归垣失令终为身弱');
  });
  it('0.2 台账 B2027 条目已登记', () => {
    expect(ledger).toContain('B2027（五百八十二');
  });
  it('1.1 酉卯午财煞：辛日+卯午并现→触发', () => {
    const r1 = assessYuanliFu2(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '丙', zhi: '午' },
        { gan: '辛', zhi: '丑' },
        { gan: '戊', zhi: '戌' },
      ],
      '辛', '卯',
    );
    expect(r1.hits.find((h) => h.rank === '酉卯午财煞')).toBeDefined();
  });
  it('1.2 归禄相停：甲日寅禄现+无官杀+寅月旺→触发', () => {
    const r2 = assessYuanliFu2(
      [
        { gan: '戊', zhi: '寅' },
        { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '子' },
        { gan: '壬', zhi: '申' },
      ],
      '甲', '寅',
    );
    expect(r2.hits.find((h) => h.rank === '归禄相停')).toBeDefined();
  });
  it('1.3 晦火无光：丙日+土≥2+无木透→触发；有木透对照→不触发', () => {
    const r3 = assessYuanliFu2(
      [
        { gan: '戊', zhi: '戌' },
        { gan: '己', zhi: '未' },
        { gan: '丙', zhi: '午' },
        { gan: '辛', zhi: '丑' },
      ],
      '丙', '午',
    );
    expect(r3.hits.find((h) => h.rank === '晦火无光')).toBeDefined();
    const r3b = assessYuanliFu2(
      [
        { gan: '戊', zhi: '戌' },
        { gan: '甲', zhi: '寅' },
        { gan: '丙', zhi: '午' },
        { gan: '辛', zhi: '丑' },
      ],
      '丙', '午',
    );
    expect(r3b.hits.find((h) => h.rank === '晦火无光')).toBeUndefined();
  });
  it('1.4 盗木困顿：甲日+火≥2→触发', () => {
    const r4 = assessYuanliFu2(
      [
        { gan: '丙', zhi: '午' },
        { gan: '丁', zhi: '未' },
        { gan: '甲', zhi: '辰' },
        { gan: '戊', zhi: '戌' },
      ],
      '甲', '午',
    );
    expect(r4.hits.find((h) => h.rank === '盗木困顿')).toBeDefined();
  });
  it('1.5 炼金漂木：庚炼过与乙归垣两路各触发', () => {
    const r5a = assessYuanliFu2(
      [
        { gan: '丁', zhi: '巳' },
        { gan: '丙', zhi: '午' },
        { gan: '庚', zhi: '申' },
        { gan: '壬', zhi: '子' },
      ],
      '庚', '午',
    );
    expect(r5a.hits.find((h) => h.rank === '阳金炼过')).toBeDefined();
    const r5b = assessYuanliFu2(
      [
        { gan: '辛', zhi: '巳' },
        { gan: '丁', zhi: '亥' },
        { gan: '乙', zhi: '酉' },
        { gan: '己', zhi: '卯' },
      ],
      '乙', '酉',
    );
    expect(r5b.hits.find((h) => h.rank === '隂木归垣')).toBeDefined();
  });
  it('1.6 summary 措辞+接线（元理赋前缀续用）', () => {
    const r = assessYuanliFu2(
      [
        { gan: '丁', zhi: '卯' },
        { gan: '丙', zhi: '午' },
        { gan: '辛', zhi: '丑' },
        { gan: '戊', zhi: '戌' },
      ],
      '辛', '卯',
    );
    expect(r.summary).toContain('元理赋批二');
    expect(reportSrc).toContain('assessYuanliFu2');
  });
});
