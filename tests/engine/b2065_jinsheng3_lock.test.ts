/**
 * B2065 锁：金声玉振赋批三——5 判据实装（三奇伏歳/三奇时位/丙申子戊贵/辛羊兔乙富/戊寅喜财）
 * 判据教训：①三奇伏歳须甲日（六甲日主原文），乙日己丑不中；②三奇时位丁日辛亥与 B2055 时上三奇柱位同但语义不同（伏藏 vs 柱位）——双域共振合法；③戊寅喜财须火印不透（r5b 丙透即不中）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinsheng3 } from '../../src/engine/bazi/bazi_jinsheng_3.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2065 金声玉振赋批三锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('三竒伏歳支之下少入翰林');
    expect(corpus).toContain('三竒在时位之间晚归台阁');
    expect(corpus).toContain('丙临子申戊当头而贵拟王谢');
    expect(corpus).toContain('辛骑羊兎乙透出而富比陶朱');
    expect(corpus).toContain('戊土叠临寅宫喜财而不喜印');
  });
  it('0.2 台账 B2065 条目已登记', () => {
    expect(ledger).toContain('B2065（六百二十');
  });
  it('1.1 三奇伏歳（甲日+年柱己丑）', () => {
    const r1 = assessJinsheng3([{ gan: '己', zhi: '丑' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '午' }], '甲', '寅');
    expect(r1.hits.find((h) => h.rank === '三奇伏歳')).toBeDefined();
    const r1b = assessJinsheng3([{ gan: '己', zhi: '丑' }, { gan: '丙', zhi: '寅' }, { gan: '乙', zhi: '卯' }, { gan: '庚', zhi: '午' }], '乙', '寅');
    expect(r1b.hits.find((h) => h.rank === '三奇伏歳')).toBeUndefined();
  });
  it('1.2 三奇时位（丁日+时柱辛亥）', () => {
    const r2 = assessJinsheng3([{ gan: '壬', zhi: '子' }, { gan: '壬', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '辛', zhi: '亥' }], '丁', '寅');
    expect(r2.hits.find((h) => h.rank === '三奇时位')).toBeDefined();
    const r2b = assessJinsheng3([{ gan: '壬', zhi: '子' }, { gan: '壬', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '辛', zhi: '巳' }], '丁', '寅');
    expect(r2b.hits.find((h) => h.rank === '三奇时位')).toBeUndefined();
  });
  it('1.3 丙申子戊贵（丙日+支子/申+戊透）', () => {
    const r3 = assessJinsheng3([{ gan: '戊', zhi: '子' }, { gan: '甲', zhi: '申' }, { gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '寅' }], '丙', '申');
    expect(r3.hits.find((h) => h.rank === '丙申子戊贵')).toBeDefined();
    const r3b = assessJinsheng3([{ gan: '戊', zhi: '午' }, { gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '戌' }, { gan: '庚', zhi: '寅' }], '丙', '戌');
    expect(r3b.hits.find((h) => h.rank === '丙申子戊贵')).toBeUndefined();
  });
  it('1.4 辛羊兔乙富（辛日+支未/卯+乙透）', () => {
    const r4 = assessJinsheng3([{ gan: '乙', zhi: '未' }, { gan: '己', zhi: '卯' }, { gan: '辛', zhi: '丑' }, { gan: '丁', zhi: '酉' }], '辛', '卯');
    expect(r4.hits.find((h) => h.rank === '辛羊兔乙富')).toBeDefined();
    const r4b = assessJinsheng3([{ gan: '己', zhi: '未' }, { gan: '丁', zhi: '卯' }, { gan: '辛', zhi: '丑' }, { gan: '丁', zhi: '酉' }], '辛', '卯');
    expect(r4b.hits.find((h) => h.rank === '辛羊兔乙富')).toBeUndefined();
  });
  it('1.5 戊寅喜财（戊日+寅≥2+财透+火印不透）', () => {
    const r5 = assessJinsheng3([{ gan: '壬', zhi: '寅' }, { gan: '壬', zhi: '寅' }, { gan: '戊', zhi: '寅' }, { gan: '壬', zhi: '子' }], '戊', '寅');
    expect(r5.hits.find((h) => h.rank === '戊寅喜财')).toBeDefined();
    const r5b = assessJinsheng3([{ gan: '壬', zhi: '寅' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '戌' }, { gan: '壬', zhi: '子' }], '戊', '寅');
    expect(r5b.hits.find((h) => h.rank === '戊寅喜财')).toBeUndefined();
  });
  it('1.6 summary 措辞+接线（金声玉振赋前缀）', () => {
    const r = assessJinsheng3([{ gan: '己', zhi: '丑' }, { gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '午' }], '甲', '寅');
    expect(r.summary).toContain('金声玉振赋批三');
    expect(reportSrc).toContain('assessJinsheng3');
    expect(reportSrc).toContain('B2065 金声玉振赋批三');
  });
});
