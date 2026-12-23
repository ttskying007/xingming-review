/**
 * B3066 元机赋批三收官锁（真缺口 2 判，B2117/B2119/B2303 后）
 * 语证：@465644「金生申酉巳丑火乡发福」@465822「木多得土财帛厚」（现行坐标）。
 * 对拍定谳：通会元机赋 84 句在 BXJF_005-088 条文桶全量在库；机判 yuanji_1（4 判）+yuanji_2（5 判）+
 * xuanji_fu（渊海同文互见 18 判）三层已布；本批清偿金生申酉（BXJF_28 机判首装）+木多得土（通会异文
 * 与渊海水多得土两判并立）。
 * 诚实不装：有格不喜官星（通会）vs 有格局喜官星（渊海 BXJF_006）异文相反登记；官贵太盛旺处必倾
 * （jishan_pian1 旺度评分项）；女犯伤官偏印（性别依赖）；运依赖句群；羊刃/桃花华盖/杂气/合官/
 * 官杀混杂（B1851/神煞域/B2005/B2375 各域已布）；身坐休囚（避双计）。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { assessYuanji3 } from '../../src/engine/bazi/bazi_yuanji_3.ts';
import type { PillarLite } from '../../src/engine/bazi/bazi_wuxing_shidi.ts';

const root = join(__dirname, '../..');
const src = readFileSync(join(root, 'src/engine/bazi/bazi_yuanji_3.ts'), 'utf-8');
const rep = readFileSync(join(root, 'src/engine/bazi/bazi_comprehensive_report.ts'), 'utf-8');
const p0 = readFileSync(join(root, 'src/engine/bazi/bazi_p0_passages.ts'), 'utf-8');

const P = (gan: string, zhi: string): PillarLite => ({ gan, zhi } as PillarLite);

describe('B3066 元机赋批三锁（语证 verbatim+2 判触发）', () => {
  it('语证 verbatim 2 锚在源码', () => {
    expect(src).toContain('金生申酉巳丑火乡发福');
    expect(src).toContain('木多得土财帛厚');
  });

  it('①金生申酉：庚日支申酉巳丑≥2（含申/酉≥1）触发；不足不触', () => {
    const r = assessYuanji3([P('庚', '申'), P('乙', '酉'), P('庚', '辰'), P('丁', '丑')], '庚');
    expect(r.hits.some((h) => h.rank === '金生申酉')).toBe(true);
    const r2 = assessYuanji3([P('庚', '午'), P('乙', '酉'), P('庚', '辰'), P('丁', '卯')], '庚');
    expect(r2.hits.some((h) => h.rank === '金生申酉')).toBe(false);
    const r3 = assessYuanji3([P('庚', '巳'), P('乙', '丑'), P('庚', '辰'), P('丁', '卯')], '庚');
    expect(r3.hits.some((h) => h.rank === '金生申酉')).toBe(false);
  });

  it('②木多得土：木（含藏）≥3+土≥1 触发；水多得土同例不误触木判', () => {
    const r = assessYuanji3([P('甲', '寅'), P('乙', '卯'), P('甲', '戌'), P('戊', '辰')], '甲');
    expect(r.hits.some((h) => h.rank === '木多得土')).toBe(true);
    const r2 = assessYuanji3([P('壬', '子'), P('壬', '子'), P('癸', '丑'), P('戊', '午')], '壬');
    expect(r2.hits.some((h) => h.rank === '木多得土')).toBe(false);
    expect(r2.hits.length).toBe(0);
  });

  it('对拍定谳锚：BXJF 条文桶（金坐申酉/水多得土）在库', () => {
    expect(p0).toContain('金坐申酉之中，火乡发福');
    expect(p0).toContain('水多得土，财多蓄');
    expect(p0).toContain('有格局，喜官星');
  });

  it('comprehensive 接线锚（B3066 批三）', () => {
    expect(rep).toContain("import { assessYuanji3 } from './bazi_yuanji_3.ts'; // B3066 元机赋批三");
    expect(rep).toContain('【三命通会·元机赋·${yj3.rank}】');
  });

  it('异文相反登记锚（有格不喜官星 vs 渊海有格喜官）', () => {
    expect(src).toContain('异文相反');
    expect(src).toContain('有格不喜官星');
  });
});
