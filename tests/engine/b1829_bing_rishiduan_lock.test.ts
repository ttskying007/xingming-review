/**
 * B1829 六丙日十二时断测试锁
 * 语料：《三命通会》卷七「六丙日十二时断」（sanming_tonghui.txt L2873~3132）
 * 锁定：12 时段全覆盖（戊子~己亥，每段含总纲+六日细断）、日干门卫、
 * 条件/兜底语序、季节判定、月支特断、接线（comprehensive_report huaqiNotes）、
 * 引语锚定（quote 为语料原文子串 ≥5 字，异体字映射）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessBingRishiduan, BING_RI_SHIDUAN_RULES, BING_DAY_ZHIS } from '../../src/engine/bazi/bazi_liushi_rishiduan';
import type { PillarLite } from '../../src/engine/bazi/bazi_liushi_rishiduan';

const HOURS = ['戊子', '己丑', '庚寅', '辛卯', '壬辰', '癸巳', '甲午', '乙未', '丙申', '丁酉', '戊戌', '己亥'];
const CORPUS = readFileSync(resolve(__dirname, '../../docs/gj/txt/sanming_tonghui.txt'), 'utf-8');

describe('B1829 六丙日十二时断', () => {
  it('12 时段全覆盖（每段含总纲+六日细断）', () => {
    for (const h of HOURS) {
      const seg = BING_RI_SHIDUAN_RULES.filter(r => r.hourGanZhi === h);
      expect(seg.length, h).toBeGreaterThanOrEqual(7);
      expect(seg.some(r => r.dayZhi === '*'), `${h} 总纲`).toBe(true);
      for (const d of BING_DAY_ZHIS) {
        expect(seg.some(r => r.dayZhi === d), `${h} 丙${d}日细断`).toBe(true);
      }
    }
  });

  it('规则总量区间 270~290', () => {
    expect(BING_RI_SHIDUAN_RULES.length).toBeGreaterThanOrEqual(270);
    expect(BING_RI_SHIDUAN_RULES.length).toBeLessThan(290);
  });

  it('日干门卫：非丙日主/日支不在六丙/月支非法 → null', () => {
    const ps: PillarLite[] = [{ gan: '壬', zhi: '辰' }, { gan: '庚', zhi: '子' }];
    expect(assessBingRishiduan(ps, '甲', '子', '戊', '子', '子')).toBeNull();
    expect(assessBingRishiduan(ps, '丙', '丑', '戊', '子', '子')).toBeNull();
    expect(assessBingRishiduan(ps, '丙', '子', '戊', '子', '王')).toBeNull();
  });

  it('丙子日戊子时：寅月木生火大贵（月支条件）', () => {
    const hit = assessBingRishiduan([{ gan: '庚', zhi: '寅' }, { gan: '壬', zhi: '寅' }], '丙', '子', '戊', '子', '寅');
    expect(hit).not.toBeNull();
    expect(hit!.dayZhi).toBe('子');
    expect(hit!.verdict).toContain('大贵');
    expect(hit!.quote).toContain('寅巳卯未月');
  });

  it('丙午日戊子时：柱透壬 → 日刃格要官煞制合；纯子 → 子午双包', () => {
    const ctrl = assessBingRishiduan([{ gan: '壬', zhi: '辰' }, { gan: '癸', zhi: '巳' }], '丙', '午', '戊', '子', '辰');
    expect(ctrl!.verdict).toContain('日刃格');
    const dual = assessBingRishiduan([{ gan: '庚', zhi: '子' }, { gan: '甲', zhi: '子' }], '丙', '午', '戊', '子', '子');
    expect(dual!.verdict).toContain('子午双包');
  });

  it('丙寅日戊子时：忌癸巳月刑（干支组合条件）', () => {
    const hit = assessBingRishiduan([{ gan: '癸', zhi: '巳' }, { gan: '甲', zhi: '午' }], '丙', '寅', '戊', '子', '巳');
    expect(hit!.verdict).toContain('癸巳月刑');
  });

  it('丙戌日己丑时：辰未四库全火土成局大富', () => {
    const hit = assessBingRishiduan([{ gan: '壬', zhi: '辰' }, { gan: '乙', zhi: '未' }], '丙', '戌', '己', '丑', '辰');
    expect(hit!.verdict).toContain('四库全');
  });

  it('丙午日庚寅时：年月无壬癸子未巳字 → 飞天禄马贵（否决条件）', () => {
    const fth = assessBingRishiduan([{ gan: '甲', zhi: '戌' }, { gan: '乙', zhi: '亥' }], '丙', '午', '庚', '寅', '戌');
    expect(fth!.verdict).toContain('飞天禄马');
    const blocked = assessBingRishiduan([{ gan: '壬', zhi: '申' }, { gan: '癸', zhi: '酉' }], '丙', '午', '庚', '寅', '申');
    expect(blocked!.verdict).not.toContain('飞天禄马');
  });

  it('丙子日辛卯时：卯月子卯相刑伤妻害子', () => {
    const hit = assessBingRishiduan([{ gan: '辛', zhi: '卯' }, { gan: '丁', zhi: '酉' }], '丙', '子', '辛', '卯', '卯');
    expect(hit!.verdict).toContain('子卯相刑');
  });

  it('丙寅日壬辰时：寅卯辰丑未月大贵/巳午戌月亦贵（季节月支）', () => {
    const a = assessBingRishiduan([{ gan: '庚', zhi: '寅' }, { gan: '己', zhi: '丑' }], '丙', '寅', '壬', '辰', '丑');
    expect(a!.verdict).toContain('寅卯辰丑未年月大贵');
    const b = assessBingRishiduan([{ gan: '癸', zhi: '巳' }, { gan: '戊', zhi: '戌' }], '丙', '寅', '壬', '辰', '午');
    expect(b!.verdict).toContain('巳午戌年月亦贵');
  });

  it('丙子日癸巳时：互换禄马（日柱细断优先）', () => {
    const hit = assessBingRishiduan([{ gan: '庚', zhi: '子' }, { gan: '丙', zhi: '戌' }], '丙', '子', '癸', '巳', '戌');
    expect(hit!.dayZhi).toBe('子');
    expect(hit!.verdict).toContain('互换禄马');
  });

  it('丙戌日甲午时：季节四判（春吉/夏孤克/秋吉子少）', () => {
    const chun = assessBingRishiduan([{ gan: '庚', zhi: '寅' }, { gan: '己', zhi: '卯' }], '丙', '戌', '甲', '午', '寅');
    expect(chun!.verdict).toBe('春生吉');
    const xia = assessBingRishiduan([{ gan: '甲', zhi: '午' }, { gan: '庚', zhi: '寅' }], '丙', '戌', '甲', '午', '午');
    expect(xia!.verdict).toContain('夏孤克');
  });

  it('丙申日丙申时：子辰年月东运贵；亥卯未吉', () => {
    const a = assessBingRishiduan([{ gan: '壬', zhi: '子' }, { gan: '甲', zhi: '辰' }], '丙', '申', '丙', '申', '子');
    expect(a!.verdict).toContain('东运贵');
    const b = assessBingRishiduan([{ gan: '乙', zhi: '亥' }, { gan: '丁', zhi: '未' }], '丙', '申', '丙', '申', '亥');
    expect(b!.verdict).toContain('亥卯未吉');
  });

  it('丙戌日丙申时：柱无壬癸亥子酉 → 拱格贵（否决条件）', () => {
    const clean = assessBingRishiduan([{ gan: '戊', zhi: '戌' }, { gan: '甲', zhi: '午' }], '丙', '戌', '丙', '申', '戌');
    expect(clean!.verdict).toContain('拱格');
    const filled = assessBingRishiduan([{ gan: '壬', zhi: '辰' }, { gan: '庚', zhi: '子' }], '丙', '戌', '丙', '申', '子');
    expect(filled!.verdict).not.toContain('作拱格');
  });

  it('丙戌日戊戌时：通寅巳午戌火局 → 福寿双全大贵（三合会局条件）', () => {
    const hit = assessBingRishiduan([{ gan: '庚', zhi: '寅' }, { gan: '己', zhi: '亥' }], '丙', '戌', '戊', '戌', '亥');
    expect(hit!.verdict).not.toContain('福寿双全');
    const fire = assessBingRishiduan([{ gan: '庚', zhi: '寅' }, { gan: '戊', zhi: '戌' }], '丙', '戌', '戊', '戌', '寅');
    expect(fire!.verdict).toContain('福寿双全');
  });

  it('丙子日己亥时：子月行东运大贵（月支特断）', () => {
    const hit = assessBingRishiduan([{ gan: '庚', zhi: '子' }, { gan: '戊', zhi: '子' }], '丙', '子', '己', '亥', '子');
    expect(hit!.verdict).toContain('子月行东运大贵');
  });

  it('段总纲兜底：条件全不中落日柱无条件条/总纲', () => {
    // 丙辰日己丑时：申亥化水/戌冲库/寅午炎上全不中 → 无条件条「化水则吉…」前有条目兜底？
    // 语料丙辰日己丑时三条件+无条件「申亥年月化水则吉不化寿促」主体——
    // 全不中时 fallback 到该日柱无条件条（verdict 含申亥化水）：
    const hit = assessBingRishiduan([{ gan: '辛', zhi: '卯' }, { gan: '丁', zhi: '酉' }], '丙', '辰', '己', '丑', '卯');
    expect(hit).not.toBeNull();
    // 语料丙辰日己丑时仅载三条条件（申亥化水/戌冲库/寅午炎上），
    // 全不中时段总纲兜底（语料未载该日柱无条件断语）
    expect(hit!.dayZhi).toBe('*');
  });

  it('引语锚定：每条 quote 均为语料原文子串（≥5 字）', () => {
    const slice = CORPUS.slice(CORPUS.indexOf('六丙日戊子时断'), CORPUS.indexOf('六丁日庚子时断'));
    const flat = slice.replace(/\s/g, '');
    const norm = (t: string) => t.replace(/达/g, '逹').replace(/缘/g, '縁').replace(/绝/g, '絶');
    const missing: string[] = [];
    for (const r of BING_RI_SHIDUAN_RULES) {
      const q = (r.quote || '').replace(/　/g, '').replace(/ /g, '');
      if (q.length < 5) { missing.push(`${r.hourGanZhi}:${r.dayZhi}:quote短`); continue; }
      const ok = flat.includes(norm(q)) || flat.includes(q) || flat.includes(q.replace(/逹/g, '达').replace(/絶/g, '绝'));
      if (!ok) missing.push(`${r.hourGanZhi}:${r.dayZhi}:quote非原文`);
    }
    expect(missing, missing.slice(0, 6).join(' | ')).toHaveLength(0);
  });

  it('接线：bazi_comprehensive_report 消费 assessBingRishiduan 并注入 huaqiNotes', () => {
    const src = readFileSync(resolve(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(src).toContain('assessBingRishiduan');
    expect(src).toContain('六丙日');
  });

  it('诚实不实装登记：命例引证【】块/【一云】/【神白经】/诗诀局名未进 verdict', () => {
    const shenbai = BING_RI_SHIDUAN_RULES.filter(r => r.verdict.includes('神白经'));
    expect(shenbai).toHaveLength(0);
    // 局名（食神迎马局/炎火添柴局等）不作为独立规则——允许 verdict 括注提及
    // 但不得整条只有局名（quote 锚定已保证语料实义）。
    const juOnly = BING_RI_SHIDUAN_RULES.filter(r => /局$/.test(r.verdict) && r.verdict.length < 12);
    expect(juOnly).toHaveLength(0);
  });
});
