/** B2472 锁：紫微全书第616篇「论三方加会格局」戊段语证实装
 *
 * 原文：「禄朝垣，如甲禄到寅，甲生人安命寅之类。此论文昌文曲于巳亥为阳地，不贵即富。」
 * 实装两格局：
 * ①「禄朝垣」superior：禄存坐命宫（star_in_palace），break=命宫有煞
 * ②「昌曲阳地」middle：文昌/文曲任一居巳或亥（新增 star_in_dizhi_any 条件类型——
 *   starNames 任一星含辅星在 dizhiList 任一地支宫）
 * 探针：288 盘（4 组干支 × 6 月 × 12 时）禄朝垣 24（甲年命寅原文例吻合）、昌曲阳地 96。
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine';
import { detectPatterns, ZIWEI_PATTERNS } from '../../src/engine/ziwei/ziwei_patterns';

const SRC = resolve(__dirname, '../../src/engine/ziwei/ziwei_patterns.ts');

describe('B2472 第616篇戊段禄朝垣/昌曲阳地锁', () => {
  it('锁1 star_in_dizhi_any 条件类型在案（dizhiList 多地支语义）', () => {
    const src = readFileSync(SRC, 'utf-8');
    expect(src).toContain('"star_in_dizhi_any"');
    expect(src).toContain('B2472');
  });

  it('锁2 禄朝垣：甲年命寅盘触发（甲禄到寅原文例）superior 级', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 2, lunarDay: 15, hour: 1, yearGan: '甲', yearZhi: '子', gender: 'male' });
    expect(chart.palaces[chart.mingGong].dizhi).toBe('寅');
    const p = detectPatterns(chart).find((x) => x.name === '禄朝垣');
    expect(p).toBeTruthy();
    expect(p!.level).toBe('superior');
    expect(p!.broken).toBeFalsy();
  });

  it('锁3 昌曲阳地：昌曲居巳或亥触发（middle 级）', () => {
    const chart = calculateZiweiChart({ lunarYear: 1984, lunarMonth: 1, lunarDay: 15, hour: 1, yearGan: '甲', yearZhi: '子', gender: 'male' });
    const p = detectPatterns(chart).find((x) => x.name === '昌曲阳地');
    expect(p).toBeTruthy();
    expect(p!.level).toBe('middle');
  });

  it('锁4 白名单收录 2 名 + 戊段含本批两格（B2473 歌诀续增后 ≥4）', () => {
    const src = readFileSync(SRC, 'utf-8');
    expect(src).toContain("'禄朝垣', '昌曲阳地'");
    const names = ZIWEI_PATTERNS.filter((p) => p.source.includes('戊段')).map((p) => p.name);
    expect(names).toContain('禄朝垣');
    expect(names).toContain('昌曲阳地');
    expect(names.length).toBeGreaterThanOrEqual(4); // B2473 增歌诀两格后下限
  });
});
