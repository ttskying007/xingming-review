/**
 * B1807（三百六十一）论甲乙·十干四季用神明文判据实装锁
 * 语料：《三命通会》卷四「论甲乙」（sanming_tonghui.txt 124373~128401）。
 * 口径：甲乙日主按月支+他柱取语序首条命中（排除日柱 + 排除月支主气；月干五行计入）。
 * 诚实登记不实装：趋干/曲直类象格、行运吉凶、命例引证、日时特殊格（金神/乙亥时趋干等）；
 * 辰月无规则（语料「甲生季月」未覆盖）→ assess 返回 null 属诚实缺口。
 */
import { describe, it, expect } from 'vitest';
import { JIAYI_SIJI_RULES, assessJiaYiSiji, type PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi';
import { readFileSync } from 'node:fs';

const P = (s: string): PillarLite => ({ gan: s[0], zhi: s[1] });

describe('B1807 论甲乙四季用神', () => {
  it('规则表覆盖十一支且不含辰（辰月为诚实缺口）', () => {
    const covered = new Set(JIAYI_SIJI_RULES.map(r => r.yueZhi));
    expect(covered.has('辰')).toBe(false);
    for (const z of ['寅', '卯', '巳', '午', '未', '申', '酉', '戌', '亥', '子', '丑']) {
      expect(covered.has(z)).toBe(true);
    }
    expect(JIAYI_SIJI_RULES.length).toBe(34);
  });

  it('辰月返回 null（诚实缺口锁，补语后应翻转并同步删锁）', () => {
    expect(assessJiaYiSiji([P('庚子'), P('丙辰'), P('甲午'), P('庚午')], '甲')).toBeNull();
  });

  it('日主非甲乙返回 null；柱数不足返回 null', () => {
    expect(assessJiaYiSiji([P('庚子'), P('丙寅'), P('丙午'), P('庚午')], '丙')).toBeNull();
    expect(assessJiaYiSiji([P('庚子'), P('丙寅')], '甲')).toBeNull();
  });

  it('寅月金火同现：语序首条=金火相战优先于用金/用火', () => {
    const h = assessJiaYiSiji([P('庚子'), P('丙寅'), P('甲午'), P('庚午')], '甲');
    expect(h?.verdict).toContain('金火相战');
  });

  it('寅月见金无火：遇金用金成材（月干戊土不计干扰）', () => {
    const h = assessJiaYiSiji([P('庚子'), P('戊寅'), P('甲子'), P('庚辰')], '甲');
    expect(h?.verdict).toContain('遇金用金');
  });

  it('寅月见火无金：木火通明', () => {
    const h = assessJiaYiSiji([P('丁卯'), P('丙寅'), P('甲午'), P('丁卯')], '甲');
    expect(h?.verdict).toContain('木火通明');
  });

  it('寅月无金火：水土休死兜底', () => {
    const h = assessJiaYiSiji([P('壬子'), P('壬寅'), P('甲子'), P('癸亥')], '甲');
    expect(h?.verdict).toContain('水土休死');
  });

  it('卯月金火同现：金火相战', () => {
    const h = assessJiaYiSiji([P('辛巳'), P('辛卯'), P('乙巳'), P('庚辰')], '乙');
    expect(h?.verdict).toContain('金火相战');
  });

  it('巳月见金：夏木用金水', () => {
    const h = assessJiaYiSiji([P('壬子'), P('癸巳'), P('甲子'), P('庚午')], '甲');
    expect(h?.verdict).toContain('用金水');
  });

  it('巳月无金水：比肩火土兜底', () => {
    const h = assessJiaYiSiji([P('丁卯'), P('丁巳'), P('甲午'), P('丙寅')], '甲');
    expect(h?.verdict).toContain('比肩火土');
  });

  it('未月：土神连金用', () => {
    const h = assessJiaYiSiji([P('庚午'), P('辛未'), P('甲午'), P('戊辰')], '甲');
    expect(h?.verdict).toContain('土神');
  });

  it('申月甲见水：见印则吉；乙见水：不忌金多得印则贵', () => {
    const ha = assessJiaYiSiji([P('壬子'), P('壬申'), P('甲子'), P('癸酉')], '甲');
    expect(ha?.verdict).toContain('见印则吉');
    const hb = assessJiaYiSiji([P('壬子'), P('壬申'), P('乙卯'), P('癸酉')], '乙');
    expect(hb?.verdict).toContain('多得印则贵');
  });

  it('申月乙无水：乙多金贵（甲乙分论口径）', () => {
    const h = assessJiaYiSiji([P('庚午'), P('庚申'), P('乙卯'), P('辛巳')], '乙');
    expect(h?.verdict).toContain('乙多金贵');
  });

  it('酉月甲见水：正官得时；乙：秋官最强', () => {
    const ha = assessJiaYiSiji([P('壬申'), P('癸酉'), P('甲子'), P('庚辰')], '甲');
    expect(ha?.verdict).toContain('正官得时');
    const hb = assessJiaYiSiji([P('壬申'), P('癸酉'), P('乙卯'), P('庚辰')], '乙');
    expect(hb?.verdict).toContain('秋官最强');
  });

  it('戌月甲金火齐：一金一火入格；乙见木：比肩亥卯未佐之', () => {
    const ha = assessJiaYiSiji([P('庚午'), P('丙戌'), P('甲午'), P('庚辰')], '甲');
    expect(ha?.verdict).toContain('一金一火入格');
    const hb = assessJiaYiSiji([P('甲寅'), P('丙戌'), P('乙卯'), P('庚辰')], '乙');
    expect(hb?.verdict).toContain('比肩及亥卯未');
  });

  it('亥月金≥2：煞印官印格；见火土：食伤两旺；水≥2：水太盛；皆无：本印兜底', () => {
    const h1 = assessJiaYiSiji([P('庚子'), P('乙亥'), P('甲子'), P('辛未')], '甲');
    expect(h1?.verdict).toContain('煞印官印格');
    const h2 = assessJiaYiSiji([P('丙寅'), P('丁亥'), P('甲午'), P('戊辰')], '甲');
    expect(h2?.verdict).toContain('食伤两旺');
    const h3 = assessJiaYiSiji([P('壬子'), P('辛亥'), P('甲子'), P('癸亥')], '甲');
    expect(h3?.verdict).toContain('水太盛');
    const h4 = assessJiaYiSiji([P('甲寅'), P('乙亥'), P('甲寅'), P('甲寅')], '甲');
    expect(h4?.verdict).toContain('本印');
  });

  it('排除日柱：日柱自带五行不参与判定', () => {
    // 日柱甲午自带火，但被排除；他柱无火 → 走「遇金用金」而非「金火相战」
    const h = assessJiaYiSiji([P('庚子'), P('戊寅'), P('甲午'), P('庚辰')], '甲');
    expect(h?.verdict).toContain('遇金用金');
  });

  it('每条规则 quote 非空且 verdict 非空（语证完整性）', () => {
    for (const r of JIAYI_SIJI_RULES) {
      expect(r.quote.length).toBeGreaterThan(4);
      expect(r.verdict.length).toBeGreaterThan(4);
    }
  });

  it('huaqiNotes 接线锁：bazi_comprehensive_report 引用 assessJiaYiSiji 并输出论甲乙标注', () => {
    const src = readFileSync('src/engine/bazi/bazi_comprehensive_report.ts', 'utf-8');
    expect(src).toContain('assessJiaYiSiji');
    expect(src).toContain('论甲乙');
  });
});
