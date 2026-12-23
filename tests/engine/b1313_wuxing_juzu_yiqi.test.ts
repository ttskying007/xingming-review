/**
 * B1313 永久测试：命海卷八外格第五批——五行俱足格+一气为根格实装
 *
 * 语证锚：src/engine/bazi/bazi_source_passages.ts 同集解流文本（OCR 完好）：
 * 「五行俱足谓年月日时胎带金木水火土或眞气或纳音」例 甲子金/戊辰木/丁巳土/
 * 丁未水/己未火胎；「一气为根谓年月日时胎纳音纯金纯木纯水纯火纯土」例
 * 甲子/癸酉/辛巳/乙未+甲子胎纯金。命海卷八同段 OCR 混排不可校勘（归档注记）。
 */
import { describe, it, expect } from 'vitest';
import type { BaziChart, BaziScoring } from '../../src/engine/bazi/bazi_engine';
import { detectBaziPatterns, getAllPatternDefinitions } from '../../src/engine/bazi/bazi_patterns';

function chart(p: {
  y: string; m: string; d: string; h: string;
  taiyuan?: string;
}): BaziChart {
  const mk = (gz: string, nayin: string) => ({ ganzhi: gz, gan: gz[0], zhi: gz[1], nayin });
  const c: Record<string, unknown> = {
    year: mk(p.y, NY[p.y]), month: mk(p.m, NY[p.m]),
    day: mk(p.d, NY[p.d]), hour: mk(p.h, NY[p.h]),
  };
  if (p.taiyuan) {
    c.taigong = { taiyuan: { nayin: NY[p.taiyuan] } };
  }
  return c as unknown as BaziChart;
}

const NY: Record<string, string> = {
  甲子: '海中金', 戊辰: '大林木', 丁巳: '沙中土', 丁未: '天河水', 己未: '天上火',
  癸酉: '剑锋金', 辛巳: '白蜡金', 乙未: '沙中金', 丙寅: '炉中火', 壬戌: '大海水',
};

const SCORING = { tenGodScores: {} } as unknown as BaziScoring;
const names = (c: BaziChart) => detectBaziPatterns(c, SCORING).map((d) => d.patternName);

describe('B1313 五行俱足/一气为根', () => {
  it('两格注册进 ALL_PATTERNS', () => {
    const defs = getAllPatternDefinitions().map((p) => p.name);
    expect(defs).toContain('五行俱足格');
    expect(defs).toContain('一气为根格');
  });

  it('五行俱足：源例五纳音全五行命中（甲子戊辰丁巳丁未+己未胎）', () => {
    const hit = chart({ y: '甲子', m: '戊辰', d: '丁巳', h: '丁未', taiyuan: '己未' });
    expect(names(hit)).toContain('五行俱足格');
    // 缺胎 → 不可评估不中（诚实标注）
    const noTp = chart({ y: '甲子', m: '戊辰', d: '丁巳', h: '丁未' });
    expect(names(noTp)).not.toContain('五行俱足格');
    // 五行缺一（缺水：金木土火火）→ 不中
    const miss = chart({ y: '甲子', m: '戊辰', d: '丁巳', h: '丙寅', taiyuan: '己未' });
    expect(names(miss)).not.toContain('五行俱足格');
  });

  it('一气为根：源例纯金命中（甲子癸酉辛巳乙未+甲子胎）', () => {
    const hit = chart({ y: '甲子', m: '癸酉', d: '辛巳', h: '乙未', taiyuan: '甲子' });
    expect(names(hit)).toContain('一气为根格');
    // 非纯一气 → 不中
    const miss = chart({ y: '甲子', m: '癸酉', d: '辛巳', h: '丙寅', taiyuan: '甲子' });
    expect(names(miss)).not.toContain('一气为根格');
  });
});
