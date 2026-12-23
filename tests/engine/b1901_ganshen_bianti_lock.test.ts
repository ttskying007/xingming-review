// B1901 锁：干神变体·专重纳音取用（《三命通会》卷四末篇，语料 142600~146600）
// 口径：日干真数对（戊癸/丙辛/丁壬/甲己）+「有X无Y以Z代之」替补+地支格局+日柱纳音（干音）粗判
import { describe, it, expect } from 'vitest';
import { assessGanShenBianti, JANSHEN_GRIDS } from '../../src/engine/bazi/bazi_ganshen_bianti.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const P = (gz: string): PillarLite => ({ gan: gz[0], zhi: gz[1] });

describe('B1901 干神变体锁', () => {
  it('0.1 语料篇章 40 格名导出', () => {
    expect(JANSHEN_GRIDS.length).toBe(40);
    expect(JANSHEN_GRIDS).toContain('甲坤黄数五');
    expect(JANSHEN_GRIDS).toContain('壬为真木数三');
    expect(JANSHEN_GRIDS).toContain('癸为真火数二');
  });

  it('1.1 甲·甲坤黄数五：戊癸双全+辰戌（语料：四位土支逢一二禄厚权清）', () => {
    const hit = assessGanShenBianti([P('戊辰'), P('癸戌'), P('甲子'), P('丙寅')], '甲');
    expect(hit).not.toBeNull();
    expect(hit!.grid).toBe('福禄归根');
    expect(hit!.verdict).toContain('戊癸化火生辰戌之土');
  });

  it('1.2 甲·云汉秀气：丙加子午（语料：若见丙来加子午定向初年达缙绅）', () => {
    const hit = assessGanShenBianti([P('庚午'), P('丙子'), P('甲申'), P('丁卯')], '甲');
    expect(hit!.grid).toBe('云汉秀气');
  });

  it('1.3 甲·夭横无依：寅重逢火（语料：甲人寅重莫逢火）', () => {
    const hit = assessGanShenBianti([P('丙寅'), P('庚寅'), P('甲寅'), P('丁卯')], '甲');
    expect(hit!.grid).toBe('夭横无依');
  });

  it('1.4 甲·破散离业：甲戌日+见木+寅午戌（语料：又値木临寅午戌荡除家业）', () => {
    const hit = assessGanShenBianti([P('乙亥'), P('丙寅'), P('甲戌'), P('丁卯')], '甲');
    expect(hit!.grid).toBe('破散离业');
  });

  it('2.1 乙·乙四真金：丙辛+巳酉（语料：有丙无辛以酉代之有辛无丙以巳代之）', () => {
    const hit = assessGanShenBianti([P('辛巳'), P('癸未'), P('乙酉'), P('戊寅')], '乙');
    expect(hit!.grid).toBe('乙四真金太阴化气');
    expect(hit!.verdict).toContain('巳酉丑子母俱旺');
  });

  it('2.2 乙·滋荫返元：正月戊寅（语料：六乙生人正月内蛇窠逢土少年荣）', () => {
    const hit = assessGanShenBianti([P('壬申'), P('戊寅'), P('乙酉'), P('庚辰')], '乙');
    expect(hit!.grid).toBe('滋荫返元');
  });

  it('3.1 丙·丙水干龙：甲己+丑（语料：大吉若加并太乙名标金榜）', () => {
    const hit = assessGanShenBianti([P('己丑'), P('甲戌'), P('丙子'), P('庚寅')], '丙');
    expect(hit!.grid).toBe('丙水干龙之数一');
  });

  it('3.2 丙·福禄还藏：巳酉丑从革（语料：丙人从革火为良）', () => {
    const hit = assessGanShenBianti([P('辛丑'), P('丁酉'), P('丙申'), P('癸巳')], '丙');
    expect(hit!.grid).toBe('福禄还藏');
  });

  it('3.3 丙·中央夺福：见子逢土（语料：丙人见子休逢土）', () => {
    const hit = assessGanShenBianti([P('戊子'), P('甲戌'), P('丙寅'), P('庚寅')], '丙');
    // 甲己双全+丑不在——中央夺福优先于干龙（语序：丑/巳验后子破）
    expect(hit!.grid).toBe('中央夺福');
  });

  it('4.1 丁·父木成数三：戊/癸+亥（语料：如加巳亥势雄豪）', () => {
    const hit = assessGanShenBianti([P('辛亥'), P('戊戌'), P('丁酉'), P('壬寅')], '丁');
    expect(hit!.grid).toBe('丁火父木成数三');
    expect(hit!.verdict).toContain('亥乃成实之地');
  });

  it('5.1 庚·庚四金阳之数：戊癸+丑未（语料：大小吉神逢一二）', () => {
    const hit = assessGanShenBianti([P('癸未'), P('戊午'), P('庚申'), P('丙戌')], '庚');
    expect(hit!.grid).toBe('庚四金阳之数');
  });

  it('6.1 辛·天之水数：丁壬+寅/戌（语料：天魁合防功曹盛）', () => {
    const hit = assessGanShenBianti([P('壬寅'), P('辛亥'), P('辛丑'), P('丁酉')], '辛');
    expect(hit!.grid).toBe('六辛天之水数');
  });

  it('6.2 辛·先防后吉：卯酉双态（语料：辛人卯酉値非善）', () => {
    const bad = assessGanShenBianti([P('癸卯'), P('辛酉'), P('辛巳'), P('戊子')], '辛');
    expect(bad!.grid).toBe('先防后吉');
    expect(bad!.verdict).toContain('迟蒙');
    const good = assessGanShenBianti([P('甲午'), P('辛卯'), P('辛巳'), P('戊子')], '辛');
    expect(good!.verdict).toContain('转祸为福');
  });

  it('7.1 壬·真木数三：丙辛+卯亥（语料：太冲还共登明会）', () => {
    const hit = assessGanShenBianti([P('辛亥'), P('癸卯'), P('壬子'), P('丙午')], '壬');
    expect(hit!.grid).toBe('壬为真木数三');
  });

  it('7.2 壬·天鬼相交：戊+辰戌（语料：六壬最怕干头戊）', () => {
    const noJia = assessGanShenBianti([P('戊戌'), P('壬戌'), P('壬子'), P('庚戌')], '壬');
    expect(noJia!.grid).toBe('天鬼相交');
    expect(noJia!.verdict).toContain('祸患之端');
    const withJia = assessGanShenBianti([P('甲辰'), P('戊辰'), P('壬申'), P('庚子')], '壬');
    expect(withJia!.verdict).toContain('有所救');
  });

  it('8.1 癸·真火数二：甲己+亥卯未（语料：六癸生逢曲直加）', () => {
    const hit = assessGanShenBianti([P('己未'), P('甲戌'), P('癸亥'), P('乙卯')], '癸');
    expect(hit!.grid).toBe('癸为真火数二');
  });

  it('8.2 癸·互相福应：亥子不见土光荣/见土无寅巳不好（语料：六癸人生多亥子）', () => {
    const clean = assessGanShenBianti([P('辛亥'), P('庚子'), P('癸亥'), P('壬子')], '癸');
    expect(clean!.grid).toBe('互相福应');
    expect(clean!.verdict).toContain('自光荣');
    const dirty = assessGanShenBianti([P('辛亥'), P('庚子'), P('癸亥'), P('戊子')], '癸');
    expect(dirty!.verdict).toContain('争强');
  });

  it('9.0 非四柱/非真数干不注（诚实边界）', () => {
    expect(assessGanShenBianti([P('甲子'), P('丙寅')], '甲')).toBeNull();
  });

  // ═══ B1903 戊己二干纳音细目七格 ═══
  it('9.1 戊·渊源滋养：见水+申子+金（语料：更逢申子旺生金）', () => {
    const hit = assessGanShenBianti([P('壬申'), P('甲子'), P('戊辰'), P('庚申')], '戊');
    expect(hit!.grid).toBe('渊源滋养');
    expect(hit!.verdict).toContain('名誉腾达');
  });

  it('9.2 戊·相为庆防：戊寅/戊申+癸亥+无金（语料：寅申本是戊人强）', () => {
    const hit = assessGanShenBianti([P('癸亥'), P('甲寅'), P('戊寅'), P('丁巳')], '戊');
    expect(hit!.grid).toBe('相为庆防');
  });

  it('9.3 戊·金火相持双态（语料：有金无火终成咎有火无金亦不新）', () => {
    const both = assessGanShenBianti([P('庚午'), P('丙寅'), P('戊辰'), P('辛未')], '戊');
    expect(both!.grid).toBe('金火相持');
    expect(both!.verdict).toContain('有情');
    const fireOnly = assessGanShenBianti([P('丙寅'), P('甲戌'), P('戊辰'), P('丁巳')], '戊');
    expect(fireOnly!.verdict).toContain('不新');
    const metalOnly = assessGanShenBianti([P('庚戌'), P('甲戌'), P('戊辰'), P('辛未')], '戊');
    expect(metalOnly!.verdict).toContain('终成咎');
  });

  it('9.4 戊·干鬼为映：甲+水（语料：若得庚金并水局）', () => {
    const noSave = assessGanShenBianti([P('甲辰'), P('壬辰'), P('戊辰'), P('癸丑')], '戊');
    expect(noSave!.grid).toBe('干鬼为映');
    expect(noSave!.verdict).toContain('不如见乙');
    const saved = assessGanShenBianti([P('甲寅'), P('庚辰'), P('戊戌'), P('壬戌')], '戊');
    expect(saved!.verdict).toContain('财廪之神');
  });

  it('9.5 己·巳五数真土：乙庚+巳+寅午戌（语料：六巳相逢巳用功）', () => {
    const hit = assessGanShenBianti([P('乙巳'), P('庚午'), P('己未'), P('甲戌')], '己');
    expect(hit!.grid).toBe('巳五数真土');
  });

  it('9.6 己·包成合禄：丙寅月+无水（语料：巳人正月正为魁）', () => {
    const hit = assessGanShenBianti([P('乙丑'), P('丙寅'), P('己卯'), P('庚午')], '己');
    expect(hit!.grid).toBe('包成合禄');
    const blocked = assessGanShenBianti([P('壬子'), P('丙寅'), P('己卯'), P('庚午')], '己');
    expect(blocked?.grid ?? 'NULL').not.toBe('包成合禄');
  });

  it('9.7 己·秀特逢生：申子辰+甲+金水（语料：更得金神同水化）', () => {
    const full = assessGanShenBianti([P('庚子'), P('甲申'), P('己巳'), P('壬申')], '己');
    expect(full!.grid).toBe('秀特逢生');
    expect(full!.verdict).toContain('三公');
  });

  it('9.8 JANSHEN_GRIDS 含戊己新格名', () => {
    expect(JANSHEN_GRIDS).toContain('渊源滋养');
    expect(JANSHEN_GRIDS).toContain('巳五数真土');
    expect(JANSHEN_GRIDS).toContain('秀特逢生');
  });

  it('10.1 接线：comprehensive_report 消费 assessGanShenBianti', () => {
    const src = require('fs').readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain("from './bazi_ganshen_bianti.ts'");
    expect(src).toContain('assessGanShenBianti(shidiPillars');
    expect(src).toContain('干神变体');
  });
});
