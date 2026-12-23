/**
 * B1947 锁：喜忌总论续段第 17 批
 * 语证：①母子有终始之靠夫妻得生死相依（戊日坐辰生申月——土以金为子金养于辰少倚母自强土生申老得子有靠；丙日坐子月用酉金——辛金生子适夫家养身火至酉赖妻财活命贵用财官大怕刑冲）②双眼无瞳火土干癸水（癸属肾目之本——日干癸生火土月日时坐土塞源柱中木火耗不成从化多患目疾）③大肠有病丙丁尅损庚金（庚属大肠宜临水土嫌丙丁寅卯得局无制水土衰处便有此疾）。
 * 口径：母子有靠=土日+日支辰+月支申；夫妻相依=火日+日支子+月支酉；双眼无瞳=癸日+月支火土+日/时支土+木火耗干支；大肠有病=庚干在+丙丁透≥1+无壬癸透。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');
function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1947 喜忌总论续段第 17 批锁', () => {
  it('0.1 三条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').split(String.fromCharCode(13)).join('').split(String.fromCharCode(10)).join('').split(' ').join('');
    expect(flat).toContain('母子有终始之靠夫妻得生死相依');
    expect(flat).toContain('双眼无瞳火土');
    expect(flat).toContain('干癸水【癸木在');
    expect(flat).toContain('大肠有病丙丁尅损庚金');
    expect(flat).toContain('土以金为子金养于辰少倚母而自强土生于');
  });

  it('0.2 引用常量与 rank 在盘', () => {
    for (const q of ["Q_MUZI = '母子有终始之靠夫妻得生死相依'", "Q_SHUANGYAN = '双眼无瞳火土干癸水'", "Q_DACHANG = '大肠有病丙丁尅损庚金'"]) {
      expect(src).toContain(q);
    }
    for (const r of ["rank: '母子有靠'", "rank: '夫妻相依'", "rank: '双眼无瞳'", "rank: '大肠有病'"]) {
      expect(src).toContain(r);
    }
  });

  it('1.1 母子有靠正例：戊日坐辰+申月', () => {
    expect(ranksOf([{ gan: '壬', zhi: '子' }, { gan: '戊', zhi: '申' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }], '戊')).toContain('母子有靠');
  });

  it('1.2 母子有靠反例：日支戌非辰', () => {
    expect(ranksOf([{ gan: '壬', zhi: '子' }, { gan: '戊', zhi: '申' }, { gan: '戊', zhi: '戌' }, { gan: '庚', zhi: '申' }], '戊')).not.toContain('母子有靠');
  });

  it('2.1 夫妻相依正例：丙日坐子+酉月', () => {
    expect(ranksOf([{ gan: '辛', zhi: '卯' }, { gan: '丁', zhi: '酉' }, { gan: '丙', zhi: '子' }, { gan: '甲', zhi: '午' }], '丙')).toContain('夫妻相依');
  });

  it('2.2 夫妻相依反例：日支亥非子', () => {
    expect(ranksOf([{ gan: '辛', zhi: '卯' }, { gan: '丁', zhi: '酉' }, { gan: '丙', zhi: '亥' }, { gan: '甲', zhi: '午' }], '丙')).not.toContain('夫妻相依');
  });

  it('3.1 双眼无瞳正例：癸日+巳月+日支戌+年支寅木耗', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '戊', zhi: '巳' }, { gan: '癸', zhi: '戌' }, { gan: '壬', zhi: '戌' }], '癸')).toContain('双眼无瞳');
  });

  it('3.2 双眼无瞳反例：日支子非土（不塞源）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '戊', zhi: '巳' }, { gan: '癸', zhi: '子' }, { gan: '壬', zhi: '亥' }], '癸')).not.toContain('双眼无瞳');
  });

  it('4.1 大肠有病正例：庚干+丙透+无壬癸', () => {
    expect(ranksOf([{ gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '午' }, { gan: '庚', zhi: '辰' }, { gan: '戊', zhi: '寅' }], '甲')).toContain('大肠有病');
  });

  it('4.2 大肠有病反例：壬透有制', () => {
    expect(ranksOf([{ gan: '丙', zhi: '寅' }, { gan: '甲', zhi: '午' }, { gan: '庚', zhi: '辰' }, { gan: '壬', zhi: '申' }], '甲')).not.toContain('大肠有病');
  });

  it('5.1 summary 新 rank 在列+幂等烟测', () => {
    const p: Array<{ gan: string; zhi: string }> = [{ gan: '壬', zhi: '子' }, { gan: '戊', zhi: '申' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }];
    const r = assessXijiHouduan(p, '戊');
    expect(r.summary).toContain('母子有靠');
    expect(assessXijiHouduan(p, '戊')).toEqual(r);
  });
});
