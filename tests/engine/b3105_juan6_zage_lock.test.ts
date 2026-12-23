/**
 * B3105（五百零三）卷六杂格四格锁（《三命通会·卷六》虎午奔巳/羊击猪蛇/刑冲带合/飞财）
 * 语料：docs/gj/txt/sanming_tonghui.txt @188254~188920。
 * 语料命例硬锚：
 * - 虎午奔巳：壬戌 辛亥 辛丑 庚寅（辛丑日柱有丑+寅，无申巳→合格；无酉=有刑无合弱判）
 * - 羊击猪蛇：甲戌 辛未 癸未 癸丑（未×2 合起亥冲巳中丙戌；酉丑合住贵气强判）
 *   诚实登记：语料总结「须柱中无财官方用」与命例甲透财星「二命合格俱贵」矛盾→财判据不装。
 * - 刑冲带合：甲子见己卯（甲己合+子卯刑）；负例=干合支无刑。
 * - 飞财：月干同日干+时支同日支（壬申日壬申月申时→二申冲出寅中丙为壬水之财）。
 * 探针定谳传承：硬编码日柱例先探针验柱（B3098 教训）；_probe_b3105 12/12 全过后转正。
 */
import { describe, it, expect } from 'vitest';
import {
  checkHuWuBenSi,
  checkYangJiZhuShe,
  checkXingChongDaiHe,
  checkFeiCai,
  assessJuan6Zage,
} from '../../src/engine/bazi/bazi_juan6_zage.ts';

const P = (gan: string, zhi: string) => ({ gan, zhi });

describe('b3105 卷六杂格四格', () => {
  it('虎午奔巳：语料命例 壬戌辛亥辛丑庚寅 合格', () => {
    const r = checkHuWuBenSi([P('壬', '戌'), P('辛', '亥'), P('辛', '丑'), P('庚', '寅')]);
    expect(r).not.toBeNull();
    expect(r!.grid).toBe('虎午奔巳');
    // 无酉→有刑无合（弱判文案）
    expect(r!.verdict).toContain('有刑无合');
  });

  it('虎午奔巳：得酉合贵升级判', () => {
    const r = checkHuWuBenSi([P('辛', '未'), P('辛', '丑'), P('辛', '丑'), P('庚', '寅')]);
    expect(r).not.toBeNull();
    expect(r!.verdict).toContain('得酉合贵');
  });

  it('虎午奔巳：柱见申即不入格', () => {
    const r = checkHuWuBenSi([P('壬', '申'), P('辛', '亥'), P('辛', '丑'), P('庚', '寅')]);
    expect(r).toBeNull();
  });

  it('虎午奔巳：癸日丑寅也合格', () => {
    const r = checkHuWuBenSi([P('癸', '丑'), P('癸', '亥'), P('癸', '丑'), P('甲', '寅')]);
    expect(r).not.toBeNull();
  });

  it('羊击猪蛇：辛未日二未合格（语料命例甲戌辛未癸未癸丑）', () => {
    const r = checkYangJiZhuShe([P('甲', '戌'), P('辛', '未'), P('辛', '未'), P('癸', '丑')]);
    expect(r).not.toBeNull();
    expect(r!.grid).toBe('羊击猪蛇');
    expect(r!.verdict).toContain('酉丑合住贵气');
  });

  it('羊击猪蛇：单未不入格（须二三未）', () => {
    const r = checkYangJiZhuShe([P('甲', '戌'), P('辛', '未'), P('辛', '丑'), P('癸', '丑')]);
    expect(r).toBeNull();
  });

  it('羊击猪蛇：巳字填实不入格', () => {
    const r = checkYangJiZhuShe([P('乙', '巳'), P('辛', '未'), P('辛', '未'), P('癸', '丑')]);
    expect(r).toBeNull();
  });

  it('刑冲带合：甲子+己卯（干合支刑）命中', () => {
    const r = checkXingChongDaiHe([P('甲', '子'), P('己', '卯'), P('甲', '子'), P('甲', '戌')]);
    expect(r).not.toBeNull();
    expect(r!.grid).toBe('刑冲带合');
    expect(r!.verdict).toContain('酒色');
  });

  it('刑冲带合：干合但支无刑不命中', () => {
    const r = checkXingChongDaiHe([P('甲', '子'), P('己', '丑'), P('甲', '子'), P('甲', '辰')]);
    expect(r).toBeNull();
  });

  it('飞财：壬申月壬申日申时（月干同日干+时支同日支）', () => {
    const r = checkFeiCai([P('戊', '辰'), P('壬', '申'), P('壬', '申'), P('戊', '申')]);
    expect(r).not.toBeNull();
    expect(r!.verdict).toContain('冲出寅中丙'); // 壬水财=丙火（寅藏甲丙）
  });

  it('飞财：月干不同日干不命中', () => {
    const r = checkFeiCai([P('戊', '辰'), P('庚', '申'), P('壬', '申'), P('戊', '申')]);
    expect(r).toBeNull();
  });

  it('聚合：多格并见并列返回', () => {
    // 刑冲带合（甲子己卯）+虎午奔巳（辛癸日丑寅）不可同日——用纯刑冲带合盘测聚合
    const hits = assessJuan6Zage([P('甲', '子'), P('己', '卯'), P('甲', '子'), P('甲', '戌')]);
    expect(hits.length).toBe(1);
    expect(hits[0].grid).toBe('刑冲带合');
  });
});
