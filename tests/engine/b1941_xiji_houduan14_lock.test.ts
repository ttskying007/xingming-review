/**
 * B1941 锁：喜忌总论续段第 14 批
 * 语证：①福满须防有祸凶多未必无祯（用印生身：官煞转生印旺不遇财伤食神泄气为贵，生扶太过福满生祸；局多官煞有制伏否极泰来）②马头带箭生于秦而死于楚马后加鞭朝乎北而暮乎南（驿马在日时：马前刑冲=带箭断缰；带合=聨缰聚大财福）。
 * 口径：福满=印透+官煞透≥1+无财干；凶多=官煞≥2+印透；带箭=年局驿马在日/时+马冲支在柱；加鞭=驿马在日/时+马六合支在柱+冲支不在。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');
function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1941 喜忌总论续段第 14 批锁', () => {
  it('0.1 两条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').split(String.fromCharCode(13)).join('').split(String.fromCharCode(10)).join('').split(' ').join('');
    expect(flat).toContain('福满须防有祸凶多未必无祯');
    expect(flat).toContain('马头带箭生于秦而死于楚马后加鞭朝乎北而暮乎南');
  });

  it('0.2 引用常量与 rank 在盘', () => {
    for (const q of ["Q_FUMAN = '福满须防有祸凶多未必无祯'", "Q_MAJIAN = '马头带箭生于秦而死于楚马后加鞭朝乎北而暮乎南'"]) {
      expect(src).toContain(q);
    }
    for (const r of ["rank: '福满须防有祸'", "rank: '凶多未必无祯'", "rank: '马头带箭'", "rank: '马后加鞭'"]) {
      expect(src).toContain(r);
    }
  });

  it('1.1 福满正例：戊日印丙+官甲乙+无财', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '乙', zhi: '午' }], '戊')).toContain('福满须防有祸');
  });

  it('1.2 福满反例：财壬透（财伤印）', () => {
    expect(ranksOf([{ gan: '壬', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '乙', zhi: '午' }], '戊')).not.toContain('福满须防有祸');
  });

  it('2.1 凶多未必无祯正例：官煞甲乙2位+印丙透', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '乙', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '丙', zhi: '午' }], '戊')).toContain('凶多未必无祯');
  });

  it('3.1 马头带箭正例：年寅马申在日+冲寅在柱', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '申' }, { gan: '庚', zhi: '午' }], '戊')).toContain('马头带箭');
  });

  it('3.2 马头带箭正例2：年申马寅在时+冲申在柱', () => {
    expect(ranksOf([{ gan: '甲', zhi: '申' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '寅' }], '戊')).toContain('马头带箭');
  });

  it('4.1 马后加鞭正例：年辰马寅在日+六合亥在+冲申不在', () => {
    expect(ranksOf([{ gan: '壬', zhi: '辰' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '寅' }, { gan: '庚', zhi: '亥' }], '戊')).toContain('马后加鞭');
  });

  it('4.2 马后加鞭反例：冲支申在柱（降级带箭）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '申' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '寅' }, { gan: '庚', zhi: '亥' }], '戊')).not.toContain('马后加鞭');
  });

  it('5.1 summary 新 rank 在列', () => {
    const r = assessXijiHouduan([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '戊', zhi: '辰' }, { gan: '乙', zhi: '午' }], '戊');
    expect(r.summary).toContain('福满须防有祸');
  });

  it('5.2 幂等烟测', () => {
    const p: Array<{ gan: string; zhi: string }> = [{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '申' }, { gan: '庚', zhi: '午' }];
    expect(assessXijiHouduan(p, '戊')).toEqual(assessXijiHouduan(p, '戊'));
  });
});
