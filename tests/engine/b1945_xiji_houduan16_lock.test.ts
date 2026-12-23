/**
 * B1945 锁：喜忌总论续段第 16 批
 * 语证：①脱此辈忌见此辈化斯神喜见斯神（甲己化土脱木气从妻家；比刃争合我财不能相成反有离间——不成名卿巨公则为孤儿异姓；乙庚/丁壬/丙辛/戊癸同理喜化神旺）②驿马无缰南北东西之客（无缰马无合也必主飘零）③桃花带煞娼优隶卒之徒（日时上见忌刑合有情尤忌五煞同处）。
 * 口径：从化成真=五合+化神支藏+化神透+无比肩；从化带忌=五合+化神支藏+比肩（位非日干，B1945 bug 修正）；驿马无缰=马在柱+六合马位不在；桃花带煞=日/时支咸池+煞干透。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');
function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1945 喜忌总论续段第 16 批锁', () => {
  it('0.1 三条语证原文逐字在盘', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').split(String.fromCharCode(13)).join('').split(String.fromCharCode(10)).join('').split(' ').join('');
    expect(flat).toContain('脱此辈忌见此辈化斯神喜见斯神');
    expect(flat).toContain('驿马无缰南北东西之客');
    expect(flat).toContain('桃花带煞娼优隶卒之徒');
    expect(flat).toContain('甲巳不能相成反有离间之恨');
  });

  it('0.2 引用常量与 rank 在盘', () => {
    for (const q of ["Q_CONGHUA = '脱此辈忌见此辈化斯神喜见斯神'", "Q_YIMA_WUJ = '驿马无缰南北东西之客'", "Q_TAOHUA_SHA = '桃花带煞娼优隶卒之徒'"]) {
      expect(src).toContain(q);
    }
    for (const r of ["rank: '从化成真'", "rank: '从化带忌'", "rank: '驿马无缰'", "rank: '桃花带煞'"]) {
      expect(src).toContain(r);
    }
  });

  it('1.1 从化成真正例：甲日己透+辰戌藏土+戊透+无比肩', () => {
    expect(ranksOf([{ gan: '己', zhi: '丑' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '卯' }], '甲')).toContain('从化成真');
  });

  it('1.2 从化成真反例：化神透只靠伙伴己本身（无独立土干戊/土支透干）', () => {
    expect(ranksOf([{ gan: '己', zhi: '子' }, { gan: '丙', zhi: '卯' }, { gan: '甲', zhi: '午' }, { gan: '丙', zhi: '卯' }], '甲')).not.toContain('从化成真');
  });

  it('2.1 从化带忌正例：甲透2位比肩争合', () => {
    expect(ranksOf([{ gan: '己', zhi: '丑' }, { gan: '甲', zhi: '辰' }, { gan: '甲', zhi: '戌' }, { gan: '戊', zhi: '子' }], '甲')).toContain('从化带忌');
  });

  it('2.2 从化带忌反例：无比肩（位非日干判定）', () => {
    expect(ranksOf([{ gan: '己', zhi: '丑' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '卯' }], '甲')).not.toContain('从化带忌');
  });

  it('3.1 驿马无缰正例：辰年马寅在时+亥不在', () => {
    expect(ranksOf([{ gan: '戊', zhi: '辰' }, { gan: '壬', zhi: '戌' }, { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '寅' }], '甲')).toContain('驿马无缰');
  });

  it('3.2 驿马无缰反例：马不在柱', () => {
    expect(ranksOf([{ gan: '戊', zhi: '辰' }, { gan: '壬', zhi: '戌' }, { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '子' }], '甲')).not.toContain('驿马无缰');
  });

  it('4.1 桃花带煞正例：辰年桃花酉在日支+庚煞透', () => {
    expect(ranksOf([{ gan: '戊', zhi: '辰' }, { gan: '壬', zhi: '戌' }, { gan: '甲', zhi: '酉' }, { gan: '庚', zhi: '午' }], '甲')).toContain('桃花带煞');
  });

  it('4.2 桃花带煞反例：亥年桃花子在支无于（日申/时午非桃花）', () => {
    expect(ranksOf([{ gan: '戊', zhi: '亥' }, { gan: '壬', zhi: '戌' }, { gan: '甲', zhi: '申' }, { gan: '庚', zhi: '午' }], '甲')).not.toContain('桃花带煞');
  });

  it('5.1 summary 新 rank 在列+幂等烟测', () => {
    const p: Array<{ gan: string; zhi: string }> = [{ gan: '己', zhi: '丑' }, { gan: '戊', zhi: '辰' }, { gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '卯' }];
    const r = assessXijiHouduan(p, '甲');
    expect(r.summary).toContain('从化成真');
    expect(assessXijiHouduan(p, '甲')).toEqual(r);
  });
});
