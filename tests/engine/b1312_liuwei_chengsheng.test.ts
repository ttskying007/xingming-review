/**
 * B1312 永久测试：命海卷八外格第四批——六位相乘格实装 + 集福发福归档
 *
 * 语源：docs/gj/txt/minghai_quanbian_juan8.txt @20188（B1297 落盘）：
 * 「○六位相乘，此謂年月曰侍胎。命六位相乘，合起十二支申，無有欠缺也。」
 * 判据：年月日时+胎元+命宫六位地支两两相合成三对六合、无缺。
 * 集福发福归档裁定：「生旺之气/支干吉会之气/禄为福贵之气」判据定性多支
 * 无明文起例，不可规则化（红线 4）。
 */
import { describe, it, expect } from 'vitest';
import type { BaziChart, BaziScoring } from '../../src/engine/bazi/bazi_engine';
import { detectBaziPatterns, getAllPatternDefinitions } from '../../src/engine/bazi/bazi_patterns';

function chart(p: {
  y: string; m: string; d: string; h: string;
  taiyuan?: string; minggong?: string;
}): BaziChart {
  const mk = (gz: string) => ({ ganzhi: gz, gan: gz[0], zhi: gz[1] });
  const c: Record<string, unknown> = {
    year: mk(p.y), month: mk(p.m), day: mk(p.d), hour: mk(p.h),
  };
  if (p.taiyuan || p.minggong) {
    c.taigong = {
      taiyuan: p.taiyuan ? { dizhi: p.taiyuan[1] } : undefined,
      minggong: p.minggong ? { dizhi: p.minggong[1] } : undefined,
    };
  }
  return c as unknown as BaziChart;
}

const SCORING = { tenGodScores: {} } as unknown as BaziScoring;
const names = (c: BaziChart) => detectBaziPatterns(c, SCORING).map((d) => d.patternName);

describe('B1312 六位相乘格', () => {
  it('注册进 ALL_PATTERNS', () => {
    expect(getAllPatternDefinitions().map((p) => p.name)).toContain('六位相乘格');
  });

  it('命中：四柱+胎命三对六合全（子丑/寅亥/卯戌）', () => {
    // 年子 月丑 日寅 时亥 胎卯 命戌 → 子丑/寅亥/卯戌 三对全
    const hit = chart({ y: '甲子', m: '乙丑', d: '丙寅', h: '丁亥', taiyuan: '辛卯', minggong: '庚戌' });
    expect(names(hit)).toContain('六位相乘格');
    // 不同配对序：年子 月丑 胎寅 命亥 日卯 时戌（配对顺序无关）
    const hit2 = chart({ y: '甲子', m: '乙丑', d: '丁亥', h: '庚戌', taiyuan: '丙寅', minggong: '辛卯' });
    expect(names(hit2)).toContain('六位相乘格');
    // 重复支也中：两子两丑+一对（子丑子丑辰酉）→ 贪心配对空
    const hit3 = chart({ y: '甲子', m: '丙子', d: '乙丑', h: '丁丑', taiyuan: '庚辰', minggong: '辛酉' });
    expect(names(hit3)).toContain('六位相乘格');
  });

  it('不中：六合不成全（缺一对/冲位）', () => {
    // 胎命缺位（无 taigong）→ 不可评估不中（诚实标注）
    const noTp = chart({ y: '甲子', m: '乙丑', d: '丙寅', h: '丁亥' });
    expect(names(noTp)).not.toContain('六位相乘格');
    // 六位中一对不成（日寅 时申——申巳合但无巳，寅亥散）
    const miss = chart({ y: '甲子', m: '乙丑', d: '丙寅', h: '戊申', taiyuan: '辛卯', minggong: '庚戌' });
    expect(names(miss)).not.toContain('六位相乘格');
  });

  it('集福发福维持归档：ALL_PATTERNS 不含且模块头登记', () => {
    expect(getAllPatternDefinitions().map((p) => p.name)).not.toContain('集福发福格');
  });
});
