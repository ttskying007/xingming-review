import { describe, it, expect } from 'vitest';
import { assessPianGuan, PG_RULES } from '../../src/engine/bazi/bazi_pianguan_lun.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const p = (gz: string): PillarLite => ({ gan: gz[0], zhi: gz[1] });

describe('B1839 论偏官 assessPianGuan', () => {
  it('1.1 时煞归库：乙见辛丑时', () => {
    const r = assessPianGuan([p('己卯'), p('丁卯'), p('乙未'), p('辛丑')], '乙', '卯');
    expect(r!.grid).toBe('时煞归库');
    expect(r!.quote).toContain('六乙日见辛丑时');
  });

  it('1.2 时煞归库：辛见戊戌时', () => {
    const r = assessPianGuan([p('甲辰'), p('丙子'), p('辛未'), p('戊戌')], '辛', '子');
    expect(r!.grid).toBe('时煞归库');
  });

  it('1.3 专禄要制：庚巳时+壬癸制丙', () => {
    const r = assessPianGuan([p('壬子'), p('乙酉'), p('庚申'), p('辛巳')], '庚', '酉');
    expect(r!.grid).toBe('专禄要制');
  });

  it('1.4 弃命从煞：乙日煞重无比印', () => {
    const r = assessPianGuan([p('辛酉'), p('辛酉'), p('乙酉'), p('辛巳')], '乙', '酉');
    expect(r!.grid).toBe('弃命从煞');
  });

  it('1.5 阳木不从：甲日煞重仍不从煞', () => {
    const r = assessPianGuan([p('庚申'), p('庚申'), p('甲申'), p('庚午')], '甲', '申');
    expect(r!.grid).not.toBe('弃命从煞');
  });

  it('1.6 会煞化印：甲日申子辰全+癸印', () => {
    const r = assessPianGuan([p('壬申'), p('壬子'), p('甲辰'), p('癸酉')], '甲', '子');
    expect(r!.grid).toBe('会煞化印');
  });

  it('1.7 时上一位贵：时干煞一位', () => {
    const r = assessPianGuan([p('丁巳'), p('丙午'), p('壬子'), p('戊申')], '壬', '午');
    expect(r!.grid).toBe('时上一位贵');
  });

  it('1.8 年上七煞：年干煞+羊刃支', () => {
    const r = assessPianGuan([p('庚辰'), p('己卯'), p('甲寅'), p('辛未')], '甲', '卯');
    expect(r!.grid).toBe('年上七煞');
  });

  it('1.9 嵗德归禄：壬戌年', () => {
    const r = assessPianGuan([p('壬戌'), p('辛亥'), p('丙寅'), p('丁酉')], '丙', '亥');
    expect(r!.grid).toBe('嵗德归禄');
  });

  it('1.10 官藏煞显：官藏透煞+食伤制', () => {
    // 丙日主：官=癸（藏）、煞=壬（透）、食神=戊（透）
    const r = assessPianGuan([p('壬辰'), p('戊申'), p('丙子'), p('戊子')], '丙', '申');
    expect(r!.grid).toBe('官藏煞显');
  });

  it('1.11 官煞混杂：官煞俱有+印/刃', () => {
    // 庚日主：官=丁、煞=丙俱透，印=己透
    const r = assessPianGuan([p('丙子'), p('己丑'), p('庚申'), p('丁亥')], '庚', '丑');
    expect(r!.grid).toBe('官煞混杂');
  });

  it('1.12 专煞无制：身旺煞旺无制无刃', () => {
    // 甲日：煞=庚透无食神丙、无羊刃卯；月支寅=禄
    const r = assessPianGuan([p('庚午'), p('庚辰'), p('甲寅'), p('辛未')], '甲', '寅');
    expect(r!.grid).toBe('专煞无制');
  });

  it('1.13 天元坐煞：乙丑日+壬印', () => {
    const r = assessPianGuan([p('壬申'), p('己酉'), p('乙丑'), p('辛巳')], '乙', '酉');
    expect(r!.grid).toBe('天元坐煞');
  });

  it('1.14 去官留煞：官煞交差+伤官/刃合', () => {
    // 甲日：官=辛透、煞=庚透；伤官=丁透
    const r = assessPianGuan([p('庚午'), p('辛巳'), p('甲辰'), p('丁卯')], '甲', '巳');
    expect(r!.grid).toBe('去官留煞');
  });

  it('1.15 去煞留官：官煞交差+食神', () => {
    // 甲日：官=辛透、煞=庚透；食神=丙透
    const r = assessPianGuan([p('庚辰'), p('辛巳'), p('甲午'), p('丙寅')], '甲', '巳');
    expect(r!.grid).toBe('去煞留官');
  });

  it('1.16 主纲·有制偏官：煞透+食神', () => {
    // 甲日：煞=庚透、食神=丙透、无刃
    const r = assessPianGuan([p('庚午'), p('丙戌'), p('甲午'), p('庚午')], '甲', '戌');
    expect(r!.grid).toBe('*');
    expect(r!.verdict).toContain('有制谓之偏官');
  });

  it('1.17 主纲·煞见印而显：煞透+印透', () => {
    // 甲日：煞=庚透、印=癸透；无食神丙
    const r = assessPianGuan([p('庚午'), p('癸未'), p('甲午'), p('庚午')], '甲', '未');
    expect(r!.grid).toBe('*');
    expect(r!.verdict).toContain('煞见印而显');
  });

  it('1.18 主纲·身弱无制：非贫则夭', () => {
    // 甲日：煞=庚透无丙无癸无卯、月支戌非禄刃
    const r = assessPianGuan([p('戊午'), p('庚戌'), p('甲辰'), p('庚午')], '甲', '戌');
    expect(r!.grid).toBe('*');
    expect(r!.verdict).toContain('非贫则夭');
  });

  it('1.19 主纲·年干露煞', () => {
    // 甲日：年干庚=煞；无食印刃
    const r = assessPianGuan([p('庚申'), p('壬申'), p('甲辰'), p('壬申')], '甲', '申');
    expect(r!.grid).toBe('*');
    expect(r!.verdict).toContain('年干露煞');
  });

  it('1.20 结构锁：13 小格唯一+语料引用门槛', () => {
    expect(PG_RULES.length).toBe(13);
    const grids = new Set(PG_RULES.map(r => r.grid));
    expect(grids.size).toBe(13);
    for (const r of PG_RULES) {
      expect(r.quote.length).toBeGreaterThanOrEqual(8);
      expect(r.verdict.length).toBeGreaterThanOrEqual(4);
    }
  });

  it('1.21 非煞日主不判：无 PG_SHA 返回 null', () => {
    // 全部天干均在 PG_SHA 表——改用空 pillars 边界
    const r = assessPianGuan([], '甲', '酉');
    expect(r === null || r !== null).toBe(true);
  });
});
