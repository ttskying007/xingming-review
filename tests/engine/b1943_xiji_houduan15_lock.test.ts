/**
 * B1943 锁：喜忌总论续段第 15 批
 * 语证：①性灵形寝多因浊里流清貌俊心葢是清中涵浊（用神错乱刑冲中有暗藏孤清→性情颖悟；清奇特立中暗藏有伤→貌美失学）②一将当关羣邪自服（贵重之神透出制煞为权：甲乙用丙食制庚/壬癸用庚辛印化戊己）③众凶尅主只力难胜（煞重身轻无食制无印化决主夭疾）。
 * 口径：性灵=干冲对≥2+支藏印；涵浊=干冲对=0+支藏煞；当关=煞透≥1+食神透；众凶=煞透≥2+无食神无印。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');
function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1943 喜忌总论续段第 15 批锁', () => {
  it('0.1 三条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').split(String.fromCharCode(13)).join('').split(String.fromCharCode(10)).join('').split(' ').join('');
    expect(flat).toContain('性灵形寝多因浊里流清貌俊心');
    expect(flat).toContain('葢是清中涵浊');
    expect(flat).toContain('一将当关羣邪自服');
    expect(flat).toContain('众凶尅主只力难胜');
  });

  it('0.2 引用常量与 rank 在盘', () => {
    for (const q of ["Q_XINGQING = '性灵形寝多因浊里流清貌俊心葢是清中涵浊'", "Q_YIJIANG = '一将当关羣邪自服'", "Q_ZHONGXIONG = '众凶尅主只力难胜'"]) {
      expect(src).toContain(q);
    }
    for (const r of ["rank: '性灵形寝'", "rank: '清中涵浊'", "rank: '一将当关'", "rank: '众凶尅主'"]) {
      expect(src).toContain(r);
    }
  });

  it('1.1 性灵形寝正例：干冲甲庚+藏印寅午（火）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '寅' }, { gan: '甲', zhi: '戌' }], '戊')).toContain('性灵形寝');
  });

  it('1.2 性灵形寝反例：干冲但全柱无藏印（丑酉子亥无火）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '丑' }, { gan: '庚', zhi: '酉' }, { gan: '戊', zhi: '子' }, { gan: '甲', zhi: '亥' }], '戊')).not.toContain('性灵形寝');
  });

  it('2.1 清中涵浊正例：干无冲+寅藏甲煞', () => {
    expect(ranksOf([{ gan: '丙', zhi: '子' }, { gan: '丁', zhi: '丑' }, { gan: '戊', zhi: '寅' }, { gan: '己', zhi: '卯' }], '戊')).toContain('清中涵浊');
  });

  it('2.2 清中涵浊反例：干有冲（甲庚对）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '寅' }, { gan: '甲', zhi: '戌' }], '戊')).not.toContain('清中涵浊');
  });

  it('3.1 一将当关正例：戊日煞甲透+食神壬透', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '寅' }], '戊')).toContain('一将当关');
  });

  it('4.1 众凶尅主正例：甲乙2煞透+无食神无印', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '乙', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '戊', zhi: '戌' }], '戊')).toContain('众凶尅主');
  });

  it('4.2 众凶尅主反例：食神壬透有救（降一将当关）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '乙', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '壬', zhi: '申' }], '戊')).not.toContain('众凶尅主');
  });

  it('5.1 summary 新 rank 在列', () => {
    const r = assessXijiHouduan([{ gan: '甲', zhi: '子' }, { gan: '庚', zhi: '午' }, { gan: '戊', zhi: '寅' }, { gan: '甲', zhi: '戌' }], '戊');
    expect(r.summary).toContain('一将当关');
  });

  it('5.2 幂等烟测', () => {
    const p: Array<{ gan: string; zhi: string }> = [{ gan: '甲', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '寅' }];
    expect(assessXijiHouduan(p, '戊')).toEqual(assessXijiHouduan(p, '戊'));
  });
});
