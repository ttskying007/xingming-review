// B3032 锁：干神变体补实装 14 段（十干真数篇内有列名未实装分支）+ 破散离业日主自计 bug 修
// 语料：sanming_tonghui.txt 140820~145888（甲坤黄数五→天鬼为滞）
// 判据口径：干直取+支本气寄宫粗判（金=申酉/水=亥子/火=巳午）；first-match 语序遵语料篇序
import { describe, it, expect } from 'vitest';
import { assessGanShenBianti, JANSHEN_GRIDS } from '../../src/engine/bazi/bazi_ganshen_bianti.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const P = (gz: string): PillarLite => ({ gan: gz[0], zhi: gz[1] });

describe('B3032 干神变体补实装锁', () => {
  it('0.1 JANSHEN_GRIDS 全列名导出不变（40）', () => {
    expect(JANSHEN_GRIDS.length).toBe(40);
  });

  // ── 甲 ──
  it('1.1 甲·荫助清奇：丁巳/己酉土神+见金（语料：丁蛇巳酉金偏慕纵逢火盛不为防）', () => {
    const hit = assessGanShenBianti([P('甲子'), P('丁巳'), P('庚午'), P('己酉')], '甲');
    expect(hit!.grid).toBe('荫助清奇');
    expect(hit!.verdict).toContain('化毒壮本源');
    expect(hit!.quote).toContain('丁蛇巳酉金偏慕');
  });

  it('1.2 甲·天地有余：甲辰日无外加木（语料：木作干神本自生）', () => {
    const hit = assessGanShenBianti([P('庚午'), P('戊辰'), P('甲辰'), P('辛巳')], '甲');
    expect(hit!.grid).toBe('天地有余');
    expect(hit!.verdict).toContain('本位发扬');
  });

  it('1.3 甲·天地有余木多态：甲戌日+他柱乙（语料：重遇木神骈辅翼虚名虽有不迁升）', () => {
    const hit = assessGanShenBianti([P('乙丑'), P('己巳'), P('甲戌'), P('辛未')], '甲');
    expect(hit!.grid).toBe('天地有余');
    expect(hit!.verdict).toContain('木伤辰戌之土');
  });

  it('1.4 破散离业 bug 修回归：甲戌日他柱无木不误中破散（B3032 修：日主甲/日支戌自计恒真）', () => {
    const hit = assessGanShenBianti([P('庚辰'), P('己巳'), P('甲戌'), P('辛未')], '甲');
    expect(hit!.grid).not.toBe('破散离业');
  });

  it('1.5 破散离业正例仍中：他柱见木+他柱临寅午戌', () => {
    const hit = assessGanShenBianti([P('乙亥'), P('丙寅'), P('甲戌'), P('丁卯')], '甲');
    expect(hit!.grid).toBe('破散离业');
  });

  // ── 丙 ──
  it('2.1 丙·禄旺兴元：火多+一木+一位金（语料：更加一木最相和金神更壮早巍峩）', () => {
    const hit = assessGanShenBianti([P('甲午'), P('庚寅'), P('丙午'), P('辛卯')], '丙');
    expect(hit!.grid).toBe('禄旺兴元');
    expect(hit!.quote).toContain('六丙生人火数多');
  });

  it('2.2 丙·烟防灰飞：火地+木无水制（语料：更若五行无水制才逢称意必倾亡）', () => {
    const hit = assessGanShenBianti([P('甲午'), P('丙寅'), P('丙午'), P('乙未')], '丙');
    expect(hit!.grid).toBe('烟防灰飞');
    expect(hit!.verdict).toContain('必倾亡');
  });

  it('2.3 丙·烟防灰飞水制态：得水制相比和有官神（语料：须得水制旣相比和又有官神）', () => {
    const hit = assessGanShenBianti([P('甲子'), P('丙寅'), P('丙午'), P('乙未')], '丙');
    expect(hit!.grid).toBe('烟防灰飞');
    expect(hit!.verdict).toContain('得水制');
  });

  it('2.4 丙·食神为鬼：戊+申+火神生位（语料：丙人见戊加申子…一生孤蹇禄难逢）', () => {
    const hit = assessGanShenBianti([P('戊申'), P('丙辰'), P('丙辰'), P('戊戌')], '丙');
    expect(hit!.grid).toBe('食神为鬼');
    expect(hit!.quote).toContain('一生孤蹇禄难逢');
  });

  // ── 丁 ──
  it('3.1 丁·飞活清秀：北方水+金生官+木印+无土（语料：丁人爱遇北方水…木神加防至三台）', () => {
    const hit = assessGanShenBianti([P('辛亥'), P('庚子'), P('丁卯'), P('甲辰')], '丁');
    expect(hit!.grid).toBe('飞活清秀');
    expect(hit!.verdict).toContain('基本牢壮');
  });

  it('3.2 丁·禄基成实：子午逢金无土（语料：若是丁人又喜逢…定扶圣主掌陶镕）', () => {
    const hit = assessGanShenBianti([P('庚子'), P('壬午'), P('丁酉'), P('庚戌')], '丁');
    expect(hit!.grid).toBe('禄基成实');
  });

  it('3.3 丁·禄气差迟：壬亥未+亥子+土争旺位（语料：忽被土来争旺位谩有声华亦差迟）', () => {
    const hit = assessGanShenBianti([P('辛亥'), P('庚子'), P('丁未'), P('己酉')], '丁');
    expect(hit!.grid).toBe('禄气差迟');
    expect(hit!.verdict).toContain('差迟');
  });

  it('3.4 丁·破相孤独：土多夺水位（语料：六丁忌见土长生损妻害子强争能）', () => {
    const hit = assessGanShenBianti([P('戊申'), P('己酉'), P('丁卯'), P('庚戌')], '丁');
    expect(hit!.grid).toBe('破相孤独');
  });

  // ── 戊 ──
  it('4.1 戊·戊火数二：丁壬+亥卯未（语料：六戊生人逢曲直丁壬相合主清才）', () => {
    const hit = assessGanShenBianti([P('丁卯'), P('壬亥'), P('戊午'), P('己未')], '戊');
    expect(hit!.grid).toBe('戊火数二');
    expect(hit!.verdict).toContain('名誉少年魁');
  });

  // ── 庚 ──
  it('5.1 庚·相参成庆：土+火临辰未+木属（语料：庚人爱得土来亲…又加木属主光荣）', () => {
    const hit = assessGanShenBianti([P('己辰'), P('戊寅'), P('庚申'), P('甲申')], '庚');
    expect(hit!.grid).toBe('相参成庆');
  });

  // ── 辛 ──
  it('6.1 辛·威高志远：火+水+木展转相生（语料：六辛要得火相亲带水须凭见木神）', () => {
    const hit = assessGanShenBianti([P('甲午'), P('壬申'), P('辛亥'), P('癸巳')], '辛');
    expect(hit!.grid).toBe('威高志远');
    expect(hit!.verdict).toContain('水随木化');
  });

  // ── 壬 ──
  it('7.1 壬·相呼集福：巳亥+火数多（语料：更値五行多火局定期髙宦达金銮）', () => {
    const hit = assessGanShenBianti([P('丁巳'), P('丙午'), P('壬寅'), P('己亥')], '壬');
    expect(hit!.grid).toBe('相呼集福');
  });

  it('7.2 壬·反防成庆：繁刚木（甲辰/庚寅/壬午）+寅午位（语料：若是寅宫并午位必作朝中将相才）', () => {
    const hit = assessGanShenBianti([P('甲辰'), P('庚午'), P('壬寅'), P('壬午')], '壬');
    expect(hit!.grid).toBe('反防成庆');
  });

  // ── 顺序与回归 ──
  it('8.1 first-match 顺序：丙见子+土归中央夺福（官被夺）非食神为鬼', () => {
    const hit = assessGanShenBianti([P('戊申'), P('丙子'), P('丙辰'), P('戊戌')], '丙');
    expect(hit!.grid).toBe('中央夺福');
  });

  it('8.2 纳音延伸篇 16 段已实装为独立函数 assessNayinYanshen（B3033，与十干真数篇并列注记）', () => {
    for (const g of ['滋荫福元', '变鬼为官', '破祸成福', '鬼气临官', '根源浑厚', '兑宫生鬼', '迍蹇多灾', '气数淳厚', '五木成烟', '救助减福', '基本衰弱', '滋荫成官', '天盗离乡', '源远流清', '无救成防', '长鬼为殃']) {
      expect(JANSHEN_GRIDS).not.toContain(g);
    }
  });

  it('8.3 纳音延伸篇 16 段逐段触发（日柱纳音主体+生地/败地/特定干支柱判据）', async () => {
    const { assessNayinYanshen } = await import('../../src/engine/bazi/bazi_ganshen_bianti.ts');
    const cases: Array<[string[], string]> = [
      [['癸亥', '甲子', '庚寅', '甲子'], '滋荫福元'],
      [['壬申', '癸酉', '庚寅', '甲子'], '变鬼为官'],
      [['辛亥', '丙午', '庚寅', '甲子'], '破祸成福'],
      [['丙午', '丁卯', '庚寅', '甲子'], '鬼气临官'],
      [['乙亥', '壬辰', '甲戌', '乙未'], '根源浑厚'],
      [['甲申', '丁卯', '甲戌', '壬辰'], '兑宫生鬼'],
      [['甲寅', '庚子', '甲戌', '壬辰'], '迍蹇多灾'],
      [['戊午', '丁巳', '庚午', '戊子'], '气数淳厚'],
      [['乙巳', '甲午', '庚午', '戊寅'], '五木成烟'],
      [['丙午', '丁巳', '庚午', '壬子'], '救助减福'],
      [['乙酉', '辛巳', '庚午', '癸未'], '基本衰弱'],
      [['戊寅', '丙戌', '甲午', '乙丑'], '滋荫成官'],
      [['乙巳', '甲午', '甲子', '甲子'], '天盗离乡'],
      [['庚子', '壬辰', '乙酉', '乙亥'], '源远流清'],
      [['戊申', '甲寅', '丙子', '庚子'], '无救成防'],
      [['甲午', '丙午', '丙子', '丙戌'], '长鬼为殃'],
    ];
    for (const [gz, want] of cases) {
      const hit = assessNayinYanshen(gz.map((z) => ({ gan: z[0], zhi: z[1] })));
      expect(hit?.grid, gz.join('/') + ' 应中 ' + want).toBe(want);
    }
  });

  it('8.4 模块头注 B3032/B3033 补实装声明落位', async () => {
    const src = await import('fs').then(fs => fs.promises.readFile('src/engine/bazi/bazi_ganshen_bianti.ts', 'utf-8'));
    expect(src).toContain('B3032 补实装');
    expect(src).toContain('B3033 补实装');
    expect(src).toContain('纳音延伸篇 16 段');
    expect(src).toContain('145888~147308');
  });

  it('8.5 十干真数篇 fallthrough 不误中：纳音延伸篇拆出后干分支 miss 落函数尾', () => {
    // 甲戌日他柱无木：B3032 后天地有余中（不再被十干分支阻塞）
    const hit = assessGanShenBianti([P('庚午'), P('戊辰'), P('甲辰'), P('辛巳')], '甲');
    expect(hit!.grid).toBe('天地有余');
  });
});
