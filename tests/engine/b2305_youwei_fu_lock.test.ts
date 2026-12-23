/**
 * B2305 锁：渊海子平《幽微赋》批一语证实装
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessYouweiFu } from '../../src/engine/bazi/bazi_youwei_fu';

describe('B2305 幽微赋批一', () => {
  it('r1 偏财空印旺', () => {
    // 甲辰日旬空寅卯；偏财=戊(甲之偏财)坐卯落空亡；印癸/壬≥3。
    const hit = assessYouweiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '戊', zhi: '卯' }, { gan: '癸', zhi: '亥' },
        { gan: '甲', zhi: '辰' }, { gan: '癸', zhi: '亥' },
      ] }).find((n) => n.verse === '偏财空印旺');
    expect(hit?.quote).toBe('随母从夫，偏财空而印旺');
  });
  it('r2 偏财死绝+偏财逢败+父临库', () => {
    // 戊=甲偏财；戊坐午(戊长生在寅: 寅卯辰巳午=长生沐浴冠带临官帝旺→午为帝旺)不行。
    // 偏财戊坐子: 戊长生寅顺行→子为胎? 寅0卯1辰2巳3午4未5申6酉7戌8亥9子10丑11: 胎=10. 死=8? stages: 长生沐浴冠带临官帝旺衰病死墓绝胎养: 死=7→酉, 绝=9→亥, 沐浴=1→卯, 墓库=8→戌.
    const d = assessYouweiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '戊', zhi: '酉' }, { gan: '戊', zhi: '卯' },
        { gan: '甲', zhi: '辰' }, { gan: '戊', zhi: '戌' },
      ] });
    expect(d.find((n) => n.verse === '偏财死绝')?.quote).toBe('早岁父亡，偏财临死绝杀宫');
    expect(d.find((n) => n.verse === '偏财逢败')?.quote).toBe('偏财逢败，父主风流');
    expect(d.find((n) => n.verse === '父临库')?.quote).toBe('父临库，父当先死');
  });
  it('r3 财多印死', () => {
    // 财=戊己≥3(年干戊+藏干)，印癸透坐死绝：癸长生卯逆行→卯0寅1丑2子3亥4戌5酉6申7未8: 死=7→申。
    const hit = assessYouweiFu({ wsTotal: 45, dayGan: '甲',
      pillars: [
        { gan: '戊', zhi: '戌' }, { gan: '己', zhi: '未' },
        { gan: '甲', zhi: '辰' }, { gan: '癸', zhi: '申' },
      ] }).find((n) => n.verse === '财多印死');
    expect(hit?.quote).toBe('幼岁母离，只为财多印死');
  });
  it('r4 比肩多', () => {
    const hit = assessYouweiFu({ wsTotal: 55, dayGan: '甲',
      pillars: [
        { gan: '甲', zhi: '亥' }, { gan: '甲', zhi: '戌' },
        { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' },
      ] }).find((n) => n.verse === '比肩多');
    expect(hit?.quote).toBe('比肩多，而兄弟无情');
  });
  it('r5 阳刃损妻宫', () => {
    // 甲刃=卯；日支辰被戌冲
    const hit = assessYouweiFu({ wsTotal: 55, dayGan: '甲',
      pillars: [
        { gan: '甲', zhi: '戌' }, { gan: '丁', zhi: '卯' },
        { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '卯' },
      ] }).find((n) => n.verse === '阳刃损妻宫');
    expect(hit?.quote).toBe('阳刃多，而妻宫有损');
  });
  it('r6 官逢死气+印綬逢生', () => {
    // 辛=甲正官；辛长生子逆行→死=7? 子0亥1戌2酉3申4未5午6巳7: 死=巳。
    const d = assessYouweiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '辛', zhi: '巳' }, { gan: '癸', zhi: '卯' },
        { gan: '甲', zhi: '子' }, { gan: '辛', zhi: '卯' },
      ] });
    expect(d.find((n) => n.verse === '官逢死气')?.quote).toBe('官逢死气之方，子招难得');
  });
  it('r7 伤官太盛', () => {
    const hit = assessYouweiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '丁', zhi: '巳' }, { gan: '丁', zhi: '巳' },
        { gan: '甲', zhi: '辰' }, { gan: '丁', zhi: '未' },
      ] }).find((n) => n.verse === '伤官太盛');
    expect(hit?.quote).toBe('若见伤官太盛，子亦难留');
  });
  it('r8 偏官归禄+比肩逢禄+官临禄旺', () => {
    // 庚=甲七杀坐申(庚禄)；甲比肩坐寅(甲禄)；辛=正官坐酉(辛禄)
    const d = assessYouweiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '甲', zhi: '寅' }, { gan: '辛', zhi: '酉' },
        { gan: '甲', zhi: '辰' }, { gan: '庚', zhi: '申' },
      ] });
    expect(d.find((n) => n.verse === '偏官归禄')?.quote).toBe('偏官归禄，父必崢嶸');
    expect(d.find((n) => n.verse === '官临禄旺')?.quote).toBe('官星临禄旺之乡，子当荣显');
    expect(d.find((n) => n.verse === '比肩逢禄')?.quote).toBe('比肩逢禄，兄弟名高');
  });
  it('r9 印旺子稀+官旺女多+食神旺+妻入墓', () => {
    const d = assessYouweiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '癸', zhi: '丑' }, { gan: '辛', zhi: '丑' },
        { gan: '甲', zhi: '戌' }, { gan: '己', zhi: '巳' },
      ] });
    expect(d.find((n) => n.verse === '印旺子稀')?.quote).toBe('印綬旺，而子少息稀');
    expect(d.find((n) => n.verse === '官旺女多')?.quote).toBe('正官旺，而女多男少');
    const d2 = assessYouweiFu({ wsTotal: 50, dayGan: '甲',
      pillars: [
        { gan: '丙', zhi: '午' }, { gan: '丙', zhi: '寅' },
        { gan: '甲', zhi: '戌' }, { gan: '己', zhi: '丑' },
      ] });
    expect(d2.find((n) => n.verse === '食神旺')?.quote).toBe('食神旺，老寿而高');
    expect(d2.find((n) => n.verse === '妻入墓')?.quote).toBe('妻入墓，不得妻财');
  });
  it('r10 水火相战+甲衰金旺+接线+台账', () => {
    const d = assessYouweiFu({ wsTotal: 40, dayGan: '甲',
      pillars: [
        { gan: '壬', zhi: '午' }, { gan: '丙', zhi: '午' },
        { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '酉' },
      ] });
    expect(d.find((n) => n.verse === '水火相战')?.quote).toBe('日主弱，水火相战，而招是非');
    expect(d.find((n) => n.verse === '甲衰金旺')?.quote).toBe('甲木衰，逢金旺，而无仁无义');
    const rep = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(rep).toContain('assessYouweiFu');
    expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2305（八百六十');
  });
});
