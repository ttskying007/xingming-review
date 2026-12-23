/**
 * B2307 锁：渊海子平《五行元理消息赋》批一语证实装
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYuanliXiaoxi } from '../../src/engine/bazi/bazi_yuanli_xiaoxi';

describe('B2307 元理消息赋批一', () => {
  it('r1 身杀两停', () => {
    // 甲日杀=庚：两庚透（辰无庚藏）
    const hit = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '庚', zhi: '午' }, { gan: '庚', zhi: '辰' }, { gan: '甲', zhi: '子' }, { gan: '丁', zhi: '卯' }] })
      .find((n) => n.verse === '身杀两停');
    expect(hit?.quote).toBe('平生为富为贵，身杀两停');
  });
  it('r2 用财不用官+官因财旺', () => {
    const d = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '戊', zhi: '辰' }, { gan: '己', zhi: '丑' }, { gan: '甲', zhi: '子' }, { gan: '丁', zhi: '卯' }] });
    // 辰丑藏戊=财，官杀须不透：辛庚无 → 用财不用官
    expect(d.find((n) => n.verse === '用财不用官')?.quote).toBe('大贵者，用财而不用官');
    const d2 = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '辛', zhi: '巳' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '子' }, { gan: '丁', zhi: '卯' }] });
    expect(d2.find((n) => n.verse === '官因财旺')?.quote).toBe('官因财旺');
  });
  it('r3 用杀不用印+杀显无制', () => {
    const d = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '庚', zhi: '申' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '子' }, { gan: '戊', zhi: '辰' }] });
    expect(d.find((n) => n.verse === '用杀不用印')?.quote).toBe('当权者，用杀而不用印');
    expect(d.find((n) => n.verse === '杀显无制')?.quote).toBe('天干杀显，无制者贱');
  });
  it('r4 印赖杀生', () => {
    // 癸印透+庚杀透
    const hit = assessYuanliXiaoxi({ wsTotal: 45, dayGan: '甲',
      pillars: [{ gan: '庚', zhi: '申' }, { gan: '癸', zhi: '亥' }, { gan: '甲', zhi: '子' }, { gan: '丁', zhi: '卯' }] })
      .find((n) => n.verse === '印赖杀生');
    expect(hit?.quote).toBe('印赖杀生');
  });
  it('r5 食先杀后', () => {
    // 丙=甲食神居年，庚=杀居时
    const hit = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '丙', zhi: '子' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '午' }] })
      .find((n) => n.verse === '食先杀后');
    expect(hit?.quote).toBe('食居先，杀居后，功名两全');
  });
  it('r6 晦火无光+水泛木浮', () => {
    const d = assessYuanliXiaoxi({ wsTotal: 40, dayGan: '丙',
      pillars: [{ gan: '戊', zhi: '戌' }, { gan: '己', zhi: '丑' }, { gan: '丙', zhi: '戌' }, { gan: '戊', zhi: '辰' }] });
    expect(d.find((n) => n.verse === '晦火无光')?.quote).toBe('晦火无光于稼穡（戊己）');
    const d2 = assessYuanliXiaoxi({ wsTotal: 40, dayGan: '甲',
      pillars: [{ gan: '壬', zhi: '子' }, { gan: '癸', zhi: '亥' }, { gan: '甲', zhi: '子' }, { gan: '壬', zhi: '申' }] });
    expect(d2.find((n) => n.verse === '水泛木浮')?.quote).toBe('水泛木浮者，活木');
  });
  it('r7 土重金埋+水土混杂+金水好色', () => {
    const d = assessYuanliXiaoxi({ wsTotal: 40, dayGan: '庚',
      pillars: [{ gan: '戊', zhi: '戌' }, { gan: '己', zhi: '丑' }, { gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '戌' }] });
    expect(d.find((n) => n.verse === '土重金埋')?.quote).toBe('土重金埋者，阳金（庚）');
    const d2 = assessYuanliXiaoxi({ wsTotal: 45, dayGan: '壬',
      pillars: [{ gan: '壬', zhi: '子' }, { gan: '戊', zhi: '辰' }, { gan: '壬', zhi: '申' }, { gan: '戊', zhi: '戌' }] });
    expect(d2.find((n) => n.verse === '水土混杂')?.quote).toBe('水土混杂必多愚');
    const d3 = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '辛', zhi: '亥' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '申' }, { gan: '癸', zhi: '酉' }] });
    expect(d3.find((n) => n.verse === '金水好色')?.quote).toBe('金水聪明而好色');
  });
  it('r8 辰戌併冲+三戌冲辰+子卯刑', () => {
    const d = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '戊', zhi: '戌' }, { gan: '壬', zhi: '戌' }, { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' }] });
    expect(d.find((n) => n.verse === '辰戌併冲')?.quote).toBe('辰戌剋制併冲，必犯刑名');
    const d2 = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '戊', zhi: '戌' }, { gan: '壬', zhi: '戌' }, { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '戌' }] });
    expect(d2.find((n) => n.verse === '三戌冲辰')?.quote).toBe('三戌冲辰祸不浅');
    const d3 = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '丁', zhi: '卯' }, { gan: '癸', zhi: '子' }, { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' }] });
    expect(d3.find((n) => n.verse === '子卯刑')?.quote).toBe('子卯相刑门户，全无礼德');
  });
  it('r9 伤官无财+食制杀逢枭', () => {
    // 甲日伤官=丁透；全盘无财（子卯辰藏干无戊己）
    const d = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '丁', zhi: '卯' }, { gan: '丁', zhi: '卯' }, { gan: '甲', zhi: '子' }, { gan: '丁', zhi: '卯' }] });
    expect(d.find((n) => n.verse === '伤官无财')?.quote).toBe('伤官无财可恃，虽巧必贫');
    // 丙食神透+庚杀透+壬偏印透
    const d2 = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '丙', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '甲', zhi: '申' }, { gan: '壬', zhi: '申' }] });
    expect(d2.find((n) => n.verse === '食制杀逢枭')?.quote).toBe('食神制杀逢梟，不贫则夭');
  });
  it('r10 两干不杂+四正全备+接线台账', () => {
    const d = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '甲', zhi: '子' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '辰' }, { gan: '乙', zhi: '丑' }] });
    expect(d.find((n) => n.verse === '两干不杂')?.quote).toBe('两干不杂利名齐');
    const d2 = assessYuanliXiaoxi({ wsTotal: 50, dayGan: '甲',
      pillars: [{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '午' }, { gan: '甲', zhi: '卯' }, { gan: '丁', zhi: '酉' }] });
    expect(d2.find((n) => n.verse === '四正全备')?.quote).toBe('子午卯酉全备，酒色昏迷');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessYuanliXiaoxi');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2307（八百六十二');
  });
});
