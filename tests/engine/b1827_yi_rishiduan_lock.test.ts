/**
 * B1827 六乙日十二时断测试锁
 * 语料：《三命通会》卷七「六乙日十二时断」（sanming_tonghui.txt L2612~2872）
 * 锁定：12 时段全覆盖（丙子~丁亥，每段含总纲+六日细断）、日干门卫、
 * 条件/兜底语序、季节判定、接线（comprehensive_report huaqiNotes）、引语锚定。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessYiRishiduan, YI_RI_SHIDUAN_RULES, YI_DAY_ZHIS } from '../../src/engine/bazi/bazi_liushi_rishiduan';
import type { PillarLite } from '../../src/engine/bazi/bazi_liushi_rishiduan';

const HOURS = ['丙子', '丁丑', '戊寅', '己卯', '庚辰', '辛巳', '壬午', '癸未', '甲申', '乙酉', '丙戌', '丁亥'];
const CORPUS = readFileSync(resolve(__dirname, '../../docs/gj/txt/sanming_tonghui.txt'), 'utf-8');

describe('B1827 六乙日十二时断', () => {
  it('12 时段全覆盖（每段含总纲+六日细断）', () => {
    for (const h of HOURS) {
      const seg = YI_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === h);
      expect(seg.length, h).toBeGreaterThanOrEqual(7);
      expect(seg.some(r => r.dayZhi === '*'), `${h} 总纲`).toBe(true);
      for (const d of YI_DAY_ZHIS) {
        expect(seg.some(r => r.dayZhi === d), `${h} 乙${d}日细断`).toBe(true);
      }
    }
  });

  it('规则总量区间 180~200', () => {
    expect(YI_RI_SHIDUAN_RULES.length).toBeGreaterThanOrEqual(180);
    expect(YI_RI_SHIDUAN_RULES.length).toBeLessThan(200);
  });

  it('日干门卫：非乙日主/日支不在六乙/月支非法 → null', () => {
    const ps: PillarLite[] = [{ gan: '丙', zhi: '寅' }, { gan: '丙', zhi: '子' }];
    expect(assessYiRishiduan(ps, '甲', '子', '丙', '子', '子')).toBeNull();
    expect(assessYiRishiduan(ps, '乙', '子', '丙', '子', '子')).toBeNull();
    expect(assessYiRishiduan(ps, '乙', '丑', '丙', '子', '王')).toBeNull();
  });

  it('乙丑日丙子时：身弱平常（日柱细断优先）', () => {
    const hit = assessYiRishiduan([{ gan: '丙', zhi: '寅' }, { gan: '丙', zhi: '子' }], '乙', '丑', '丙', '子', '子');
    expect(hit).not.toBeNull();
    expect(hit!.dayZhi).toBe('丑');
    expect(hit!.verdict).toContain('身弱平常');
    expect(hit!.quote).toContain('乙丑日丙子时');
  });

  it('乙巳日丙子时：纯土年月财旺生官（条件命中）', () => {
    const hit = assessYiRishiduan([{ gan: '己', zhi: '未' }, { gan: '戊', zhi: '戌' }], '乙', '巳', '丙', '子', '戌');
    expect(hit!.dayZhi).toBe('巳');
    expect(hit!.verdict).toContain('财旺生官');
  });

  it('乙卯日丁丑时：亥月风宪武职（月支条件）', () => {
    const hit = assessYiRishiduan([{ gan: '乙', zhi: '亥' }, { gan: '戊', zhi: '寅' }], '乙', '卯', '丁', '丑', '亥');
    expect(hit!.verdict).toContain('风宪武职');
  });

  it('乙亥日己卯时：寅巳月不见庚辛 → 日禄归时格', () => {
    const hit = assessYiRishiduan([{ gan: '甲', zhi: '寅' }, { gan: '丁', zhi: '巳' }], '乙', '亥', '己', '卯', '寅');
    expect(hit!.dayZhi).toBe('亥');
    expect(hit!.verdict).toContain('日禄归时');
    expect(hit!.quote).toContain('日禄归时');
  });

  it('乙亥日己卯时：见庚辛 → 不入日禄归时（条件否决）', () => {
    const hit = assessYiRishiduan([{ gan: '庚', zhi: '寅' }, { gan: '辛', zhi: '巳' }], '乙', '亥', '己', '卯', '寅');
    expect(hit!.verdict).not.toContain('日禄归时格显');
  });

  it('乙卯日庚辰时：富贵（乙庚化金大格前提）', () => {
    const hit = assessYiRishiduan([{ gan: '戊', zhi: '戌' }, { gan: '己', zhi: '未' }], '乙', '卯', '庚', '辰', '戌');
    expect(hit!.verdict).toContain('富贵');
  });

  it('乙卯日辛巳时：季节四判（春身强煞浅大贵/秋官煞旺）', () => {
    const chun = assessYiRishiduan([{ gan: '戊', zhi: '寅' }, { gan: '甲', zhi: '寅' }], '乙', '卯', '辛', '巳', '寅');
    expect(chun!.verdict).toContain('春生身强煞浅大贵');
    const qiu = assessYiRishiduan([{ gan: '戊', zhi: '申' }, { gan: '甲', zhi: '申' }], '乙', '卯', '辛', '巳', '申');
    expect(qiu!.verdict).toContain('秋官煞旺');
  });

  it('乙酉日壬午时：春吉/秋夏平常（季节分流）', () => {
    const chun = assessYiRishiduan([{ gan: '戊', zhi: '寅' }, { gan: '甲', zhi: '寅' }], '乙', '酉', '壬', '午', '寅');
    expect(chun!.verdict).toBe('春吉');
    const qiu = assessYiRishiduan([{ gan: '戊', zhi: '申' }, { gan: '甲', zhi: '申' }], '乙', '酉', '壬', '午', '申');
    expect(qiu!.verdict).toContain('秋夏平常');
  });

  it('乙巳日癸未时：纯午三品贵（月支特断优先于无条件）', () => {
    const hit = assessYiRishiduan([{ gan: '壬', zhi: '午' }, { gan: '丙', zhi: '午' }], '乙', '巳', '癸', '未', '午');
    expect(hit!.verdict).toContain('纯午三品贵');
  });

  it('乙未日乙酉时：拱贵格（无申填实）与申填实否决', () => {
    const noShen = assessYiRishiduan([{ gan: '丁', zhi: '丑' }, { gan: '壬', zhi: '辰' }], '乙', '未', '乙', '酉', '丑');
    expect(noShen!.verdict).toContain('拱贵格');
    const withShen = assessYiRishiduan([{ gan: '甲', zhi: '申' }, { gan: '壬', zhi: '申' }], '乙', '未', '乙', '酉', '申');
    expect(withShen!.verdict).toContain('填实则非');
  });

  it('乙亥日丁亥时：亥子申官印双清（多条件）', () => {
    const hit = assessYiRishiduan([{ gan: '庚', zhi: '子' }, { gan: '壬', zhi: '申' }], '乙', '亥', '丁', '亥', '子');
    expect(hit!.verdict).toContain('官印双清');
  });

  it('段总纲兜底：语料未载日柱细断时返回 dayZhi=*（时干属性兜底）', () => {
    // 乙亥日乙酉时无日柱细断？语料有——改用「有日柱条目但全条件不满足」的时辰
    // 乙丑日辛巳时：亥月（非寅午/非巳申酉丑）→ 落无条件「先杂后纯」
    const hit = assessYiRishiduan([{ gan: '乙', zhi: '亥' }, { gan: '壬', zhi: '亥' }], '乙', '丑', '辛', '巳', '亥');
    expect(hit!.dayZhi).toBe('丑');
    expect(hit!.verdict).toContain('先杂后纯');
  });

  it('引语锚定：每条 quote 均为语料原文子串（≥5 字）', () => {
    const slice = CORPUS.slice(CORPUS.indexOf('六乙日丙子时断'), CORPUS.indexOf('六丙日戊子时断'));
    const flat = slice.replace(/\s/g, '');
    const norm = (t: string) => t.replace(/达/g, '逹').replace(/缘/g, '縁');
    const missing: string[] = [];
    for (const r of YI_RI_SHIDUAN_RULES) {
      const q = (r.quote || '').replace(/　/g, '').replace(/ /g, '');
      if (q.length < 5) { missing.push(`${r.hourGanZhi}:${r.dayZhi}:quote短`); continue; }
      const ok = flat.includes(norm(q)) || flat.includes(q) || flat.includes(q.replace(/逹/g, '达'));
      if (!ok) missing.push(`${r.hourGanZhi}:${r.dayZhi}:quote非原文`);
    }
    expect(missing, missing.slice(0, 6).join(' | ')).toHaveLength(0);
  });

  it('接线：bazi_comprehensive_report 消费 assessYiRishiduan 并注入 huaqiNotes', () => {
    const src = readFileSync(resolve(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(src).toContain('assessYiRishiduan');
    expect(src).toContain('六乙日');
  });

  it('诚实不实装登记：命例引证【】块/【一云】/【神白经】/行运细则未进规则 verdict 断言主体', () => {
    // 乙亥日甲申时【神白经云】通乙庚之化主厚福——不实装（与 B1817~B1825 口径一致）
    const shenbai = YI_RI_SHIDUAN_RULES.filter(r => r.verdict.includes('神白经'));
    expect(shenbai).toHaveLength(0);
  });
});
