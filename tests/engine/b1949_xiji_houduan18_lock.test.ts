/**
 * B1949 锁：喜忌总论续段第 18 批（喜忌总论收尾批）
 * 语证 @390801~391180：①土行湿地而倾根伯牛有恨+火值炎天而得局顔子无忧（戊土属脾不有生旺通根生遇阴湿时又加水浸土虚运行湿地岁见土尅脾土受伤；火乃文明之象生于九夏三合寅午戌局火愈发辉少用木资不宜见水拖根遏火之燄人生得此乐道无忧火行极处多遇木生反主贫夭）②水泛木浮死无棺椁+火炎土燥生受孤单（木从水泛不遇运土隄拦更值死絶之乡逢冲并煞是必堕崖落水横害毒亡；土因火燥万物不生初运南行废而无用后虽遇财官不能为用以致孤贫奔走无家）③妻多力弱花粉生涯+马弱比多形骸飘泊（凡用财为妻最要得时得位日主更喜刚强岁月有倚；若财多防乱刑合不齐日主孤弱不能任用必因妻获利以养其身；财旺身强平生安乐若见财轻比多不足其用终必飘泊江湖逐财劳苦）。
 * 口径：土行湿地=土日+无通根+支水≥1+水干透≥1；火值炎天=火日+夏月+寅午戌全+无水；水泛木浮=木日+水≥3+无土堤；火炎土燥=土日+火≥3+无湿润；妻多力弱=财多+日主孤弱无根无印；马弱比多=财轻+比劫≥2。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const src = readFileSync('src/engine/bazi/bazi_xiji_houduan.ts', 'utf-8');
function ranksOf(pillars: Array<{ gan: string; zhi: string }>, dayGan: string): string[] {
  return assessXijiHouduan(pillars, dayGan).hits.map((h) => h.rank);
}

describe('B1949 喜忌总论续段第 18 批锁', () => {
  it('0.1 语证原文逐字在盘（含 PUA 拆段）', () => {
    const flat = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8').split(String.fromCharCode(13)).join('').split(String.fromCharCode(10)).join('').split(' ').join('');
    expect(flat).toContain('土行湿地而倾根伯牛有恨火值炎天而得局顔子无忧');
    expect(flat).toContain('戊土属脾四柱中不有生旺通根之位');
    expect(flat).toContain('水泛木浮死无棺');
    expect(flat).toContain('火炎土燥生受孤单');
    expect(flat).toContain('妻多力弱花粉生涯马');
    expect(flat).toContain('凡用财为妻最要得时得位日主更喜');
  });

  it('0.2 引用常量与 rank 在盘', () => {
    for (const q of ["Q_SHINIU_1949 = '土行湿地而倾根伯牛有恨火值炎天而得局顔子无忧'", "Q_SHUIFAN_1949 = '水泛木浮死无棺椁火炎土燥生受孤单'", "Q_QIDUO_1949 = '妻多力弱花粉生涯马弱比多形骸飘泊'"]) {
      expect(src).toContain(q);
    }
    for (const r of ["rank: '土行湿地'", "rank: '火值炎天'", "rank: '水泛木浮'", "rank: '火炎土燥'", "rank: '妻多力弱'", "rank: '马弱比多'"]) {
      expect(src).toContain(r);
    }
  });

  it('1.1 土行湿地正例：土日无根+亥子支+壬透', () => {
    expect(ranksOf([{ gan: '壬', zhi: '子' }, { gan: '壬', zhi: '亥' }, { gan: '己', zhi: '卯' }, { gan: '乙', zhi: '亥' }], '己')).toContain('土行湿地');
  });

  it('1.2 土行湿地反例：辰中通根戊', () => {
    expect(ranksOf([{ gan: '壬', zhi: '子' }, { gan: '壬', zhi: '亥' }, { gan: '戊', zhi: '辰' }, { gan: '乙', zhi: '卯' }], '戊')).not.toContain('土行湿地');
  });

  it('2.1 火值炎天正例：火日巳月寅午戌全无水', () => {
    expect(ranksOf([{ gan: '甲', zhi: '寅' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '戌' }, { gan: '丁', zhi: '巳' }], '丙')).toContain('火值炎天');
  });

  it('2.2 火值炎天反例：癸透亥支', () => {
    expect(ranksOf([{ gan: '癸', zhi: '亥' }, { gan: '庚', zhi: '午' }, { gan: '丙', zhi: '戌' }, { gan: '丁', zhi: '巳' }], '丙')).not.toContain('火值炎天');
  });

  it('3.1 水泛木浮正例：木日水4位无土堤', () => {
    expect(ranksOf([{ gan: '壬', zhi: '子' }, { gan: '癸', zhi: '子' }, { gan: '甲', zhi: '子' }, { gan: '壬', zhi: '申' }], '甲')).toContain('水泛木浮');
  });

  it('3.2 水泛木浮反例：戌未土堤', () => {
    expect(ranksOf([{ gan: '壬', zhi: '子' }, { gan: '癸', zhi: '子' }, { gan: '甲', zhi: '戌' }, { gan: '壬', zhi: '未' }], '甲')).not.toContain('水泛木浮');
  });

  it('4.1 火炎土燥正例：土日火3位无湿润', () => {
    expect(ranksOf([{ gan: '丁', zhi: '巳' }, { gan: '丙', zhi: '午' }, { gan: '戊', zhi: '戌' }, { gan: '丁', zhi: '未' }], '戊')).toContain('火炎土燥');
  });

  it('4.2 火炎土燥反例：辰湿润', () => {
    expect(ranksOf([{ gan: '丁', zhi: '巳' }, { gan: '丙', zhi: '午' }, { gan: '戊', zhi: '辰' }, { gan: '丁', zhi: '未' }], '戊')).not.toContain('火炎土燥');
  });

  it('5.1 妻多力弱正例：财多日主孤弱', () => {
    expect(ranksOf([{ gan: '乙', zhi: '卯' }, { gan: '乙', zhi: '寅' }, { gan: '辛', zhi: '卯' }, { gan: '丁', zhi: '卯' }], '辛')).toContain('妻多力弱');
  });

  it('5.2 马弱比多正例：财轻比劫多', () => {
    expect(ranksOf([{ gan: '丁', zhi: '丑' }, { gan: '辛', zhi: '酉' }, { gan: '辛', zhi: '丑' }, { gan: '戊', zhi: '子' }], '辛')).toContain('马弱比多');
  });

  it('6.1 summary 收尾 rank 在列+幂等烟测', () => {
    const p: Array<{ gan: string; zhi: string }> = [{ gan: '壬', zhi: '子' }, { gan: '壬', zhi: '亥' }, { gan: '己', zhi: '卯' }, { gan: '乙', zhi: '亥' }];
    const r = assessXijiHouduan(p, '己');
    expect(r.summary).toContain('土行湿地');
    expect(r.summary).toContain('马弱比多');
    expect(assessXijiHouduan(p, '己')).toEqual(r);
  });
});
