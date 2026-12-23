/**
 * B3070 锁：心镜五七赋批三（补遗 5 判）
 * 断言四：①语料段 5 锚原文在位②5 判各自触发③同批互不误触④接线/防回归锚。
 * 测试例设计防误触：每例只满足单判条件（对照 B3059 坑）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessXinjing3 } from '../../src/engine/bazi/bazi_xinjing_3.ts';
import { assessSanqi } from '../../src/engine/bazi/bazi_sanqi_ren.ts';

const corpus = readFileSync(resolve(__dirname, '../../docs/古籍原文/三命通会_殆知阁.txt'), 'utf-8');
const seg = corpus.slice(468167, 468980);

const P = (g: string, z: string) => ({ gan: g, zhi: z });

describe('B3070 心镜五七赋批三', () => {
  it('语料段 5 锚原文在位', () => {
    expect(seg).toContain('生逢贵人值孤寡决定为僧也');
    expect(seg).toContain('六害当权逢刃煞少年多夭折');
    expect(seg).toContain('相刑羊刃并煞伤必主上法塲');
    expect(seg).toContain('天月二徳为救神百灾不为防');
    expect(seg).toContain('三竒连禄马'); // 全句含 PUA \uef6e（名誉[PUA]天下），短锚避（B3065 铁律）
  });

  it('①僧道孤寡：孤寡×天乙（戌年组孤亥寡未；庚日天乙丑未）', () => {
    const r = assessXinjing3([P('戊', '戌'), P('丙', '子'), P('庚', '子'), P('己', '未')], '庚');
    expect(r.hits.map((h) => h.rank)).toContain('僧道孤寡');
    // 反例：孤寡在柱但贵人不在 → 不触发（午年组{申,辰} vs 天乙{丑,未}）
    const r2 = assessXinjing3([P('甲', '子'), P('丙', '子'), P('庚', '子'), P('庚', '午')], '庚');
    expect(r2.hits.map((h) => h.rank)).not.toContain('僧道孤寡');
  });

  it('②六害刃煞：六害对+羊刃（甲日刃卯；子未害）', () => {
    const r = assessXinjing3([P('甲', '子'), P('丁', '卯'), P('甲', '子'), P('辛', '未')], '甲');
    expect(r.hits.map((h) => h.rank)).toContain('六害刃煞');
    // 反例：害对在柱、无刃无杀
    const r2 = assessXinjing3([P('甲', '子'), P('丙', '寅'), P('甲', '子'), P('己', '未')], '甲');
    expect(r2.hits.map((h) => h.rank)).not.toContain('六害刃煞');
  });

  it('③刑羊刃法场：羊刃+三刑对组（甲日刃卯；寅巳刑）', () => {
    const r = assessXinjing3([P('甲', '寅'), P('丁', '卯'), P('甲', '寅'), P('己', '巳')], '甲');
    expect(r.hits.map((h) => h.rank)).toContain('刑羊刃法场');
  });

  it('④二德救神：天德在柱（未月天德甲→甲透）', () => {
    const r = assessXinjing3([P('丁', '未'), P('丁', '未'), P('甲', '申'), P('甲', '戌')], '甲');
    expect(r.hits.map((h) => h.rank)).toContain('二德救神');
  });

  it('⑤三奇连禄马：乙丙丁+禄/马（甲日禄寅）', () => {
    const sq = assessSanqi([P('乙', '丑'), P('丙', '寅'), P('丁', '卯'), P('甲', '戌')]);
    expect(sq.hit).toBe(true);
    const r = assessXinjing3([P('乙', '丑'), P('丙', '寅'), P('丁', '卯'), P('甲', '戌')], '甲');
    expect(r.hits.map((h) => h.rank)).toContain('三奇连禄马');
  });

  it('接线锚+防误触（无条件不触发）', () => {
    const src = readFileSync(resolve(__dirname, '../../src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
    expect(src).toContain("import { assessXinjing3 } from './bazi_xinjing_3.ts'");
    expect(src).toContain('【三命通会·心镜五七赋·${xj3.rank}】');
    const r = assessXinjing3([P('丙', '子'), P('辛', '卯'), P('丙', '寅'), P('己', '丑')], '丙');
    expect(r.hits.length).toBe(0);
  });
});
