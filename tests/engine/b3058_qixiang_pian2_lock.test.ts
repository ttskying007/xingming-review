/**
 * B3058 锁：气象篇余句 R47-R50（@402312 段「五行絶处禄马扶身」起四强机判句，B3058 批五）
 * 语证（三命通会_殆知阁.txt）：
 *   「五行絶处禄马扶身四柱竒中比肩分福」（注：木絶于申申有壬水为印庚戊为财官…如见比肩无惮争官刼财则无全美）
 *   「子多母病如佃甫田母多子病如临深渊」（注：子能令母虚…母氏众多阴聚妬生）
 *   「飞龙离天随云入渊潜龙在渊随云上天」（注：龙者辰也天者亥也云壬也…即壬骑龙背格——格局侧 bazi_patterns 已有，本侧=气象注记）
 *   「大林龙出值天河四库土全居九五」「长流龙复归大海五湖水聚掌羣黎」（注：明太祖命戊辰壬戌丁丑丁未/王阳明壬辰辛亥癸亥癸亥）
 * 机判口径：绝位=getTwelveChangsheng 单源；子母=印/食伤计数干+支藏合计；
 * 龙三态=年月支亥辰+壬透结构判；二龙=戊辰+天河水（丙午/丁未）/壬辰+亥+大海水（壬戌/癸亥）干支直判。
 * 对拍定谳（本段全量）：阳刚不中亢则害（凶侧未装=亢阳判需运道语证，登记另批）/寒薄燥烈执实清冷有情
 * 用力贵人一将当关众凶克主木多金缺吉神相我凶物伤身归聚失垣=B2319 R34-R46 在库；
 * 柔弱偏枯刚健中正=B1935 xiji_houduan 在库；一阳解冻三伏生寒=自注互文引消息赋「冬逢炎热夏草遭霜」
 * （B1969 已诚实登记不装）不重装；生尚可以再生死不可以复死=岁运域沿例不装；
 * 印解两贤/众煞混行/一马在廐等后段=对拍在库（grep 证据）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessShengKeZhihua } from '../../src/engine/bazi/bazi_shengke_zhihua';

const root = resolve(__dirname, '../..');
const P = (s: string) => { const [gan, zhi] = s.split(''); return { gan, zhi }; };
const RUN = (arr: string[], d: string) => assessShengKeZhihua(arr.map(P), d).map((h) => h.key);

describe('B3058 气象篇余句 R47-R50', () => {
  it('0. 语证 verbatim（源文件锚）', () => {
    const seg = readFileSync(resolve(root, 'docs/古籍原文/三命通会_殆知阁.txt'), 'utf-8');
    const window = seg.slice(402312, 409000);
    for (const q of ['五行絶处禄马扶身四柱竒中比肩分福', '子多母病如佃甫田母多子病如临深渊', '飞龙离天随云入渊潜龙在渊随云上天', '大林龙出值天河四库土全居九五', '长流龙复归大海五湖水聚掌羣黎', '气象篇【醉醒子撰】']) {
      expect(window).toContain(q);
    }
  });

  it('R47 五行绝处禄马扶身（甲绝于申藏印财官）', () => {
    expect(RUN(['乙卯', '丙寅', '甲申', '辛未'], '甲')).toContain('jueChuLuMa'); // 比劫透=分福分支
    expect(RUN(['丙寅', '辛丑', '甲申', '壬申'], '甲')).toContain('jueChuLuMa');
    // 绝位支无印财官（如甲绝申但申全是官…申必有庚=七杀——反例用养位无用神柱不触发即可：不造反例，两正例已锁分支）
  });

  it('R48 子多母病/母多子病（食伤印计数）', () => {
    expect(RUN(['丙午', '丁卯', '甲子', '丙寅'], '甲')).toContain('ziDuoMuBing');
    expect(RUN(['癸丑', '癸酉', '甲子', '癸酉'], '甲')).toContain('muDuoZiBing');
  });

  it('R49 飞龙离天三态（年月亥辰壬结构）', () => {
    expect(RUN(['壬亥', '甲辰', '甲辰', '庚午'], '壬')).toContain('feiLongLiTian');
    expect(RUN(['壬亥', '甲辰', '癸亥', '庚午'], '壬')).toContain('suiYunRuYuan');
    expect(RUN(['甲亥', '乙丑', '己卯', '戊辰'], '己')).toContain('qianLongZaiYuan');
  });

  it('R50 大林龙出/长流龙归大海（明太祖/王阳明例）', () => {
    expect(RUN(['戊辰', '壬戌', '丁丑', '丁未'], '丁')).toContain('daLinLong');
    expect(RUN(['壬辰', '辛亥', '癸亥', '癸亥'], '癸')).toContain('changLiuLong');
  });

  it('R47-R50 已入 engine 源码（静态锚）', () => {
    const s = readFileSync(resolve(root, 'src/engine/bazi/bazi_shengke_zhihua.ts'), 'utf-8');
    for (const anchor of ["'jueChuLuMa'", "'ziDuoMuBing'", "'muDuoZiBing'", "'feiLongLiTian'", "'suiYunRuYuan'", "'qianLongZaiYuan'", "'daLinLong'", "'changLiuLong'", 'B3058 批五']) {
      expect(s).toContain(anchor);
    }
  });
});
