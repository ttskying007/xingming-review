/** B2317 锁：论生尅制化批三 9判 R24-R33（语源 @381500-383500；探针 10/10 HIT 实证） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessShengKeZhihua } from '../../src/engine/bazi/bazi_shengke_zhihua';

const P = (s: string) => { const [gan, zhi] = s.split(''); return { gan, zhi }; };
const RUN = (arr: string[], d: string) => assessShengKeZhihua(arr.map(P), d).map((h) => h.key);

describe('B2317 论生尅制化批三', () => {
  it('r24 金神得势（日/时金神无火制）', () => { expect(RUN(['甲子', '辛未', '甲子', '乙丑'], '甲')).toContain('jinShenDuoShi'); });
  it('r25 空亡遇冲必发（甲子旬空戌亥+辰冲）', () => { expect(RUN(['壬戌', '甲辰', '甲子', '甲戌'], '甲')).toContain('kongWangYuChong'); });
  it('r26 鬼中逢鬼（杀≥3 无印透）', () => { expect(RUN(['庚申', '庚午', '甲申', '庚午'], '甲')).toContain('guiZhongFengGui'); });
  it('r27 二激双冲（冲对≥2）', () => { expect(RUN(['庚申', '甲寅', '甲申', '庚寅'], '甲')).toContain('shuangChongBuXiang'); });
  it('r28 伤官窃本（伤官频次≥2）', () => { expect(RUN(['甲子', '丁卯', '甲子', '丁卯'], '甲')).toContain('shangGuanQieBen'); });
  it('r29 伤尽用禄（伤官透+官杀全无+禄寅在柱）', () => { expect(RUN(['甲子', '丁卯', '甲寅', '丁卯'], '甲')).toContain('shangJinYongLu'); });
  it('r30 五行偏倚（金行主气≥75%）', () => { expect(RUN(['庚申', '辛酉', '甲申', '庚申'], '甲')).toContain('wuXingPianYi'); });
  it('r31 贵气分夺（财官透+比劫透）', () => { expect(RUN(['戊辰', '甲戌', '甲子', '乙丑'], '甲')).toContain('guiQiFenDuo'); });
  it('r32 财官只倚日辰（财透根唯戌）', () => { expect(RUN(['戊子', '壬卯', '甲戌', '癸亥'], '甲')).toContain('caiGuanYiRi'); });
  it('r33 登金步玉（天乙坐未+正官透）', () => { expect(RUN(['辛未', '癸酉', '甲子', '甲子'], '甲')).toContain('dengJinBuYu'); });
  it('负例：柱数不足返回空', () => { expect(assessShengKeZhihua([P('甲', '子'), P('癸', '酉')], '甲')).toEqual([]); });
  it('引语 9 条语料扁平唯一（含 OCR 异体 嵗/尅/歩）', () => {
    const t = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
    const flat = [...t].filter((ch) => ch >= '一' && ch <= '鿿').join('');
    const qs = ['金神得势至凶空亡遇冲必发', '鬼中逢鬼无去就冲而遇冲欠倚凭', '并吞重尅皆成祸二激双冲总不祥', '一神闲停左右伤官窃本以待时', '伤尽官星方知用禄冲破禄位始得用官', '五行务要均停偏倚难能济物四柱全宜匹配', '用象契合要防妬争贵气交通切观分夺', '财官只倚日辰亡刼须参太嵗', '登金歩玉贵人头上带官星负笈挑簦学堂馆中逢驿马'];
    for (const q of qs) expect(flat.split(q).length - 1).toBe(1);
  });
  it('台账已落 B2317', () => { expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2317（八百七十二'); });
});
