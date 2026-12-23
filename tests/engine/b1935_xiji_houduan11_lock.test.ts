/**
 * B1935 锁：喜忌总论续段第 11 批四条
 * 语证：①用拙而运扶枯鳞济水 ②柔弱偏枯小人之象刚健中正君子之风 ③过于寒薄和暖处终难奋发过于燥烈水激处反有凶灾 ④过于执实事难显豁过于清冷思有凄凉。
 * 口径：力悭=扶身印比≤1 且通根≤1；寒薄=纯阴+亥子丑月+通根0；燥烈=火干≥3+巳午未月；执实=官杀透无财；清冷=庚辛日+冬月+柱纯金水。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');
function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1935 喜忌总论续段第 11 批锁', () => {
  it('0.1 四条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').replace(/\n/g, '').replace(/ /g, '');
    expect(flat).toContain('用拙而运扶枯鳞济水用强而运拙曲港行舟');
    expect(flat).toContain('柔弱偏枯小人之象刚健中正君子之风');
    expect(flat).toContain('过于寒薄和暖处终难奋发过于燥烈水激处反有凶灾');
    expect(flat).toContain('过于执实事难显豁过于清冷思有凄凉');
  });

  it('0.2 引用常量与 rank 在盘', () => {
    for (const q of ["Q_YONGZHUO = '用拙而运扶枯鳞济水用强而运拙曲港行舟'", "Q_ROUruo = '柔弱偏枯小人之象刚健中正君子之风'", "Q_HANBAO = '过于寒薄和暖处终难奋发过于燥烈水激处反有凶灾'", "Q_ZHISHI = '过于执实事难显豁过于清冷思有凄凉'"]) {
      expect(src).toContain(q);
    }
    for (const r of ["rank: '用拙运扶'", "rank: '柔弱偏枯'", "rank: '刚健中正'", "rank: hanBo ? '过于寒薄' : '过于燥烈'", "rank: qingLeng ? '过于清冷' : '过于执实'"]) {
      expect(src).toContain(r);
    }
  });

  it('1.1 用拙运扶正例：扶身印比0+通根0（戊日子申卯酉）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '壬', zhi: '申' }, { gan: '戊', zhi: '卯' }, { gan: '庚', zhi: '酉' }], '戊')).toContain('用拙运扶');
  });

  it('1.2 用拙运扶反例：双印扶身（丙丁齐透）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '辰' }, { gan: '戊', zhi: '申' }, { gan: '丁', zhi: '酉' }], '戊')).not.toContain('用拙运扶');
  });

  it('2.1 柔弱偏枯正例：干支全阴', () => {
    expect(ranksOf([{ gan: '乙', zhi: '丑' }, { gan: '丁', zhi: '卯' }, { gan: '己', zhi: '巳' }, { gan: '辛', zhi: '未' }], '己')).toContain('柔弱偏枯');
  });

  it('2.2 刚健中正正例：阳干≥3+有阴干+无冲刑', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '丑' }, { gan: '戊', zhi: '寅' }, { gan: '辛', zhi: '卯' }], '戊')).toContain('刚健中正');
  });

  it('3.1 过于寒薄正例：纯阴+子月+通根0', () => {
    expect(ranksOf([{ gan: '乙', zhi: '丑' }, { gan: '丁', zhi: '子' }, { gan: '己', zhi: '卯' }, { gan: '辛', zhi: '未' }], '己')).toContain('过于寒薄');
  });

  it('3.2 过于燥烈正例：火干4+未月', () => {
    expect(ranksOf([{ gan: '丙', zhi: '巳' }, { gan: '丁', zhi: '午' }, { gan: '丙', zhi: '寅' }, { gan: '丁', zhi: '未' }], '丙')).toContain('过于燥烈');
  });

  it('4.1 过于执实正例：官杀乙甲透无财干（戊日）', () => {
    expect(ranksOf([{ gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '申' }], '戊')).toContain('过于执实');
  });

  it('4.2 过于清冷正例：辛日+亥子丑+柱纯金水', () => {
    expect(ranksOf([{ gan: '庚', zhi: '子' }, { gan: '壬', zhi: '亥' }, { gan: '辛', zhi: '丑' }, { gan: '癸', zhi: '申' }], '辛')).toContain('过于清冷');
  });

  it('5.1 summary 新 rank 在列', () => {
    const r = assessXijiHouduan([{ gan: '乙', zhi: '丑' }, { gan: '丁', zhi: '子' }, { gan: '己', zhi: '卯' }, { gan: '辛', zhi: '未' }], '己');
    expect(r.summary).toContain('过于寒薄');
    expect(r.summary).toContain('用拙运扶');
  });

  it('5.2 幂等烟测', () => {
    const p: Array<{ gan: string; zhi: string }> = [{ gan: '庚', zhi: '子' }, { gan: '壬', zhi: '亥' }, { gan: '辛', zhi: '丑' }, { gan: '癸', zhi: '申' }];
    expect(assessXijiHouduan(p, '辛')).toEqual(assessXijiHouduan(p, '辛'));
  });
});
