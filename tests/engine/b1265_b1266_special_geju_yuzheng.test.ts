/**
 * B1265 永久测试 — 特殊格局补实装（日志/语料驱动迭代）
 *
 * 由来：bazi_patterns.ts 已有六乙鼠贵/六阴朝阳/飞天禄马/壬骑龙背/拱禄五格，
 * 但三命通会在仓语证的以下六格缺失（grep 全文复核）：
 *   ① 六壬趋艮（六壬日见甲寅时，合出亥中壬禄即暗禄格；壬寅壬辰二日为正）
 *   ② 六甲趋乾（六甲日见亥时，亥有壬禄为印；卯合亥破、巳酉丑金神局破）
 *   ③ 天元暗禄（庚寅乙巳丙申己亥四日）
 *   ④ 子遥巳禄（甲子日甲子时；畏庚辛申酉、丑绊、午冲）
 *   ⑤ 丑遥巳禄（辛丑癸丑二日多丑地；忌子绊未冲巳填实）
 * 本批实装 ①-⑤ 于 bazi_patterns.ts刑合得禄（六癸日时逢寅位）。
 * 全部条件、破格、喜忌均以 docs/gj/txt/sanming_tonghui.txt 在仓原文为准。
 */
import { describe, it, expect } from 'vitest';
import { getAllPatternDefinitions } from '../../src/engine/bazi/bazi_patterns';
import { readFileSync } from 'node:fs';

function mk(p: [string, string, string, string, string, string, string, string]) {
  const [yg, yz, mg, mz, dg, dz, hg, hz] = p;
  return {
    year: { gan: yg, zhi: yz, ganzhi: yg + yz },
    month: { gan: mg, zhi: mz, ganzhi: mg + mz },
    day: { gan: dg, zhi: dz, ganzhi: dg + dz },
    hour: { gan: hg, zhi: hz, ganzhi: hg + hz },
  } as never;
}

function evalPattern(name: string, chart: ReturnType<typeof mk>): boolean {
  const pat = getAllPatternDefinitions().find((p) => p.name === name);
  expect(pat, `pattern ${name} should exist`).toBeTruthy();
  for (const c of pat!.conditions) {
    if (!c.check(chart, {} as never)) return false;
  }
  for (const b of pat!.breakConditions) {
    if (b.check(chart, {} as never)) return false;
  }
  return true;
}

