/**
 * B3035 锁测试：卷六末小格批+化气辰字诗（bazi_xiaoge_wei.ts）
 * 语证：《三命通会》卷六（偏移 206579~216300）
 * 覆盖：极返格（官多/财多/伤官伤尽/四柱纯煞）/四柱暗带（荣/辱）/合化成局（辰字诗）/
 *       五行正印/生死相聚/四柱顺布/五行一旬/贵人黄枢/四冲得位（四生/四旺/四墓）/
 *       福会相迎
 */
import { describe, it, expect } from 'vitest';
import { assessXiaoGeWei, taiYuanOf } from '../../src/engine/bazi/bazi_xiaoge_wei.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const P = (gz: string): PillarLite => ({ gan: gz[0], zhi: gz[1] });

describe('B3035 卷六末小格批 assessXiaoGeWei', () => {
  // ① 极返格
  it('极返格：官多无官（3+ 位官煞透）', () => {
    // 甲日金=官：庚辛透 3+
    const hits = assessXiaoGeWei([P('庚午'), P('辛巳'), P('甲子'), P('辛未')]);
    const jifan = hits.filter(h => h.grid === '极返格' && h.verdict.includes('官多无官'));
    expect(jifan.length).toBe(1);
  });

  it('极返格：四柱纯煞（他干全煞——庚日三干全火煞）', () => {
    // 庚日火=煞：他干全丙丁
    const hits = assessXiaoGeWei([P('丙寅'), P('丁卯'), P('庚午'), P('丙子')]);
    const pure = hits.filter(h => h.grid === '极返格' && h.verdict.includes('四柱纯煞'));
    expect(pure.length).toBe(1);
    expect(pure[0].verdict).toContain('以煞化印');
  });

  it('极返格负例：他干不全煞不中纯煞', () => {
    const hits = assessXiaoGeWei([P('丙寅'), P('丁卯'), P('庚午'), P('甲申')]);
    const pure = hits.filter(h => h.grid === '极返格' && h.verdict.includes('四柱纯煞'));
    expect(pure.length).toBe(0);
  });
  // ② 四柱暗带：B3305 补全后口径（双向夹位 + 日柱旬空 + 夹煞持墓）。
  // 旧注释「辱分支不可达」已被语料反例推翻：甲子(0)→壬戌(58) 逆序夹癸亥，且日柱甲子旬空
  // 正为戌亥——辱例可达（见 B3305 锁）。此例取中性夹位（日干甲，夹甲戌=比肩、非空非墓）验证不中。
  it('四柱暗带：中性夹位不中（日干甲——夹甲戌=比肩，非旬空非墓）', () => {
    const hits = assessXiaoGeWei([P('癸酉'), P('乙亥'), P('甲戌'), P('丙寅')]);
    expect(hits.filter(h => h.grid === '四柱暗带').length).toBe(0);
  });

  it('四柱暗带有荣：日干戊+夹乙丑（乙=戊正官）', () => {
    // 夹干对日干成印/官即中：甲子+丙寅夹乙丑，乙对戊=正官（木克土）
    const hits = assessXiaoGeWei([P('甲子'), P('丙寅'), P('戊辰'), P('壬子')]);
    const anRong = hits.find(h => h.grid === '四柱暗带' && h.verdict.includes('有荣'));
    expect(anRong).toBeDefined();
    expect(anRong!.verdict).toContain('乙丑');
  });

  it('四柱暗带有辱：逆序夹位落日柱旬空（甲子年+壬戌月夹癸亥，日柱甲子空戌亥）', () => {
    // B3305：语料辱例终可算——甲子(0) 与 壬戌(58) 逆序相隔 2 位，夹癸亥(59)；
    // 日柱甲子旬空戌亥 → 亥为正空，是以有辱（旧实现只判顺向 diff===2，此例恒不可达）。
    const hits = assessXiaoGeWei([P('甲子'), P('壬戌'), P('甲子'), P('丙寅')]);
    const ru = hits.find(h => h.grid === '四柱暗带' && h.verdict.includes('有辱'));
    expect(ru).toBeDefined();
    expect(ru!.verdict).toContain('癸亥');
    expect(ru!.verdict).toContain('正空');
  });

  // ③ 合化成局（辰字诗）
  it('合化成局：甲己合+戊辰辰字+不値天魁（日干己）', () => {
    // 日干己：HUA[己]={he:甲,辰:戊辰}——柱有甲（年）+戊辰（时）
    const hits = assessXiaoGeWei([P('甲子'), P('丙寅'), P('己卯'), P('戊辰')]);
    const hehua = hits.find(h => h.grid === '合化成局');
    expect(hehua).toBeDefined();
    expect(hehua!.verdict).toContain('三元归本');
  });

  it('合化成局负例：値天魁（戌）不中', () => {
    const hits = assessXiaoGeWei([P('甲子'), P('丙寅'), P('己卯'), P('甲戌')]);
    const hehua = hits.find(h => h.grid === '合化成局');
    expect(hehua).toBeUndefined();
  });

  // ④ 五行正印
  it('五行正印：甲子日得乙丑时（金库丑）无冲破', () => {
    const hits = assessXiaoGeWei([P('甲子'), P('丙寅'), P('甲子'), P('乙丑')]);
    const zhengyin = hits.find(h => h.grid === '五行正印');
    expect(zhengyin).toBeDefined();
    expect(zhengyin!.verdict).toContain('上格');
  });

  it('五行正印负例：时支被冲', () => {
    // 甲子日乙丑时+未冲丑
    const hits = assessXiaoGeWei([P('甲子'), P('丙寅'), P('甲子'), P('乙丑')])
      // 直接构造含未的盘：年未冲时丑
    const hits2 = assessXiaoGeWei([P('辛未'), P('丙寅'), P('甲子'), P('乙丑')]);
    const zhengyin = hits2.find(h => h.grid === '五行正印');
    expect(zhengyin).toBeUndefined();
  });

  // ⑤ 生死相聚
  it('生死相聚：甲戌+乙亥阳死阴生', () => {
    const hits = assessXiaoGeWei([P('甲戌'), P('乙亥'), P('丙子'), P('戊子')]);
    const shengsi = hits.find(h => h.grid === '生死相聚');
    expect(shengsi).toBeDefined();
    expect(shengsi!.verdict).toContain('甘苦同受');
  });

  it('生死相聚序反序：乙亥+甲戌亦中', () => {
    const hits = assessXiaoGeWei([P('乙亥'), P('甲戌'), P('丙子'), P('戊子')]);
    const shengsi = hits.find(h => h.grid === '生死相聚');
    expect(shengsi).toBeDefined();
  });

  // ⑥ 四柱顺布
  it('四柱顺布：序递增', () => {
    // 甲子(0)<丙寅(2)<己巳(5)<庚午(6)
    const hits = assessXiaoGeWei([P('甲子'), P('丙寅'), P('己巳'), P('庚午')]);
    const shunbu = hits.find(h => h.grid === '四柱顺布');
    expect(shunbu).toBeDefined();
    expect(shunbu!.verdict).toContain('先后不乱');
  });

  it('四柱顺布负例：乱序不中', () => {
    const hits = assessXiaoGeWei([P('庚午'), P('丙寅'), P('己巳'), P('甲子')]);
    expect(hits.find(h => h.grid === '四柱顺布')).toBeUndefined();
  });

  // ⑦ 五行一旬
  it('五行一旬：四柱共出一旬（甲子旬=甲子乙丑丙寅…癸酉）', () => {
    // 甲子(0)丙寅(2)己巳(5)庚午(6)——全甲子旬（序0-9）
    const hits = assessXiaoGeWei([P('甲子'), P('丙寅'), P('己巳'), P('庚午')]);
    const yixun = hits.find(h => h.grid === '五行一旬');
    expect(yixun).toBeDefined();
    expect(yixun!.verdict).toContain('共出一旬');
  });

  // ⑧ 贵人黄枢
  it('贵人黄枢：戊己+辰戌丑未全', () => {
    const hits = assessXiaoGeWei([P('戊戌'), P('己未'), P('己丑'), P('戊辰')]);
    const huangshu = hits.find(h => h.grid === '贵人黄枢');
    expect(huangshu).toBeDefined();
    expect(huangshu!.verdict).toContain('四镇之宫');
  });

  // ⑨ 四冲得位
  it('四冲得位：四生全（寅申巳亥）', () => {
    const hits = assessXiaoGeWei([P('甲申'), P('丙寅'), P('辛巳'), P('乙亥')]);
    const sichong = hits.find(h => h.grid === '四冲得位' && h.verdict.includes('寅申巳亥'));
    expect(sichong).toBeDefined();
    expect(sichong!.verdict).toContain('词馆学堂');
  });

  it('四冲得位：四旺全（子午卯酉）', () => {
    const hits = assessXiaoGeWei([P('辛卯'), P('庚子'), P('癸酉'), P('戊午')]);
    const sichong = hits.find(h => h.grid === '四冲得位' && h.verdict.includes('子午卯酉'));
    expect(sichong).toBeDefined();
    expect(sichong!.verdict).toContain('自旺');
  });

  it('四冲得位：四墓全（辰戌丑未）', () => {
    const hits = assessXiaoGeWei([P('乙丑'), P('癸未'), P('丙辰'), P('壬戌')]);
    const sichong = hits.find(h => h.grid === '四冲得位' && h.verdict.includes('辰戌丑未'));
    expect(sichong).toBeDefined();
    expect(sichong!.verdict).toContain('四印秀局');
  });

  // ⑩ 福会相迎：食神+财同见不犯他干（无枭）
  it('福会相迎：甲日丙食神+戊财+无枭（同透）', () => {
    // 壬=甲偏印（枭，同性）→犯；实现枭=YIN_WX 且同阴阳
    const hits = assessXiaoGeWei([P('甲子'), P('丙寅'), P('甲子'), P('戊辰')]);
    const fuhui = hits.find(h => h.grid === '福会相迎');
    expect(fuhui).toBeDefined();
    expect(fuhui!.verdict).toContain('同见不犯他干');
  });

  it('福会相迎负例：枭神透则不中', () => {
    const hits = assessXiaoGeWei([P('壬申'), P('丙寅'), P('甲子'), P('戊辰')]);
    const fuhui = hits.find(h => h.grid === '福会相迎');
    expect(fuhui).toBeUndefined();
  });

  // 胎元
  it('taiYuanOf：甲子月→乙卯（干进一支进三）；丙寅月→丁巳', () => {
    expect(taiYuanOf('甲', '子')).toBe('乙卯');
    expect(taiYuanOf('丙', '寅')).toBe('丁巳');
  });

  // 空盘防护
  it('缺柱返回空数组', () => {
    expect(assessXiaoGeWei([])).toEqual([]);
    expect(assessXiaoGeWei([P('甲子'), P('丙寅')])).toEqual([]);
  });
});
