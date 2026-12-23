/**
 * B2067 锁：金声玉振赋批四——5 判据 6 rank（三刑失合/空亡损妻/隔角兄弟/壬龙带刃/庚戌火煆/满路异香）
 * 教训：①三刑解刑口径含半合同局（亥未同属亥卯未局即解刑）——正例须避开一切合对；②空亡按旬首推算：戊戌日属甲午旬空辰巳不空戌——正例用戊辰日（甲子旬空戌亥）+时支戌。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessJinsheng4 } from '../../src/engine/bazi/bazi_jinsheng_4.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const ledger = readFileSync('docs/问题发现台账.md', 'utf-8');
const reportSrc = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B2067 金声玉振赋批四锁', () => {
  it('0.1 语证：引语逐字在语料', () => {
    expect(corpus).toContain('三刑失合破相伤躯');
    expect(corpus).toContain('空亡却损于妻子隔角难为乎兄弟');
    expect(corpus).toContain('壬骑龙背带刃者类乌获孟贲');
    expect(corpus).toContain('庚坐戌支火多者是邢侯雍子');
    expect(corpus).toContain('满路异香富而好礼');
  });
  it('0.2 台账 B2067 条目已登记', () => {
    expect(ledger).toContain('B2067（六百二十二');
  });
  it('1.1 三刑失合（丑戌未+申无合解；亥未同局解刑反例）', () => {
    const r1 = assessJinsheng4([{ gan: '癸', zhi: '丑' }, { gan: '甲', zhi: '戌' }, { gan: '戊', zhi: '未' }, { gan: '庚', zhi: '申' }], '戊', '戌');
    expect(r1.hits.find((h) => h.rank === '三刑失合')).toBeDefined();
    const r1b = assessJinsheng4([{ gan: '癸', zhi: '丑' }, { gan: '甲', zhi: '戌' }, { gan: '戊', zhi: '未' }, { gan: '辛', zhi: '亥' }], '戊', '戌');
    expect(r1b.hits.find((h) => h.rank === '三刑失合')).toBeUndefined();
  });
  it('1.2 空亡损妻（戊辰日甲子旬空戌亥+时支戌）', () => {
    const r2 = assessJinsheng4([{ gan: '壬', zhi: '申' }, { gan: '壬', zhi: '戌' }, { gan: '戊', zhi: '辰' }, { gan: '壬', zhi: '戌' }], '戊', '戌');
    expect(r2.hits.find((h) => h.rank === '空亡损妻')).toBeDefined();
    const r2b = assessJinsheng4([{ gan: '壬', zhi: '午' }, { gan: '丙', zhi: '午' }, { gan: '戊', zhi: '戌' }, { gan: '壬', zhi: '子' }], '戊', '午');
    expect(r2b.hits.find((h) => h.rank === '空亡损妻')).toBeUndefined();
  });
  it('1.3 隔角兄弟（丑寅并见）', () => {
    const r3 = assessJinsheng4([{ gan: '甲', zhi: '丑' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }], '戊', '辰');
    expect(r3.hits.find((h) => h.rank === '隔角兄弟')).toBeDefined();
  });
  it('1.4 壬龙带刃（壬日+辰≥2+刃支子）', () => {
    const r4 = assessJinsheng4([{ gan: '壬', zhi: '辰' }, { gan: '甲', zhi: '辰' }, { gan: '壬', zhi: '申' }, { gan: '庚', zhi: '子' }], '壬', '辰');
    expect(r4.hits.find((h) => h.rank === '壬龙带刃')).toBeDefined();
    const r4b = assessJinsheng4([{ gan: '壬', zhi: '辰' }, { gan: '甲', zhi: '辰' }, { gan: '壬', zhi: '申' }, { gan: '庚', zhi: '午' }], '壬', '辰');
    expect(r4b.hits.find((h) => h.rank === '壬龙带刃')).toBeUndefined();
  });
  it('1.5 庚戌火煆（庚日+日支戌+丙丁≥2）', () => {
    const r5 = assessJinsheng4([{ gan: '丙', zhi: '午' }, { gan: '丁', zhi: '亥' }, { gan: '庚', zhi: '戌' }, { gan: '己', zhi: '卯' }], '庚', '亥');
    expect(r5.hits.find((h) => h.rank === '庚戌火煆')).toBeDefined();
    const r5b = assessJinsheng4([{ gan: '丙', zhi: '午' }, { gan: '己', zhi: '亥' }, { gan: '庚', zhi: '戌' }, { gan: '己', zhi: '卯' }], '庚', '亥');
    expect(r5b.hits.find((h) => h.rank === '庚戌火煆')).toBeUndefined();
  });
  it('1.6 满路异香（原文例壬申辛亥己巳丙寅 4 干得贵）', () => {
    const r6 = assessJinsheng4([{ gan: '壬', zhi: '申' }, { gan: '辛', zhi: '亥' }, { gan: '己', zhi: '巳' }, { gan: '丙', zhi: '寅' }], '己', '亥');
    expect(r6.hits.find((h) => h.rank === '满路异香')).toBeDefined();
    const r6b = assessJinsheng4([{ gan: '壬', zhi: '午' }, { gan: '辛', zhi: '卯' }, { gan: '己', zhi: '巳' }, { gan: '丙', zhi: '寅' }], '己', '亥');
    expect(r6b.hits.find((h) => h.rank === '满路异香')).toBeUndefined();
  });
  it('1.7 summary 措辞+接线（金声玉振赋前缀）', () => {
    const r = assessJinsheng4([{ gan: '壬', zhi: '辰' }, { gan: '甲', zhi: '辰' }, { gan: '壬', zhi: '申' }, { gan: '庚', zhi: '子' }], '壬', '辰');
    expect(r.summary).toContain('金声玉振赋批四');
    expect(reportSrc).toContain('assessJinsheng4');
    expect(reportSrc).toContain('B2067 金声玉振赋批四');
  });
});
