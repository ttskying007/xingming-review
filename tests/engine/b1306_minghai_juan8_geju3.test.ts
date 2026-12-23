/**
 * B1306 永久测试：命海卷八外格第三批（凤凰干/凤凰支/时墓）
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan8.txt（識典古籍 HY1442，B1297 落盘）
 * 「○原凰干」（凤凰干 OCR）「○鳳凰支」「○時墓論」段。
 * 锁：①三格注册 ②判定矩阵 ③时墓开库钥（刑冲破害）=breakConditions 标注（B497 体例）。
 */
import { describe, it, expect } from 'vitest';
import {
  detectBaziPatterns,
  getAllPatternDefinitions,
} from '../../src/engine/bazi/bazi_patterns';
import type { BaziChart, BaziScoring } from '../../src/engine/bazi/bazi_engine';

function chart(p: { y: string; m: string; d: string; h: string }): BaziChart {
  const mk = (gz: string) => ({ ganzhi: gz, gan: gz[0], zhi: gz[1] });
  return {
    year: mk(p.y), month: mk(p.m), day: mk(p.d), hour: mk(p.h),
  } as unknown as BaziChart;
}

const SCORING = { tenGodScores: {} } as unknown as BaziScoring;
const names = (c: BaziChart) => detectBaziPatterns(c, SCORING).map((d) => d.patternName);

describe('B1306 命海卷八外格第三批', () => {
  it('三格注册进 ALL_PATTERNS', () => {
    const defs = getAllPatternDefinitions().map((p) => p.name);
    for (const n of ['凤凰干格', '凤凰支格', '时墓格']) {
      expect(defs, `${n} 应注册`).toContain(n);
    }
  });

  it('凤凰干格：两甲合一己命中；无五合对 2+1 不中', () => {
    expect(names(chart({ y: '甲戌', m: '乙亥', d: '甲申', h: '己巳' }))).toContain('凤凰干格');
    // 两庚合一乙（原文例）
    expect(names(chart({ y: '庚子', m: '庚午', d: '乙卯', h: '丙寅' }))).toContain('凤凰干格');
    expect(names(chart({ y: '甲戌', m: '乙亥', d: '丙申', h: '丁巳' }))).not.toContain('凤凰干格');
    // 三甲（非 2+1）不中
    expect(names(chart({ y: '甲戌', m: '甲子', d: '甲申', h: '己巳' }))).not.toContain('凤凰干格');
  });

  it('凤凰支格：两子合一丑命中；无六合对 2+1 不中', () => {
    expect(names(chart({ y: '甲子', m: '丙子', d: '庚申', h: '丁丑' }))).toContain('凤凰支格');
    // 两丑合一子（原文例）
    expect(names(chart({ y: '丁丑', m: '己丑', d: '甲子', h: '庚午' }))).toContain('凤凰支格');
    expect(names(chart({ y: '甲子', m: '乙亥', d: '庚申', h: '丁卯' }))).not.toContain('凤凰支格');
  });

  it('时墓格：时支四库+藏财官命中；非库时支不中', () => {
    // 甲日时柱戊辰：辰藏戊乙癸，癸=正财入库
    expect(names(chart({ y: '甲子', m: '丙寅', d: '甲子', h: '戊辰' }))).toContain('时墓格');
    // 丙日时柱辛丑：丑藏己癸辛，癸=正官入库
    expect(names(chart({ y: '甲子', m: '丙寅', d: '丙午', h: '辛丑' }))).toContain('时墓格');
    // 时支非四库
    expect(names(chart({ y: '甲子', m: '丙寅', d: '甲子', h: '庚午' }))).not.toContain('时墓格');
  });

  it('时墓格开库钥：有刑冲破害=无破格标注；无钥=压伏标注降置信度（B497 体例）', () => {
    // 日支戌冲时支辰 → 有开库钥，无 breakReasons
    const keyed = detectBaziPatterns(chart({ y: '甲子', m: '丙寅', d: '甲戌', h: '戊辰' }), SCORING)
      .find((d) => d.patternName === '时墓格')!;
    expect(keyed).toBeDefined();
    expect(keyed.breakReasons ?? []).toHaveLength(0);
    // 日支子（与辰无冲害破刑）→ 无钥压伏标注
    const unkeyed = detectBaziPatterns(chart({ y: '甲子', m: '丙寅', d: '甲子', h: '戊辰' }), SCORING)
      .find((d) => d.patternName === '时墓格')!;
    expect(unkeyed.breakReasons?.join('')).toContain('压伏');
    expect(unkeyed.confidence).toBeLessThan(0.5);
  });
});
