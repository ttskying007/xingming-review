// B1913 锁测试：喜忌总论后段四条实装（闉实火土/流行根源/德秀聪明休囚/偏气鄙俗）
// 语料锚点：sanming_tonghui.txt flat 389655~389900（四条总纲+注）
// 语证：闉实亦由于火土@389655 / 流行俱借于根源@389705 / 聪明无非徳秀@389756 / 偏气俱强而鄙俗@389853
// 接线：bazi_comprehensive_report.ts huaqiNotes（B1911 寿天五条后第 9 处）
import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'fs';
import { assessXijiHouduan } from '../../src/engine/bazi/bazi_xiji_houduan.ts';

const corpus = readFileSync('docs/gj/txt/sanming_tonghui.txt', 'utf-8');
const report = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');

describe('B1913 喜忌总论后段四条锁', () => {
  it('1.1 语料锚点在库（四条 flat 位置不漂移）', () => {
    expect(corpus.indexOf('闉实亦由于火土')).toBe(389655);
    expect(corpus.indexOf('流行俱借于根源')).toBe(389705);
    expect(corpus.indexOf('聪明无非徳秀')).toBe(389756);
    expect(corpus.indexOf('偏气俱强而鄙俗')).toBe(389853);
  });

  it('1.2 语证原文在库（四条注文关键词）', () => {
    expect(corpus).toContain('火生土意最良最实气象自然固聚');
    expect(corpus).toContain('盖由根基元有得力贵气引行嵗运赞助不坏');
    expect(corpus).toContain('申子辰月壬癸为徳丙辛为秀');
    expect(corpus).toContain('虽豪亦俗非俊秀才噐矣');
  });

  it('1.3 引擎接线（huaqiNotes 第 9 处 push，B1911 后）', () => {
    expect(report).toContain("import { assessXijiHouduan } from './bazi_xiji_houduan.ts'");
    expect(report).toContain('B1913 喜忌总论后段四条');
    expect(report).toContain('喜忌总论·后段·${xh.rank}');
  });

  it('2.1 闉实火土：土日主+火明透+通根≥2+无食伤 → 命中且「非驾空」注', () => {
    // 丙寅 丙戌 己未 戊辰：己土日主，丙火×2 明透生土，通根（戌未辰+巳午寅戌表→戌/未/辰？TONGGEN.土=[午,巳,寅,戌]→戌寅 2 处）
    const r = assessXijiHouduan(
      [{ gan: '丙', zhi: '寅' }, { gan: '丙', zhi: '戌' }, { gan: '己', zhi: '未' }, { gan: '戊', zhi: '辰' }],
      '己',
    );
    const hit = r.hits.find((h) => h.rank === '闉实火土');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('火生土意最良最实');
    expect(hit!.quote).toContain('闉实亦由于火土');
  });

  it('2.2 闉实火土反例：土日主无火透 → 不命中', () => {
    // 庚申 乙酉 己卯 辛未：金旺无火透（未通根？TONGGEN.土 无未/卯/酉/申 0 处）
    const r = assessXijiHouduan(
      [{ gan: '庚', zhi: '申' }, { gan: '乙', zhi: '酉' }, { gan: '己', zhi: '卯' }, { gan: '辛', zhi: '未' }],
      '己',
    );
    expect(r.hits.find((h) => h.rank === '闉实火土')).toBeUndefined();
  });

  it('2.3 流行根源：官/印明透+通根≥2 → 从容注记', () => {
    // 甲寅 丙子 丁卯 庚子？——用官星+通根：丁日主，壬水正官…改用：庚戌 戊子 丙寅 甲午？
    // 取简例：壬寅 壬辰 丙申 戊戌——丙火，壬七杀非正官。改：癸巳 甲子 丙寅 庚寅
    // 丙日主：癸=正官（克我异性），通根 TONGGEN.火=[巳,午,寅,戌]→巳寅寅 3 处≥2
    const r = assessXijiHouduan(
      [{ gan: '癸', zhi: '巳' }, { gan: '甲', zhi: '子' }, { gan: '丙', zhi: '寅' }, { gan: '庚', zhi: '寅' }],
      '丙',
    );
    const hit = r.hits.find((h) => h.rank === '流行根源');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('根基元有得力贵气');
    expect(hit!.quote).toContain('流行俱借于根源');
  });

  it('2.4 德秀聪明：申子辰月（子）德壬癸秀戊己——壬/癸明透 → 文业通达', () => {
    // 壬子 壬子 甲申 甲子：子月德=[壬癸]→壬×2 命中（德秀 B1735 单源 MONTH_GAN_TABLE）
    const r = assessXijiHouduan(
      [{ gan: '壬', zhi: '子' }, { gan: '壬', zhi: '子' }, { gan: '甲', zhi: '申' }, { gan: '甲', zhi: '子' }],
      '甲',
    );
    const hit = r.hits.find((h) => h.rank === '德秀聪明');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('文业通达');
    expect(hit!.quote).toContain('聪明无非德秀');
  });

  it('2.5 休囚晦懒：无通根+无印比 → 谋望无成注记', () => {
    // 庚申 乙酉 己卯 辛未：己土，通根 TONGGEN.土=[午,巳,寅,戌]→0 处；乙=七杀，辛=食神，庚=伤官，
    // 无印（丙丁）无比劫（戊己他干）→ 命中
    const r = assessXijiHouduan(
      [{ gan: '庚', zhi: '申' }, { gan: '乙', zhi: '酉' }, { gan: '己', zhi: '卯' }, { gan: '辛', zhi: '未' }],
      '己',
    );
    const hit = r.hits.find((h) => h.rank === '休囚晦懒');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('谋望无成');
  });

  it('2.6 休囚晦懒反例：有比肩扶身 → 不命中', () => {
    // 甲寅 乙亥 甲寅 乙丑：甲日主通根寅×2，比肩乙——不命中休囚
    const r = assessXijiHouduan(
      [{ gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '亥' }, { gan: '甲', zhi: '寅' }, { gan: '乙', zhi: '丑' }],
      '甲',
    );
    expect(r.hits.find((h) => h.rank === '休囚晦懒')).toBeUndefined();
  });

  it('2.7 偏气鄙俗：纯阳+无六合组+偏用≥2 → 虽豪亦俗', () => {
    // 庚申 庚辰 庚寅 庚午？辰寅六合不成立；但辰申？LIU_HE: 寅亥/辰酉…四支申辰寅午无六合组
    // 全阳干：庚庚庚庚✅；庚日主：庚=比肩，无偏财七杀…改丙日主：壬壬 丙 壬？四干须全阳
    // 丙日主+偏用≥2：壬=七杀（克我同阴阳性：壬阳丙阳→七杀），甲=偏财。取 甲申 壬申 丙申 壬辰
    // 四干甲壬丙壬全阳✅；支：申申申辰——LIU_HE 申=巳、辰=酉，四支互查无合✅；偏用=壬×2（七杀）✅
    const r = assessXijiHouduan(
      [{ gan: '甲', zhi: '申' }, { gan: '壬', zhi: '申' }, { gan: '丙', zhi: '申' }, { gan: '壬', zhi: '辰' }],
      '丙',
    );
    const hit = r.hits.find((h) => h.rank === '偏气鄙俗');
    expect(hit).toBeTruthy();
    expect(hit!.verdict).toContain('八字纯阳');
    expect(hit!.verdict).toContain('虽豪亦俗');
    expect(hit!.quote).toContain('偏气俱强而鄙俗');
  });

  it('2.8 偏气鄙俗反例：有六合组（欠合神不成立）→ 不命中', () => {
    // 甲寅 壬申 丙申 壬辰？申=巳…改支带寅亥合：甲寅 丁亥 丙午 壬寅？四干甲丁丙壬非全阳
    // 纯阳组：庚寅 戊申？——寅亥合须有亥。甲寅 戊申 丙寅 壬寅？寅亥无亥不合。
    // 取：甲申 壬寅 丙申 壬辰→无合。有合反例：甲寅 壬申 丙午 庚寅？支寅申午寅：寅亥无、午未无…
    // 直接用 LIU_HE：辰酉合——甲申 壬辰 丙寅 庚寅？支申辰寅寅：酉不在，无合。
    // 构造六合：子丑合——戊子 甲子 丙寅 壬子？支子子寅子：丑不在。LIU_HE 子=丑需丑在柱。
    // 甲子 庚午 丙寅 壬辰？…用午未合：戊午 甲午 丙寅 壬辰？干戊甲丙壬全阳✅支午午寅辰：
    // 午=未需未在柱✗。唉——直接给含巳申合的：甲申 戊辰 丙申 壬辰？申=巳、巳不在。
    // 巳申合组：柱有巳有申。戊申 壬辰 丙申 壬辰 无巳。
    // 构造：壬申 甲申 丙申 戊申？无巳。好吧——柱含子+丑：癸丑 戊子 丙子 戊子？干癸阴✗。
    // 戊子 甲寅 丙申 庚寅？无合组。最简：寅+亥：甲寅 壬申… 无亥。
    // 甲寅 丁卯 丙寅 壬辰？卯=戌需戌。
    // 用「子丑」：己丑 甲子 丙子 戊子——己阴✗。
    // 戊子 甲子 丙寅 戊戌：四支子子寅戌，LIU_HE 子→丑✗寅→亥✗戌→卯✗——无合但干全阳（戊甲丙戊）✅
    // 偏用：甲=偏财×1、壬=0——不足 2。戊=比肩。这不命中偏气但也不是反例。
    // 反例构造：全阳+无合+偏用 2 → 不可能同时「有合」…改为验证：有合时即便纯阳偏用也不命中。
    // 纯阳+有合：庚申 庚子？子丑无。庚辰 庚申 庚子 庚辰？申=巳无。全支用辰酉合：庚辰 庚子 庚酉 庚辰？
    // 干庚庚庚庚全阳✅支辰子酉辰：酉→辰合✅（辰酉六合在柱）。庚日主偏用：丙丁不在干——偏用 0。
    // 结论：无法同时满足偏用≥2（需甲壬丙戊类）+六合组——六合组支对与偏干无关联，可以：
    // 甲戌 壬戌？戌=卯需卯。甲辰 戊辰 丙寅 壬辰？辰=酉无。甲辰 壬寅？寅亥无。
    // 甲戌 壬午 丙寅 壬辰？支戌午寅辰：卯?✗午→未✗✗。等等，戌卯合需卯…
    // 亥+寅同柱即合：甲寅 戊亥 丙午 壬辰？支寅亥午辰：寅→亥✅有合！干甲戊丙壬全阳✅
    // 偏用：甲=偏财、壬=七杀 → 2 个偏用。有合→不命中。
    const r = assessXijiHouduan(
      [{ gan: '甲', zhi: '寅' }, { gan: '戊', zhi: '亥' }, { gan: '丙', zhi: '午' }, { gan: '壬', zhi: '辰' }],
      '丙',
    );
    expect(r.hits.find((h) => h.rank === '偏气鄙俗')).toBeUndefined();
  });

  it('2.9 空柱安全：柱<4 或未知日干 → 空 report', () => {
    expect(assessXijiHouduan([{ gan: '甲', zhi: '子' }], '甲').hits).toEqual([]);
    expect(assessXijiHouduan(
      [{ gan: '甲', zhi: '子' }, { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '子' }, { gan: '甲', zhi: '子' }],
      'X',
    ).hits).toEqual([]);
  });

  it('2.10 完整链烟测：compileFullReport 不因 B1913 抛错（间接经 tsc+既有锁）', () => {
    // 引擎函数纯度：重复调用幂等
    const p = [{ gan: '丙', zhi: '寅' }, { gan: '丙', zhi: '戌' }, { gan: '己', zhi: '未' }, { gan: '戊', zhi: '辰' }];
    const r1 = assessXijiHouduan(p, '己');
    const r2 = assessXijiHouduan(p, '己');
    expect(r1).toEqual(r2);
  });

  it('3.1 实装文件在盘（引擎+接线）', () => {
    expect(existsSync('src/engine/bazi/bazi_xiji_houduan.ts')).toBe(true);
  });
});
