import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { solarToLunarAccurate } from '../../src/engine/utils/lunar_calendar.ts';
import { calculateZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';
import { analyzeNvmingGusui } from '../../src/engine/ziwei/ziwei_nvming_gusui.ts';
import type { ZiweiChart } from '../../src/engine/ziwei/ziwei_engine.ts';

/**
 * B2657 — 女命入格诀后半四格锁（nvming_ruge.txt 后半实装，2026-08 前半 21 条骨髓赋已入格）
 * 语证锚（docs/gj/txt/ziwei_quanshu_nvming_ruge.txt）：
 *   L20「论对面朝斗格 子午宫逢禄存是也」
 *   L24「论兼文武格 文曲武曲在身命是也」
 *   L27-28「论石中隐玉格 命在子午逢巨门是也。诗曰：巨门子午二宫逢，身命逢之必贵荣，
 *          更得三方科禄照，石中隐玉是丰隆」
 *   L29「论贪狼遇火名为火贵格 三合照身命是也」
 * 诚实化：注记级不改评分（B2626/B2643 同政策）；石中隐玉三方未见科禄→「格成而力减」诚实标注。
 */

function buildChart(hourIdx: number): ZiweiChart {
  const ld = solarToLunarAccurate(new Date(1990, 6, 14));
  return calculateZiweiChart({
    lunarYear: ld.year, lunarMonth: ld.month, lunarDay: ld.day,
    hour: hourIdx, yearGan: '庚', yearZhi: '午', gender: 'female',
  });
}

function pick(hits: { quote: string }[], kw: string) {
  return hits.find(h => h.quote.includes(kw));
}

describe('B2657 女命入格诀后半四格', () => {
  it('锁1：石中隐玉格——子时盘命宫@子巨门触发+庚干太阳化禄三方照加强分支', () => {
    const c = buildChart(6); // 探针实测：命宫@子 巨门
    const ming = c.palaces[c.mingGong];
    expect(ming.dizhi).toBe('子');
    expect(ming.mainStars).toContain('巨门');
    expect(c.sihua.lu).toBe('太阳'); // 庚干太阳化禄
    const hit = pick(analyzeNvmingGusui(c).hits, '石中隐玉');
    expect(hit).toBeDefined();
    expect(hit!.verdict).toBe('吉');
    expect(hit!.note).toContain('太阳'); // 科禄照加强
    expect(hit!.note).toContain('丰隆');
  });

  it('锁2：兼文武格——亥时盘命宫@亥武曲文曲同宫触发', () => {
    const c = buildChart(7); // 探针实测：命宫@亥 main=武曲破军 aux=文曲
    const ming = c.palaces[c.mingGong];
    expect(ming.mainStars).toContain('武曲');
    expect([...ming.mainStars, ...ming.auxStars]).toContain('文曲');
    const hit = pick(analyzeNvmingGusui(c).hits, '兼文武');
    expect(hit).toBeDefined();
    expect(hit!.where).toBe('命宫');
    expect(hit!.verdict).toBe('吉');
  });

  it('锁3：非子午命宫/无禄存巨门盘不误触发（巳时盘仅兼文武、无朝斗/石中隐玉）', () => {
    const c = buildChart(1); // 探针实测：命宫@巳 兼文武触发
    const hits = analyzeNvmingGusui(c).hits;
    expect(pick(hits, '兼文武')).toBeDefined();
    expect(pick(hits, '对面朝斗')).toBeUndefined();
    expect(pick(hits, '石中隐玉')).toBeUndefined();
    expect(pick(hits, '火贵')).toBeUndefined();
  });

  it('锁4：源码锚——四格语证逐字+MODERN_NOTE+力减诚实分支', () => {
    const src = readFileSync(join(__dirname, '../../src/engine/ziwei/ziwei_nvming_gusui.ts'), 'utf-8');
    expect(src).toContain('对面朝斗格：子午宫逢禄存是也');
    expect(src).toContain('兼文武格：文曲武曲在身命是也');
    expect(src).toContain('石中隐玉是丰隆');
    expect(src).toContain('贪狼遇火名为火贵格，三合照身命是也');
    expect(src).toContain('格成而力减'); // 三方未见科禄的诚实标注
    expect(src).toContain('chart.shenGong'); // 身宫取用
  });
});
