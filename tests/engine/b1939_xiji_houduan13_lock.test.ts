/**
 * B1939 锁：喜忌总论续段第 13 批四条
 * 语证：①纯阳地户包阴兵权显赫（干支全阳暗拱阴二象相济）②独虎天门带木台阁清高（岁月寅+时亥+卯未木局，忌申冲）③学堂逢驿马山斗文章（日坐长生+驿马交驰+财煞贵人）④日主坐咸池江湖花酒（日支年局咸池；财官贵德同宫→咸池清奇）。
 * 口径：纯阳=四干全阳+四支全阳支；独虎=岁/月寅+时亥+卯未在+申不在；学堂=日支日干长生表+年局驿马在柱+财干或贵人支；咸池=日支=XIANCHI_1929[年支]。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');
function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1939 喜忌总论续段第 13 批锁', () => {
  it('0.1 四条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').split(String.fromCharCode(13)).join('').split(String.fromCharCode(10)).join('').split(' ').join('');
    expect(flat).toContain('纯阳地户包阴兵权显赫');
    expect(flat).toContain('独虎天门带木台阁清高');
    expect(flat).toContain('学堂逢驿马山斗文章');
    expect(flat).toContain('日主坐咸池江湖花酒');
  });

  it('0.2 引用常量与 rank 在盘', () => {
    for (const q of ["Q_CHUNYANG = '纯阳地户包阴兵权显赫'", "Q_DUHU = '独虎天门带木台阁清高'", "Q_XUEMA = '学堂逢驿马山斗文章'", "Q_XIANCHI = '日主坐咸池江湖花酒'"]) {
      expect(src).toContain(q);
    }
    for (const r of ["rank: '纯阳地户包阴'", "rank: '独虎天门'", "rank: '学堂逢驿马'", "rank: caiGuanTong1939 ? '咸池清奇' : '日主坐咸池'"]) {
      expect(src).toContain(r);
    }
  });

  it('1.1 纯阳地户包阴正例：干支全阳', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }], '戊')).toContain('纯阳地户包阴');
  });

  it('1.2 纯阳反例：时干癸阴', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '癸', zhi: '午' }], '戊')).not.toContain('纯阳地户包阴');
  });

  it('2.1 独虎天门正例：年寅+时亥+卯未+无申', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '己', zhi: '未' }, { gan: '癸', zhi: '亥' }], '己')).toContain('独虎天门');
  });

  it('2.2 独虎天门反例：申冲寅（刑冲尅破无用）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '申' }, { gan: '丁', zhi: '卯' }, { gan: '己', zhi: '未' }, { gan: '癸', zhi: '亥' }], '己')).not.toContain('独虎天门');
  });

  it('3.1 学堂逢驿马正例：己日坐酉长生+亥年驿马巳在柱+财壬透', () => {
    expect(ranksOf([{ gan: '壬', zhi: '亥' }, { gan: '辛', zhi: '巳' }, { gan: '己', zhi: '酉' }, { gan: '癸', zhi: '未' }], '己')).toContain('学堂逢驿马');
  });

  it('3.2 学堂反例：日支未非长生', () => {
    expect(ranksOf([{ gan: '壬', zhi: '亥' }, { gan: '辛', zhi: '巳' }, { gan: '己', zhi: '未' }, { gan: '癸', zhi: '酉' }], '己')).not.toContain('学堂逢驿马');
  });

  it('4.1 日主坐咸池正例：乙日坐子（亥年咸池）无财官透', () => {
    expect(ranksOf([{ gan: '癸', zhi: '亥' }, { gan: '癸', zhi: '丑' }, { gan: '乙', zhi: '子' }, { gan: '丁', zhi: '卯' }], '乙')).toContain('日主坐咸池');
  });

  it('4.2 咸池清奇正例：乙日坐子+财己官庚透', () => {
    expect(ranksOf([{ gan: '辛', zhi: '亥' }, { gan: '己', zhi: '丑' }, { gan: '乙', zhi: '子' }, { gan: '庚', zhi: '辰' }], '乙')).toContain('咸池清奇');
  });

  it('5.1 summary 新 rank 在列', () => {
    const r = assessXijiHouduan([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }], '戊');
    expect(r.summary).toContain('纯阳地户包阴');
  });

  it('5.2 幂等烟测', () => {
    const p: Array<{ gan: string; zhi: string }> = [{ gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '卯' }, { gan: '己', zhi: '未' }, { gan: '癸', zhi: '亥' }];
    expect(assessXijiHouduan(p, '己')).toEqual(assessXijiHouduan(p, '己'));
  });
});
