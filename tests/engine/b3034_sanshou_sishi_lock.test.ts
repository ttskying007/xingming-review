/**
 * B3034 锁测试：三兽四势格系+胎元受气系（bazi_sanshou_sishi.ts）
 * 语证：《三命通会》卷六（偏移 200281~202200）
 * 覆盖：青龙伏形/青龙伏藏/白虎持势/犯白虎/朱雀乘风/朱雀折足/玄武当权/玄武忌格/玄武受戮/
 *       勾陈得位/勾陈忌冲/胎元财官/还魂借气/阴借阳生/生处聚生/八专禄旺
 */
import { describe, it, expect } from 'vitest';
import { assessSanshouSishi } from '../../src/engine/bazi/bazi_sanshou_sishi.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const P = (gz: string): PillarLite => ({ gan: gz[0], zhi: gz[1] });

describe('B3034 三兽四势格系 assessSanshouSishi', () => {
  // ① 青龙伏形：甲申日坐下财官+官星得地+不见伤官（申中庚金官+壬水印透？——干透庚=官透）
  it('青龙伏形：甲申日+官星得地+无伤官', () => {
    const hits = assessSanshouSishi([P('癸酉'), P('庚申'), P('甲申'), P('辛未')]);
    const qinglong = hits.find(h => h.grid === '青龙伏形');
    expect(qinglong).toBeDefined();
    expect(qinglong!.quote).toContain('甲乙如居申酉乡');
    expect(qinglong!.verdict).toContain('甲申');
  });

  it('青龙伏形负例：见伤官则不合（甲日见丁=伤官透）', () => {
    const hits = assessSanshouSishi([P('癸酉'), P('庚申'), P('甲申'), P('丁卯')]);
    const qinglong = hits.find(h => h.grid === '青龙伏形');
    expect(qinglong).toBeUndefined();
  });

  it('青龙伏藏负向：乙巳日独立注记', () => {
    const hits = assessSanshouSishi([P('乙丑'), P('己卯'), P('乙巳'), P('辛巳')]);
    const fc = hits.find(h => h.grid === '青龙伏藏');
    expect(fc).toBeDefined();
    expect(fc!.verdict).toContain('饮酒有失');
  });

  // ② 白虎持势：庚寅日+日主有托（寅=庚绝？托=他支通根/他干比劫——申酉戌庚辛）
  it('白虎持势：庚寅日+身有托', () => {
    const hits = assessSanshouSishi([P('庚戌'), P('戊申'), P('庚寅'), P('辛巳')]);
    const baihu = hits.find(h => h.grid === '白虎持势');
    expect(baihu).toBeDefined();
    expect(baihu!.verdict).toContain('日主有托');
  });

  it('犯白虎负向：辛卯日独立注记', () => {
    const hits = assessSanshouSishi([P('辛丑'), P('庚子'), P('辛卯'), P('甲午')]);
    const fan = hits.find(h => h.grid === '犯白虎');
    expect(fan).toBeDefined();
    expect(fan!.verdict).toContain('眼目之疾');
  });

  // ③ 朱雀乘风：丙子日水火既济+身有托
  it('朱雀乘风：丙子日水火既济', () => {
    const hits = assessSanshouSishi([P('甲寅'), P('乙亥'), P('丙子'), P('戊子')]);
    const zhuque = hits.find(h => h.grid === '朱雀乘风');
    expect(zhuque).toBeDefined();
    expect(zhuque!.quote).toContain('朱雀乘风是丙丁');
  });

  it('朱雀折足负向：丁未日+有甲乙', () => {
    const hits = assessSanshouSishi([P('甲申'), P('丙寅'), P('丁未'), P('戊申')]);
    const zhezu = hits.find(h => h.grid === '朱雀折足');
    expect(zhezu).toBeDefined();
    expect(zhezu!.verdict).toContain('有甲乙则有子孙');
  });

  // ④ 玄武当权（通会版）：壬午日坐下财官+身旺有托+官星有气
  it('玄武当权：壬午日+身有托（他支亥比劫根）+官星有气（土支）', () => {
    const hits = assessSanshouSishi([P('辛亥'), P('己酉'), P('壬午'), P('甲辰')]);
    const xuanwu = hits.find(h => h.grid === '玄武当权');
    expect(xuanwu).toBeDefined();
    expect(xuanwu!.quote).toContain('玄武当权要得真');
  });

  it('玄武忌格：水局伤官重并（亥子支≥2+伤官透）', () => {
    // 壬午日，乙=壬伤官透，亥+子支
    const hits = assessSanshouSishi([P('辛亥'), P('庚子'), P('壬午'), P('乙卯')]);
    const ji = hits.find(h => h.grid === '玄武忌格');
    expect(ji).toBeDefined();
    expect(ji!.verdict).toContain('防恶死于不义');
  });

  it('玄武受戮负向：壬辰日独立注记', () => {
    const hits = assessSanshouSishi([P('壬寅'), P('癸卯'), P('壬辰'), P('甲辰')]);
    const shoulu = hits.find(h => h.grid === '玄武受戮');
    expect(shoulu).toBeDefined();
    expect(shoulu!.verdict).toContain('是非不宁');
  });

  // ⑤ 勾陈得位（通会版）：戊辰日+官星有气+不见伤官劫财
  it('勾陈得位：戊辰日+官得时', () => {
    const hits = assessSanshouSishi([P('甲寅'), P('乙卯'), P('戊辰'), P('癸丑')]);
    const gouchen = hits.find(h => h.grid === '勾陈得位');
    expect(gouchen).toBeDefined();
    expect(gouchen!.verdict).toContain('官得时者贵');
  });

  it('勾陈忌冲：日支被冲', () => {
    const hits = assessSanshouSishi([P('甲寅'), P('乙卯'), P('戊辰'), P('壬戌')]);
    const chong = hits.find(h => h.grid === '勾陈忌冲');
    expect(chong).toBeDefined();
    expect(chong!.verdict).toContain('日支被冲');
  });

  // ⑥ 胎元财官：甲申日五行绝处受气+身旺+财官有气
  it('胎元财官：甲申日受气+身旺财官有气', () => {
    const hits = assessSanshouSishi([P('甲申'), P('壬申'), P('甲申'), P('庚午')]);
    const taiyuan = hits.find(h => h.grid === '胎元财官');
    expect(taiyuan).toBeDefined();
    expect(taiyuan!.verdict).toContain('富贵亦有盈余');
  });

  // ⑦ 还魂借气：金绝在寅遇戊寅+印透
  it('还魂借气：戊寅日+印透（丙丁火）', () => {
    const hits = assessSanshouSishi([P('丙午'), P('甲寅'), P('戊寅'), P('壬戌')]);
    const huanhun = hits.find(h => h.grid === '还魂借气');
    expect(huanhun).toBeDefined();
    expect(huanhun!.verdict).toContain('金绝在寅');
  });

  // ⑧ 阴借阳生：癸巳？癸得申生→癸未日×——癸+申柱=癸申不存在！语料例壬寅戊申癸卯癸巳
  // 判定按日支=借生位：癸日日支申不可能——阴借阳生按「日柱干+支」配对仅乙亥/丁寅/己申？己申也不存在。
  // 语料原例=癸卯日得申生（他柱申！）。修正判据：日干五阴+他支（或日支）见借生位。
  it('阴借阳生：癸卯日+他支申（语料例壬寅戊申癸卯癸巳）', () => {
    const hits = assessSanshouSishi([P('壬寅'), P('戊申'), P('癸卯'), P('癸巳')]);
    const yjy = hits.find(h => h.grid === '阴借阳生');
    expect(yjy).toBeDefined();
    expect(yjy!.verdict).toContain('脂膏之水');
  });

  // ⑨ 生处聚生：印绶生身+引日长生之地（乙日午长生+印透癸/壬？——乙印=壬癸水）
  it('生处聚生：甲日长生亥+印透癸+官星（辛金）', () => {
    const hits = assessSanshouSishi([P('癸卯'), P('壬戌'), P('甲子'), P('辛亥')]);
    const scjs = hits.find(h => h.grid === '生处聚生');
    expect(scjs).toBeDefined();
    expect(scjs!.verdict).toContain('五马诸侯');
  });

  // ⑩ 八专禄旺：甲寅日+亥卯未木局+无官煞
  it('八专禄旺：甲寅日+木局+柱无官煞（金）', () => {
    const hits = assessSanshouSishi([P('癸亥'), P('甲戌'), P('甲寅'), P('丁卯')]);
    const bazhuan = hits.find(h => h.grid === '八专禄旺');
    expect(bazhuan).toBeDefined();
    expect(bazhuan!.verdict).toContain('秀气纯而不杂');
  });

  it('八专禄旺混杂：柱有官煞（庚辛申酉）→禄不得专', () => {
    const hits = assessSanshouSishi([P('癸亥'), P('庚申'), P('甲寅'), P('丁卯')]);
    const bazhuan = hits.find(h => h.grid === '八专禄旺');
    expect(bazhuan).toBeDefined();
    expect(bazhuan!.verdict).toContain('禄不得专');
  });

  // 并列性：甲申日可同时命中青龙+胎元+还魂（多命中全出，非 first-match）
  it('并列性：甲申日多命中全出', () => {
    // 身旺需比劫/通根：甲寅年比肩透根；还魂借气需印透（癸水印）
    const hits = assessSanshouSishi([P('甲寅'), P('癸酉'), P('甲申'), P('辛未')]);
    const grids = hits.map(h => h.grid);
    expect(grids).toContain('胎元财官');
    expect(grids).toContain('青龙伏形');
    expect(grids).toContain('还魂借气');
  });

  // 空盘/缺日柱防护
  it('缺日柱返回空数组', () => {
    expect(assessSanshouSishi([])).toEqual([]);
    expect(assessSanshouSishi([P('甲子')])).toEqual([]);
  });
});
