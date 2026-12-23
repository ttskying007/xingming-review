/**
 * B1305 永久测试：命海卷八外格第二批（天地德合/君臣庆会/三合聚集/神藏煞没/四位纯全）
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan8.txt（識典古籍 HY1442，B1297 落盘）
 * 「○天地德合格」「○君臣慶會格」「○三合聚集」「○神藏煞没」「○四位純全」段。
 * 锁：①五格注册 ②判定矩阵（原文例照搬命中）③同旬判据（君臣庆会与天地德合区分）
 * ④单源（LIU_HE/TIANGAN_WUHE/findGanzhiIndex）。
 */
import { describe, it, expect } from 'vitest';
import {
  detectBaziPatterns,
  getAllPatternDefinitions,
} from '../../src/engine/bazi/bazi_patterns';
import { LIU_HE } from '../../src/engine/constants';
import { TIANGAN_WUHE } from '../../src/engine/bazi/bazi_hehua';
import type { BaziChart, BaziScoring } from '../../src/engine/bazi/bazi_engine';

function chart(p: { y: string; m: string; d: string; h: string }): BaziChart {
  const mk = (gz: string) => ({ ganzhi: gz, gan: gz[0], zhi: gz[1], nayin: nyOf(gz) });
  return {
    year: mk(p.y), month: mk(p.m), day: mk(p.d), hour: mk(p.h),
  } as unknown as BaziChart;
}

/** 纳音五行尾字（三合聚集纳音支用；与 bazi/ganzhi NAYIN_MAP 同口径的六旬子集） */
function nyOf(gz: string): string {
  const map: Record<string, string> = {
    壬子: '桑柘木', 癸丑: '桑柘木', 庚寅: '松柏木', 辛卯: '松柏木',
    戊戌: '平地木', 己亥: '平地木', 甲子: '海中金', 乙丑: '海中金',
    丙寅: '炉中火', 丁卯: '炉中火', 戊午: '天上火', 己未: '天上火',
  };
  return map[gz] ?? '';
}

const SCORING = { tenGodScores: {} } as unknown as BaziScoring;
const names = (c: BaziChart) => detectBaziPatterns(c, SCORING).map((d) => d.patternName);

describe('B1305 命海卷八外格第二批', () => {
  it('五格注册进 ALL_PATTERNS', () => {
    const defs = getAllPatternDefinitions().map((p) => p.name);
    for (const n of ['天地德合格', '君臣庆会格', '三合聚集格', '神藏煞没格', '四位纯全格']) {
      expect(defs, `${n} 应注册`).toContain(n);
    }
  });

  it('单源：天干五合表与地支六合判据核对', () => {
    expect(TIANGAN_WUHE).toHaveLength(5);
    expect(TIANGAN_WUHE[0]).toEqual(['甲', '己', '土']);
    expect(LIU_HE['子']).toBe('丑');
    expect(LIU_HE['戌']).toBe('卯');
    expect(LIU_HE['辰']).toBe('酉');
  });

  it('天地德合格：原文例甲子见己丑命中 + 干合支不合不中', () => {
    // 原文例：甲子见己丑（甲己合+子丑合）
    expect(names(chart({ y: '甲子', m: '丙寅', d: '己丑', h: '壬午' }))).toContain('天地德合格');
    // 干合而支不合：甲子见己卯 → 非天地德合
    expect(names(chart({ y: '甲子', m: '丙寅', d: '己卯', h: '壬午' }))).not.toContain('天地德合格');
    // 支合而干不合：子丑合无干合
    expect(names(chart({ y: '甲子', m: '丙寅', d: '辛丑', h: '壬午' }))).not.toContain('天地德合格');
  });

  it('君臣庆会格：原文例甲戌见己卯（同旬）命中；异旬天地德合不中君臣', () => {
    // 原文例：甲戌见己卯（戌卯合+甲己合；甲戌=甲戌旬、己卯同旬）
    expect(names(chart({ y: '甲戌', m: '丙寅', d: '己卯', h: '壬午' }))).toContain('君臣庆会格');
    // 甲子见己丑：天地德合但己丑(甲申旬)与甲子(甲子旬)异旬 → 不命中君臣
    expect(names(chart({ y: '甲子', m: '丙寅', d: '己丑', h: '壬午' }))).not.toContain('君臣庆会格');
    // 异旬：甲戌(甲戌旬)见己丑(甲子旬)——戌丑不相合，此例仅证同旬不误判
    // 干合支合但异旬：甲寅(甲寅旬 idx50) 见己亥(甲午旬 idx35)? 甲己合+寅亥合，异旬 → 仅天地德合
    expect(names(chart({ y: '甲寅', m: '丙寅', d: '己亥', h: '壬午' }))).toContain('天地德合格');
    expect(names(chart({ y: '甲寅', m: '丙寅', d: '己亥', h: '壬午' }))).not.toContain('君臣庆会格');
  });

  it('三合聚集格：干三位/支三位/纳音三位命中；两位不中', () => {
    // 干三位（原文例三乙）
    expect(names(chart({ y: '乙丑', m: '乙酉', d: '丁巳', h: '乙巳' }))).toContain('三合聚集格');
    // 支三位（原文例三寅）
    expect(names(chart({ y: '丙寅', m: '庚寅', d: '戊寅', h: '戊午' }))).toContain('三合聚集格');
    // 纳音三位（桑柘木×2+松柏木+平地木=3木）——用真实纳音柱
    expect(names(chart({ y: '壬子', m: '癸丑', d: '庚寅', h: '戊戌' }))).toContain('三合聚集格');
    // 无三位
    expect(names(chart({ y: '甲子', m: '丙寅', d: '戊辰', h: '庚午' }))).not.toContain('三合聚集格');
  });

  it('神藏煞没格：阳组甲庚丙壬全/阴组乙辛丁癸全命中；缺一不中', () => {
    expect(names(chart({ y: '甲子', m: '庚午', d: '丙寅', h: '壬午' }))).toContain('神藏煞没格');
    expect(names(chart({ y: '乙丑', m: '辛巳', d: '丁卯', h: '癸未' }))).toContain('神藏煞没格');
    // 甲庚丙戊缺壬不中
    expect(names(chart({ y: '甲子', m: '庚午', d: '丙寅', h: '戊辰' }))).not.toContain('神藏煞没格');
    // 重复干不中（甲庚丙甲）
    expect(names(chart({ y: '甲子', m: '庚午', d: '丙寅', h: '甲午' }))).not.toContain('神藏煞没格');
  });

  it('四位纯全格：四生/四正/四墓全命中；有重支不中', () => {
    expect(names(chart({ y: '甲寅', m: '壬申', d: '丁巳', h: '辛亥' }))).toContain('四位纯全格');
    expect(names(chart({ y: '甲子', m: '庚午', d: '丁卯', h: '辛酉' }))).toContain('四位纯全格');
    expect(names(chart({ y: '甲辰', m: '庚戌', d: '丁丑', h: '辛未' }))).toContain('四位纯全格');
    // 重支：子午卯子缺酉不中
    expect(names(chart({ y: '甲子', m: '庚午', d: '丁卯', h: '甲子' }))).not.toContain('四位纯全格');
  });
});
