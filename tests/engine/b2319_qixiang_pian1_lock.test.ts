/** B2319 锁：气象篇批一 13判 R34-R46（醉醒子撰 @391694-405692；tsx 探针 14/14 HIT 实证；并发命中含前批普适判为真实判定） */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { assessShengKeZhihua } from '../../src/engine/bazi/bazi_shengke_zhihua';

const P = (s: string) => { const [gan, zhi] = s.split(''); return { gan, zhi }; };
const RUN = (arr: string[], d: string) => assessShengKeZhihua(arr.map(P), d).map((h) => h.key);

describe('B2319 气象篇批一', () => {
  it('r34 过于寒薄（水4火0）', () => { expect(RUN(['壬子', '壬子', '甲子', '壬申'], '甲')).toContain('guoYuHanBao'); });
  it('r35 过于燥烈（火4水0）', () => { expect(RUN(['丙午', '丙午', '甲午', '丙寅'], '甲')).toContain('guoYuZaoLie'); });
  it('r36 过于执实（官透无财）', () => { expect(RUN(['辛酉', '丁卯', '甲子', '甲子'], '甲')).toContain('guoYuZhiShi'); });
  it('r37 过于清冷（金水5火0）', () => { expect(RUN(['辛酉', '壬申', '甲子', '癸酉'], '甲')).toContain('guoYuQingLeng'); });
  it('r38 过于有情（六合2+财官印比透全无）', () => { expect(RUN(['丙子', '丁辰', '丙酉', '丁丑'], '甲')).toContain('guoYuYouQing'); });
  it('r39 过于用力（财食伤全无）', () => { expect(RUN(['庚子', '癸卯', '甲子', '癸酉'], '甲')).toContain('guoYuYongLi'); });
  it('r40 过于贵人（天乙坐支2+财官无冲）', () => { expect(RUN(['辛卯', '丁丑', '甲子', '己丑'], '甲')).toContain('guoYuGuiRen'); });
  it('r41 一将当关（食透制众杀印不透）', () => { expect(RUN(['庚申', '丙午', '甲子', '丙寅'], '甲')).toContain('yiJiangDangGuan'); });
  it('r42 众凶尅主（杀3+食伤全无）', () => { expect(RUN(['庚申', '庚子', '甲申', '庚辰'], '甲')).toContain('zhongXiongKeZhu'); });
  it('r43 木多金缺（木4金0）', () => { expect(RUN(['甲寅', '乙卯', '甲子', '乙亥'], '甲')).toContain('muDuoJinQue'); });
  it('r44 吉神相我（官印相生俱透）', () => { expect(RUN(['辛未', '癸卯', '甲子', '甲子'], '甲')).toContain('jiShenXiangWo'); });
  it('r45 凶物伤身（杀2+食制）', () => { expect(RUN(['庚申', '丙午', '甲寅', '丙寅'], '甲')).toContain('xiongWuShangShen'); });
  it('r46 一局失垣（缺行≥2）/五行归聚（5行全）共 key', () => {
    expect(RUN(['甲寅', '乙卯', '丙午', '丁巳'], '甲')).toContain('shiYuanLiuDang');
    expect(RUN(['甲子', '丙寅', '戊申', '庚午'], '甲')).toContain('shiYuanLiuDang');
  });
  it('负例：柱数不足返回空', () => { expect(assessShengKeZhihua([P('甲', '子'), P('癸', '酉')], '甲')).toEqual([]); });
  it('引语 15 条语料扁平唯一（含 OCR 异体 尅/斵）', () => {
    const t = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
    const flat = [...t].filter((ch) => ch >= '一' && ch <= '鿿').join('');
    const qs = ['过于寒薄和暖处终难奋发', '过于燥烈水激处反有凶灾', '过于执实事难显豁', '过于清冷思有凄凉', '过于有情志无远达', '过于用力成亦多难', '过于贵人逢灾自愈', '过于恶煞遇福难享', '一将当关羣邪自服', '众凶尅主只力难胜', '梁材就斵木多金缺用难成', '吉神相我功求相吉之神', '凶物伤身解用伤凶之物', '五行各得其所者归聚成福', '一局皆失其垣者流荡无依'];
    for (const q of qs) expect(flat.split(q).length - 1).toBe(1);
  });
  it('台账已落 B2319', () => { expect(readFileSync('docs/问题发现台账.md', 'utf-8')).toContain('B2319（八百七十四'); });
});
