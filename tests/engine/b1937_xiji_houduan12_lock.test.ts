/**
 * B1937 锁：喜忌总论续段第 12 批四条
 * 语证：①天地包藏神得用显豁胸襟（亥天申地拱起兼贵气不落空亡/申亥包酉戌看天干有用）②风雷激烈贵无飞姓字（巳风门卯雷门虚拱+贵人岁运冲起）③贼地成家贼乱家亡身必丧（月支五阴+岁日争合+时支乘机合）④过于有情志无远达（财支乘合+外无财官印绶动心）。
 * 口径：夹拱=未酉夹申/戌子夹亥（虚支全柱不在）；风雷须天乙贵人临；贼地=月支五阴+岁或日六合月支+时支亦合；有情=财支临+财支六合+无官印干。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');
function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1937 喜忌总论续段第 12 批锁', () => {
  it('0.1 四条语证原文逐字在盘', () => {
    const raw = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
    const flat = raw.split(String.fromCharCode(13)).join('').split(String.fromCharCode(10)).join('').split(' ').join('');
    expect(flat).toContain('天地包藏神得用显豁胸襟');
    expect(flat).toContain('风雷激烈贵无');
    expect(flat).toContain('飞');
    expect(flat).toContain('姓字【巳为风门');
    expect(flat).toContain('贼地成家贼乱家亡身必丧');
    expect(flat).toContain('过于有情志无远达');
  });

  it('0.2 引用常量与 rank 在盘', () => {
    for (const q of ["Q_TIANDI = '天地包藏神得用显豁胸襟'", "Q_FENGLEI = '风雷激烈贵无飞姓字'", "Q_ZEIDI = '贼地成家贼乱家亡身必丧'", "Q_YOUQING = '过于有情志无远达'"]) {
      expect(src).toContain(q);
    }
    for (const r of ["rank: '天地包藏'", "rank: '风雷激烈'", "rank: '贼地成家'", "rank: '过于有情'"]) {
      expect(src).toContain(r);
    }
  });

  it('1.1 天地包藏正例：戌子夹亥', () => {
    expect(ranksOf([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }], '戊')).toContain('天地包藏');
  });

  it('1.2 天地包藏正例：申亥包酉戌', () => {
    expect(ranksOf([{ gan: '甲', zhi: '申' }, { gan: '丙', zhi: '酉' }, { gan: '戊', zhi: '戌' }, { gan: '庚', zhi: '亥' }], '戊')).toContain('天地包藏');
  });

  it('1.3 天地包藏反例：申在柱（夹申破）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '未' }, { gan: '丙', zhi: '申' }, { gan: '戊', zhi: '酉' }, { gan: '庚', zhi: '午' }], '戊')).not.toContain('天地包藏');
  });

  it('2.1 风雷激烈正例：寅辰夹卯+天乙临（戊日丑未）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '辰' }, { gan: '戊', zhi: '未' }, { gan: '庚', zhi: '子' }], '戊')).toContain('风雷激烈');
  });

  it('2.2 风雷激烈反例：无天乙贵人临', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '丙', zhi: '辰' }, { gan: '庚', zhi: '卯' }, { gan: '壬', zhi: '午' }], '丙')).not.toContain('风雷激烈');
  });

  it('3.1 贼地成家正例：月支卯五阴+岁日戌争合+时戌合', () => {
    expect(ranksOf([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '戌' }], '戊')).toContain('贼地成家');
  });

  it('3.2 贼地成家反例：时支不合月支', () => {
    expect(ranksOf([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }], '戊')).not.toContain('贼地成家');
  });

  it('4.1 过于有情正例：财支子+丑合+无官印干（庚庚戊庚）', () => {
    expect(ranksOf([{ gan: '庚', zhi: '子' }, { gan: '庚', zhi: '丑' }, { gan: '戊', zhi: '戌' }, { gan: '庚', zhi: '申' }], '戊')).toContain('过于有情');
  });

  it('4.2 过于有情反例：官干甲透（外有官动心）', () => {
    expect(ranksOf([{ gan: '甲', zhi: '子' }, { gan: '丙', zhi: '丑' }, { gan: '戊', zhi: '戌' }, { gan: '庚', zhi: '申' }], '戊')).not.toContain('过于有情');
  });

  it('5.1 summary 新 rank 在列', () => {
    const r = assessXijiHouduan([{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '卯' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '戌' }], '戊');
    expect(r.summary).toContain('贼地成家');
    expect(r.summary).toContain('天地包藏');
  });

  it('5.2 幂等烟测', () => {
    const p: Array<{ gan: string; zhi: string }> = [{ gan: '甲', zhi: '戌' }, { gan: '丙', zhi: '子' }, { gan: '戊', zhi: '辰' }, { gan: '庚', zhi: '午' }];
    expect(assessXijiHouduan(p, '戊')).toEqual(assessXijiHouduan(p, '戊'));
  });
});
