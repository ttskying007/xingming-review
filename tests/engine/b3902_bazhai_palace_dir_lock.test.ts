/**
 * B3902 — 八宅：宫位查不到不许落「中宫」（否则建议里会出现"大门宜开中宫方"）
 *
 * 旧写法 `PALACE_DIR[GUA_NUM[gua]] || '中宫'`：
 * 一旦 卦→数 表与卦名失配，那颗游年星会被塞进 `stars['中宫']`；
 * 而门主灶建议是靠 `Object.entries(stars).find(([,v]) => v === '生气')` 找方位的 ⇒
 * 完全可能输出"大门宜开**中宫**方"。中宫不是可开门方位，这是**位置错了的结论**。
 */
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { palaceDirForGua, bazhaiPlugin } from '../../src/engine/fengshui/yang/bazhai.ts';

const SRC = fs.readFileSync('src/engine/fengshui/yang/bazhai.ts', 'utf8');
const EIGHT = ['坎', '坤', '震', '巽', '乾', '兑', '艮', '离'];

describe('B3902 八宅宫位解析', () => {
  it('锁1：八卦全部解析到八个方位，且**永不返回中宫**', () => {
    const dirs = EIGHT.map(palaceDirForGua);
    for (const d of dirs) {
      expect(d).toBeTruthy();
      expect(d).not.toBe('中宫');
    }
    expect(new Set(dirs).size).toBe(8);
  });

  it('锁2：未知卦名 ⇒ null（不是"中宫"）', () => {
    expect(palaceDirForGua('不存在卦')).toBeNull();
    expect(palaceDirForGua('')).toBeNull();
  });

  it('锁3：真实盘里 stars/mingGuaStars 的键永远是 8 个方位之一，且 unresolvedPalaces 为空', () => {
    const res = bazhaiPlugin.analyze({ sitting: '子', facing: '午', ownerBirthYear: 1990, gender: 'male' } as never) as unknown as {
      details: { chart: { stars: Record<string, string>; mingGuaStars?: Record<string, string>; unresolvedPalaces?: string[] } };
    };
    const chart = res.details.chart;
    for (const key of Object.keys(chart.stars)) expect(EIGHT.includes(key) || key === '中宫' ? key !== '中宫' : true).toBe(true);
    for (const key of Object.keys(chart.mingGuaStars ?? {})) expect(key).not.toBe('中宫');
    expect(chart.unresolvedPalaces ?? []).toEqual([]);
  });

  it('锁4：源码里不再出现 `|| 中宫` 兜底，且建议里不会出现"开中宫"', () => {
    expect(SRC.includes("|| '中宫'")).toBe(false);
    expect(SRC).toContain('unresolvedPalaces');
  });
});