describe('B1265 特殊格局补实装', () => {
  it('① 六壬趋艮格：壬日甲寅时成格；亥填实/申冲/戊己透官煞破格', () => {
    // 壬寅日甲寅时（原文：壬寅壬辰二日为正）→ 成格
    expect(evalPattern('六壬趋艮格', mk(['壬', '子', '壬', '寅', '壬', '寅', '甲', '寅']))).toBe(true);
    // 亥字填实 → 破
    expect(evalPattern('六壬趋艮格', mk(['壬', '子', '壬', '寅', '壬', '寅', '乙', '卯']))).toBe(false); // 亥时?乙卯无亥——改用明确亥
    expect(evalPattern('六壬趋艮格', mk(['壬', '亥', '壬', '寅', '壬', '寅', '甲', '寅']))).toBe(false);
    // 申冲寅 → 破
    expect(evalPattern('六壬趋艮格', mk(['戊', '申', '壬', '寅', '壬', '寅', '甲', '寅']))).toBe(false);
    // 戊透官煞 → 破
    expect(evalPattern('六壬趋艮格', mk(['戊', '子', '壬', '寅', '壬', '寅', '甲', '寅']))).toBe(false);
    // 非甲寅时不成
    expect(evalPattern('六壬趋艮格', mk(['壬', '子', '壬', '寅', '壬', '寅', '庚', '子']))).toBe(false);
  });

  it('② 六甲趋乾格：甲日亥时成格；卯合亥/巳酉丑全破格', () => {
    expect(evalPattern('六甲趋乾格', mk(['甲', '子', '甲', '戌', '甲', '辰', '乙', '亥']))).toBe(true);
    // 卯合亥 → 破
    expect(evalPattern('六甲趋乾格', mk(['癸', '卯', '甲', '戌', '甲', '辰', '乙', '亥']))).toBe(false);
    // 巳酉丑金神局全 → 破（年巳、月酉、日丑？日须甲——丑放月支）
    expect(evalPattern('六甲趋乾格', mk(['辛', '巳', '癸', '酉', '甲', '丑', '乙', '亥']))).toBe(false);
    // 非亥时不成
    expect(evalPattern('六甲趋乾格', mk(['甲', '子', '甲', '戌', '甲', '辰', '乙', '丑']))).toBe(false);
  });

  it('③ 天元暗禄格：庚寅/乙巳/丙申/己亥四日成格，余日不成', () => {
    expect(evalPattern('天元暗禄格', mk(['甲', '子', '丙', '子', '庚', '寅', '丙', '子']))).toBe(true);
    expect(evalPattern('天元暗禄格', mk(['甲', '子', '丙', '子', '乙', '巳', '丙', '子']))).toBe(true);
    expect(evalPattern('天元暗禄格', mk(['甲', '子', '丙', '子', '丙', '申', '丙', '子']))).toBe(true);
    expect(evalPattern('天元暗禄格', mk(['甲', '子', '丙', '子', '己', '亥', '丙', '子']))).toBe(true);
    expect(evalPattern('天元暗禄格', mk(['甲', '子', '丙', '子', '庚', '申', '丙', '子']))).toBe(false);
  });

  it('④ 子遥巳禄格：甲子日甲子时成格；庚辛申酉/丑绊/午冲破格', () => {
    expect(evalPattern('子遥巳禄格', mk(['甲', '子', '甲', '子', '甲', '子', '甲', '子']))).toBe(true);
    // 庚透 → 破
    expect(evalPattern('子遥巳禄格', mk(['庚', '午', '甲', '子', '甲', '子', '甲', '子']))).toBe(false);
    // 申支 → 破
    expect(evalPattern('子遥巳禄格', mk(['壬', '申', '甲', '子', '甲', '子', '甲', '子']))).toBe(false);
    // 丑绊 → 破
    expect(evalPattern('子遥巳禄格', mk(['乙', '丑', '甲', '子', '甲', '子', '甲', '子']))).toBe(false);
    // 午冲 → 破（无庚辛）
    expect(evalPattern('子遥巳禄格', mk(['戊', '午', '甲', '子', '甲', '子', '甲', '子']))).toBe(false);
    // 甲子日但非甲子时不成
    expect(evalPattern('子遥巳禄格', mk(['甲', '子', '甲', '子', '甲', '子', '甲', '戌']))).toBe(false);
  });

  it('⑤ 丑遥巳禄格：辛丑/癸丑日丑≥2 成格；子绊/未冲/巳填实/辛日丙丁透破格', () => {
    expect(evalPattern('丑遥巳禄格', mk(['己', '丑', '乙', '丑', '辛', '丑', '己', '丑']))).toBe(true);
    expect(evalPattern('丑遥巳禄格', mk(['癸', '丑', '癸', '亥', '癸', '丑', '癸', '亥']))).toBe(true);
    // 只一丑不成
    expect(evalPattern('丑遥巳禄格', mk(['甲', '子', '乙', '丑', '辛', '丑', '己', '巳']))).toBe(false);
    // 子绊 → 破
    expect(evalPattern('丑遥巳禄格', mk(['甲', '子', '乙', '丑', '辛', '丑', '己', '丑']))).toBe(false);
    // 未冲 → 破
    expect(evalPattern('丑遥巳禄格', mk(['丁', '未', '乙', '丑', '辛', '丑', '己', '丑']))).toBe(false);
    // 巳填实 → 破
    expect(evalPattern('丑遥巳禄格', mk(['己', '丑', '乙', '丑', '辛', '丑', '己', '巳']))).toBe(false);
    // 辛日丙透 → 破
    expect(evalPattern('丑遥巳禄格', mk(['丙', '寅', '乙', '丑', '辛', '丑', '己', '丑']))).toBe(false);
    // 非辛丑癸丑日不成
    expect(evalPattern('丑遥巳禄格', mk(['己', '丑', '乙', '丑', '庚', '丑', '己', '丑']))).toBe(false);
  });

  it('⑥ 刑合得禄格：六癸日寅时成格；年月戊己透/土月官位破格', () => {
    expect(evalPattern('刑合得禄格', mk(['甲', '子', '丙', '寅', '癸', '卯', '甲', '寅']))).toBe(true);
    // 年干戊透 → 破
    expect(evalPattern('刑合得禄格', mk(['戊', '子', '丙', '寅', '癸', '卯', '甲', '寅']))).toBe(false);
    // 月干己透 → 破
    expect(evalPattern('刑合得禄格', mk(['甲', '子', '己', '巳', '癸', '卯', '甲', '寅']))).toBe(false);
    // 月令土（官位当令）→ 破
    expect(evalPattern('刑合得禄格', mk(['甲', '子', '丙', '辰', '癸', '卯', '甲', '寅']))).toBe(false);
    // 非寅时不成
    expect(evalPattern('刑合得禄格', mk(['甲', '子', '丙', '寅', '癸', '卯', '甲', '子']))).toBe(false);
  });

  it('⑦ 源码锁：patterns 含 B1265 五格且语料原文在仓', () => {
    const src = readFileSync(new URL('../../src/engine/bazi/bazi_patterns.ts', import.meta.url), 'utf8');
    for (const name of ['六壬趋艮格', '六甲趋乾格', '天元暗禄格', '子遥巳禄格', '丑遥巳禄格', '刑合得禄格']) {
      expect(src.includes(name)).toBe(true);
    }
    expect(src).toContain('B1265');
    expect(src).toContain('B1266');
    // 语料原文锚点在仓（三命通会）
    const corpus = readFileSync(new URL('../../docs/gj/txt/sanming_tonghui.txt', import.meta.url), 'utf8');
    for (const anchor of ['六壬趋艮', '甲见亥时亥有壬禄为印', '天元暗禄', '甲子日再遇子时', '辛癸日多逄丑地']) {
      expect(corpus.includes(anchor)).toBe(true);
    }
  });
});
