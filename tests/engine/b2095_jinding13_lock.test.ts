/**
 * B2095 锁：金鼎神秘赋批十三——4 rank（日时冲马/马前劫财/偏财坐马/木浮坎宫）
 * 教训：①驿马以日支三合局定（申子辰→寅）；②劫财=同我异性；③偏财坐马根判含生我支（子水生甲木）；④反例共振命中合法（r2b 偏财坐马共振不碍马前劫财不中）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinding13 } from '../../src/engine/bazi/bazi_jinding_13.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2095 金鼎神秘赋批十三锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('再防商贾其命何慿日时并临子午');
    expect(corpus).toContain('三元都值寅申');
    expect(corpus).toContain('马前无辔劫上逢财');
    expect(corpus).toContain('偏财身旺复行财运');
    expect(corpus).toContain('六合会财更坐马乡');
    expect(corpus).toContain('甲乙居坎犯壬癸');
    expect(corpus).toContain('专论财之旺不旺');
  });
  it('0.2 台账 B2095 条目已登记', () => {
    expect(ledger).toContain('B2095（六百五十');
  });
  it('1.1 日时冲马（子午/寅申对冲双临；同支反例）', () => {
    const r1 = assessJinding13([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '午' }, { gan: '庚', zhi: '子' }], '戊', '寅');
    expect(r1.hits.find((h) => h.rank === '日时冲马')).toBeDefined();
    const r1b = assessJinding13([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '午' }, { gan: '戊', zhi: '午' }], '戊', '寅');
    expect(r1b.hits.find((h) => h.rank === '日时冲马')).toBeUndefined();
  });
  it('1.2 马前劫财（马+劫+财；去劫财反例）', () => {
    const r2 = assessJinding13([{ gan: '甲', zhi: '寅' }, { gan: '壬', zhi: '申' }, { gan: '庚', zhi: '子' }, { gan: '辛', zhi: '丑' }], '庚', '申');
    expect(r2.hits.find((h) => h.rank === '马前劫财')).toBeDefined();
    const r2b = assessJinding13([{ gan: '甲', zhi: '寅' }, { gan: '壬', zhi: '申' }, { gan: '庚', zhi: '子' }, { gan: '己', zhi: '丑' }], '庚', '申');
    expect(r2b.hits.find((h) => h.rank === '马前劫财')).toBeUndefined();
  });
  it('1.3 偏财坐马（偏财透+根+马；无根反例）', () => {
    const r3 = assessJinding13([{ gan: '戊', zhi: '子' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '寅' }, { gan: '戊', zhi: '申' }], '甲', '子');
    expect(r3.hits.find((h) => h.rank === '偏财坐马')).toBeDefined();
    const r3b = assessJinding13([{ gan: '戊', zhi: '戌' }, { gan: '壬', zhi: '戌' }, { gan: '甲', zhi: '午' }, { gan: '戊', zhi: '申' }], '甲', '戌');
    expect(r3b.hits.find((h) => h.rank === '偏财坐马')).toBeUndefined();
  });
  it('1.4 木浮坎宫（木日+亥子支+水干透；无水干反例）', () => {
    const r4 = assessJinding13([{ gan: '壬', zhi: '子' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '寅' }, { gan: '甲', zhi: '子' }], '甲', '子');
    expect(r4.hits.find((h) => h.rank === '木浮坎宫')).toBeDefined();
    const r4b = assessJinding13([{ gan: '庚', zhi: '子' }, { gan: '丁', zhi: '丑' }, { gan: '甲', zhi: '寅' }, { gan: '甲', zhi: '子' }], '甲', '丑');
    expect(r4b.hits.find((h) => h.rank === '木浮坎宫')).toBeUndefined();
  });
  it('1.5 summary 措辞+接线（金鼎神秘赋前缀）', () => {
    const r = assessJinding13([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '午' }, { gan: '庚', zhi: '子' }], '戊', '寅');
    expect(r.summary).toContain('金鼎神秘赋批十三');
    expect(reportSrc).toContain('assessJinding13');
    expect(reportSrc).toContain('B2095 金鼎神秘赋批十三');
  });
});
